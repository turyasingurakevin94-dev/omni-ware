/* The yard is shown a line taken off only when it came off after packing began (LINEUP St-22). */
const assert = require('assert'), os = require('os'), path = require('path');
const out = path.join(os.tmpdir(), 'ow-store-rows.cjs');
require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../src/core/store/supabase/rows.ts')], bundle: true, platform: 'node', outfile: out });
const { droppedHere } = require(out);
const log = [{ status: 'draft', at: 100 }, { status: 'awaiting_goods', at: 200 }, { status: 'preparing', at: 300 }];
const names = (p) => droppedHere(p).map((d) => d.productName).join();
assert.strictEqual(names({ stageLog: log, droppedLines: [{ productName: 'hose', droppedAt: 150 }, { productName: 'glue', droppedAt: 350 }] }), 'glue');
assert.strictEqual(names({ stageLog: log.slice(0, 2), droppedLines: [{ productName: 'hose', droppedAt: 150 }] }), '');
assert.strictEqual(names({ stageLog: log, droppedLines: [{ productName: 'old, no time' }] }), 'old, no time');
assert.strictEqual(names({}), '');
console.log('store-dropped-here: ok');
