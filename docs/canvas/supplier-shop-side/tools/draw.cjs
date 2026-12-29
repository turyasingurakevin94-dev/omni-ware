/*
 * What the Buyer, Sourcing and Accounts apps need for the new Supplier app, drawn on the apps themselves:
 * each phone is the built app on its sample day (root *.html?demo) with only the new parts put in, using its own
 * classes. Run from the repo root: NODE_PATH=$(npm root -g) node docs/canvas/supplier-shop-side/tools/draw.cjs
 * It writes Buyer/Sourcing/Accounts.dc.html beside tools/ (Main.dc.html is written by main.cjs).
 */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../../../..'), OUT = path.join(__dirname, '..');
const APPS = { ...require('./buyer.cjs'), ...require('./sourcing.cjs'), ...require('./accounts.cjs') };

/** In the page: small helpers the phones use. */
function helpers() {
  const w = window;
  w.$ = (s, r = document) => r.querySelector(s); w.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  w.mk = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstElementChild; };
  w.words = (a, b, r = document.getElementById('app')) => { const t = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n, k = 0; while ((n = t.nextNode())) if (n.data.includes(a)) { n.data = n.data.replace(a, b); k++; } if (!k) throw new Error('no words: ' + a); };
  w.svg = (d, s = 16, k = 2.2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none">${d}</svg>`;
  w.I = { bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>', scale: '<path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>', tag: '<path d="M3 11V4a1 1 0 0 1 1-1h7l10 10-8 8z"/><path d="M7.500 7.500h.01"/>', box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', check: '<path d="M5 12l5 5 9-10"/>', phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>', call: '<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>', minus: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14M12 5v14"/>', wifi: '<path d="M3 3l18 18M5 12a10 10 0 0 1 4-2.500M2 8.500A15 15 0 0 1 7 5.500M12 5a15 15 0 0 1 10 3.500M8.500 15.500a5 5 0 0 1 6 0M12 19h.01"/>' };
  /** How an answer came: from the supplier's own app. */
  w.app = (t, words = 'Their app') => `<span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:#5F6980;white-space:nowrap">${w.svg(w.I.phone, 14)}${words}${t ? ` · <span class="mono">${t}</span>` : ''}</span>`;
  /** What they have of what was asked. */
  w.of = (a, b, c = '#95530C') => `<span role="img" aria-label="${a} of ${b}" style="display:flex;align-items:center;gap:8px;width:100%"><span style="flex:1;height:8px;border-radius:99px;background:#F1EEE8;overflow:hidden"><span style="display:block;height:100%;width:${a / b * 100}%;background:${c};border-radius:99px"></span></span><span class="mono" style="font-size:13px;font-weight:600;white-space:nowrap">${a} of ${b}</span></span>`;
  w.wasNow = (a, b) => `<span class="mono" style="font-size:13px;white-space:nowrap"><s style="color:#5F6980">${a}</s> → <b style="font-weight:600;font-size:15px">${b}</b></span>`;
  w.toastDone = (t, sub) => `<div role="status" class="ow-toast undo inline" style="max-width:100%"><span class="ow-toast-disc" aria-hidden="true">${w.svg(w.I.check, 15, 3)}</span><span class="ow-toast-w">${t}</span>${sub === false ? '' : '<button type="button" class="ow-toast-undo">Undo</button>'}</div>`;
  w.toastErr = (sub) => `<div role="alert" class="ow-toast-error inline"><span class="ow-toast-err-disc" aria-hidden="true">!</span><span class="ow-toast-err-words"><b>Not saved</b><span>${sub}</span></span><button type="button" class="ow-toast-retry">Try again</button></div>`;
  w.press = (b) => { b.style.cssText += ';transform:scale(.97);filter:brightness(1.35)'; };
  w.dead = (b) => { b.style.cssText += ';background:#F1EEE8;color:#6B7480;border:1px solid #E6E3DD;box-shadow:none'; b.disabled = true; };
  w.busy = (b, t = 'Saving') => { b.innerHTML = `<span class="ow-spin" aria-hidden="true"></span>${t}`; b.style.gap = '6px'; b.style.display = 'inline-flex'; b.style.alignItems = 'center'; };
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const label = (t, c) => `<div style="font: 700 11px Figtree, system-ui, sans-serif; letter-spacing: .06em; text-transform: uppercase; color: #5F6980">${esc(t)}${c ? ` · <span style="font-family: 'IBM Plex Mono', monospace; letter-spacing: 0">${esc(c)}</span>` : ''}</div>`;
const phone = (n, p, html) => `<div style="width: 360px; flex: none; display: flex; flex-direction: column; gap: 8px">${label(`${n} · ${p.title}`, p.at)}<div data-phone style="position: relative; width: 360px; height: 780px; border-radius: 32px; border: 1px solid #E6E3DD; overflow: hidden; background: #F7F5F2; transform: translateZ(0)">${html}</div><div style="font: 600 14px/1.4 Figtree, system-ui, sans-serif; color: #1C2233">${esc(p.note)}</div></div>`;

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(f)); }).listen(0);
  const base = `http://127.0.0.1:${srv.address().port}/`, br = await chromium.launch();
  await Promise.all(Object.entries(APPS).map(async ([name, a]) => {
    const css = [...fs.readFileSync(path.join(ROOT, a.page), 'utf8').matchAll(/<style>(.*?)<\/style>/gs)].map((m) => m[1]).join('\n').replace(/100[dsl]?vh/g, '780px').replace(/100vw/g, '360px');
    const shots = await Promise.all(a.phones.map(async (p) => {
      const g = await br.newPage({ viewport: { width: 360, height: 780 } });
      await g.goto(`${base}${a.page}?demo&state=${p.state}`); await g.waitForTimeout(2500);
      for (const t of p.taps || []) { await (t.nav ? g.locator('nav').getByText(t.nav).first() : g.getByRole('button', { name: t }).first()).click({ timeout: 5000 }); await g.waitForTimeout(700); }
      await g.evaluate(helpers);
      try { await g.evaluate(p.draw); } catch (e) { throw new Error(`${name} / ${p.title}: ${e.message}`); }
      const html = await g.evaluate(() => { document.querySelectorAll('.ow-toast-host').forEach((x) => x.remove()); return [...document.body.children].filter((x) => x.id === 'app' || x.matches('[role=dialog],.ow-scrim')).map((x) => x.outerHTML).join(''); });
      const st = p.states ? await g.evaluate(p.states) : null;
      await g.close(); return { html, st };
    }));
    const row = (x) => `<div style="display: flex; gap: 40px; align-items: flex-start">${x}</div>`;
    const phones = row(a.phones.map((p, i) => phone(i + 1, p, shots[i].html)).join(''));
    const sts = a.phones.map((p, i) => shots[i].st && `${label(`${i + 1} · every state of the new row`)}<div style="display: flex; flex-wrap: wrap; gap: 24px 40px; width: ${a.w - 80}px">${shots[i].st.map(([n, h]) => `<div style="width: 328px; display: flex; flex-direction: column; gap: 6px"><span style="font: 600 13px Figtree, system-ui, sans-serif; color: #5F6980">${n}</span>${h}</div>`).join('')}</div>`).filter(Boolean).join('');
    fs.writeFileSync(`${OUT}/${name}.dc.html`, `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${a.title}</title>
<script src="./support.js"></script></head><body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&amp;family=IBM+Plex+Mono:wght@400;500;600&amp;display=swap">
<style>${css}
body{margin:0} [data-phone] .ow-frame{min-height:780px;height:780px;max-width:360px} *{animation:none!important;scrollbar-width:none!important} *::-webkit-scrollbar{display:none} .ow-toast.inline,.ow-toast-error.inline{position:static!important;transform:none!important;margin:0!important;width:auto!important;align-self:flex-start} .ow-toast-error.inline{align-self:stretch}</style>
</helmet>
<div style="width: ${a.w}px; height: ${a.h}px; box-sizing: border-box; padding: 40px; background: #F7F5F2; color: #1C2233; display: flex; flex-direction: column; gap: 24px; overflow: hidden">
<div style="display: flex; flex-direction: column; gap: 4px"><span style="font: 800 28px Figtree, system-ui, sans-serif">${a.title}</span><span style="font: 600 15px Figtree, system-ui, sans-serif; color: #5F6980">${a.sub}</span></div>
${phones}${sts}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${a.w},"height":${a.h}}}'>
class Component extends DCLogic { renderVals() { return {}; } }
</script></body></html>
`);
    console.log(name, 'ok');
  }));
  await br.close(); srv.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
