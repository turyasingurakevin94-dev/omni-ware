#!/usr/bin/env node
'use strict';
/*
 * shared-worker.js is styled by the page running it: the console (index.html). The Worker app was a second, dark host
 * until it was retired on 29 Dec 2026, and a token that read well in one was invisible in the other (--accent-ink,
 * 1.09:1). So every colour token the shared file uses must exist in the host and read as text on its panel.
 *
 * Run: node test/shared-worker-tokens.test.js   (or: npm test)
 */
const { read, createReporter } = require('./_extract');

const t = createReporter('shared-worker tokens');
const shared = read('shared-worker.js');
const hosts = { 'index.html': read('index.html') };

// Follow var() aliases within a host until a literal falls out.
function resolve(src, tok, depth) {
  if ((depth || 0) > 8) return null;
  const m = src.match(new RegExp('(?:^|[;{\\s])' + tok + '\\s*:\\s*([^;]+);', 'm'));
  if (!m) return null;
  const v = m[1].trim();
  const alias = v.match(/^var\((--[a-zA-Z0-9-]+)\)$/);
  return alias ? resolve(src, alias[1], (depth || 0) + 1) : v;
}

const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); };
const lum = (c) => { const s = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]; };
const ratio = (a, b) => { const l1 = lum(hex(a)), l2 = lum(hex(b)); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
const isHex = (v) => /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(v || '');

const used = [...new Set([...shared.matchAll(/var\((--[a-zA-Z0-9-]+)/g)].map((m) => m[1]))].sort();

/* ---------- 1. every token exists in the host ----------------------- */
/*
 * The shared file inlined exactly four colours, all of them inside the
 * worker's delivery picker. Choosing a driver is the admin's job now and
 * that picker is gone, taking the last inline colour with it: every
 * colour this file produces now arrives through a class the host styles,
 * which is the shape that cannot mean two different things in two hosts.
 *
 * So there is nothing to measure today, and this says so rather than
 * quietly passing a loop over an empty list -- a check that reports green
 * while checking nothing is worse than no check. The machinery below is
 * kept and runs for real the moment an inline var() comes back.
 */
{
  if (used.length === 0) {
    t.pass('the shared file inlines no colours at all');
  } else {
    t.pass(`the shared file inlines ${used.length} colour token(s): ${used.join(', ')}`);
  }
  const missing = [];
  used.forEach((tok) => {
    Object.entries(hosts).forEach(([name, src]) => {
      if (resolve(src, tok, 0) === null) missing.push(`${tok} in ${name}`);
    });
  });
  t.check(missing.length === 0,
    missing.length
      ? `shared-worker.js uses tokens a host does not define: ${missing.join(', ')}`
      : `every token it uses is defined by the host (${used.length} checked)`);
}

/* ---------- 2. and reads as text on that host's own panel ------------- */
{
  // The shared file only ever paints these onto a panel -- the pending card
  // and the pick card. So that is the pairing to check. Empty while the file
  // inlines no colours; section 1 is what states that, and section 3 keeps
  // measuring --warn-ink itself so the contract does not go unmeasured
  // just because nothing is currently spending it.
  const fails = [];
  const measured = [];
  Object.entries(hosts).forEach(([name, src]) => {
    const panel = resolve(src, '--panel', 0);
    if (!isHex(panel)) { fails.push(`${name} has no resolvable --panel`); return; }
    used.forEach((tok) => {
      if (tok === '--panel') return;
      const c = resolve(src, tok, 0);
      if (!isHex(c)) return;                 // gradients, shadows: not text
      const r = ratio(c, panel);
      measured.push(`${name} ${tok} ${r.toFixed(2)}`);
      // 12px body text, so the full 4.5 is owed.
      if (r < 4.5) fails.push(`${tok} on ${name}'s panel is ${r.toFixed(2)}:1`);
    });
  });
  if (!used.length) t.pass('no inline colour to measure on a panel — see above');
  else t.check(measured.length > 0, `contrast measured for ${measured.length} token/host pairs`);
  t.check(fails.length === 0,
    fails.length
      ? `unreadable as text on a panel: ${fails.join('; ')}`
      : 'every token the shared file uses clears AA as text on its panel');
}

/* ---------- 3. the one that was wrong stays gone ---------------------- */
{
  // Named, because the name is the trap: it reads as "the accent-coloured
  // ink", and elsewhere it has meant "the ink that goes ON the accent".
  const code = shared.split(/\r?\n/).map((l) => l.replace(/(?<!:)\/\/.*$/, '')).join('\n');
  t.check(!/var\(--accent-ink\)/.test(code),
    'shared-worker.js does not reach for --accent-ink, which means two different things');
  // --warn-ink is the replacement: caution text, readable on the panel.
  Object.keys(hosts).forEach((name) => {
    t.check(resolve(hosts[name], '--warn-ink', 0) !== null,
      `${name} still defines --warn-ink for shared code to use`);
  });

  const a = resolve(hosts['index.html'], '--warn-ink', 0);
  t.check(ratio(a, resolve(hosts['index.html'], '--panel', 0)) >= 4.5,
    'and it reads on the panel');
}

process.exit(t.done() ? 1 : 0);
