#!/usr/bin/env node
'use strict';
/*
 * Runs the line-up's re-walks (test/e2e/lineup-rewalk.cjs) as part of `npm test`: each fixed finding of
 * docs/audit/cross-app/LINEUP.md walked again by taps at 360 × 800 on the built demo pages. Where Playwright
 * is not installed it says it skipped, as the other browser tests do.
 */
const { spawnSync } = require('child_process');
const path = require('path');

const res = spawnSync(process.execPath, [path.join(__dirname, 'e2e', 'lineup-rewalk.cjs')], { stdio: 'inherit' });
process.exit(res.status == null ? 1 : res.status);
