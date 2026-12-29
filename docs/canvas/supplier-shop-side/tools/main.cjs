/* The first board: who hears what, and the one tap that answers it. Also canvas.json: where each board sits. */
const fs = require('fs'), path = require('path');
const F = 'Figtree, system-ui, sans-serif', M = "'IBM Plex Mono', monospace";
const tone = { a: ['#FDEEE1', '#7A4A02'], b: ['#FBE5E2', '#8E2A22'], g: ['#E4F4EA', '#0F6B43'], n: ['#F1EEE8', '#1C2233'] };
const chip = (t, k = 'n') => `<span style="display: inline-flex; align-items: center; height: 34px; padding: 0 14px; border-radius: 99px; background: ${tone[k][0]}; color: ${tone[k][1]}; font: 700 15px ${F}; white-space: nowrap">${t}</span>`;
const btn = (t, soft) => `<span style="display: inline-flex; align-items: center; height: 40px; padding: 0 18px; border-radius: 99px; background: ${soft ? '#F1EEE8' : '#16203C'}; color: ${soft ? '#1C2233' : '#fff'}; font: 700 15px ${F}; white-space: nowrap">${t}</span>`;
const none = `<span style="font: 600 15px ${F}; color: #5F6980">Nothing to tap</span>`;
const PEOPLE = { DO: ['Denis', '#E8EBF0', '#3D4A5C'], ML: ['Moses', '#E8EBF0', '#3D4A5C'], EA: ['Esther', '#FDEEE1', '#7A4A02'] };
const face = (i) => `<span style="display: inline-flex; align-items: center; gap: 10px; font: 700 16px ${F}"><span style="width: 40px; height: 40px; border-radius: 99px; background: ${PEOPLE[i][1]}; color: ${PEOPLE[i][2]}; display: flex; align-items: center; justify-content: center; font: 700 14px ${F}">${i}</span>${PEOPLE[i][0]}</span>`;
const go = '<svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="#8A92A3" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 7h22M18 2l6 5-6 5"/></svg>';
const rows = [
  [chip('Short · 40 of 60', 'a'), 'DO', btn('Find 20'), 'The 40 count at once'],
  [chip('24,000 → 27,000', 'a'), 'DO', btn('Take it'), 'Ruth decides if it passes our price, as now'],
  [chip('Ready · 56 of 60', 'g'), 'DO', none, 'He sees it on the stop'],
  [chip('Prices · all same', 'g'), 'ML', none, 'Counts to today’s 6'],
  [chip('41,000 → 43,000', 'a'), 'ML', btn('Save') + btn('Keep old', 1), '“Price saved” or “Old price kept”'],
  [chip('Offers an item'), 'ML', btn('List') + btn('No', 1), '“Listed” or “Not listed”'],
  [chip('Pick-up not right', 'b'), 'DO', btn('Correct') + btn('Leave it', 1), '“Corrected” or “Kept as it was”'],
  [chip('Bill not right', 'b'), 'EA', btn('Correct') + btn('Leave it', 1), '“Corrected” or “Kept as it was”'],
];
const G = 'display: grid; grid-template-columns: 200px 40px 130px 40px 230px 1fr; align-items: center; gap: 12px';
const w = 1160, h = 830;
fs.writeFileSync(path.join(__dirname, '..', 'Main.dc.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Who hears what</title>
<script src="./support.js"></script></head><body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&amp;family=IBM+Plex+Mono:wght@500;600&amp;display=swap">
<style>body{margin:0} svg{flex:none}</style>
</helmet>
<div style="width: ${w}px; height: ${h}px; box-sizing: border-box; padding: 40px; background: #F7F5F2; color: #1C2233; display: flex; flex-direction: column; gap: 20px; overflow: hidden">
<span style="font: 800 28px ${F}">The supplier says, the shop answers</span>
<div style="background: #fff; border: 1px solid #E6E3DD; border-radius: 20px; padding: 6px 20px">
<div style="${G}; height: 44px; font: 600 14px ${F}; color: #5F6980"><span>Supplier says</span><span></span><span>Goes to</span><span></span><span>They tap</span><span>Then</span></div>
${rows.map((r) => `<div style="${G}; height: 76px; border-top: 1px solid #E6E3DD"><span>${r[0]}</span>${go}${face(r[1])}${go}<span style="display: flex; gap: 8px">${r[2]}</span><span style="font: 600 15px/1.35 ${F}">${r[3]}</span></div>`).join('')}
</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":${w},"height":${h}}}'>
class Component extends DCLogic { renderVals() { return {}; } }
</script></body></html>
`);
const size = { Main: [w, h, 'Who hears what'], Buyer: [2480, 1290, 'Buyer · Denis'], Sourcing: [1680, 1340, 'Sourcing · Moses'], Accounts: [1680, 1340, 'Accounts · Esther'] };
const at = { Main: [0, 0], Buyer: [w + 80, 0], Sourcing: [0, 1700], Accounts: [1760, 1700] }, boards = {};
for (const k in size) boards[`${k}.dc.html`] = { x: at[k][0], y: at[k][1], w: size[k][0], h: size[k][1], title: size[k][2] };
fs.writeFileSync(path.join(__dirname, '..', 'canvas.json'), JSON.stringify({ v: 3, createdOnFiles: { v: 1, at: '2026-12-29T06:00:00Z' }, title: 'Supplier answers in the shop apps', launch: { view: 'canvas' }, pages: [], boards, order: Object.keys(boards), notes: {}, designSystems: [] }, null, 1));
