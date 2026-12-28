"""Flow: the treasurer's day and the taps, before → after."""
import kit as k, day, handoffs as h
GR = [("Every day", [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13]), ("The trip and the agents", [26, 27, 28, 29, 16, 17]), ("The close", [33, 34, 35, 36, 37]), ("Now and then", [10, 14, 15, 18, 19, 20, 21, 22, 23, 24, 25, 30, 31, 32, 38])]
assert sorted(i for _, g in GR for i in g) == list(range(39))
A, N = sum(t[1] for t in h.T), sum(t[2] for t in h.T)
M = [("08:00", "sun", "Opens", "Payments matched", "The app"), ("09:40", "bell", "Needs you", "Two answers, 3 to send", "8 taps"), ("10:20", "bill", "Pays what is due", "3 bills, one slide", "2 taps"), ("11:45", "coins", "Gives Denis cash", "3,500,000", "1 tap"), ("12:10", "bill", "Records a bill", "Nakawa 680,000", "1 tap"),
     ("14:46", "check", "Counts the trip", "182,000 agrees", "2 taps"), ("15:05", "back2", "Refund to Kato", "200,000 · no job before", "2 taps"), ("15:40", "coins", "Takes a payment", "Kyaligonza 860,000", "6 taps"), ("16:20", "user", "Peter's cash", "#0560 · 210,000", "2 taps"), ("16:40", "bank", "Banks the cash", "800,000", "3 taps"), ("18:05", "lock", "Closes the day", "5,000 short, same slide", "5 taps")]


def job(i):
    j, a, b, how = h.T[i]
    return f'<div style="display: flex; align-items: center; gap: 12px; min-height: 40px; border-top: 1px solid {k.LINE}"><div style="flex: 1; min-width: 0; display: flex; flex-direction: column">{k.txt(j, 13, 700)}{k.txt(how, 12, 500, k.FAINT)}</div><div style="width: 126px; display: flex; flex-direction: column; gap: 3px"><span style="height: 6px; border-radius: 9px; background: {k.DASH}; width: {a / 9 * 100:.0f}%"></span><span style="height: 6px; border-radius: 9px; background: {k.GOOD}; width: {max(b, .15) / 9 * 100:.0f}%"></span></div><span style="width: 56px; text-align: right">{k.mono(f"{a} → {b}", 13, 600)}</span></div>'


def group(name, g):
    a, b = sum(h.T[i][1] for i in g), sum(h.T[i][2] for i in g)
    return k.card(k.row(k.txt(name, 17, 700, k.INK, "flex: 1"), k.mono(f"{a} → {b}", 15, 600, k.GOOD), extra="padding-bottom: 8px"), *(job(i) for i in g), pad="14px 18px 8px")


strip = "".join(f'<div style="flex: 1; min-width: 0; position: relative; display: flex; flex-direction: column; gap: 6px"><div style="position: relative; height: 44px"><span style="position: absolute; left: 0; right: {0 if i == len(M) - 1 else -12}px; top: 21px; height: 2px; background: rgba(255,255,255,.2)"></span><span style="position: relative; width: 44px; height: 44px; border-radius: 999px; background: {k.RED if i == len(M) - 1 else "#fff"}; color: {"#fff" if i == len(M) - 1 else k.NAVY}; display: flex; align-items: center; justify-content: center">{k.ic(ic, 21)}</span></div>{k.mono(t, 12, 500, k.ON)}{k.txt(a, 15, 700, "#fff")}{k.txt(b, 12, 600, k.ON)}{k.txt(c, 13, 700, k.MINT)}</div>' for i, (t, ic, a, b, c) in enumerate(M))
score = k.row(k.mono(A, 34, 600, k.SOFT), k.ic("dbl", 22, 2.4, k.SOFT), k.mono(N, 40, 600, k.GOOD), k.txt("taps for all 39 jobs", 15, 700), k.mono("11", 34, 600, k.SOFT, "margin-left: 40px"), k.ic("dbl", 22, 2.4, k.SOFT), k.mono("7", 40, 600, k.GOOD), k.txt("for the whole close, with a gap and who owes sent", 15, 700), gap=12)
auto = k.card(k.sec("The app does these itself"), *(k.row(k.tile(i, "good", 36), k.txt(t, 14, 700), gap=12, extra="min-height: 44px") for i, t in [("link", "Matches a payment when one bill fits"), ("lock", "Refuses a transaction ID it has seen"), ("scale", "Finds the line behind a gap"), ("check", "Ticks what is due, picks the account"), ("bank", "Suggests banking what is over the float")]), pad="14px 18px", extra="display: flex; flex-direction: column; gap: 4px")
c1 = k.col(group(*GR[0]), auto, gap=20, extra="flex: 1")
c2 = k.col(group(*GR[1]), group(*GR[2]), extra="flex: 1", gap=20)
c3 = k.col(group(*GR[3]), extra="flex: 1", gap=20)
k.board("Flow", "The treasurer's day", "Sat 17 Oct 2026 · every tap, typed field, slide and share counts 1", f'<div style="background: {k.NAVY}; border-radius: 26px; padding: 22px 24px; display: flex; gap: 12px">{strip}</div>{score}<div style="display: flex; gap: 20px; align-items: flex-start">{c1}{c2}{c3}</div>', h=1310)
