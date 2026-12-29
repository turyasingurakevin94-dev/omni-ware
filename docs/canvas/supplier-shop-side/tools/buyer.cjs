/* The Buyer's phones: Denis asks in their app, sees Short and New price, Ready at the stop, and answers Not right. */
const NEEDS = () => {
  const old = $('.ow-b-today-row.nf'), pill = (t) => `<button type="button" class="ow-b-today-pill">${t}</button>`;
  const tile = (d, bg, c) => `<span aria-hidden="true" class="ow-itile" style="width:38px;height:38px;background:${bg};color:${c}">${svg(d, 20, 2)}</span>`;
  window.jobRow = (lead, name, l2, l3, btn) => mk(`<div class="ow-b-today-row" style="align-items:center">${lead}<div class="ow-b-today-row-t" style="gap:5px"><span class="ow-b-today-row-name">${name}</span>${l2}${l3}</div>${btn}</div>`);
  window.short = () => jobRow(tile(I.scale, '#FDEEE1', '#95530C'), 'Iron sheet G28', of(40, 60), app('09:17', 'Namanve'), pill('Find 20'));
  window.dearer = () => jobRow(tile(I.tag, '#FDEEE1', '#95530C'), 'Ridge cap 3 m', wasNow('24,000', '27,000'), app('09:17', 'Namanve'), pill('Take it'));
  window.notRight = () => jobRow(tile(I.scale, '#FBE5E2', '#8E2A22'), 'Namanve Sheets', '<span style="font-size:13px;font-weight:600;color:#1C2233">Not right: how many?</span><span class="mono" style="font-size:12px;color:#5F6980">You took 56 · G28</span>', app('14:10'), `<span style="display:flex;flex-direction:column;gap:6px">${pill('Correct')}<button type="button" class="ow-b-today-pill" style="background:#F1EEE8;color:#1C2233">Leave it</button></span>`);
  return old;
};
const N = NEEDS.toString();
exports.Buyer = {
  page: 'buyer.html', title: 'Buyer · Denis', w: 2480, h: 1290, sub: 'Six moments on screens he already has. No new page.',
  phones: [
    { title: 'Ask', at: '09:05', state: 'morning', note: 'The same Ask button. It goes to their app when they have it, else WhatsApp.', draw: () => {
      $$('.ow-b-today-row').slice(0, 1).forEach((r) => { $('.ow-b-today-row-t', r).insertAdjacentHTML('beforeend', app('', 'In the app')); });
    } },
    { title: 'Their answers', at: '09:20', state: 'midday', note: 'The 40 they have count at once. Denis only finds the other 20, or takes a new price.', draw: `(() => { const old = (${N})();
      old.before(short(), dearer()); words('1 job', '3 jobs'); words('3,500,000', '2,740,000'); words('2,280,000', '1,520,000'); words('Ridge cap 3 m · Ruth decides', 'Ridge cap 3 m · New price'); })()`,
    states: () => { const c = (f) => { const r = short(); f && f($('button', r)); return r.outerHTML; };
      const wait = short(); $('button', wait).remove(); wait.lastElementChild.insertAdjacentHTML('beforeend', '<span style="font-size:12px;font-weight:600;color:#7A4A02">Waiting to send</span>');
      return [['Default', c()], ['Pressed', c(press)], ['Sending', c((b) => busy(b))], ['Disabled, another is sending', c(dead)], ['Done', toastDone('20 from Katwe')], ['Not saved', toastErr('Namanve changed it. Look again')], ['No signal, kept on the phone', wait.outerHTML], ['Empty', '<div class="ow-b-today-row" style="align-items:center;gap:12px"><span class="ow-itile" style="width:38px;height:38px;background:#E4F4EA;color:#0F6B43">' + svg(I.check, 20, 2.6) + '</span><span class="ow-b-today-row-name">Nothing waits</span></div>']]; } },
    { title: 'Find 20', at: '09:21', state: 'midday', taps: [/not found for order/], note: 'Today’s Not found page, opened for the 20 that are short.', draw: () => {
      const d = $('[role=dialog]'); words('Y12 rebar 12 m', 'Iron sheet G28', d); words('30 pcs × 42,000 · Kiseka Steel', '20 more of 60', d); words('Not found', 'Short', $('.ow-b-orders-word', d)); words('09:35', '09:17', d); words('#0553', '#0550', d);
      const w = $('.ow-b-orders-word', d); w.style.background = '#FDEEE1'; w.style.color = '#7A4A02'; const x = $('.x', d); x.style.background = '#FDEEE1'; x.style.color = '#95530C'; x.innerHTML = svg(I.scale, 22, 2);
      $('.ow-b-orders-from', d).parentElement.insertAdjacentHTML('afterend', `<div style="background:#fff;border:1px solid #E6E3DD;border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:6px"><span style="display:flex;justify-content:space-between;font-size:14px;font-weight:700">Namanve has${app('09:17')}</span>${of(40, 60, '#0F6B43')}</div>`);
      words('41,000', '39,000', $('.p', d)); words('on the list · 34 days', 'on the list · 12 days', d); words('Switch', 'Buy 20', d); const k = $('.k', d); words('41,000', '39,000', k); words('52,500', '47,500', k); $('.pic .bar span', d).style.width = '82%'; words('Slide to remove', 'Slide to remove 20', d);
    } },
    { title: 'Replies', at: '11:15', state: 'midday', taps: [/^Asked/, /^Answered/], note: 'What each supplier said, line by line. “Not found” on a reply becomes “Out”.', draw: () => {
      const b = $$('.ow-b-replies-pill.soft').pop(); b.textContent = 'Out'; window.ANS = $('.ow-b-replies-body').innerHTML;
      const list = $('.ow-b-replies-seesall'); const card = (n, t, rows) => `<div style="background:#fff;border:1px solid #E6E3DD;border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:9px"><span style="display:flex;justify-content:space-between;align-items:center;font-size:15px;font-weight:700">${n}${app(t)}</span>${rows}</div>`;
      const r = (n, w, c, bg) => `<span style="display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px;font-weight:600">${n}<span style="background:${bg};color:${c};border-radius:99px;padding:4px 10px;font-size:13px;font-weight:700;white-space:nowrap">${w}</span></span>`;
      $$('.ow-b-replies-body > *').slice(2).forEach((x) => x.remove());
      $('.ow-b-replies-body').insertAdjacentHTML('beforeend', `<div class="ow-sec"><h2>Answered</h2><span class="mono ow-sec-count">4</span></div>` + card('Namanve Sheets', '09:17', r('Iron sheet G28', 'Short · 40 of 60', '#7A4A02', '#FDEEE1') + r('Ridge cap 3 m', '24,000 → 27,000', '#7A4A02', '#FDEEE1')) + card('Kiseka Steel', '09:35', r('Y12 rebar 12 m', 'Out', '#8E2A22', '#FBE5E2')) + `<div style="background:#fff;border:1px solid #E6E3DD;border-radius:16px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;font-size:15px;font-weight:700">Nakawa · Owino<span style="background:#E4F4EA;color:#0F6B43;border-radius:99px;padding:4px 10px;font-size:13px">Yes · same</span></div>`);
    } },
    { title: 'Ready', at: '12:05', state: 'trip', taps: [/^On the trip/], note: 'He sees what is ready before he drives there. Full bar is green, short is amber.', draw: () => {
      $('.ow-b-trip-hero').style.marginTop = '-150px'; const rows = $$('.ow-b-on-row'), ns = rows[1]; $('.ow-b-on-t', ns).insertAdjacentHTML('beforeend', `<span style="display:flex;align-items:center;gap:8px;margin-top:5px;font-family:Figtree,system-ui,sans-serif;font-size:13px;font-weight:700;color:#7A4A02">Ready${of(56, 60)}</span>`);
      $('.ow-b-on-lrow').insertAdjacentHTML('afterend', `<span style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:13px;font-weight:700;color:#0F6B43">Ready${of(20, 20, '#0F6B43')}</span>`);
    } },
    { title: 'Not right', at: '14:10', state: 'in', note: 'Correct opens the count he typed. The supplier then sees Corrected, or Kept as it was.', draw: `(() => { const old = (${N})();
      const h = $$('.ow-b-today-sec').find((x) => /Needs you/.test(x.textContent)); if (h) { h.after(notRight()); h.lastElementChild.textContent = '2 jobs'; } else $('.ow-b-today-tiles').after(mk('<div class="ow-b-today-sec dot"><i aria-hidden="true" class="ow-b-today-sec-dot"></i><h2>Needs you</h2><span class="mono">1 job</span></div>'), notRight()); })()` },
  ],
};
