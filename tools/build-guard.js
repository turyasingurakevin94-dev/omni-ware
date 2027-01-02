'use strict';
/* The login guard (src/core/supabase/login-guard.ts), built into the two pages that are still written by hand:
 *   node tools/build-guard.js
 * test/lost-login.test.js fails when a page's copy is not the source's. */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), PAGES = ['agent.html', 'index.html'], SPAN = /(\/\* LOGIN-GUARD:BEGIN[^\n]*\n)[\s\S]*?(\/\* LOGIN-GUARD:END \*\/)/;
const code = () => require('esbuild').buildSync({ entryPoints: [path.join(ROOT, 'src/core/supabase/login-guard.ts')], bundle: true, minify: true, format: 'iife', globalName: 'OwGuard', target: 'es2019', write: false, charset: 'utf8' }).outputFiles[0].text.trim() + '\n';
function each(fn) { const c = code(); PAGES.forEach((f) => { const p = path.join(ROOT, f), s = fs.readFileSync(p, 'utf8'), to = s.replace(SPAN, (_m, a, b) => a + c + b); fn(f, p, s, to); }); }
exports.stale = () => { const out = []; each((f, _p, s, to) => { if (s !== to || !SPAN.test(s)) out.push(f); }); return out; };
if (require.main === module) each((f, p, s, to) => { if (s !== to) { fs.writeFileSync(p, to); console.log('built into ' + f); } });
