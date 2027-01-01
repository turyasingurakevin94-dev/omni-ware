'use strict';
/* Every phone app's own icon, drawn here once (Kevin, 1 Jan 2027: one family, look 3 "Paper" on the canvas
 * https://claude.ai/artifact/CWLEsCGGTtuxKGmRhtV4gF). The rule is the apps' own: warm paper, one navy object, and
 * exactly one red part. A new app's icon keeps to it.
 *   NODE_PATH=$(npm root -g) node tools/app-icons.cjs         writes the phone icons, the status-bar marks, the manifests
 *   NODE_PATH=$(npm root -g) node tools/app-icons.cjs --sheet  only docs/app-icons.png, all nine side by side
 * Needs Playwright (only to turn the drawings into pictures). Drawn on 192 x 192; keep shapes inside 30..164. */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

// Each drawing takes the tones it is drawn in: hi/mid the lighter navies, line the soft detail, deep and glass the paper showing through.
const P=(d,f,x='')=>`<path d="${d}" fill="${f}" ${x}/>`, R=(x,y,w,h,r,f,e='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${e}/>`, C=(x,y,r,f,e='')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${e}/>`, L=(d,s,w,e='')=>`<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${e}/>`;
const RJ=(f,w)=>`stroke="${f}" stroke-width="${w}" stroke-linejoin="round"`;
const B = 'url(#b)', B2 = 'url(#b2)', RED = 'url(#r)', REDLINE = '#8F1F1A';
const ICONS = {
 sales:(t)=>L('M70 74 C52 56 50 38 66 34 C80 31 86 44 80 58',RED,8)+`<g transform="rotate(-6 100 100)">`+P('M58 62 L101 58 Q106 58 110 62 L150 102 Q156 108 150 114 L113 151 Q107 157 101 151 L61 111 Q57 107 57 102 Z',B,RJ(B,6))+C(77,79,9,t.deep)+L('M93 116 L117 92',t.line,8)+L('M108 130 L131 107',t.line,8)+`</g>`+L('M80 58 C78 64 75 69 71 74',RED,8),
 buyer:(t)=>`<g transform="rotate(14 112 66)">`+R(96,38,34,50,7,RED)+R(96,50,34,7,0,REDLINE,'opacity=".45"')+`</g>`+R(62,48,30,42,8,t.mid)+R(68,56,18,5,2.5,t.line)+R(38,82,116,20,10,B)+P('M50 108 L142 108 L133 146 Q131 153 124 153 L68 153 Q61 153 59 146 Z',B2,RJ(B2,4))+['M76 120 L79 140','M96 120 L96 140','M116 120 L113 140'].map(d=>L(d,t.line,8)).join(''),
 sourcing:(t)=>L('M118 118 L147 147',t.mid,22)+L('M126 126 L147 147',B,22)+C(86,86,46,B)+C(86,86,33,t.glass)+P('M86 66 L103 75 L103 95 L86 104 L69 95 L69 75 Z',RED,RJ(RED,5))+L('M70 76 L86 85 L102 76 M86 85 L86 103',REDLINE,4,'opacity=".55"')+L('M60 79 A28 28 0 0 1 73 62','#FFFFFF',6,'opacity=".75"'),
 store:(t)=>P('M96 40 L148 66 L96 92 L44 66 Z',t.hi,RJ(t.hi,6))+P('M43 74 L92 99 L92 155 L46 131 Q43 129 43 126 Z',B,RJ(B,5))+P('M149 74 L100 99 L100 155 L146 131 Q149 129 149 126 Z',B2,RJ(B2,5))+P('M64 55 L77 49 L129 75 L129 104 L122 99 L115 110 L115 82 Z',RED,RJ(RED,2)),
 accounts:(t)=>`<g transform="rotate(-7 96 96)">`+R(46,46,112,62,11,t.mid)+R(40,58,116,64,12,t.hi)+R(34,72,124,70,13,B)+R(44,82,104,50,8,'none',`stroke="${t.line}" stroke-width="5"`)+C(64,107,7,t.line)+C(128,107,7,t.line)+R(82,44,28,99,4,RED)+R(82,70,28,5,0,REDLINE,'opacity=".4"')+`</g>`,
 manager:(t)=>R(46,44,100,114,17,B)+R(70,32,52,30,11,t.mid)+R(84,40,24,7,3.5,t.deep,'opacity=".55"')+L('M66 82 L92 82',t.line,8)+L('M70 117 L90 136 L128 91',RED,17),
 owner:(t)=>P('M42 70 L70 95 L96 50 L122 95 L150 70 L139 126 L53 126 Z',B,RJ(B,9))+C(42,64,10,B)+C(96,44,11,B)+C(150,64,10,B)+R(50,136,92,18,9,B2)+P('M96 84 L110 101 L96 118 L82 101 Z',RED,RJ(RED,5)),
 agent:(t)=>`<ellipse cx="96" cy="153" rx="30" ry="8" fill="${t.mid}" opacity=".55"/>`+P('M96 152 C70 122 48 106 48 80 A48 48 0 0 1 144 80 C144 106 122 122 96 152 Z',B,RJ(B,5))+C(96,80,35,t.glass)+C(96,69,13,RED)+P('M72 99 A24 19 0 0 1 120 99 Q109 112 96 112 Q83 112 72 99 Z',RED),
 supplier:(t)=>R(30,58,80,70,11,B)+P('M116 76 L139 76 Q144 76 147 80 L161 99 Q163 102 163 106 L163 122 Q163 128 157 128 L116 128 Z',RED)+P('M126 86 L138 86 L149 102 L126 102 Z',t.glass,RJ(t.glass,3))+L('M46 78 L82 78',t.line,8)+L('M46 95 L68 95',t.line,8)+[62,136].map(x=>C(x,130,19,t.ring)+C(x,130,13.5,t.hi)+C(x,130,5,t.deep)).join(''),
};

const PAPER = { hi: '#4A5D90', mid: '#8795B8', line: '#7386B4', deep: '#F7F5F2', glass: '#F7F5F2', ring: '#F3F0EA' };
const DEFS = `<defs><linearGradient id="b" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#31426F"/><stop offset="1" stop-color="#16203C"/></linearGradient><linearGradient id="b2" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#243052"/><stop offset="1" stop-color="#101830"/></linearGradient><linearGradient id="r" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#EE5A48"/><stop offset="1" stop-color="#BF2F26"/></linearGradient><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#EBE6DC"/></linearGradient><filter id="s" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#060B1C" flood-opacity=".42"/></filter></defs>`;
const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192">${inner}</svg>`;
const art = (n) => `<g filter="url(#s)">${ICONS[n](PAPER)}</g>`;
const fore = (n) => svg(DEFS + art(n));
const ground = () => svg(DEFS + '<rect width="192" height="192" fill="url(#p)"/>');
const square = (n) => svg(DEFS + '<rect width="192" height="192" fill="url(#p)"/>' + art(n));
const rounded = (n) => svg(DEFS + '<rect width="192" height="192" rx="42" fill="url(#p)"/>' + art(n));
const round = (n) => svg(DEFS + '<circle cx="96" cy="96" r="96" fill="url(#p)"/>' + art(n));
// The status bar keeps only the shape: everything white, the details cut out, and the red part cut out where it lies on the object.
const RED_CUT = ['store', 'accounts', 'manager', 'owner'];
const mark = (n) => {
  const cut = { hi: '#fff', mid: '#fff', line: '#000', deep: '#000', glass: '#000', ring: '#000' };
  const on = ICONS[n](cut).split(B).join('#fff').split(B2).join('#fff').split(RED).join(RED_CUT.includes(n) ? '#000' : '#fff').split(REDLINE).join('none');
  return svg(`<mask id="m"><g transform="translate(96 96) scale(1.3) translate(-96 -96)">${on}</g></mask><rect width="192" height="192" fill="#fff" mask="url(#m)"/>`);
};
// Many on one page (the sheet): each keeps its own names.
let many = 0;
const own = (s) => { many += 1; return s.replace(/id="(\w+)"/g, `id="$1${many}"`).replace(/url\(#(\w+)\)/g, `url(#$1${many})`); };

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
  const cells = Object.keys(ICONS).map((n) => `<div><div class=i>${own(round(n))}</div><div class=i>${own(rounded(n))}</div><div class=s>${own(rounded(n))}</div><div class=k>${own(mark(n))}</div><b>${n[0].toUpperCase() + n.slice(1)}</b></div>`).join('');
  await shot(`<style>body{background:#C4CCD8;font:600 17px system-ui}main{display:grid;grid-template-columns:repeat(9,1fr);padding:24px}main>div{display:grid;justify-items:center;gap:14px}.i{width:96px}.s{width:36px}.k{width:24px;background:#222;padding:5px;border-radius:6px}</style><main>${cells}</main>`, 1100, 410, path.join(ROOT, 'docs/app-icons.png'));
  if (!process.argv.includes('--sheet')) {
    const sizes = { ldpi: 0.75, mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
    for (const name of Object.keys(ICONS)) {
      const app = path.join(ROOT, 'apps', name); const res = path.join(app, 'android/app/src/main/res');
      for (const [d, k] of Object.entries(sizes)) {
        const m = path.join(res, `mipmap-${d}`); const n = 48 * k;
        await shot(rounded(name), n, n, `${m}/ic_launcher.png`); await shot(round(name), n, n, `${m}/ic_launcher_round.png`);
        await shot(ground(), n, n, `${m}/ic_launcher_background.png`);
        // drawn at twice the size: Android scales it up to 72 of the icon's 108
        await shot(fore(name), n * 2, n * 2, `${m}/ic_launcher_foreground.png`);
        await shot(mark(name), 24 * k, 24 * k, path.join(res, `drawable-${d}`, 'ic_stat_ow.png'));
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
      await shot(square(name), 1024, 1024, path.join(app, 'assets/icon-only.png'));
      await shot(ground(), 1024, 1024, path.join(app, 'assets/icon-background.png'));
      await shot(fore(name), 1024, 1024, path.join(app, 'assets/icon-foreground.png'));
      const ios = path.join(app, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
      if (fs.existsSync(ios)) fs.copyFileSync(path.join(app, 'assets/icon-only.png'), ios);
      const mf = path.join(ROOT, `manifest-${name}.json`); const j = JSON.parse(fs.readFileSync(mf, 'utf8'));
      for (const ic of j.icons) ic.src = 'data:image/svg+xml,' + encodeURIComponent(ic.purpose === 'maskable' ? square(name) : rounded(name));
      fs.writeFileSync(mf, JSON.stringify(j, null, 2) + '\n');
    }
  }
  await b.close();
})();
