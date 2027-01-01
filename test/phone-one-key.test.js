'use strict';
/* Every phone app is signed with the one key, so a newer build installs over the old one (Kevin, 1 Jan 2027). */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');
const t = createReporter('phone one key');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
for (const a of ['accounts', 'agent', 'buyer', 'manager', 'owner', 'sales', 'sourcing', 'store', 'supplier']) {
  const g = read(`apps/${a}/android/app/build.gradle`); const w = read(`.github/workflows/build-${a}-app.yml`);
  t.check(/getenv\('OW_KEYSTORE'\)/.test(g) && /debug \{\s*if \(useShared\) signingConfig signingConfigs\.shared/.test(g), `${a}: the build signs with the key it is given`);
  const key = w.indexOf('secrets.ANDROID_DEBUG_KEYSTORE_B64');
  t.check(key > 0 && key < w.indexOf('assembleDebug'), `${a}: and is given the shared one first`);
}
process.exit(t.done() ? 1 : 0);
