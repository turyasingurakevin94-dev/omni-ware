/* The pages drawn behind a short sheet exist, and are never one that leaves by itself or writes as it opens (shell/App.tsx). */
const assert = require('assert'), fs = require('fs'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '../src/apps/sales', f), 'utf8');
const app = read('shell/App.tsx'), ids = (n) => app.match(new RegExp(`const ${n} = new Set\\(\\[(.*?)\\]\\)`))[1].match(/[a-z/-]+/g);
const all = ['today', 'sell', 'customers', 'orders', 'chats', 'counter'].map((t) => read(`${t}/index.tsx`)).join('\n');
for (const id of [...ids('HUG'), ...ids('UNDER')]) assert.ok(all.includes(`'${id}': {`), `${id} is a screen`);
for (const id of ids('UNDER')) assert.ok(!/^(sell|counter)|placed|paid|receipt|pay/.test(id), `${id} is a list or a record`);
console.log('sales-hug: ok');
