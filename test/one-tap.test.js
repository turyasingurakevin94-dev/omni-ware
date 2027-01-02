'use strict';
/* LINEUP E2-1: a quick second tap never lands on what slid under the finger. */
const path = require('path'), fs = require('fs');
const { createReporter } = require('./_extract');
(async () => {
  const t = createReporter('one tap');
  const { strayTap } = await import('file://' + path.resolve(__dirname, '../src/ui/onetap.ts'));
  const a = {}, b = {}, tap = (el, at, o = {}) => ({ at, x: 100, y: 300, el, says: 'Give cash', ...o });
  t.check(strayTap(tap(a, 0), tap(b, 200, { says: 'Send', y: 312 })), 'Give cash went, Send slid up: the second tap is not for it');
  t.check(!strayTap(tap(a, 0), tap(a, 120)), 'the same button again (a stepper) always counts');
  t.check(strayTap(tap(a, 0), tap(a, 120, { says: 'Undo' })), 'the same button turned into another: not for it');
  t.check(!strayTap(tap(a, 0), tap(b, 700)), 'half a second later it is a new tap');
  t.check(!strayTap(tap(a, 0), tap(b, 150, { x: 300 })), 'another place on the screen is another tap');
  t.check(!strayTap(null, tap(a, 0)), 'the first tap counts');
  t.check(/oneTap\(\);/.test(fs.readFileSync(path.resolve(__dirname, '../src/ui/keyboard.ts'), 'utf8')), 'every app starts it');
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
