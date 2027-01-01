'use strict';
/*
 * No on-screen number pads, in any app (Kevin, 1 Jan 2027): a figure is typed in its own field with the phone's
 * keyboard (src/ui/TypeOver.tsx).
 *   1 · no source draws a row of digit keys, or a rub-out key
 *   2 · what a person types or pastes, as digits
 *   3 · a field: the first digit replaces a suggested figure, a wrong code starts again, the screen can refuse a digit
 */
const fs = require('fs'), path = require('path');
const { createReporter } = require('./_extract.js');
const t = createReporter('no on-screen number pads');
const is = (got, want, m) => t.check(JSON.stringify(got) === JSON.stringify(want), `${m} · ${JSON.stringify(got)}`);
const ROOT = path.join(__dirname, '..');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(d, e.name)] : []));
const bad = walk(path.join(ROOT, 'src')).filter((f) => {
  const s = fs.readFileSync(f, 'utf8');
  return /'1', '2', '3', '4', '5'|\.\.\.'123456789'|name="backspace"|aria-label="Rub out"|inputmode="none"/i.test(s);
}).map((f) => path.relative(ROOT, f));
t.check(bad.length === 0, `no screen draws digit keys ${bad.join(' ')}`);

(async () => {
  const { build } = require('esbuild');
  const out = await build({ entryPoints: [path.join(ROOT, 'src/ui/TypeOver.tsx')], bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic', jsxImportSource: 'preact', loader: { '.css': 'empty' } });
  const m = { exports: {} }; new Function('module', 'exports', 'require', out.outputFiles[0].text)(m, m.exports, require);
  const d = m.exports.digitsTyped;
  is([d('36,500', '', {}), d('UGX 36 500', '', {}), d('007', '', {}), d('0', '', {}), d('', '5', {})], ['36500', '36500', '7', '0', ''], 'commas, words and a 0 in front go');
  is([d('0554', '', { code: true }), d('12345', '1234', { max: 4 }), d('1000000000', '100000000', {})], ['0554', '1234', '100000000'], 'a code keeps its 0; past the most it takes, what stood stays');
  is([d('22.5', '', { decimal: true }), d('.5', '', { decimal: true }), d('1.2.3', '', { decimal: true }), d('1.239', '', { decimal: true }), d('22.5', '', {})], ['22.5', '0.5', '1.23', '1.23', '225'], 'a percent has one dot and two figures after it');

  let pw = null;
  try { pw = require('playwright'); } catch (_e) { console.log('skip: the walk (Playwright is not installed here)'); t.done(); return; }
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 360, height: 740 }, hasTouch: true });
  await p.route(/^https?:/, (r) => r.abort());
  const open = async (page, flags) => { await p.goto('file://' + path.join(ROOT, page) + '?demo' + flags); await p.waitForTimeout(1200); };
  await open('store.html' /* reads the built store.html */, '&state=agent');
  await p.locator('[aria-label="Hand over #0554 at the gate"]').first().click(); await p.waitForTimeout(600);
  const says = () => p.locator('.gc-says').innerText(), boxes = () => p.locator('.gc-boxes').innerText();
  t.check(await p.evaluate(() => document.activeElement === document.querySelector('.gc-boxes input')), 'the code is ready to type');
  await p.keyboard.type('1234', { delay: 20 }); t.check(/Not #0554/.test(await says()), 'a wrong code says so', await says());
  await p.keyboard.type('0554', { delay: 20 }); t.check(/Matches #0554/.test(await says()) && /0\s*5\s*5\s*4/.test(await boxes()), 'the next digit starts again', await says());
  await p.keyboard.type('9'); await p.waitForTimeout(60);
  t.check(/Matches #0554/.test(await says()) && await p.locator('.gc-boxes input').inputValue() === '0554', 'a code that matches takes no more');
  await open('supplier.html' /* reads the built supplier.html */, '&state=changed');
  const price = p.locator('.su-editor input');
  await price.focus(); await p.keyboard.type('44500', { delay: 20 });
  t.check(/44,500/.test(await p.locator('.su-editor').innerText()), 'the first digit replaces the price that stood', await p.locator('.su-editor').innerText());
  await p.setViewportSize({ width: 360, height: 440 }); await p.waitForTimeout(300);
  const r = await price.boundingBox(), foot = await p.locator('.su-foot.dock').boundingBox();
  t.check(r.y >= 0 && r.y + r.height <= foot.y, 'with the keyboard up the price stays above the slide', { r, foot });
  await b.close();
  t.done();
})();
