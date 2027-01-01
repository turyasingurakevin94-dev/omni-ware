'use strict';
/* The phone's font size does not stretch these apps: each page keeps the sizes its design sets (Kevin, 1 Jan 2027: "as if zoomed"). */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');
const t = createReporter('phone text size');
for (const a of ['store', 'accounts', 'buyer', 'manager', 'owner', 'sourcing', 'supplier', 'agent']) {
  const s = fs.readFileSync(path.join(__dirname, '..', `apps/${a}/android/app/src/main/java/com/omniware/${a}/MainActivity.java`), 'utf8');
  t.check(/setTextZoom\(100\)/.test(s) && /onStart\(\) \{\s*super\.onStart\(\);\s*keepTextSize\(\);/.test(s) && /onResume\(\) \{\s*super\.onResume\(\);\s*keepTextSize\(\);/.test(s), `${a}: held at the designed size, and again when the app comes back`);
}
process.exit(t.done() ? 1 : 0);
