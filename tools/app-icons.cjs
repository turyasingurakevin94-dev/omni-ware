'use strict';
/* Every phone app's own icon, drawn here once (Kevin, 1 Jan 2027: each app's icon is its own).
 * One ground colour and one shape per app: the thing that role handles. `w` is white, `s` the soft second tone,
 * `g` the ground showing through.
 *   NODE_PATH=$(npm root -g) node tools/app-icons.cjs         writes the phone icons, the status-bar marks, the manifests
 *   NODE_PATH=$(npm root -g) node tools/app-icons.cjs --sheet  only docs/app-icons.png, all nine side by side
 * Needs Playwright (only to turn the drawings into pictures). Drawn on 192 x 192; keep shapes inside 40..152. */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

const line = (d, c, n) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round"/>`;
const fill = (d, c) => `<path d="${d}" fill="${c}" stroke="${c}" stroke-width="6" stroke-linejoin="round"/>`;
const rect = (x, y, w, h, r, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;

const ICONS = {
  // the price tag: selling
  sales: { bg: '#B23A26', soft: '#F3B9A9', draw: (w, s, g) => fill('M49 52 L97 49 L145 97 Q149 101 145 105 L105 145 Q101 149 97 145 L49 97 Z', w) + dot(74, 74, 9.5, g) + line('M91 107 L107 91', s, 10) + line('M104 120 L120 104', s, 10) },
  // the basket: buying
  buyer: { bg: '#C96A0A', soft: '#FBD3A0', draw: (w, s, g) => line('M66 86 L84 50', w, 11) + line('M126 86 L108 50', w, 11) + rect(40, 78, 112, 20, 9, w) + fill('M52 103 L140 103 L130 142 L62 142 Z', w) + line('M80 114 L82 132', g, 8) + line('M96 114 L96 132', g, 8) + line('M112 114 L110 132', g, 8) },
  // the magnifier: finding
  sourcing: { bg: '#0B7A83', soft: '#A5DEE2', draw: (w, s) => line('M113 113 L143 143', w, 19) + `<circle cx="86" cy="86" r="36" fill="none" stroke="${w}" stroke-width="14"/>` + line('M69 86 A17 17 0 0 1 86 69', s, 9) },
  // the carton: packing
  store: { bg: '#2460B5', soft: '#B5D0F5', draw: (w, s, g) => fill('M96 44 L143 68 L96 92 L49 68 Z', s) + fill('M47 80 L90 102 L90 148 L47 125 Z', w) + fill('M145 80 L102 102 L102 148 L145 125 Z', w) + line('M116 120 L131 112', g, 8) },
  // banknotes: the money
  accounts: { bg: '#1D7A48', soft: '#A9DFC0', draw: (w, s, g) => rect(56, 54, 96, 58, 11, s) + `<rect x="36" y="70" width="108" height="68" rx="13" fill="${w}" stroke="${g}" stroke-width="7"/>` + dot(90, 104, 15, g) + dot(57, 104, 5, g) + dot(123, 104, 5, g) },
  // the ticked clipboard: deciding
  manager: { bg: '#6A3FA8', soft: '#D6C2F2', draw: (w, s, g) => rect(50, 52, 92, 98, 14, w) + `<rect x="73" y="38" width="46" height="26" rx="9" fill="${s}" stroke="${g}" stroke-width="6"/>` + line('M74 107 L90 123 L119 90', g, 12) },
  // the crown
  owner: { bg: '#16203C', soft: '#F2C14E', draw: (w, s) => fill('M47 72 L72 94 L96 56 L120 94 L145 72 L135 122 L57 122 Z', s) + rect(54, 131, 84, 14, 7, s) + dot(47, 66, 8, s) + dot(96, 50, 8, s) + dot(145, 66, 8, s) },
  // a person on the map: out in the field
  agent: { bg: '#B02A68', soft: '#F5B8D2', draw: (w, s, g) => fill('M96 150 C72 122 54 106 54 82 A42 42 0 0 1 138 82 C138 106 120 122 96 150 Z', w) + dot(96, 70, 13, g) + `<path d="M73 104 A23 18 0 0 1 119 104 Z" fill="${g}" stroke="${g}" stroke-width="5" stroke-linejoin="round"/>` },
  // the truck: bringing goods
  supplier: { bg: '#6B4630', soft: '#E8CBB4', draw: (w, s, g) => rect(33, 62, 74, 62, 9, w) + fill('M116 81 L137 81 L156 102 L156 121 L116 121 Z', s) + `<circle cx="62" cy="127" r="14" fill="${w}" stroke="${g}" stroke-width="7"/><circle cx="131" cy="127" r="14" fill="${w}" stroke="${g}" stroke-width="7"/>` },
};

const svg = (inner, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"${extra}>${inner}</svg>`;
const art = (i) => i.draw('#FFFFFF', i.soft, i.bg);
const square = (i) => svg(`<rect width="192" height="192" fill="${i.bg}"/>` + art(i));
const rounded = (i) => svg(`<rect width="192" height="192" rx="42" fill="${i.bg}"/>` + art(i));
const round = (i) => svg(`<circle cx="96" cy="96" r="96" fill="${i.bg}"/>` + art(i));
// The status bar keeps only the shape, drawn larger to fill its small square, so the ground is cut out of it.
const mark = (i) => { const on = i.draw('#fff', '#fff', '#000'); return svg(`<mask id="m"><g transform="translate(96 96) scale(1.45) translate(-96 -96)">${on}</g></mask><rect width="192" height="192" fill="#fff" mask="url(#m)"/>`, ''); };

module.exports = { ICONS, square, rounded };
if (require.main !== module) return;

(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage();
  const shot = async (html, w, h, file) => {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<style>*{margin:0}body{background:transparent}svg{display:block;width:100%}</style>${html}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: true });
  };
  const cells = Object.entries(ICONS).map(([n, i]) => `<div><div class=i>${round(i)}</div><div class=i>${rounded(i)}</div><div class=s>${rounded(i)}</div><div class=k>${mark(i).replace(/"m"|#m/g, (x) => x.replace('m', 'm' + n))}</div><b>${n[0].toUpperCase() + n.slice(1)}</b></div>`).join('');
  await shot(`<style>body{background:#fff;font:600 17px system-ui}main{display:grid;grid-template-columns:repeat(9,1fr);padding:24px}main>div{display:grid;justify-items:center;gap:14px}.i{width:96px}.s{width:36px}.k{width:24px;background:#222;padding:5px;border-radius:6px}</style><main>${cells}</main>`, 1100, 410, path.join(ROOT, 'docs/app-icons.png'));
  if (!process.argv.includes('--sheet')) {
    const sizes = { ldpi: 0.75, mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
    for (const [name, i] of Object.entries(ICONS)) {
      const app = path.join(ROOT, 'apps', name); const res = path.join(app, 'android/app/src/main/res');
      const ground = svg(`<rect width="192" height="192" fill="${i.bg}"/>`); const fore = svg(art(i));
      for (const [d, k] of Object.entries(sizes)) {
        const m = path.join(res, `mipmap-${d}`); const n = 48 * k;
        await shot(rounded(i), n, n, `${m}/ic_launcher.png`); await shot(round(i), n, n, `${m}/ic_launcher_round.png`);
        await shot(ground, n, n, `${m}/ic_launcher_background.png`);
        // drawn at twice the size: Android scales it up to 72 of the icon's 108
        await shot(fore, n * 2, n * 2, `${m}/ic_launcher_foreground.png`);
        await shot(mark(i), 24 * k, 24 * k, path.join(res, `drawable-${d}`, 'ic_stat_ow.png'));
      }
      fs.rmSync(path.join(res, 'drawable/ic_stat_ow.xml'), { force: true });
      // The ground fills the whole icon, so no edge shows when a phone nudges the layers.
      for (const x of ['ic_launcher', 'ic_launcher_round']) fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26', `${x}.xml`), `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground>
        <inset android:drawable="@mipmap/ic_launcher_foreground" android:inset="16.7%" />
    </foreground>
</adaptive-icon>
`);
      await shot(square(i), 1024, 1024, path.join(app, 'assets/icon-only.png'));
      await shot(ground, 1024, 1024, path.join(app, 'assets/icon-background.png'));
      await shot(fore, 1024, 1024, path.join(app, 'assets/icon-foreground.png'));
      const ios = path.join(app, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
      if (fs.existsSync(ios)) fs.copyFileSync(path.join(app, 'assets/icon-only.png'), ios);
      const mf = path.join(ROOT, `manifest-${name}.json`); const j = JSON.parse(fs.readFileSync(mf, 'utf8'));
      for (const ic of j.icons) ic.src = 'data:image/svg+xml,' + encodeURIComponent(ic.purpose === 'maskable' ? square(i) : rounded(i));
      fs.writeFileSync(mf, JSON.stringify(j, null, 2) + '\n');
    }
  }
  await b.close();
})();
