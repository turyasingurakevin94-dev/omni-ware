/*
 * The receipt on an 80 mm roll. The layout and its rules are the console's (index.html "THE 80mm RECEIPT", proven on
 * the shop's printer): black only, no grey; 72 mm is what the head reaches; a name has its own line and its sum
 * under it; one large thing, the total; the page cut to the receipt's length, so no blank roll is fed. Every figure
 * comes from the slip on the screen, so the two cannot disagree. The customer's phone is never on it.
 *
 *   print80(slip, settings)   in a browser: the print window, on an 80 mm page
 *                             in the phone app, which has no print window: the receipt as a picture 576 dots wide (the
 *                             head's own width), handed to the printer's app through Android's share list
 */
import { unitsOf } from '../../../core/names.ts';
import type { ShopSettings } from '../../../core/types.ts';
import type { SlipProps } from '../../../ui/Slip.tsx';
import { inPhoneApp } from './native.ts';
import './print80.css';

export type Row =
  | { k: 'shop' | 'mid' | 'name' | 'note'; t: string }
  | { k: 'rule' | 'dash' }
  | { k: 'row' | 'sum' | 'total'; l: string; r: string; b?: boolean };

/** The receipt, line by line, from the slip. */
export function rows80(s: SlipProps, set: Pick<ShopSettings, 'shopAddress' | 'shopPhone' | 'paper'>): Row[] {
  const p = set.paper || { name: '', tin: '', footer: '' }, out: Row[] = [{ k: 'shop', t: p.name || s.shop }];
  const mid = (t: string) => { if (t.trim()) out.push({ k: 'mid', t: t.trim() }); };
  const live = s.lines.filter((l) => !l.gone);
  mid(set.shopAddress); mid(set.shopPhone && `Tel ${set.shopPhone}`); mid(p.tin && `TIN ${p.tin}`);
  out.push({ k: 'rule' }, { k: 'row', l: s.word.toUpperCase(), r: s.no, b: true }, { k: 'row', l: s.day, r: s.at }, 
    // A long name has its own line: beside "For" it would run off the paper.
    s.forName.length > 24 ? { k: 'name', t: `For ${s.forName}` } : { k: 'row', l: 'For', r: s.forName, b: true });
  if (s.foot) out.push({ k: 'mid', t: s.foot });
  out.push({ k: 'dash' });
  live.forEach((l) => {
    out.push({ k: 'name', t: l.name });
    if (l.note) out.push({ k: 'note', t: l.note });
    out.push({ k: 'sum', l: `${l.qty} ${unitsOf(l.qty, l.unit)} × ${l.rate}`, r: l.amount });
  });
  if (s.extras && s.extras.length) out.push({ k: 'dash' }, ...s.extras.map(([l, r]): Row => ({ k: 'row', l, r })));
  out.push({ k: 'rule' }, { k: 'total', l: 'TOTAL', r: s.total }, { k: 'row', l: '', r: 'UGX' }, { k: 'dash' });
  s.rows.forEach(([l, r, owes]) => out.push({ k: 'row', l, r, b: !!owes }));
  out.push({ k: 'mid', t: (s.stands ? `${s.pill.text} · prices not final` : s.pill.text).toUpperCase() });
  const foot = p.footer.split('\n').filter((t) => t.trim());
  if (foot.length) { out.push({ k: 'rule' }); foot.forEach(mid); }
  return out;
}

const esc = (t: string): string => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

export function html80(rs: Row[]): string {
  return `<div class="p80">${rs.map((r) => ('t' in r ? `<div class="p80-${r.k}">${esc(r.t)}</div>`
    : 'l' in r ? `<div class="p80-${r.k}${r.b ? ' b' : ''}"><span>${esc(r.l)}</span><span>${esc(r.r)}</span></div>` : `<div class="p80-${r.k}"></div>`)).join('')}</div>`;
}

/** The page's length in mm. Never under 81: a page wider than it is long is turned on its side and feeds a whole sheet. */
export const pageMm = (px: number): number => Math.max(81, Math.ceil((px / 96) * 25.4) + 1);

function printPage(rs: Row[]): void {
  document.querySelectorAll('#ow-paper, #ow-paper-page').forEach((e) => e.remove());
  const paper = document.createElement('div'), page = document.createElement('style');
  paper.id = 'ow-paper'; paper.setAttribute('aria-hidden', 'true'); paper.innerHTML = html80(rs);
  document.body.appendChild(paper);
  page.id = 'ow-paper-page';
  // No margin: one pushed the paper past the head and cut the last figure off each amount (index.html printReceipt).
  page.textContent = `@page{size:80mm ${pageMm((paper.firstElementChild as HTMLElement).getBoundingClientRect().height)}mm;margin:0}`;
  document.head.appendChild(page);
  document.documentElement.classList.add('ow-printing');
  // A phone's print window returns at once, so the paper stays until it is closed (or the next receipt).
  window.addEventListener('afterprint', () => { document.documentElement.classList.remove('ow-printing'); paper.remove(); page.remove(); }, { once: true });
  window.print();
}

const DOTS = 576, IN = 16, MONO = '"IBM Plex Mono", ui-monospace, monospace';
const SIZE: Record<Row['k'], number> = { shop: 34, mid: 22, name: 25, note: 22, row: 23, sum: 23, total: 36, rule: 0, dash: 0 };

/** The same rows as a picture one dot wide for each dot of the head, every dot black or white. */
export function picture80(rs: Row[]): HTMLCanvasElement {
  const cv = document.createElement('canvas'), W = DOTS - IN * 2;
  const draw = (g: CanvasRenderingContext2D, ink: boolean): number => {
    let y = 12;
    const put = (t: string, x: number, at: CanvasTextAlign) => { if (ink) { g.textAlign = at; g.fillText(t, x, y); } };
    const wrap = (t: string, w: number): string[] => t.split(/\s+/).reduce<string[]>((a, x) => { const n = a.length ? `${a[a.length - 1]} ${x}` : x; if (a.length && g.measureText(n).width > w) a.push(x); else a[Math.max(0, a.length - 1)] = n; return a; }, []);
    g.fillStyle = '#000'; g.textBaseline = 'top';
    rs.forEach((r) => {
      const s = SIZE[r.k], lh = Math.round(s * 1.4);
      g.font = `${r.k === 'shop' || r.k === 'name' || r.k === 'total' || ('b' in r && r.b) ? 700 : 500} ${s}px ${MONO}`;
      if (r.k === 'rule' || r.k === 'dash') {
        if (ink) for (let x = IN; x < DOTS - IN; x += r.k === 'dash' ? 12 : 8) g.fillRect(x, y + 10, r.k === 'dash' ? 7 : 8, 2);
        y += 24;
      } else if ('t' in r) {
        const mid = r.k === 'shop' || r.k === 'mid';
        if (r.k === 'name') y += 4;
        wrap(r.t, W).forEach((t) => { put(t, mid ? DOTS / 2 : IN, mid ? 'center' : 'left'); y += lh; });
      } else if ('l' in r) {
        const x = r.k === 'sum' ? IN + 20 : IN, room = DOTS - IN - x - g.measureText(r.r).width - 16, ls = wrap(r.l, room);
        put(r.r, DOTS - IN, 'right');
        ls.forEach((t) => { put(t, x, 'left'); y += lh; });
      }
    });
    return y + 24;
  };
  cv.width = DOTS; cv.height = 10;
  const h = draw(cv.getContext('2d') as CanvasRenderingContext2D, false);
  cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  g.fillStyle = '#FFF'; g.fillRect(0, 0, DOTS, h); draw(g, true);
  const im = g.getImageData(0, 0, DOTS, h), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const v = d[i] < 150 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  return cv;
}

export async function print80(s: SlipProps, set: ShopSettings): Promise<void> {
  const rs = rows80(s, set), C = inPhoneApp(), P = C && C.Plugins;
  try { await Promise.all(['700 23px "IBM Plex Mono"', '500 23px "IBM Plex Mono"'].map((f) => document.fonts.load(f))); } catch (_e) { /* the phone's own mono */ }
  if (!P || !P.Share || !P.Filesystem) { printPage(rs); return; }
  const data = picture80(rs).toDataURL('image/png').split(',')[1];
  const { uri } = await P.Filesystem.writeFile({ path: `receipt-${s.no.replace(/\D/g, '')}.png`, data, directory: 'CACHE' });
  try { await P.Share.share({ title: `Receipt ${s.no}`, files: [uri], dialogTitle: 'Choose your printer' }); }
  catch (e) { if (!/cancel/i.test(String((e as Error).message))) throw e; }
}
