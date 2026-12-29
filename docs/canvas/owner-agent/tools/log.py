"""The Log board: every decision of Sat 17 Oct 2026, who made it, what it was before, and stepping in. A log, never a queue."""
import kit as k, day, flows
from kit import *
from log_parts import *

look, ruth = day.look(T), day.by("RN", T)
dec = len(day.until(T))
MK_, ON_, VOID, REF = BY[28], BY[3], BY[25], BY[27]
word = {n_[0]: n_[3] for n_ in flows.K}

# ── 1 · the day ──────────────────────────────────────────────────────────────
rout = [(w, len(day.routine(T, w))) for w in ("RN", "EA", "ML", "24")]
LEAD = 5
assert len(look) > LEAD and sum(c for _, c in rout) + len(look) == dec
chips_ = [("All", dec)] + [(day.NAMES[w], len(day.by(w, T))) for w in day.NAMES]          # tiles() asserts they add up
p1 = k.phone(log_hero(dec, len(look)), k.body(tiles(chips_), k.sec("Worth a look", str(len(look))), look_card([look_row(e) for e in look[:LEAD]], more=len(look) - LEAD), usual("As usual", rout), gap=8, pad="10px 16px 0"), k.tabbar("Log"))

# ── 2 · Ruth's 17 ────────────────────────────────────────────────────────────
SHOWN = 5
flagged, plain = [e for e in ruth[::-1] if e["why"]], [e for e in ruth[::-1] if not e["why"]]
p2 = k.phone(k.body(k.strip(f"Ruth · {len(ruth)}", "Sat 17 Oct", av("RN", 44), call_pill(), close="back"), tiles(kinds(ruth)), k.sec("Worth a look", str(len(flagged))), thin_card(flagged, flag=True, h=54), k.sec("As usual", str(len(plain))), thin_card(plain[:SHOWN], len(plain) - SHOWN, h=48), gap=8, pad="14px 16px 0"))

# ── 3 · one decision ─────────────────────────────────────────────────────────
also = [e for e in day.until(T) if e["what"].startswith("Cement 50 kg") and e["id"] != 28][::-1]
callr = k.round_btn("call", "plain", 44, "Call Ruth")
RT = lambda p: k.told("Ruth", f"Markup · {MK_['what']} · {p}% again", True)
pct = lambda p: f"{p}%"
gap_ = lambda m: f'<div style="padding-top: 12px">{m}</div>'
was_card = sides(side("Was", pct(C["was"]), "", "was"), side("Now", pct(C["now"]), ""), gap_(track(C["now"], C["was"])), earns(C["was"], C["now"]))
also_ = col(k.sec("Cement today", str(len(also))), thin_card(also, same=True), gap=6)


def back_dock(state="ready", t="Put back", inline=False, told=None):
    return k.stepdock("Goes back to", mono(f'{C["was"]}% · {f(C["was_price"])}', 22, 600, "#fff"), told or RT(C["was"]), t, state, inline, ghost("Another value"))


p3 = k.phone(k.sheet(top(MK_, MK_["what"], "", callr), row(k.why(reason(MK_))), was_card, also_, gap=12), back_dock())

# ── 4 · another value ────────────────────────────────────────────────────────
PICK = 22
assert price(PICK) == 41_480
tiles_ = pick_tiles([(p, pct(p), f(price(p)), {C["now"]: "Now", C["was"]: "Was", PICK: "New"}.get(p, "")) for p in range(20, 28)], PICK)


def set_dock(p=PICK, state="ready", t="", inline=False, icon="check"):
    v = mono(f"{p}% · {f(price(p))}", 22, 600, "#fff") if p else mono("—", 22, 600, ON)
    b = k.white_btn(t or f"Set {p}%", {"busy": "", "off": ""}.get(state, icon), state)
    return k.dock(row(grow(txt("New markup", 12, 600, ON), v), pill("Type it", "ghost", "edit", extra="padding: 0 14px"), a="flex-end"), k.told("Ruth", f"Markup · {MK_['what']} · {p}%", True) if p else k.told("Ruth", "Markup", True), b, inline=inline)


p4 = k.phone(k.sheet(k.strip(MK_["what"], f'Ruth · Markup {MK_["t"]}', av("RN", 44), "", close="back"), card(track(C["now"], C["was"], PICK), earns(C["now"], PICK), pad="12px 14px"), row(txt("Markup", 17, 700, INK, "flex: 1"), txt("Price a bag", 13, 600, SOFT), extra="padding: 0 4px"), tiles_, gap=12), set_dock())

# ── 5 · put back ─────────────────────────────────────────────────────────────
both = thread([("RN", MK_["t"], "Ruth · Markup", k.was_now("25%", "20%", 14), "", ""),
               ("JM", T, "Joseph · Put back", k.was_now("20%", "25%", 14), "", "good")])
p5 = k.phone(k.sheet(top(MK_, MK_["what"], "", callr), sides(side("Was", "20%", "", "was"), side("Now", "25%", "", "back"), track(25, 25, None, True), earns(C["now"], C["was"], GOOD)), both, also_, gap=10),
             f'<div style="position: absolute; left: 16px; right: 16px; bottom: 16px">{undo_bar("25% again")}</div>')

# ── 6 · can't be put back ────────────────────────────────────────────────────
KATO = VOID["what"]
bill, backs = VOID["amount"], REF["amount"]
left = bill - backs
o0, o1 = day.A.owes(KATO, "14:19"), day.A.owes(KATO, VOID["t"])
assert o0 - o1 == left and REF["ref"] == VOID["ref"] == "#0545"
ASKED = "14:05"                                         # the Manager canvas: Esther asked, "entered twice with #0544"


def key(c, a, v): return row(f'<span style="width: 10px; height: 10px; border-radius: 3px; background: {c}"></span>', col(txt(a, 12, 600, SOFT), mono(f(v), 15), gap=0), gap=8, a="flex-start", extra="flex: 1")


void_bill = card(row(grow(txt("Bill #0545", 13, 600, SOFT), mono(f(bill), 26, 600, FAINT, "text-decoration: line-through; text-decoration-thickness: 2px")), k.chip("Entered twice", "plain", "swap"), a="flex-start"),
                 f'<div style="padding: 10px 0">{k.bar([(backs / bill, AMBER), (left / bill, DASH)], 12)}</div>', row(key(AMBER, "Paid, refunded", backs), key(DASH, "Never paid", left)),
                 row(txt(f'Kato owed · {VOID["t"]}', 13, 600, SOFT, "flex: 1"), k.was_now(f(o0), f(o1), 15), extra=f"border-top: 1px solid {LINE}; margin-top: 12px; padding-top: 10px"), pad="12px 14px")
trail = thread([("EA", ASKED, "Asked", txt("Same as #0544", 12, 600, SOFT), "", ""),
                ("RN", VOID["t"], VOID["word"], k.told("Esther, Grace", "Voided", done=True), mono(f(bill), 15, 600, INK, "text-decoration: line-through"), ""),
                ("EA", REF["t"], REF["word"], k.told("Grace, Ruth", "Refund given", done=True), mono("−" + f(backs), 15), "")])


def call_dock(who="RN", state="ready", t="", inline=False, icon="call", sub="Can’t be put back"):
    return k.dock(row(col(txt(sub, 12, 600, ON), txt(VOID["instead"], 20, 700, "#fff"), gap=2, extra="flex: 1"), av(who, 40, "rgba(255,255,255,.3)")), k.white_btn(t or f"Call {k.PEOPLE[who][2]}", "" if state == "busy" else icon, state), inline=inline)


p6 = k.phone(k.sheet(k.strip(KATO, f'Ruth · Voided {VOID["t"]}', av("RN", 44)), row(k.why(VOID["why"])), void_bill, trail, gap=10), call_dock())

# ── 7 · a limit ──────────────────────────────────────────────────────────────
lim, used, days_ = 1_500_000, ON_["amount"], 14
assert ON_["now"] == f"{f(lim)} · {days_} d" and ON_["ref"] in day.ORDERS_1905["Delivered today"]
LT = hears("Ruth, Grace", next(n_[8] for n_ in flows.K if n_[0] == 6))
assert ON_["was"] == "Cash only"
use_card = sides(side("Was", ON_["was"], "", "was"), side("Now", f(lim), ""), f'<div style="border-top: 1px solid {LINE}; margin: 12px 0"></div>', row(grow(txt("On credit now", 13, 600, SOFT), mono(f(used), 20)), col(txt("Left", 13, 600, SOFT), mono(f(lim - used), 15), gap=2, extra="align-items: flex-end")), f'<div style="padding: 10px 0 14px">{k.bar([(used / lim, NAVY)], 12)}</div>', day_cells(days_, "From Sun 18 Oct", f"{days_} days · Sat {17 + days_} Oct"))
asked_ = thread([("MK", "09:15", "Asked", txt("#0551 · truck at the gate", 12, 600, SOFT), "", ""), ("RN", ON_["t"], ON_["word"], col(k.told("Grace", "On credit", done=True), k.sees("Musa", "On credit", done=True), gap=2), "", "")])
p7 = k.phone(k.sheet(k.strip("Nansana Hardware", f'Ruth · On credit {ON_["t"]}', av("RN", 44), callr), row(k.why(ON_["why"]), k.chip("#0551 stays on credit", "plain", "truck")), use_card, asked_, gap=12),
             k.stepdock("Goes back to", txt(ON_["was"], 20, 700, "#fff"), LT, "Put back", extra=ghost("Another value")))

# ── 8 · search ───────────────────────────────────────────────────────────────
hits = [e for e in day.until(T) if "Kato" in e["what"]]
assert [e["id"] for e in hits] == [11, 25, 27, 31]
orders = sorted({e["ref"] for e in hits}, key=lambda r: -max(e["id"] for e in hits if e["ref"] == r))


def order_card(ref):
    es = [e for e in hits[::-1] if e["ref"] == ref]
    def r(e):
        return row(av(e["who"], 28), mono(e["t"], 12, 500, FAINT, "width: 37px; flex: none"), txt(e["word"], 15, 700, INK, "flex: 1; white-space: nowrap"), figures(e), ic("chev", 16, 2.2, FAINT), gap=8, extra="min-height: 46px")
    y = next((k.why(e["why"]) for e in es if e["why"]), "")
    return card(row(mono(ref, 13, 600, SOFT, "flex: 1"), y, extra="min-height: 26px"), *(r(e) for e in es), pad="7px 12px 4px")


kc = [("All", len(hits))] + [(day.NAMES[w], sum(e["who"] == w for e in hits)) for w in ("RN", "EA", "24")]
kato = card(row(k.tile("KC", "blue", 44), grow(txt(KATO, 16, 700), mono("Sat 17 Oct", 12, 500, FAINT)), txt(f"{len(hits)} decisions", 15, 700), gap=12), f'<div style="height: 12px"></div>', day_line(hits), pad="12px")
p8 = k.phone(k.body(row(k.round_btn("back", "white", 48, "Back"), search("Kato", True), gap=10), kato, *([tiles(kc)] if len(hits) >= 10 else []), *(order_card(o) for o in orders), gap=10, pad="14px 16px 0"))

# ── 9 · another day ──────────────────────────────────────────────────────────
# October 2026 starts on a Thursday. Bars and marks as the strip has them: amber where something stood out; the shop is shut on Sundays.
AMBER_DAYS = {d for _, d, _, a in WEEK if a} | {17}
MARK = f'<span style="width: 14px; height: 4px; border-radius: 3px; background: {AMBER}"></span>'
LEGEND = f'<span style="display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: {SOFT}">{MARK}stands out</span>'


def day_cell(d, on=17, last=17, tone="", first=3):
    """A day as a button, 44 x 48: open today is navy, ahead and shut are grey with no box."""
    dead = d > last or (d + first - 1) % 7 == 6 or tone == "wait"
    bg, fg = (NAVY, "#fff") if d == on and not dead else (TILE if tone == "wait" and d <= last else "transparent", FAINT) if dead else ("#fff", INK)
    line = f"1px solid {LINE}" if not dead and d != on else "1px solid transparent"
    return (f'<button type="button" aria-label="{d} Oct"{" disabled" if dead else ""} style="height: 48px; padding: 0; border: {line}; border-radius: 12px; background: {bg}; color: {fg}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px">'
            f'{mono(d, 15, 600, fg, "line-height: 18px")}{MARK if d in AMBER_DAYS and not dead else "<span style=\"height: 4px\"></span>"}</button>')


def month(name="October", tone="", days=31, first=3):
    names = "".join(f'<span style="text-align: center; font-size: 12px; font-weight: 600; color: {SOFT}">{n_}</span>' for n_ in ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"))
    grid_ = lambda x, g: f'<div style="display: grid; grid-template-columns: repeat(7,1fr); gap: {g}px 3px">{x}</div>'
    step = lambda i, lab, off=False: f'<button type="button" aria-label="{lab}"{" disabled" if off else ""} style="width: 44px; height: 44px; border: 0; border-radius: 99px; background: {"transparent" if off else TILE}; color: {FAINT if off else INK}; display: flex; align-items: center; justify-content: center">{ic(i, 20)}</button>'
    return col(row(step("back", "The month before"), txt(name, 17, 700, INK, "flex: 1; text-align: center"), step("chev", "The month after", not tone)), grid_(names, 0), grid_('<span></span>' * first + "".join(day_cell(d, tone=tone, first=first) for d in range(1, days + 1)), 4), gap=10)


p9 = k.phone(k.sheet(k.strip("Another day", "Sat 17 Oct"), month(), row(LEGEND, extra="padding: 0 4px"), gap=16))
READ_ = row(ic("spin", 18, 2.2, SOFT), txt("Looking", 14, 700, SOFT), extra="padding: 0 4px")

# ── states ───────────────────────────────────────────────────────────────────
NS = lambda: k.chip("Not sent yet", "warn", "clock")
one = lambda *a, **kw: look_card([look_row(MK_, *a, **kw)], 9)
step_states = k.states(dict(
    default=one() + set_dock(inline=True),
    pressed=one(back_pill("pressed")) + set_dock(state="pressed", inline=True),
    disabled=one(back_pill("off"), last=k.chip("Already 25%", "plain", "check"), sub=mono("25%", 12)) + set_dock(20, "off", "Same as now", True),
    sending=one(back_pill("busy"), last=k.chip("Sending", "plain")) + set_dock(state="busy", t="Sending", inline=True),
    success=undo_bar("Set · 22%") + undo_bar("25% again") + look_card([look_row(MK_, " ", last=k.chip("25% again", "good", "check"), sub=k.was_now("20%", "25%", 13))], 9) + row(k.told("Ruth", "Markup · Cement 50 kg · 25% again", done=True), extra="padding: 0 4px"),
    error=k.banner("Not saved · still 20%", "", "bad", "alert") + one(pill("Try again", "line", "retry", extra=BP)) + set_dock(t="Try again", inline=True, icon="retry"),
    offline=k.banner("Not sent yet", "Kept on this phone · As of 18:40") + one(pill("Undo", "line", "undo", extra="padding: 0 12px"), last=NS(), sub=k.was_now("20%", "25%", 13)) + set_dock(state="off", t="22% · Not sent yet", inline=True),
    empty=k.empty("check", "All as usual", "nothing to put back"),
), dict(default="row 1 tap · value 3", pressed="darkens under the thumb", disabled="same value: nothing to do", sending="the row holds its place", success="Undo 10 s · then Ruth hears", error="nothing lost", offline="sends by itself", empty="no row, no button"))

crow = lambda act=None, last="": look_card([look_row(VOID, act, last)], 9)
call_states = k.states(dict(
    default=crow() + call_dock(inline=True),
    pressed=crow(call_pill("pressed")) + call_dock(state="pressed", inline=True),
    disabled=crow(pill("Add number", "line", "plus")) + call_dock(t="Add Ruth’s number", icon="plus", inline=True),
    sending=crow(call_pill("busy")) + call_dock(state="busy", t="Calling Ruth", inline=True),
    success=crow(last=k.chip("Called 19:06", "good", "check")) + call_dock(inline=True, t="Call again"),
    error=k.banner("Call didn’t start", "", "bad", "alert") + call_dock(t="Try again", icon="retry", inline=True),
    offline=k.banner("No signal", "As of 18:40", "warn", "wifi") + call_dock(inline=True),
    empty=k.empty("call", "No number yet", "Ruth · Manager", pill("Add", "line", "plus")),
), dict(default="1 tap from the row", pressed="darkens under the thumb", disabled="Ruth has no number in Team", sending="the phone’s own dialler", success="nothing changes in the books", error="the phone refused it", offline="a call needs no internet", empty="opens Ruth in Team"))

find = lambda *a, **kw: row(search(*a, **kw))
open_row = lambda e=BY[31], x="": thin_card([e], 0, True)
skel = "".join(f'<div style="height: 44px; display: flex; align-items: center; gap: 10px"><span style="width: 28px; height: 28px; border-radius: 99px; background: {TILE}"></span><span style="width: {w}px; height: 12px; border-radius: 6px; background: {TILE}"></span></div>' for w in (170, 130))
press_row = f'<div style="background: {TILE}; border: 1px solid {DASH}; border-radius: 16px; padding: 0 12px">{thin(BY[31], True)}</div>'
find_states = k.states(dict(
    default=find() + open_row(), pressed=find("", True) + press_row, disabled=find("K", True) + row(txt("One more letter", 13, 600, SOFT), extra="padding: 0 4px"),
    sending=find("Kato", True) + card(row(ic("spin", 18, 2.2, SOFT), txt("Looking", 14, 700, SOFT), extra="min-height: 36px"), skel, pad="4px 12px"),
    success=find("Kato") + thin_card(hits[::-1][:2], 0, True), error=find("Kato") + k.banner("Log didn’t open", "", "bad", "alert", pill("Try again", "line", "retry", extra="padding: 0 12px")),
    offline=find("Kato") + k.banner("As of 18:40", "Kept on this phone") + open_row(), empty=find("Katoo") + k.empty("search", "No decision about Katoo", "Sat 17 Oct"),
), dict(default="a name, an item or an order", pressed="the whole line opens it", success="newest first", error="what was typed stays", offline="searches what was read"))


def headd(nums, t): return row(f'<span style="height: 28px; padding: 0 12px; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center">{nums}</span>', txt(t, 17, 700), gap=10)


# ── beside the second row: the other values ──────────────────────────────────
def typed():
    v = mono(f'30% · {f(price(30))}', 22, 600, "#fff")
    return k.dock(row(grow(txt("New markup", 12, 600, ON), v)), k.keypad(44, True).replace(">000<", ">.<"), k.told("Ruth", "Markup · Cement 50 kg · 30%", True), k.white_btn("Set 30%", "check"), inline=True)


def limits():
    vs = [1_000_000, 1_240_000, 1_500_000, 2_000_000]
    return col(pick_tiles([(v, f"{v / 1e6:g}M", f(v), {1_500_000: "Now", used: "Used"}.get(v, "")) for v in vs], 1_240_000),
               k.dock(row(grow(txt("New limit", 12, 600, ON), mono(f"{f(1_240_000)} · {days_} d", 20, 600, "#fff")), pill("Type it", "ghost", "edit", extra="padding: 0 14px"), a="flex-end"), hears("Ruth, Grace", "Limit · Nansana Hardware · 1,240,000"), k.white_btn("Set 1,240,000", "check"), inline=True), gap=12)


def piece(label, m, note): return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{label}</div>', f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; padding: 14px">{m}</div>', mono(note, 12, 500, SOFT))


NT = {j: f"{j} · {a if a is not None else 'can’t'} → {b}" for j, a, b, _ in flows.T}
row1 = [k.page(1, "The day", T, p1, NT["Put a markup back"]), k.page(2, "Ruth’s 17", T, p2, "Everything one person decided · 2 → 1"), k.page(3, "One decision", T, p3, "Put back · 1 tap, Undo 10 s"), k.page(4, "Another value", T, p4, NT["Set another value"])]
row2 = [k.page(5, "Put back", T, p5, "Undo 10 s · both lines stay"), k.page(6, "Can’t be put back", T, p6, NT["Call who decided"]), k.page(7, "A limit", T, p7, NT["Put a limit back"]), k.page(8, "Search", T, p8, "Every decision about Kato · 2 taps")]
grid = lambda *c: f'<div style="display: flex; gap: 40px; align-items: flex-start">{"".join(c)}</div>'
jobs = ["Put a markup back", "Put a limit back", "Set another value", "Call who decided", "See yesterday’s log"]
top_ = col(k.ids("Comes in", [(1, "Price approved"), (2, "Markup"), ("4 6", "Limit · On credit"), (9, "Voided"), (22, "Closed"), (25, "Refund given")], "in"), k.ids("Goes back", [(2, "25% again"), (4, "Cash only again")], "out"), gap=8, extra="align-items: flex-end")
k.board("Log", "Log", "owner.html · tab 2 of 3 · Sat 17 Oct · mirrors Agent Clients and Client",
        grid(*row1, f'<div style="width: 360px; box-sizing: border-box; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 14px; min-height: 40px"><!--SCORES--></div>')
        + grid(*row2, col(piece("4 · Type it", typed(), "for a value not on a tile"), piece("7 · Another limit", limits(), "the same three taps"), gap=20))
        + grid(col(headd("1 · 3 · 4 · 5 · 7", "Put back, or set another value"), step_states, gap=20), k.page(9, "Another day", T, p9, NT["See yesterday’s log"].replace("yesterday’s", "any day’s").replace("2 → 2", "3 taps")))
        + grid(col(headd("1 · 2 · 6", "Call who decided"), call_states, gap=20), col(piece("9 · Reading", month("September", "wait", 13, 1) + '<div style="height: 12px"></div>' + READ_, "the month before · its days wait"), piece("9 · No signal", k.banner("No signal", "Last 7 days on this phone", "warn", "wifi"), "a day not read stays grey"), piece("9 · Error", k.banner("Log didn’t open", "", "bad", "alert", pill("Try again", "line", "retry", extra="padding: 0 12px")), "the days read stay"), gap=20))
        + headd("2 · 8", "Find and open") + find_states
        + k.taps([(j, a, b) for j, a, b, _ in flows.T if j in jobs]), h=4074, top=top_)
