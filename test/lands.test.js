'use strict';
/* LINEUP St-41: a page that said "Not sent yet" turns by itself when the shop has the write. */
const path = require('path'), fs = require('fs');
const { createReporter } = require('./_extract');
const SRC = path.resolve(__dirname, '../src');
(async () => {
  const t = createReporter('kept writes land');
  // The rule needs no browser: cut it out of the hook's file.
  const s = fs.readFileSync(path.join(SRC, 'ui/lands.ts'), 'utf8'), body = s.slice(s.indexOf('export function landed'), s.indexOf('export function useLands'));
  const landed = new Function(body.replace('export ', '').replace('(list: readonly Kept[], mine: (k: Kept) => boolean): string | null | undefined', '(list, mine)') + '; return landed;')();
  const k = (o) => ({ id: '1', kind: 'handOver', args: [7], state: 'kept', reason: '', ...o }), mine = (x) => x.args[0] === 7;
  t.check(landed([k()], mine) === undefined, 'still on the phone: it waits');
  t.check(landed([k({ state: 'sending' })], mine) === undefined, 'on its way: it waits');
  t.check(landed([k({ args: [8] })], mine) === null, 'gone from the phone: the shop has it, whatever else waits');
  t.check(landed([k({ state: 'refused', reason: 'sent back' })], mine) === 'sent back', 'the shop said no: its reason');
  // Every page that can say "kept" listens for it.
  const files = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) && files.push(path.join(d, e.name))));
  walk(path.join(SRC, 'apps'));
  const deaf = files.filter((f) => { const x = fs.readFileSync(f, 'utf8'); return /\bset\w*\([^;\n]*'kept'/.test(x) && !/useLands\(|LINEUP St-41/.test(x) && !/OfferSheet/.test(f) /* there: the photo is kept by the shop */; }).map((f) => path.relative(SRC, f));
  t.check(!deaf.length, 'every page that says "Not sent yet" turns by itself: ' + deaf.join(', '));
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
