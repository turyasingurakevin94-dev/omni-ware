"""You: the face on the hero, in the shape of the Agent's, Sales' and the Store's You. Run: python3 you.py
Every figure is one the books already hold (needs.ts doneToday, lastClosed; hand.ts week); nothing here is a new setting."""
import kit as k, day
from kit import n, mono, txt, row, col, grow, tile, card, ic
from kit import NAVY, NAVY2, NAVY3, TILE, LINE, INK, SOFT, FAINT, ON, GOOD, GOODBG, WARN, WARNBG, WARNINK, BAD, MINT, AMBER, BG
import math

WEEK = [("Mon", 12, 0), ("Tue", 13, 0), ("Wed", 14, 0), ("Thu", 15, 0), ("Fri", 16, 3000), ("Sat", 17, None)]   # the gap at each close (Cash p4: Fri 3,000 over)
LAST = sum(day.OPEN.values())   # what Fri closed on is what Sat opened with
assert LAST == 13_250_000


def ring(share, c, who="EA"):
    r, C = 34, 2 * math.pi * 34
    return (f'<span style="position: relative; width: 76px; height: 76px; flex: none; display: flex; align-items: center; justify-content: center"><svg width="76" height="76" viewBox="0 0 76 76" fill="none" stroke-width="5" aria-hidden="true" style="position: absolute; inset: 0">'
            f'<circle cx="38" cy="38" r="{r}" stroke="rgba(255,255,255,.12)"/><circle cx="38" cy="38" r="{r}" stroke="{c}" stroke-linecap="round" stroke-dasharray="{C * share:.1f} {C:.1f}" transform="rotate(-90 38 38)"/></svg>'
            f'<span style="width: 58px; height: 58px; border-radius: 999px; background: {NAVY2}; color: #fff; font-size: 20px; font-weight: 700; display: flex; align-items: center; justify-content: center">{who}</span></span>')


def badge(t, icon, c):
    return f'<span style="align-self: flex-start; height: 24px; padding: 0 9px; border-radius: 999px; background: rgba(255,255,255,.1); color: {c}; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap">{ic(icon, 13, 2.4)}{t}</span>'


def fig(label, icon, value, under, c="#fff", first=False):
    return (f'<div style="flex: 1; min-width: 0; padding: 10px 10px 10px 12px; {"" if first else "border-left: 1px solid rgba(255,255,255,.1);"} display: flex; flex-direction: column; gap: 4px">'
            f'<span style="display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; color: {ON}; white-space: nowrap">{ic(icon, 13)}{label}</span>{mono(value, 17, 600, c)}{mono(under, 12, 500, ON)}</div>')


def top(share, c, tag, *figs):
    dim = f'<div aria-hidden="true" style="position: absolute; left: 20px; right: 20px; top: 20px; opacity: .35; display: flex; justify-content: space-between">{txt("Good afternoon, Esther" if share > .5 else "Good morning, Esther", 24, 700, "#fff")}</div>'
    return (f'<div style="position: absolute; left: 0; right: 0; top: 0; height: 170px; background: {NAVY3}">{dim}</div><div style="position: absolute; left: 0; right: 0; top: 132px; bottom: 0; background: {BG}; border-radius: 26px 26px 0 0; overflow: hidden; display: flex; flex-direction: column">'
            f'<div style="flex: none; background: {NAVY}; color: #fff; padding: 10px 16px 16px; display: flex; flex-direction: column; gap: 12px"><span style="width: 40px; height: 5px; border-radius: 999px; background: rgba(255,255,255,.28); align-self: center"></span>'
            + row(ring(share, c), grow(txt("Esther Auma", 20, 700, "#fff"), txt("Accounts · Mukasa Hardware", 13, 600, ON, "white-space: nowrap; margin-bottom: 4px"), tag), k.round_btn("x", "dark"), gap=12, a="flex-start")
            + f'<div style="background: rgba(255,255,255,.07); border-radius: 16px; display: flex">{"".join(figs)}</div></div>')


def dayc(d, num, gap, shut=True):
    """One day of the week: closed and agrees, closed with a gap, not closed, or today."""
    if gap is None: i, bg, c, w = f'<span style="width: 10px; height: 10px; border-radius: 999px; border: 2.5px solid {SOFT}; box-sizing: border-box"></span>', TILE, SOFT, "Today"
    elif not shut: i, bg, c, w = ic("alert", 18), WARNBG, WARN, "–"
    elif gap: i, bg, c, w = ic("scale", 18), WARNBG, WARN, n(gap, True)
    else: i, bg, c, w = ic("check", 18, 2.6), GOODBG, GOOD, "Agrees"
    return (f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 5px"><span style="font-size: 12px; font-weight: 600; color: {SOFT}">{d}</span>'
            f'<span style="width: 40px; height: 40px; border-radius: 12px; background: {bg}; color: {c}; display: flex; align-items: center; justify-content: center">{i}</span>'
            f'{mono(num, 13, 600)}<span style="font-size: 11px; font-weight: 700; color: {WARNINK if bg == WARNBG else c}; white-space: nowrap">{w}</span></div>')


def closes(days, foot, right):
    return card(col(row(txt("Daily close", 15, 700), right, extra="justify-content: space-between; min-height: 24px"), row(*days, gap=2, a="flex-start"),
                    f'<div style="border-top: 1px solid {LINE}; padding-top: 10px">{foot}</div>', gap=10), pad="12px")


def half(icon, tone, state, title, sub):
    return card(col(row(tile(icon, tone, 36), state, extra="justify-content: space-between"), col(txt(title, 14, 700), txt(sub, 12, 600, SOFT), gap=2), gap=10), extra="flex: 1; min-width: 0; box-sizing: border-box", pad="12px")


def out(state="default", t="Sign out", icon="exit"):
    st = {"default": f"background: #fff; color: {BAD}; border: 1px solid #E9C4BF", "pressed": f"background: #FBE5E2; color: {BAD}; border: 1px solid {BAD}; transform: scale(.98)",
          "off": f"background: {TILE}; color: {FAINT}; border: 1px solid {LINE}", "busy": f"background: {TILE}; color: {INK}; border: 1px solid {LINE}"}[state]
    g = {"busy": ic("spin", 18), "off": ic("lock", 17)}.get(state, '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4H5v16h4"/><path d="M14 8l4 4-4 4"/><path d="M18 12H9"/></svg>')
    return f'<button type="button"{" disabled" if state in ("off", "busy") else ""} style="flex: none; height: 48px; padding: 0 18px; border-radius: 14px; font-size: 14px; font-weight: 700; display: inline-flex; align-items: center; gap: 8px; white-space: nowrap; {st}">{g}{t}</button>'


def foot(btn, extra="margin-top: auto; padding: 0 20px 20px"):
    return row(grow(txt("Signed in as", 12, 600, SOFT), txt("Esther Auma", 14, 700)), btn, extra=extra)


sheet_end = "</div>"
ON_CHIP, ALL_SENT = k.chip("On", "good", "check"), k.chip("Saved", "good", "check")
alerts = half("bell", "good", ON_CHIP, "Alerts", "Payments, asks, cash")
saved = half("phone", "plain", ALL_SENT, "This phone", "Everything is sent")
lastline = row(tile("lock", "good", 36), grow(txt("Fri 16 Oct", 14, 700), mono("Closed 08:04", 12, 500, FAINT)), col(mono(n(LAST), 16, 600), txt("3,000 over", 12, 700, WARNINK), gap=2, extra="align-items: flex-end"), ic("chev", 16, 2, SOFT), gap=10)
p1 = k.phone(top(5 / 6, MINT, badge("5 of 6 days closed", "check", MINT), fig("Done today", "check", "15", "last 16:40", first=True), fig("In", "in", "+4.91M", "today", MINT), fig("Out", "out", "−5.90M", "today")),
             k.body(closes([dayc(*x) for x in WEEK], lastline, txt("Last 6 days", 13, 600, SOFT)), row(alerts, saved, gap=10, a="stretch"), gap=10), foot(out()), sheet_end)
assert day.money_in("16:45") == 4_906_000 and day.money_out("16:45") == 5_902_000

BEHIND = [dayc("Mon", 12, 0), dayc("Tue", 13, 0), dayc("Wed", 14, 0), dayc("Thu", 15, 0, False), dayc("Fri", 16, 0, False), dayc("Sat", 17, None)]
openline = row(tile("alert", "warn", 36), grow(txt("Thu 15 Oct", 14, 700), txt("Not closed", 12, 700, WARNINK)), k.pill("Count"), gap=10)
p2 = k.phone(top(3 / 6, AMBER, badge("2 days not closed", "alert", AMBER), fig("Done today", "check", "0", "none yet", first=True), fig("In", "in", "0", "today"), fig("Out", "out", "0", "today")),
             k.body(closes(BEHIND, openline, txt("Last 6 days", 13, 600, SOFT)),
                    row(half("bell", "warn", k.chip("Off", "warn"), "Alerts", "Only in the phone app"), half("phone", "warn", k.chip("2", "warn", "clock"), "This phone", "2 not sent yet"), gap=10, a="stretch"), gap=10),
             foot(out("off", "Send 2 first")), sheet_end)

f0 = "padding: 0 4px"
S = k.states({
    "default": foot(out(), f0), "pressed": foot(out("pressed"), f0), "disabled": foot(out("off", "Send 2 first"), f0), "sending": foot(out("busy", "Signing out"), f0),
    "success": k.empty("lock", "Signed out", "the sign-in page opens"),
    "error": k.banner("Not signed out", "You are still signed in", "bad", "alert") + foot(out(t="Try again"), f0),
    "offline": k.banner("No signal", "Sign out still works", "warn", "wifi") + foot(out(), f0),
    "empty": card(col(txt("Daily close", 15, 700), row(tile("calendar", "blue", 36), grow(txt("No day closed yet", 14, 700), mono("the first one shows here", 12, 500, FAINT)), gap=10), gap=10))},
    {"default": "red words, not a red button", "disabled": "money on this phone goes first, so none is lost", "sending": "one tap, no second question", "success": "this phone forgets Esther", "error": "nothing lost", "offline": "nothing waits to be sent", "empty": "a new shop"})

lab = lambda t: f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}</div>'
before = k.phone(f'<div style="background: {NAVY}; border-radius: 0 0 28px 28px; padding: 16px 20px; display: flex; align-items: center; gap: 10px">{k.round_btn("back", "dark", label="Back")}<span style="width: 46px; height: 46px; border-radius: 999px; border: 2px solid {SOFT}; box-sizing: border-box; color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center">EA</span>{grow(txt("Esther Auma", 18, 700, "#fff"), txt("Accounts · Mukasa Hardware", 13, 600, ON))}</div>',
                 f'<div style="margin: 12px 16px; height: 50px; border: 1px solid {LINE}; border-radius: 14px; background: #fff; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700">Sign out</div>')
phones = row(k.page(1, "Live now", "before", before, "one button on an empty page"), k.page(2, "You · the week is closed", "16:45", p1, "tap a face: 1 · sign out: 1 more"),
             k.page(3, "You · behind", "08:02", p2, "Count opens the day · 1 tap"), gap=40, a="flex-start")
if __name__ == "__main__":
    print(k.board("You", "You", "accounts.html · the face on the hero · Sat 17 Oct · mirrors Agent Profile, Sales and Store You",
                  col(phones, txt("Sign out", 17, 700), S, gap=20, extra="width: 1560px"), h=1390))
