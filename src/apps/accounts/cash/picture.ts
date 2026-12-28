/*
 * "Who owes", the picture Sales gets after the close (Cash p3; handover Q9: the only one that goes out). One bar for
 * each customer, longest first, with the age of the oldest bill. The figures are core/accounts/owed.ts owers.
 */
import { ageTone, ageWord, owedTotal, type AgeTone, type Ower } from '../../../core/accounts/owed.ts';
import { money } from '../../../core/money.ts';
import { dayLabel } from '../../../core/time.ts';
import type { Ms } from '../../../core/types.ts';
import { pad } from '../parts/when.ts';


const SANS = 'Figtree, system-ui, sans-serif', MONO = '"IBM Plex Mono", ui-monospace, monospace';
const INK = '#1C2233', MUTE = '#5F6980', TONE: Record<AgeTone, string> = { good: '#0F6B43', plain: '#5F6980', late: '#95530C', bad: '#8E2A22', none: '#5F6980' };

/** The biggest debt first, as the bars are drawn. */
export const byMoney = (ws: Ower[]): Ower[] => [...ws].sort((x, y) => y.owes - x.owes);
export const oweLine = (ws: Ower[]): string => (ws.length ? `${ws.length} owe${ws.length === 1 ? 's' : ''} ${money(owedTotal(ws))}` : 'Nobody owes');

/** The words that go with it, or alone where a picture cannot be shared. */
export const oweText = (shop: string, ws: Ower[], at: Ms): string =>
  [`${shop} · Who owes · ${dayLabel(at)}`, oweLine(ws), ...byMoney(ws).map((w) => `${w.c.name}: ${money(w.owes)} · ${ageWord(w.age)}`)].join('\n');

export function owePicture(shop: string, all: Ower[], hold: number, at: Ms): Promise<Blob> {
  const ws = byMoney(all), w = 640, rowH = 62, top = 158, h = top + Math.max(1, ws.length) * rowH + 24;
  const cv = document.createElement('canvas');
  cv.width = w * 2; cv.height = h * 2;
  const c = cv.getContext('2d') as CanvasRenderingContext2D;
  c.scale(2, 2);
  const text = (s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') => { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };
  c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#16203C'; c.fillRect(0, 0, w, 126);
  text(shop, 32, 40, `600 15px ${SANS}`, '#B3BCD2');
  text(`${dayLabel(at)} · ${pad(at)}`, w - 32, 40, `500 14px ${MONO}`, '#B3BCD2', 'right');
  text('Who owes', 32, 90, `700 30px ${SANS}`, '#FFFFFF');
  text(money(owedTotal(ws)), w - 32, 90, `600 30px ${MONO}`, '#F5B26B', 'right');
  const most = ws.length ? ws[0].owes : 1;
  ws.forEach((x, i) => {
    const y = top + i * rowH, sum = money(x.owes), age = ageWord(x.age);
    text(sum, w - 32, y + 16, `600 18px ${MONO}`, INK, 'right');
    const room = w - 32 - c.measureText(sum).width - 20;
    text(age, room, y + 16, `600 14px ${SANS}`, TONE[ageTone(x.age, hold)], 'right');
    const nameRoom = room - c.measureText(age).width - 48;
    c.font = `700 17px ${SANS}`;
    let name = x.c.name;
    while (name.length > 1 && c.measureText(name).width > nameRoom) name = name.slice(0, -2) + '…';
    text(name, 32, y + 16, `700 17px ${SANS}`, INK);
    c.fillStyle = '#F1EEE8'; c.fillRect(32, y + 28, w - 64, 8);
    c.fillStyle = '#F5B26B'; c.fillRect(32, y + 28, Math.max(4, (x.owes / most) * (w - 64)), 8);
  });
  if (!ws.length) text('Nobody owes', 32, top + 16, `600 16px ${SANS}`, MUTE);
  return new Promise((resolve, reject) => cv.toBlob((x) => (x ? resolve(x) : reject(new Error('Could not draw it'))), 'image/png'));
}
