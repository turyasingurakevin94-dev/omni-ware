'use strict';
/*
 * The test shop beyond the twenty answers (test/manager-testshop.test.js): no signal, Undo, two phones on one
 * ask, a login that is not a Manager's (test-shop-1.md §1). Each is `async (t, k)`: t is the run's checker
 * (t.check(ok, m), t.known(ok, m, why)), k Ruth's phone (shop-drive.cjs phone).
 */
const D = require('./shop-db.cjs');
const K = require('./shop-drive.cjs');
const { DECISIONS, judge, payload } = require('./shop-decisions.cjs');

/** Requests to staging the page sends, by the rpc or table they name ("ow_patch_order"). */
function counter(k) {
  const seen = [];
  k.p.on('request', (r) => { const u = r.url(); if (/supabase\.co\/rest\/v1\//.test(u) && r.method() === 'POST') seen.push(decodeURIComponent(u.split('/rest/v1/')[1])); });
  return { count: (name) => seen.filter((u) => u.startsWith(name)).length, seen };
}

/**
 * D-2 with no signal (F12: open.cjs now cuts its routes when the context is offline): a slide says it needs
 * signal and cannot go; the tap (Ask Denis) is kept on the phone, nothing reaches the books; the signal back
 * sends it once. Resolves the diff of the whole, for D-2's own checks.
 */
async function offlineD2(t, k) {
  const sent = counter(k);
  const before = D.snap();
  await k.context.setOffline(true);
  await k.p.waitForTimeout(800);
  await K.openRow(k, 'Damaged');
  const lock = await k.p.locator('.mg-dock').innerText().catch(() => '');
  t.check(/needs signal/i.test(lock), 'no signal: the write-off slide says it needs signal', lock.replace(/\s+/g, ' ').slice(0, 120));
  // A finger on the locked knob, if it is drawn at all: it must not go.
  if (await k.p.locator('.mg-dock .ow-knob').count()) await K.slide(k).catch(() => undefined);
  await K.closeSheet(k);
  const t0 = k.taps;
  await K.openRow(k, '#0562');
  const said = await K.dockTap(k, '.mg-d button.ask');
  const taps = k.taps - t0;
  await k.p.waitForTimeout(K.SENT_MS);
  await K.closeSheet(k);
  // After its 10 s it tries, and the read before the write is tried again a few times (supabase-js retries a
  // GET that finds no network, about 10 s) before the outbox keeps it.
  await k.p.waitForFunction(() => /1\s*waiting/.test(document.body.innerText), null, { timeout: 30000 }).catch(() => undefined);
  const bar = await K.all(k);
  t.check(/No signal · it sends when back/.test(bar) && /1\s*waiting/.test(bar), 'no signal: "No signal · it sends when back · 1 waiting"', bar.slice(0, 200));
  const off = D.diff(before, D.snap());
  t.check(!off.length, 'no signal: nothing reached the books (the slide and the tap)', D.say(off));
  const kept = await k.p.evaluate((key) => new Promise((ok) => {
    const r = indexedDB.open('ow-outbox', 1);
    r.onerror = () => ok(null);
    r.onsuccess = () => { const q = r.result.transaction('kept', 'readonly').objectStore('kept').get(key); q.onsuccess = () => ok((q.result || []).map((x) => x.kind || x.name || '?')); q.onerror = () => ok(null); };
  }), `manager:${D.U.ruth}`);
  t.check(kept && kept.length === 1, 'no signal: the answer is kept on the phone (IndexedDB ow-outbox/kept, 1)', JSON.stringify(kept));
  await k.context.setOffline(false);
  await k.p.waitForTimeout(6000);
  t.check(sent.count('rpc/ow_patch_order') === 1, 'the signal back: it is sent once (one ow_patch_order)', sent.seen.join(', '));
  t.check(!/it sends when back/.test(await K.all(k)), 'the signal back: the amber bar goes');
  return { ch: D.diff(before, D.snap()), said, taps };
}

/** Undo on #0572's credit hold (the hold D-3 made): the strip, Undo at 3 s, then nothing for 12 s. */
async function undo(t, k) {
  const before = D.snap();
  const sent = counter(k);
  await K.pill(k, '#0572');
  await k.p.waitForTimeout(2400);
  const undoBtn = k.p.locator('.mg-today-undo').first();
  t.check(await undoBtn.count() === 1, 'Undo: the held row counts down with Undo');
  await undoBtn.click();
  await k.p.waitForTimeout(K.SENT_MS);
  t.check(!sent.seen.length, 'Undo: no request was sent', sent.seen.join(', '));
  const ch = D.diff(before, D.snap());
  t.check(!ch.length, 'Undo: the books did not move', D.say(ch));
  t.check(await K.rowOf(k, '#0572').locator('.mg-today-pill').count() === 1, 'Undo: #0572 is back on Today with its pill');
}

/**
 * Two phones, one ask (§4a): phone B (Ruth again) answers #0572 Cash first on the sheet; phone A taps On credit
 * 2.5 s later. B's lands; A re-reads, sends nothing, and says "Someone else just did this".
 */
async function race(t, k, browser) {
  const b = await K.phone({ browser });
  try {
    const before = D.snap();
    await K.openRow(b, '#0572');
    await b.p.locator('.mg-dock .mg-out', { hasText: 'Cash first' }).click();
    await k.p.waitForTimeout(2500);
    await K.pill(k, '#0572');
    await k.p.waitForTimeout(K.SENT_MS + 2000);
    await K.closeSheet(b);
    const ch = D.diff(before, D.snap());
    const p = payload(ch, 572);
    t.check(p.creditCheck && p.creditCheck.decision === 'cash', 'two phones: the first answer to land stands (#0572 Cash first)', JSON.stringify(p.creditCheck || null));
    t.check(ch.filter((c) => c.table === 'decision_log').length === 1, 'two phones: one log line, not two', D.say(ch));
    const a = await K.all(k);
    t.check(/Someone else just did this/.test(a), 'two phones: the late phone says "Someone else just did this"', a.slice(0, 200));
    t.check(!/Not sent/.test(a), 'two phones: said once, by the band (no Not sent card)');
    const strays = ch.filter((c) => !['saved_quotes', 'push_outbox', 'decision_log'].includes(c.table) || (c.table === 'saved_quotes' && String(c.key) !== '572'));
    t.check(!strays.length, 'two phones: nothing else moved', D.say(strays));
  } finally { await b.close(); }
}

/** A sales login, and the owner (Kevin 24 Dec 2026: only the Manager and admin), sign in to the Manager: told so, never "Wrong email or password" (F3). */
async function notManager(t, browser) {
  for (const [email, who] of [['grace@mukasa.test', 'Grace (sales)'], ['joseph@mukasa.test', 'Joseph (owner: a log, never a queue)']]) {
    const g = await K.phone({ browser, email });
    try {
      const a = await K.all(g);
      t.check(/This login is not in the Manager/.test(a) && !/Wrong email or password/.test(a), `${who}: "This login is not in the Manager"`, a.slice(0, 200));
      t.check(!(await g.p.locator('.mg-today-rowwrap').count()), `${who} sees no decision`);
    } finally { await g.close(); }
  }
}

/** D-2's checks, from the offline diff. */
const d2 = (r) => judge(DECISIONS.find((x) => x.d === 'D-2'), r.ch, r.said);

module.exports = { offlineD2, d2, undo, race, notManager, counter };
