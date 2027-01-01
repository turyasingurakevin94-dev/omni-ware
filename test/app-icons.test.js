'use strict';
/* No two phone apps share an icon (Kevin, 1 Jan 2027), on the phone, in the status bar or on the web. */
const fs = require('fs');
const path = require('path');
const { createReporter } = require('./_extract');
const { ICONS, rounded } = require('../tools/app-icons.cjs');
const t = createReporter('app icons');
const root = path.join(__dirname, '..');
const apps = fs.readdirSync(path.join(root, 'apps')).filter((a) => fs.existsSync(path.join(root, 'apps', a, 'android')));
t.check(apps.every((a) => ICONS[a]), 'every app is drawn in tools/app-icons.cjs');
t.check(Object.values(ICONS).every((d) => /url\(#r\)/.test(d({}))), 'and each keeps the family rule: a red part on a navy object');
const ground = new Set(apps.map((a) => fs.readFileSync(path.join(root, 'apps', a, 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_background.png')).toString('base64')));
t.check(ground.size === 1, 'on the same paper');
for (const f of ['mipmap-xxxhdpi/ic_launcher.png', 'mipmap-xxxhdpi/ic_launcher_round.png', 'mipmap-xxxhdpi/ic_launcher_foreground.png', 'drawable-xxhdpi/ic_stat_ow.png']) {
  const all = new Set(apps.map((a) => fs.readFileSync(path.join(root, 'apps', a, 'android/app/src/main/res', f)).toString('base64')));
  t.check(all.size === apps.length, `${f}: ${apps.length} apps, ${all.size} pictures`);
}
for (const a of apps) {
  const m = JSON.parse(fs.readFileSync(path.join(root, `manifest-${a}.json`), 'utf8'));
  t.check(m.icons[0].src === 'data:image/svg+xml,' + encodeURIComponent(rounded(a)), `manifest-${a}.json carries the same drawing`);
}
process.exit(t.done() ? 1 : 0);
