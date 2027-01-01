/* The Sales receipt on an 80 mm roll (src/apps/sales/shell/print80.ts): what it says, and that it fits. */
const assert = require('assert'), os = require('os'), path = require('path');
const out = path.join(os.tmpdir(), 'ow-print80.cjs');
global.window = {}; global.location = { search: '', pathname: '/sales.html' };
const stub = { name: 'stub', setup(b) { b.onLoad({ filter: /\.css$/ }, () => ({ contents: '' })); b.onLoad({ filter: /shell\/native\.ts$/ }, () => ({ contents: 'export const inPhoneApp = () => null;' })); } };
require('esbuild').build({ entryPoints: [path.join(__dirname, '../src/apps/sales/shell/print80.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: out, plugins: [stub], jsx: 'automatic', jsxImportSource: 'preact' }).then(() => {
  const P = require(out);
  const slip = { shop: 'Telagon', word: 'Order', no: '#0732', day: '1 Jan 2027', at: '17:15', forName: 'Walk-in', total: '732,090', foot: 'Taken by Akello',
    lines: [{ key: 1, qty: '41', unit: 'Dozen', name: 'Elephant <Jin> Li', rate: '17,490', amount: '717,090', note: '2 cartons + 1 dozen' }, { key: 2, qty: '1', unit: 'pc', name: 'Not found thing', rate: '5', amount: '5', gone: true }],
    extras: [['Delivery', '15,000']], rows: [['Paid so far', '0'], ['Owes on it', '732,090', true]], pill: { text: 'Not paid yet', tone: 'warn' } };
  const set = { shopAddress: 'Lineup Road', shopPhone: '0700 000 001', paper: { name: 'Telagon Hardware Ltd', tin: '100', footer: 'Thank you\nGoods once sold are not returned' } };
  const html = P.html80(P.rows80(slip, set)), words = html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
  for (const w of ['Telagon Hardware Ltd', 'Lineup Road', 'Tel 0700 000 001', 'TIN 100', 'ORDER|#0732', '2 cartons + 1 dozen', '41 Dozen × 17,490|717,090', 'Delivery|15,000', 'TOTAL|732,090', 'Owes on it|732,090', 'NOT PAID YET', 'Thank you|Goods once sold']) assert.ok(words.includes(w), `says "${w}": ${words}`);
  assert.ok(!words.includes('Not found thing'), 'a line not found is not on the paper');
  assert.ok(html.includes('&lt;Jin&gt;') && !html.includes('<Jin>'), 'a name cannot put markup on the page');
  const bare = P.html80(P.rows80({ ...slip, extras: [] }, { shopAddress: '', shopPhone: '' }));
  assert.ok(/Telagon/.test(bare) && !/Tel |TIN/.test(bare), 'what the shop has not filled in costs no line');
  assert.ok(P.rows80({ ...slip, forName: 'A Very Long Building Company Name Ltd' }, set).some((r) => r.k === 'name' && /^For A Very Long/.test(r.t)), 'a long customer name has its own line');
  assert.ok(P.pageMm(100) === 81 && P.pageMm(960) === 255, 'the page is the receipt\'s length, never wider than long');
  console.log('sales-print80: ok');
}).catch((e) => { console.error(e); process.exit(1); });
