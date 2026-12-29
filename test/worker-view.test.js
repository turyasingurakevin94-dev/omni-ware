#!/usr/bin/env node
'use strict';
/*
 * The console's Worker view (shared-worker.js): what finishing, loading, accepting and denying a pick may do to an
 * order. These were checked beside the Worker app's own page until it was retired for the Store app on 29 Dec 2026;
 * the console still runs this code.
 *
 * Run: node test/worker-view.test.js   (or: npm test)
 */
const { read, extractFunction, compileScope, createReporter } = require('./_extract');

const t = createReporter('worker view');
const sharedJs = read('shared-worker.js');

/* ---------- 5. an order that has moved on is not dragged back ------ */
{
  const fin = extractFunction(sharedJs, 'finishPreparingOrder', 'shared-worker.js');
  const iGuard = fin.indexOf("q.status !== 'preparing'");
  t.check(iGuard > -1 && iGuard < fin.indexOf("q.pickingStatus = 'done'"),
    'finishing a pick checks the order is still being prepared before it writes anything');
  // And the move it no longer makes: finishing means PACKED, still in
  // Preparing. Loading is what sends an order out, and it carries who
  // is carrying it.
  const load = extractFunction(sharedJs, 'loadOrder', 'shared-worker.js');
  const iLoadGuard = load.indexOf("q.status !== 'preparing'");
  const iLoadSet = load.indexOf("q.status = 'pending_delivery'");
  t.check(iLoadGuard > -1 && iLoadSet > -1 && iLoadGuard < iLoadSet,
    'and loading it out checks the same before moving it');
}

/* ---------- 6. finishing never leaves the order on nobody's screen - */
/*
 * 'done' is neither awaiting_accept nor in_progress, and renderWorkerView
 * builds both of its lists from exactly those two -- so an order left at
 * 'done' while still in Being Prepared is on nobody's screen at all.
 *
 * That used to be a real window. finishPreparingOrder saved the finished
 * pick, opened the delivery picker, and moved the status only after the
 * worker chose -- so the order sat invisible for as long as they took,
 * and backing out needed its own un-finish path to escape.
 *
 * Choosing a driver is the admin's job now, so there is nothing to do
 * between the two writes and they are one write. The invisible state is
 * not handled, it is unreachable.
 */
{
  const fin = extractFunction(sharedJs, 'finishPreparingOrder', 'shared-worker.js');
  const body = fin.split(/\r?\n/).map((l) => l.replace(/(?<!:)\/\/.*$/, '')).join('\n');

  t.check((body.match(/await saveData\(\)/g) || []).length === 1,
    'finishing writes once, so there is no moment where the pick is done and the pack is not stamped');
  const doneAt = body.indexOf("pickingStatus = 'done'");
  const saveAt = body.indexOf('await saveData()');
  const stampAt = body.indexOf('pickingDoneAt =');
  t.check(doneAt > -1 && stampAt > -1 && doneAt < saveAt && stampAt < saveAt,
    'with the finished pick and its stamp both set before it');
  t.check(!/promptAssignDelivery/.test(body),
    'and no delivery picker in the middle of it -- nothing has been loaded yet');

  /* 'done' is not one of the two picking lists, and that is still what
     frees the picker for the next order. What changed is that it is no
     longer invisible: a packed order has its own panel on the phone
     ("Packed, waiting to go", the Loaded form on it) and its own
     reading on the board, so the state the two lists skip is now shown
     by name rather than falling through the floor. */
  const render = extractFunction(sharedJs, 'renderWorkerView', 'shared-worker.js');
  const shown = (render.match(/pickingStatus==='(\w+)'/g) || []).map((s) => s.split("'")[1]);
  t.check(shown.includes('awaiting_accept') && shown.includes('in_progress') && !shown.includes('done'),
    `the two picking lists are still these, and not the packed state: ${shown.join(', ')}`);
  const packed = extractFunction(sharedJs, 'myPackedOrders', 'shared-worker.js');
  t.check(/q\.status==='preparing' && q\.pickingStatus==='done'/.test(packed)
    && /renderWorkerPacked\(packed\)/.test(render),
    'and a packed order is on the screen in its own list, not stranded off every one of them');
}

/* ---------- 7. accept/deny only touch this worker's own order ------ */
/*
 * Both are reachable from a notification tap, and a notification outlives
 * the assignment it was sent for.
 */
{
  const isMine = compileScope([extractFunction(sharedJs, 'orderIsMine', 'shared-worker.js')], {
    myStaff: { id: 'ST1' },
  }, ['orderIsMine']).orderIsMine;
  t.check(isMine({ assignedWorkerId: 'ST1' }) === true, 'an order assigned to me is mine');
  t.check(isMine({ assignedWorkerId: 'ST2' }) === false,
    'an order reassigned to another worker is not mine');
  t.check(isMine({ assignedWorkerId: null }) === false && isMine(null) === false,
    'an unassigned or missing order is not mine');

  ['acceptOrderAssignment', 'denyOrderAssignment'].forEach((name) => {
    const fn = extractFunction(sharedJs, name, 'shared-worker.js');
    const iCheck = fn.indexOf('orderIsMine');
    const iMutate = Math.min(...['q.pickingStatus =', 'q.assignedWorkerId ='].map((s) => {
      const i = fn.indexOf(s); return i === -1 ? Infinity : i;
    }));
    t.check(iCheck > -1 && iCheck < iMutate,
      `${name} checks the order is still mine before changing it`);
  });
}

/* ---------- 7b. one open pick at a time ---------------------------- */
/*
 * renderWorkerView shows a SINGLE active order -- mine.find(... ===
 * 'in_progress'). Accepting a second while one was still open left it
 * in_progress and displayed nowhere: gone from the pending list because
 * it is no longer awaiting_accept, and not the card on screen because
 * find() returns the other one. It sat blocked on a worker who could
 * not see it, while the admin's board went on showing it as being
 * prepared by them.
 *
 * The same stranding the finish back-out path already guards against
 * ("both lists skipped it"), reached from the other end.
 */
{
  const fn = extractFunction(sharedJs, 'acceptOrderAssignment', 'shared-worker.js');
  t.check(/const open = myWorkerOrders\(\)\.find\(x=>x\.pickingStatus==='in_progress'\);/.test(fn),
    'accepting checks whether this worker already has one open');
  t.check(/if\(open\)\{[\s\S]{0,200}?return;\s*\}/.test(fn), 'and refuses if so');
  t.check(/you can only pick one order at a time/.test(fn), 'saying why');
  t.check(/Finish \$\{open\.client\.name \|\| 'the order you have open'\}/.test(fn),
    'and naming the one to finish, since that is the action being asked for');

  // The check has to come before the mutation, or the second order is
  // already in_progress by the time it is refused.
  const iGuard = fn.indexOf("const open = myWorkerOrders()");
  const iSet = fn.indexOf("q.pickingStatus = 'in_progress'");
  t.check(iGuard > -1 && iSet > -1 && iGuard < iSet, 'before anything is changed');

  // Scoped to this worker: myWorkerOrders() already filters on
  // assignedWorkerId, so another picker being mid-order is not my
  // problem.
  t.check(/return data\.savedQuotes\.filter\(q=>q\.assignedWorkerId===myStaff\.id/.test(
    extractFunction(sharedJs, 'myWorkerOrders', 'shared-worker.js')),
    'and only to my own orders -- another worker mid-pick does not block me');

  // The states, as the view resolves them.
  const active = (orders) => orders.find(o => o.pickingStatus === 'in_progress');
  const pending = (orders) => orders.filter(o => o.pickingStatus === 'awaiting_accept');
  const both = [{ id: 1, pickingStatus: 'in_progress' }, { id: 2, pickingStatus: 'in_progress' }];
  t.check(active(both).id === 1 && pending(both).length === 0,
    'with two in progress the view shows the first and the second appears in neither list');
  const guarded = [{ id: 1, pickingStatus: 'in_progress' }, { id: 2, pickingStatus: 'awaiting_accept' }];
  t.check(active(guarded).id === 1 && pending(guarded).length === 1,
    'while refusing leaves the second where the worker can still see and take it');
}

/* ---------- 8. a notification tap ---------------------------------- */
{
  // The notification path does its own load; it has the same ordering
  // hazard and the same catch-and-carry-on shape.
  const route = extractFunction(sharedJs, 'routeNotificationAction', 'shared-worker.js');
  const iBuild = route.indexOf('const freshSynced =');
  const iData = route.indexOf('data = fresh');
  t.check(iBuild > -1 && iData > iBuild,
    'a notification tap also builds the snapshot before assigning data');
}


process.exit(t.done() ? 1 : 0);
