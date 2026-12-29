#!/usr/bin/env node
'use strict';
/*
 * The Store names people from the team, never by a name typed into the app (docs/audit/GLOSSARY.md: a person
 * is named by their display name; the whole-project review, step 9). The canvas draws the sample shop
 * (docs/canvas-cast.md: Ruth the Manager, Denis the Buyer, Grace in Sales); a real shop's Manager has
 * another name, and the yard's screens said "With Ruth" to them.
 *
 * "tell Kevin" on a failed save stays as drawn: spec 04-screens-store Q14 decided it.
 *
 * Run: node test/store-names.test.js   (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');

const t = createReporter('store names');
const CAST = /\b(Ruth|Denis|Grace|Esther|Musa|Ssali|Moses|Joseph|Nakato|Okello|Akello)\b/;

/** Every string a person could read in a file: what sits in quotes or between tags, comments left out. */
function shown(src) {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1');
  const out = [];
  const re = /'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`|>([^<>{}\n]+)</g; let m;
  while ((m = re.exec(code))) out.push(m[1] != null ? m[1] : m[2] != null ? m[2].replace(/\$\{[^}]*\}/g, '') : m[3]);
  return out;
}
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'demo' ? [] : walk(path.join(dir, e.name))) : /\.tsx?$/.test(e.name) ? [path.join(dir, e.name)] : []));
}
// The sign-in page's picture of three sample pushes is drawn art, not the shop's words.
const SKIP = ['src/apps/store/today/SignIn.tsx'];
const files = [...walk(path.join(ROOT, 'src/apps/store')), ...walk(path.join(ROOT, 'src/core/store'))].map((f) => path.relative(ROOT, f)).filter((f) => !SKIP.includes(f));
t.check(files.length > 100, `${files.length} Store files read`);
const typed = [];
for (const f of files) for (const s of shown(read(f))) if (CAST.test(s) && !/^[\w./-]+$/.test(s)) typed.push(`${f}: "${s.trim().slice(0, 60)}"`);
t.check(typed.length === 0, `no sample name is typed into a Store screen${typed.length ? ' — ' + typed.slice(0, 6).join(' | ') : ''}`);

/* ---- the names come from the team ---- */
const who = read('src/apps/store/shell/who.ts');
t.check(/b\.people\.find\(\(p\) => p\.role === 'manager'\)/.test(who) && /firstWord\(m\.name\)/.test(who) && /NO_MANAGER = 'Manager'/.test(who), 'the Manager is read from the team, by first name; "Manager" when the books name none');
t.check(/p\.role === 'buyer'/.test(who) && /'the Buyer'/.test(who), 'the Buyer too');
t.check(/title: `With \$\{managerName\(\)\}`/.test(read('src/apps/store/shelf/Shelf.tsx')) && /`Sent to \$\{managerName\(\)\} · \$\{tName\} told`/.test(read('src/apps/store/pack/Pack.tsx')), '"With …" and "Sent to …" name the shop\'s own Manager');
const Y = require(path.join(ROOT, 'src/core/store/yard.ts'));
t.check(Y.stageWord({}, 'for-you', null, 'Sarah') === 'For you · Sarah’s pick' && Y.stageWord({}, 'for-you', null) === 'For you · Manager’s pick', 'the stage word takes the Manager\'s name');

/* ---- shared parts say the role when no name is passed ---- */
const rc = read('src/ui/ReasonCard.tsx');
t.check(/The Manager gives the credit note/.test(rc) && /Accounts corrects it/.test(rc) && !CAST.test(rc.replace(/\/\*[\s\S]*?\*\//g, '')), 'ReasonCard\'s own words name the role');
t.check(/p\.manager \|\| 'The Manager'/.test(read('src/ui/Hero.tsx')), 'the hero\'s goal line too');

/* ---- "tell Kevin" stays, as decided ---- */
t.check(/tell Kevin/.test(read('src/core/notdone.ts')) && /"tell Kevin", as drawn/.test(read('docs/spec/04-screens-store.md')), '"tell Kevin" on a failed save is the spec\'s (Q14) and stays');

process.exit(t.done() ? 1 : 0);
