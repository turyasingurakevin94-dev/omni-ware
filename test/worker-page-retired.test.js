#!/usr/bin/env node
'use strict';
/*
 * The Worker page is retired (the whole-project review, step 6): the Store app is the yard's one app.
 * A 'staff' login opens the Store app (STORE_ROLES), so nobody is locked out.
 *
 * Run: node test/worker-page-retired.test.js   (or: npm test)
 */
const fs = require('fs');
const path = require('path');
const { ROOT, read, createReporter } = require('./_extract');
const t = createReporter('worker page retired');

const page = read('worker.html');
t.check(page.split('\n').length < 30 && /location\.replace\('\/store\.html'/.test(page) && /http-equiv="refresh" content="0; url=\/store\.html"/.test(page), 'worker.html is a signpost: it sends a phone on to the Store app');
t.check(!/supabase|shared-worker\.js|\.from\(/.test(page), 'and reads and writes nothing itself');
for (const gone of ['worker-www', 'android', 'capacitor.config.json', 'manifest-worker.json', '.github/workflows/build-worker-apk.yml', 'supabase/functions/notify-worker']) t.check(!fs.existsSync(path.join(ROOT, gone)), `${gone} is gone`);
t.check(/export const STORE_ROLES = \[[^\]]*'staff'/.test(read('src/core/store/supabase/read.ts')), 'a staff login opens the Store app');
const invite = read('supabase/functions/invite-worker/index.ts');
t.check(/const WORKER_APP_URL = Deno\.env\.get\("WORKER_APP_URL"\) \|\| "https:\/\/omni-ware\.vercel\.app\/store\.html";/.test(invite), 'a new yard worker\'s invite lands on the Store app');
t.check(/staff: \['Store', '\/store\.html'\]/.test(read('staff-link.html')), 'and so does a yard worker\'s sign-in link');
t.check(!/\[functions\.notify-worker\]/.test(read('supabase/config.toml')), 'the old alert function is out of the functions list');
// The shared file stays: the console is built on it (esc, toast, the sign-in, the order rules).
t.check(/<script src="shared-worker\.js"><\/script>/.test(read('index.html')) && fs.existsSync(path.join(ROOT, 'shared-worker.js')), 'shared-worker.js stays, for the console');

process.exit(t.done() ? 1 : 0);
