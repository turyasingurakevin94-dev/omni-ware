"""The three small pages the first canvas left out: the number typed on the PIN screen, You (alerts, sign out) and All under Money. Run: python3 small.py"""
import kit as k, day, money as M, today as T, parts as pt
from kit import n, mono, txt, row, col, grow, tile, card, ic, av
from kit import NAVY, NAVY3, TILE, LINE, INK, SOFT, ON, GOOD, GOODBG, WARN, WARNBG, BAD, MINT, MF

EXIT = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4H5v16h4"/><path d="M14 8l4 4-4 4"/><path d="M18 12H9"/></svg>'

# ── 1 · the number, on the PIN screen ────────────────────────────────────────
TYPED = "7•• •••"                                                    # never a real number


def number(v=TYPED, tone=MINT, here=True):
    cur = f'<span style="width: 2px; height: 26px; border-radius: 2px; background: #fff"></span>' if here else ""
    return (f'<div style="width: 100%; height: 64px; box-sizing: border-box; border: 2px solid {tone}; border-radius: 18px; background: rgba(255,255,255,.06); display: flex; align-items: center; gap: 10px; padding: 0 16px">'
            f'{ic("phone", 22, 2, ON)}{mono("+256", 20, 600, ON)}<span style="display: flex; align-items: center; gap: 3px">{mono(v, 22, 600, "#fff", "white-space: pre")}{cur}</span></div>')


num_box = lambda v=TYPED, *x, tone=MINT, here=True: f'<div style="background: {NAVY}; border-radius: 24px; padding: 16px 12px; display: flex; flex-direction: column; align-items: center; gap: 12px">{number(v, tone, here)}{"".join(x)}</div>'
p1 = k.phone(f'<div style="background: {NAVY}; height: 710px; padding: 24px 18px 0; box-sizing: border-box; display: flex; flex-direction: column; gap: 42px">{T.brand()}<div style="height: 60px"></div>{col(txt("Your phone", 26, 700, "#fff"), number(), gap=16, extra="align-items: center")}{T.pin_pad().replace("Show the PIN", "Show the number")}</div>',
             T.paper(652, card(row(ic("lock", 22, 2, SOFT), txt("Then your PIN", 15, 700, SOFT), gap=12, extra="min-height: 48px"), pad="8px 14px")))
FULL = "7•• ••• •18"
s1 = k.states({
    "default": num_box(), "pressed": num_box(FULL, here=False), "disabled": k.banner("PIN locked", "", "bad", "lock") + num_box(FULL, tone=NAVY3, here=False) + T.new_pin(),
    "sending": num_box(FULL, row(ic("spin", 20, 2.4, "#fff"), txt("Opening", 15, 700, "#fff")), here=False), "success": T.pin_box(0),
    "error": num_box(FULL, txt("Not a phone number", 15, 700, "#F0A8A0"), tone="#F0A8A0", here=False), "offline": T.no_signal + num_box(FULL, here=False), "empty": num_box("")},
    {"pressed": "the ninth figure moves on · no button", "success": "the PIN dots take its place", "empty": "a phone with no number kept", "disabled": "too many wrong PINs"})

NOSIG = k.banner("No signal", "Shown from this phone", "warn", "wifi")

# ── 2 · You ──────────────────────────────────────────────────────────────────


def out(st=""):
    s = {"": f"background: #fff; color: {BAD}; border: 1px solid #E9C4BF", "pressed": f"background: #FBE5E2; color: {BAD}; border: 1px solid {BAD}",
         "off": f"background: {TILE}; color: {SOFT}; border: 1px solid {LINE}", "busy": f"background: {TILE}; color: {INK}; border: 1px solid {LINE}"}[st]
    return f'<button type="button"{" disabled" if st in ("off", "busy") else ""} style="width: 100%; height: 56px; border-radius: 16px; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 9px; {s}">{ic("spin", 20) if st == "busy" else ic("lock", 19) if st == "off" else EXIT}Sign out</button>'


def alerts(on=True):
    b = f'<button type="button" role="switch" aria-checked="{str(on).lower()}" aria-label="Alerts" style="width: 60px; height: 44px; border: 0; background: none; padding: 5px 0; display: flex"><span style="width: 60px; height: 34px; border-radius: 999px; background: {GOOD if on else "#C9C3B7"}; display: flex; align-items: center; justify-content: {"flex-end" if on else "flex-start"}; padding: 0 3px; box-sizing: border-box"><span style="width: 28px; height: 28px; border-radius: 999px; background: #fff"></span></span></button>'
    return card(row(tile("bell", "good" if on else "plain", 44), grow(txt("Alerts", 16, 700), txt("On this phone" if on else "WhatsApp only", 13, 600, SOFT)), b, gap=12), pad="10px 12px")


unsent = card(row(tile("wifi", "warn", 44), grow(txt("1 not sent yet", 16, 700), txt("Yes · all 2", 13, 600, SOFT)), gap=12), pad="10px 12px")
who = row(k.round_btn("x", "dark"), gap=0, extra="justify-content: flex-end; margin-bottom: -44px") + col(av("NS", 76, "rgba(255,255,255,.3)").replace("font-size: 12px", "font-size: 26px"), txt("Namanve Sheets", 22, 700, "#fff"), mono("+256 7•• ••• •18", 14, 500, ON), gap=8, extra="align-items: center; padding-bottom: 6px")
p2 = k.phone(M.full_sheet((who,), k.body(alerts(), out(), gap=12, pad="18px 16px 0")))
s2 = k.states({"default": alerts() + out(), "pressed": out("pressed"), "disabled": unsent + out("off"), "sending": out("busy"), "success": T.pin_box(0),
               "error": k.banner("Not sent", "Your answer is kept", "bad", "alert") + unsent + out("off"), "offline": NOSIG + alerts() + out(), "empty": alerts(False) + out()},
              {"default": "opens from their face on the hero", "disabled": "waits until everything is sent", "success": "the PIN screen, number kept", "offline": "signs out this phone", "empty": "alerts off: Denis asks on WhatsApp", "error": "nothing is lost by signing out"})

# ── 3 · All ──────────────────────────────────────────────────────────────────
FULLM = {"Oct": "October", "Sep": "September", "Aug": "August", "Jul": "July", "Jun": "June", "May": "May"}
top = max(v for _, v in day.MONTHS)


def month(m, v, rows=(), open_=False):
    head = (f'<button type="button" aria-expanded="{str(open_).lower()}" style="width: 100%; min-height: 48px; border: 0; background: none; padding: 0; color: {INK}; display: flex; align-items: center; gap: 10px">'
            f'{txt(FULLM[m], 15, 700, INK, "width: 88px; flex: none; text-align: left")}<span style="flex: 1; height: 10px; border-radius: 999px; background: {TILE}; overflow: hidden"><span style="display: block; width: {v / top * 100:.0f}%; height: 100%; border-radius: 999px; background: {GOOD if open_ else "#9DB8A8"}"></span></span>{mono(n(v), 15, 600, GOOD if open_ else INK)}{ic("up" if open_ else "down", 18, 2.2, SOFT)}</button>')
    return card(head, *(f'<div style="border-top: 1px solid {LINE}; padding: 8px 0">{M.paid_row(p)}</div>' for p in rows), pad="4px 12px")


k.akit.I.setdefault("up", '<path d="M6 15l6-6 6 6"/>'); k.akit.I.setdefault("down", '<path d="M6 9l6 6 6-6"/>')
mons = list(reversed(day.MONTHS))
all_ = lambda st="": col(*(month(m, v, M.OCT_PAID if i == 0 else (), i == 0) for i, (m, v) in enumerate(mons)), gap=8)
p3 = k.phone(k.body(row(k.round_btn("x", "white"), txt("Paid to you", 20, 700), gap=12, extra="min-height: 48px"), all_(), gap=10, pad="12px 16px 0"), k.tabbar("Money"))
bone = card(f'<div style="height: 48px; display: flex; align-items: center; gap: 12px"><span style="width: 88px; height: 14px; border-radius: 7px; background: {TILE}"></span><span style="flex: 1; height: 10px; border-radius: 5px; background: {TILE}"></span></div>', pad="4px 12px")
s3 = k.states({"default": month(*mons[1]), "pressed": month(*mons[1]).replace("background: #fff", f"background: {TILE}", 1), "disabled": bone + bone, "sending": bone, "success": month(*mons[0], M.OCT_PAID, True), "offline": NOSIG + month(*mons[1]), "error": k.banner("Did not load", "The last one is shown", "bad", "alert") + month(*mons[1]), "empty": k.empty("coins", "Nothing paid yet")},
              {"default": "a month, shut", "disabled": "still loading", "success": "a month, open", "offline": "from this phone"})

ttl = M.title
phones = row(k.page(1, "Your phone", "no number kept", p1, "dots here: no real number is drawn · then the PIN"), k.page(2, "You", "Sat 17 Oct 17:20", p2, "their face · alerts · sign out"), k.page(3, "Paid to you · All", "Sat 17 Oct 15:02", p3, "from All on Money"), gap=40, a="flex-start")
main = col(phones, ttl("1", "Your phone"), s1, ttl("2", "You"), s2, ttl("3", "Paid to you · All"), s3, gap=20, extra="width: 1560px; flex: none")
if __name__ == "__main__": print(k.board("Small", "Three small pages", "found while building · each reuses a drawn part", main, h=2700))
