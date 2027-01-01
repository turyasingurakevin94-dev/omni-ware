#!/usr/bin/env node
'use strict';
/* Runs the Owner end-to-end flows (test/e2e/owner-log, owner-today, owner-team) as part of `npm test`. Until 1 Jan 2027 nothing ran them, and a keypad that lost digits went unseen (LINEUP Ow-8). */
const { spawnSync } = require('child_process');
const path = require('path');
let bad = 0;
for (const f of ['owner-log', 'owner-today', 'owner-team']) { const r = spawnSync(process.execPath, [path.join(__dirname, 'e2e', `${f}.cjs`)], { stdio: 'inherit' }); if (r.status !== 0) bad = 1; }
process.exit(bad);
