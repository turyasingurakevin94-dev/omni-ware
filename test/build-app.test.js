#!/usr/bin/env node
'use strict';
/*
 * The new apps' build (docs/spec/07-stack.md §3, §6): src/apps/<role> is
 * built into one page, next/<role>.html, and the committed page must be
 * exactly what src/ builds.
 *
 * CI runs `npm ci` first (test.yml, build-check.yml), so the build is checked
 * there. Where esbuild is not installed, this test checks only what it can
 * read (the committed page's marker and its Supabase tag) and says it
 * skipped the build.
 *
 * Run: node test/build-app.test.js   (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { ROOT, createReporter } = require('./_extract');

const t = createReporter('build-app');
const PAGE = path.join(ROOT, 'next/sales.html');
const tool = require(path.join(ROOT, 'tools/build-app.js'));

let esbuild = null;
try { esbuild = require.resolve('esbuild', { paths: [ROOT] }); } catch (_e) { esbuild = null; }

(async () => {
  t.check(fs.existsSync(PAGE), 'next/sales.html is committed');
  const page = fs.existsSync(PAGE) ? fs.readFileSync(PAGE, 'utf8') : '';
  const first = page.split('\n')[0];
  t.check(first.includes('GENERATED from src/'), 'its first line says GENERATED from src/ (test/file-size.test.js, test/retire-list.test.js)');
  t.check(page.includes(tool.SUPABASE_TAG), 'it loads the pinned supabase-js with the tag the old apps use');
  // reads the built buyer.html, reads the built store.html, reads the built manager.html, reads the built sourcing.html, reads the built accounts.html (retire-list)
  for (const f of ['next/sales.html', 'buyer.html', 'store.html', 'manager.html', 'sourcing.html', 'accounts.html', 'next/owner.html']) {
    const h = fs.readFileSync(path.join(ROOT, f), 'utf8');
    t.check(h.indexOf(tool.SUPABASE_TAG) > h.lastIndexOf('<script>'), `${f}: the app draws first, supabase-js loads after it (a slow signal is never a blank page)`);
  }

  // The phone apps swap that tag for their own copy (apps/sales/src/transform.js): the swap must still land.
  const transform = require(path.join(ROOT, 'apps/sales/src/transform.js'));
  t.check(transform(page).includes('<script src="vendor/supabase.js"></script>'), "the phone app's transform swaps it for vendor/supabase.js");

  t.check(!page.includes('Mukasa Hardware'), 'the page itself carries no sample shop (it is in next/sales-demo.js, loaded only on ?demo)');
  t.check(fs.existsSync(path.join(ROOT, 'next/sales-demo.js')) && fs.readFileSync(path.join(ROOT, 'next/sales-demo.js'), 'utf8').startsWith('// GENERATED from src/'), 'next/sales-demo.js is committed, built from src/');
  t.check(fs.existsSync(path.join(ROOT, 'next/sales-parts.js')) && fs.readFileSync(path.join(ROOT, 'next/sales-parts.js'), 'utf8').startsWith('// GENERATED from src/'), 'next/sales-parts.js (the parts gallery, ?demo&parts=…) is committed, built from src/');
  t.check(!page.includes('g-board'), 'the page itself carries no parts gallery');

  const gz = zlib.gzipSync(Buffer.from(page), { level: 9 }).length;
  t.check(gz <= tool.BUDGET, `it is within budget: ${(gz / 1024).toFixed(1)} KB of ${tool.BUDGET / 1024} KB compressed`);

  // Per-tab loading (spec 07 §4): each lazy tab is its own file beside the page, named by it, within its budget.
  const named = ((page.match(/<meta name="ow-files" content="([^"]*)">/) || [])[1] || '').split(/\s+/).filter(Boolean);
  t.check(tool.ROLES.sales.lazy.every((x) => named.includes(`sales-${x}.js`)), `the page names each lazy tab's file (${named.join(', ')})`);
  for (const f of named) {
    const file = path.join(ROOT, 'next', f), text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    t.check(text.startsWith('// GENERATED from src/'), `next/${f} is committed, built from src/`);
    const g = zlib.gzipSync(Buffer.from(text), { level: 9 }).length;
    t.check(g <= tool.TAB_BUDGET, `next/${f} is within its budget: ${(g / 1024).toFixed(1)} KB of ${tool.TAB_BUDGET / 1024} KB compressed`);
    const build = (page.match(/window\.owSalesBuild="(\w+)"/) || [])[1];
    t.check(!!build && text.includes(`"${build}")`), `next/${f} is of the page's build (${build})`);
  }
  t.check(fs.existsSync(path.join(ROOT, 'next/sales-sw.js')), 'next/sales-sw.js, the service worker that keeps the page and its tabs on the phone, is committed');

  if (!esbuild) {
    console.log('  (skipped: esbuild is not installed here, so the build itself is checked by build-check.yml)');
  } else {
    const built = await tool.build('sales');
    t.check(built.html === page, 'next/sales.html is exactly what src/ builds (run `npm run build:sales` and commit it)');
    const demo = fs.existsSync(built.demoOut) ? fs.readFileSync(built.demoOut, 'utf8') : '';
    t.check(built.demo === demo, 'next/sales-demo.js is exactly what src/core/demo builds');
    const parts = fs.existsSync(built.partsOut) ? fs.readFileSync(built.partsOut, 'utf8') : '';
    t.check(built.parts === parts, 'next/sales-parts.js is exactly what src/ui/gallery builds');
    t.check(built.gz <= tool.BUDGET, 'the fresh build is within budget');
    for (const f of built.files) {
      const cur = fs.existsSync(f.out) ? fs.readFileSync(f.out, 'utf8') : '';
      t.check(cur === f.text, `${path.relative(ROOT, f.out)} is exactly what src/ builds`);
      if (f.budget) t.check(f.gz <= f.budget, `${path.relative(ROOT, f.out)} is within its budget fresh`);
    }
  }
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
