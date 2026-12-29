"""The Today board: eight phones, four blocks of states. Every figure is read from day.py, every tap count from flows.py."""
import kit as k, day, flows, today_parts as p
from kit import row, col, grow, txt, mono, ic, card, n, NAVY, INK, SOFT, FAINT, ON, LINE, GOOD, WARN, BAD, MINT, AMBER
from day import BY

EV, MO, EARLY, SUM = "19:05", "09:40", "08:02", "19:00"
TAP = {j: (a, b) for j, a, b, _ in flows.T}
def taps(j): a, b = TAP[j]; return f"{a if a is not None else 'can’t'} → {b}"


look, done = day.look(EV), day.until(EV)
CEM, KATO, NAN = look[:3]
assert [e["id"] for e in (CEM, KATO, NAN)] == [28, 25, 3] and len(done) == len(look) + len(day.routine(EV))
assert day.until(SUM) == done and day.until("18:40") == done                      # nothing moves after the close
F = day.FRIDAY
OPEN_EV = sum(c for _, c in day.STAGES[EV]); OPEN_MO = sum(c for _, c in day.STAGES[MO])
HAND, SHORT = day.in_hand(EV), day.BY[32]["amount"]
FRI = day.look(MO)[0]
OVER = FRI["amount"]
assert len(day.look(MO)) == 1 and FRI["what"] == day.FRIDAY["day"]
V_AGAIN = f'{CEM["was"]} again'
AGAIN = f'{CEM["word"]} · {CEM["what"]} · {V_AGAIN}'
LIM_AGAIN = f'Limit · {NAN["what"]} · {NAN["was"].lower()} again'

# ── 1 · evening ──────────────────────────────────────────────────────────────
money_v = k.verdict("Money", f"{n(SHORT)} short", n(HAND), "look")
orders_v = k.verdict("Orders", "Moving", f"{OPEN_EV} open")
decided_v = lambda c: k.verdict("Decided", f"{c} stand out", f"of {len(done)}", "look")
evening = lambda c, badge="Live": p.hero("Good evening, Joseph", EV, [money_v, orders_v, decided_v(c)], badge)
TIGHT = dict(gap=8, pad="8px 16px 0")
moving = (k.sec("On the move", f"{OPEN_EV} open"), p.move(EV), p.deciders(EV))
p1 = k.phone(evening(len(look)), k.body(p.sec("Worth a look", str(len(look))), p.rows(*map(p.entry, look[:3])), *moving, **TIGHT), k.tabbar("Today"))

# ── 2 · just put back ────────────────────────────────────────────────────────
undoing = p.undoing(CEM, V_AGAIN)
settled = p.heard(CEM, CEM["what"], V_AGAIN, "Ruth", AGAIN)
p2 = k.phone(evening(len(look)), k.body(p.sec("Worth a look", str(len(look))), undoing, p.rows(p.entry(KATO), p.entry(NAN)), *moving, **TIGHT), k.tabbar("Today"))   # it counts until it leaves

# ── 3 · morning, one order stuck ─────────────────────────────────────────────
S = day.STUCK
assert S["stage"] == day.STAGES[MO][0][0] and S["customer"] == p.CUST[S["order"]]
LIMIT, BEEN = 120, 160                                                             # 2 h · 2 h 40
who = k.PEOPLE[S["who"]][2]


def stuck(right=None, sub=None):
    late = f'<div style="display: flex; gap: 2px; height: 8px"><span style="width: {LIMIT / BEEN * 100:.0f}%; border-radius: 999px 0 0 999px; background: {k.DASH}"></span><span style="flex: 1; border-radius: 0 999px 999px 0; background: {AMBER}"></span></div>'
    return card(row(k.av(S["who"], 40), grow(row(mono(S["order"], 15), txt(p.short(S["customer"]), 15, 700), gap=7), sub or txt(f'{S["stage"]} · {who}', 13, 600, SOFT), gap=2), p.callpill(who) if right is None else right, gap=10),
                late, row(mono(f'{S["been"]} · limit {S["limit"]}', 12, 500, SOFT, "flex: 1"), k.why(f'Stuck · {S["over"]} over', "clock")), extra="display: flex; flex-direction: column; gap: 9px")


over_v = k.verdict("Money", f"{n(OVER)} over", n(day.in_hand(MO)), "look")
usual = lambda t: k.verdict("Decided", "All as usual", f"{len(day.until(t))} so far")
fri_row = card(row(k.av("EA", 40), grow(txt(f'{FRI["word"]} · {FRI["what"]}', 14, 700, INK, "white-space: nowrap"), row(k.why(FRI["why"])), gap=3), p.callpill("Esther"), gap=8))
p3 = k.phone(p.hero("Good morning, Joseph", MO, [over_v, k.verdict("Orders", "1 stuck", f"{OPEN_MO} open", "look"), k.verdict("Decided", "1 stands out", f"of {len(day.until(MO))}", "look")]),
             k.body(k.sec("Worth a look", f"1 order · {len(day.look(MO))} decision"), stuck(), fri_row, k.sec("On the move", f"{OPEN_MO} open"), p.move(MO, S["stage"]), p.deciders(MO), **TIGHT), k.tabbar("Today"))

# ── 4 · first thing, Friday not closed ───────────────────────────────────────


def friday(right=None):
    leaf = f'<span style="width: 46px; flex: none; border: 1px solid {LINE}; border-radius: 12px; overflow: hidden; display: flex; flex-direction: column; text-align: center"><span style="background: {k.WARNBG}; color: {k.WARNINK}; font-size: 12px; font-weight: 700; line-height: 20px">Fri</span>{mono("16", 18, 600, INK, "line-height: 28px")}</span>'
    return card(row(leaf, grow(txt("Friday’s cash", 15, 700), mono(n(F["book"]), 13, 500, SOFT), f'<span style="display: flex; margin-top: 3px">{k.why("Due 08:00", "clock")}</span>'), p.callpill("Esther") if right is None else right, gap=10))


p4 = k.phone(p.hero("Good morning, Joseph", EARLY, [k.verdict("Money", "Not closed", n(day.in_hand(EARLY)), "look"), k.verdict("Orders", "Moving", f"{sum(v for _, v in day.STAGES[EARLY])} open"), usual(EARLY)]),
             k.body(k.sec("Worth a look", "1"), friday(), p.pacehead("Sales · October"), p.sellers(), p.deciders(EARLY), gap=10), k.tabbar("Today"))

# ── 5 · Money opened ─────────────────────────────────────────────────────────
owed, pay, week = day.A.owed(EV), day.A.to_pay(EV), day.A.to_pay(EV, -99, 6)
old = sum(b[1] for b in day.A.BILLS_OF["Kyaligonza & Sons"]) - 860_000             # the bill of Mon 14 Sep is paid
assert old == day.A.owes("Kyaligonza & Sons", EV)
closed = card(row(k.av("EA", 40), grow(txt(f'Closed {BY[32]["t"]}', 15, 700), f'<span style="display: flex">{k.why(BY[32]["why"])}</span>', gap=3), p.callpill("Esther"), gap=10))
desk = f'<button type="button" style="width: 100%; height: 48px; border: 1px solid {LINE}; border-radius: 14px; background: #fff; color: {INK}; padding: 0 12px; display: flex; align-items: center; gap: 10px">{ic("desk", 19, 2, SOFT)}{txt("Reports on the desk", 14, 700, INK, "flex: 1; text-align: left")}</button>'
p5 = k.phone(p.opened("Money", f"Sat 17 Oct · {EV}", col(k.over("In hand"), k.big(n(HAND), 38), gap=0), p.accounts(EV)),
             k.body(closed, p.flowbars(EV),
                    p.share("Owed to us", "people", owed, [(old / owed, AMBER), (1 - old / owed, NAVY)], txt(f"Kyaligonza {n(old)}", 12, 700, k.WARNINK), txt(f'{day.A.OLDEST["Kyaligonza & Sons"]} days', 12, 700, k.WARNINK)),
                    p.share("To pay", "bill", pay, [(week / pay, NAVY), (1 - week / pay, k.DASH)], txt("By Fri 23 Oct", 12, 600, SOFT), mono(n(week), 12)), gap=11),
             f'<div style="position: absolute; left: 16px; right: 16px; bottom: 18px">{desk}</div>')

# ── 6 · Orders opened ────────────────────────────────────────────────────────
O = day.ORDERS_1905
DEL = O["Delivered today"]
assert sum(len(O[st]) for st, _ in day.STAGES[EV]) == OPEN_EV
big = row(f'<span style="width: 52px; height: 52px; flex: none; border-radius: 16px; background: {MINT}; color: {NAVY}; display: flex; align-items: center; justify-content: center">{ic("truck", 26, 2.2)}</span>', grow(txt("Moving", 26, 700, "#fff", "line-height: 30px"), txt(f"{OPEN_EV} open · none late", 13, 600, ON), gap=0), gap=12)
p6 = k.phone(p.opened("Orders", f"Sat 17 Oct · {EV}", big, p.columns(EV, len(DEL))),
             k.body(k.sec("Open orders", str(OPEN_EV)), p.rows(*[p.order_row(st, o) for st, _ in day.STAGES[EV] for o in O[st]]), p.delivered(DEL), gap=8, pad="10px 16px 0"))

# ── 7 · the evening summary: a phone's own push, so an icon, a title, one line ─
p7 = k.phone(p.lock(SUM, "Saturday 17 October", p.notice(f"Closed · {n(SHORT)} short · Orders moving", f'{len(look)} stand out<br>{CEM["word"]} · {CEM["what"]} · {CEM["was"]} → {CEM["now"]}')))
PLAIN = 24                                                                          # handover.md's plain day: not this sample day
others = col(p.otherday("Another day · a plain one", SUM, "A weekday", p.notice(f"All as usual · {PLAIN} decided")), extra="margin-top: 6px")

# ── beside the second row: the five-second check ─────────────────────────────
five = col(txt("The first five seconds", 20, 700), p.question("Is the money right?", "cash", f"{n(SHORT)} short · {n(HAND)}", "look", ["Not closed by 08:00", "Closed short or over"], "Money · phone 5"),
           p.question("Are orders moving?", "truck", f"Moving · {OPEN_EV} open", "good", ["An order past its stage limit"], "Orders · phone 6"),
           p.question("Anything unusual?", "eye", f"{len(look)} stand out of {len(done)}", "look", ["At least one stands out"], "Worth a look, on Today"), others, gap=14, extra="width: 360px; flex: none; padding-top: 23px")
C = day.CEMENT
assert f'{C["was"]}%' == CEM["was"] and look[3]["id"] == 24
pieces = col(p.piece("2 · 10 seconds later", f"then the row leaves · {len(look) - 1} left", p.rows(settled, p.entry(KATO), p.entry(NAN))),
             p.piece("2 · On Ruth’s phone", "sent when Undo runs out", f'<div style="background: {NAVY}; border-radius: 22px; padding: 4px">{p.notice("Joseph put it back", AGAIN)}</div>'),
             p.piece("1 · The limit put back", "1 tap · 10 seconds later", p.rows(p.heard(NAN, p.short(NAN["what"]), f'{NAN["was"]} again', "Ruth, Grace", LIM_AGAIN))), gap=20)

# ── states ───────────────────────────────────────────────────────────────────
W = lambda *r: p.rows(*r)
later = k.chip("Not sent yet", "warn", "clock")
s1 = k.states({
    "default": W(p.entry(CEM)), "pressed": W(p.entry(CEM, p.putback("pressed"))),
    "disabled": W(p.entry(CEM, p.putback("off"), tag=k.chip("Ruth just changed it", "plain", "clock"))),
    "sending": W(p.entry(CEM, k.pill("", "busy", "spin", label="Sending"))),
    "success": undoing,
    "error": W(p.entry(CEM, p.putback(t="Try again", icon="retry"), tag=k.chip(f'Not saved · still {CEM["now"]}', "bad"))),
    "offline": W(p.entry(CEM, p.putback(t="Undo"), mid=k.was_now(CEM["now"], CEM["was"], 13), tag=later)),
    "empty": k.empty("check", "All as usual", f"{len(day.until(EARLY))} decided")},
    {"default": taps("Put a markup back"), "pressed": "one tap, no second screen", "disabled": "for as long as Ruth is saving", "success": "ring and words count down together", "error": "the price did not move", "offline": "kept on this phone, sent by itself", "empty": "phone 4 · first thing"})
s2 = k.states({
    "default": stuck(), "pressed": stuck(p.callpill(who, tone="pressed")),
    "disabled": stuck(p.callpill(who, t="Add number", icon="plus")), "sending": stuck(k.pill("Calling", "busy", "spin", extra=p.TIGHT)),
    "success": stuck(sub=txt("Called 09:41", 13, 700, GOOD)),
    "error": k.banner("Call didn’t start", "", "bad", "alert") + stuck(p.callpill(who, t="Try again", icon="retry")),
    "offline": k.banner("No signal", f"As of {MO}", "warn", "wifi") + stuck(),
    "empty": k.empty("truck", "Moving", f"{OPEN_EV} open · none late")},
    {"default": "Call 1", "disabled": "no phone yet: opens their page at it, and Save comes back", "sending": "the phone’s own call opens", "success": "back from the call", "offline": "a call needs no internet", "empty": "phone 1"})
tl = lambda *a: f'<div style="background: {NAVY}; border-radius: 20px; padding: 6px; display: flex; flex-direction: column; gap: 8px">{"".join(a)}</div>'
ALL = k.verdicts(money_v, orders_v, decided_v(len(look)))
gray = lambda s: k.verdict(s, "–", "–", "none")
press = money_v.replace("rgba(255,255,255,.05)", "rgba(255,255,255,.18)").replace("flex: 1; min-width: 0; min-height", "transform: scale(.97); flex: 1; min-width: 0; min-height", 1)
wait = lambda s: k.verdict(s, "Reading", "", "none").replace(k.ic("minus", 14, 2.6), k.ic("spin", 14, 2.6))
as_of = lambda t, c=ON: row(ic("clock", 14, 2, c), txt(t, 12, 700, c), gap=6, extra="padding: 0 8px 4px")
s3 = k.states({
    "default": tl(ALL), "pressed": tl(k.verdicts(press, orders_v, decided_v(len(look)))),
    "disabled": tl(k.verdicts(gray("Money"), orders_v, decided_v(len(look)))), "sending": tl(k.verdicts(*map(wait, ("Money", "Orders", "Decided")))),
    "success": tl(ALL, as_of(f"As of {EV}", MINT)),
    "error": k.banner("Couldn’t read the shop", "", "bad", "alert", k.pill("Try again", "navy", "retry", extra=p.TIGHT)) + tl(ALL, as_of("As of 18:40", AMBER)),
    "offline": k.banner("No signal", "As of 18:40", "warn", "wifi") + tl(ALL),
    "empty": tl(k.verdicts(k.verdict("Money", "No money", "0", "none"), k.verdict("Orders", "No orders", "0 open", "none"), k.verdict("Decided", "None", "0", "none")))},
    {"default": "a tile opens its page", "pressed": "Money · phone 5", "disabled": "the books are being restored", "success": "read again", "error": "the last figures stay", "offline": "reads again by itself", "empty": "a new shop"})

# ── 8 · the owner's own sheet, from the face ─────────────────────────────────
p8 = k.phone(p.you(evening(len(look)) + k.body(p.sec("Worth a look", str(len(look))), p.rows(*map(p.entry, look[:3])), **TIGHT)))
s4 = k.states({
    "default": p.alerts() + p.signout(), "pressed": p.alerts() + p.signout("pressed"),
    "disabled": p.alerts() + k.banner("Not sent yet", f'{CEM["word"]} · {CEM["what"]}', "warn", "wifi", k.pill("Undo", "line", "undo", extra=p.TIGHT)) + p.signout("off", "Send 1 first"),
    "sending": p.alerts() + p.signout("busy", "Signing out"), "success": k.empty("lock", "Signed out", "the sign-in page opens"),
    "error": p.alerts() + k.banner("Not signed out", "You are still signed in", "bad", "alert") + p.signout(t="Try again"),
    "offline": p.alerts() + k.banner("No signal", "Sign out still works", "warn", "wifi") + p.signout(),
    "empty": p.myname("") + p.alerts(False, "Off on this phone", k.pill("Turn on", "line", "", extra=p.TIGHT)) + p.alerts(False, "Only in the phone app", k.chip("Off", "warn"))},
    {"default": "tap a face: 1 · sign out: 1 more", "pressed": "one tap, no second question", "disabled": "said with no signal, not sent yet", "error": "nothing lost", "offline": "nothing waits to be sent", "empty": "no name yet · in the phone app · in a browser"})

# ── the board ────────────────────────────────────────────────────────────────
AS = "18:40"
off = k.phone(p.hero("Good evening, Joseph", AS, [money_v, orders_v, decided_v(len(look))], "offline"),
              k.body(k.banner(f"As of {AS}", "", "warn", "wifi"), p.rows(p.entry(CEM, p.putback(t="Undo"), mid=k.was_now(CEM["now"], CEM["was"], 13), tag=later), p.entry(KATO), p.entry(NAN)), *moving[:2], gap=9, pad="12px 16px 0"), k.tabbar("Today"))
scores = f'<div style="width: 360px; height: 740px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 16px; margin-top: 23px"><!--SCORES--></div>'
first = row(k.page(1, "Evening", EV, p1, f"Shop healthy? {taps('Know if the shop is healthy')} · Put back {taps('Put a markup back')}"), k.page(2, "Put back", EV, p2, "Undo 1, for 10 s · 8 left"),
            k.page(3, "One order stuck", MO, p3, f"Call {taps('Call who decided')}"), k.page(4, "Friday not closed", EARLY, p4, f"Call {taps('Call who decided')}"), gap=40, a="flex-start")
second = row(k.page(5, "Money", EV, p5, "Tile 1 · look only"), k.page(6, "Orders", EV, p6, "Tile 1 · look only"), k.page(7, "Evening summary", SUM, p7, "Tap 1 → Today"), five, gap=40, a="flex-start")
top = col(k.ids("Comes in", [(1, "Price set"), (2, "Markup"), (4, "Limit"), (6, "On credit"), (9, "Voided"), (22, "Closed")], "in"),
          k.ids("Goes back", [(2, AGAIN), (4, LIM_AGAIN)], "out"), gap=8, extra="align-items: flex-end")
bars = k.taps([(j, *TAP[j]) for j in ("Know if the shop is healthy", "See what stands out", "Put a markup back", "Put a limit back", "Call who decided")])
main = col(first, second, p.head("1 · 2", "Put back · Undo 10 s"), s1, p.head("1 · 3 · 4 · 5", "Call"), s2, p.head("1 · 5 · 6 · 7", "The three answers"), s3, p.head("8", "You"), s4, gap=20, extra="width: 1560px; flex: none")
side = col(scores, f'<div style="height: 44px"></div>', pieces, k.page(1, "No signal", EV, off, "sent by itself when signal is back"), k.page(8, "You", EV, p8, "The face at top right · 1 tap"), gap=20)
print(k.board("Today", "Today", "owner.html · tab 1 of 3 · Sat 17 Oct · mirrors Agent Today", row(main, side, gap=40, a="flex-start") + bars, h=4000, top=top))
