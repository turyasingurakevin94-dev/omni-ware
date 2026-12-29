// Every phone (and state panel) of a board as its own PNG. usage: node phones.cjs out_dir Board.dc.html ...
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => { const [out, ...files] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined; const b = await chromium.launch(proxy ? { proxy } : {});
  for (const f of files) { const src = fs.readFileSync(f, 'utf8'); const n = path.basename(f).split('.')[0]; const m = src.match(/"width":(\d+),"height":(\d+)/);
    const p = await (await b.newContext({ viewport: { width: +m[1], height: +m[2] }, ignoreHTTPSErrors: true })).newPage();
    await p.setContent(src.replace('<script src="./support.js"></script>', '').replace(/<script type="text\/x-dc"[\s\S]*?<\/script>/, '').replace(/<\/?helmet>/g, ''), { waitUntil: 'load', timeout: 20000 }).catch(() => {});
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400); let i = 0;
    for (const el of await p.$$('[data-phone]')) await el.screenshot({ path: `${out}/${n}-${++i}.png` });
    await p.screenshot({ path: `${out}/${n}.png`, fullPage: false }); console.log(n, i); }
  await b.close(); })();
