"""You, filled (Kevin, 29 Dec 2026: "this page looks empty"): who is who at the shop, and one tap to call it. Run: python3 you.py"""
import kit as k, small as S, money as M
from kit import txt, row, col, grow, tile, card, ic, LINE, INK, SOFT

# Who does what: the job in the pictures the tabs already use. Names come with the day (team), the number is the shop's own line.
WHO = [("DO", "Denis", "Buyer", [("hand", "Asks"), ("truck", "Collects")]), ("ML", "Moses", "Sourcing", [("tag", "Prices")]), ("EA", "Esther", "Accounts", [("coins", "Pays")])]
does = lambda icon, w: f'<span style="height: 30px; padding: 0 10px 0 8px; border-radius: 999px; background: #E4E6FA; color: #3A3F9B; font-size: 13px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap">{ic(icon, 15, 2.3)}{w}</span>'
person = lambda who, name, job, jobs: f'<div style="border-top: 1px solid {LINE}">{row(k.av(who, 40), grow(txt(name, 15, 700), txt(job, 13, 600, SOFT), gap=0), *[does(*j) for j in jobs], gap=6, extra="min-height: 60px")}</div>'


def shop(off=False):
    call = k.round_btn("call", "plain", 44, "Call Mukasa Hardware")
    return card(row(tile("shop", "blue", 44), grow(txt("Mukasa Hardware", 17, 700)), "" if off else call, gap=12, extra="padding-bottom: 10px"), *[person(*w) for w in WHO], pad="12px 12px 2px")


def page(*body, foot=None):
    return k.phone(M.full_sheet((S.who,), k.body(*body, gap=12, pad="16px 16px 0"), f'<div style="position: absolute; left: 16px; right: 16px; bottom: 20px">{foot or S.out()}</div>'))


phones = row(k.page("now", "You", "today", S.p2, "alerts, Sign out, then nothing"), k.page("new", "You", "Sat 17 Oct 17:20", page(shop(), S.alerts()), "who asks, who prices, who pays · one tap calls the shop"),
             k.page("new", "An answer not sent", "no signal", page(k.banner("No signal", "Shown from this phone", "warn", "wifi"), shop(), S.unsent, foot=S.out("off")), "Sign out waits, as before"), k.page("new", "No number for the shop", "", page(shop(True), S.alerts(False)), "no Call button · alerts off"), gap=40, a="flex-start")
if __name__ == "__main__": print(k.board("You", "You, filled", "approved by Kevin, 29 Dec 2026 · nothing new from the server", phones, h=1000))
