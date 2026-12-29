"""Team & rules: who works here, the shop's numbers, set-up, and the permanent things. Run: python3 team.py"""
import kit as k, day, flows
from kit import *
from team_parts import *

wage = {i: v for i, _, v in day.TEAM}
OUT = {g[0]: g for g in flows.G}
hears = lambda g, who, **kw: told(who, OUT[g][6], **kw)
who = lambda r: dict(day.ROLES)[r]

# ---- 1 Team & rules
nums = plate(number("target", "Shop’s goal", "JM", n(day.GOAL), last="first"), number("tag", "Prices a day", "ML", 6), number("percent", "Shop’s markup", "RN", "25%"),
             number("lock", "Hold credit after", "RN", "21 days"), number("moon", "Evening summary", "JM", "19:00"))
ROWS = [("Manager", "Accounts", "Sourcing", "Drivers"), ("Buyer", "Sales", "Store")]
people = col(*(row(*(team(r, who(r), len(who(r))) for r in rs), gap=6) for rs in ROWS), gap=6)
assert sorted(r for rs in ROWS for r in rs) == sorted(r for r, _ in day.ROLES)
assert sum(len(p) for _, p in day.ROLES) == len(day.TEAM) and PAYROLL == sum(wage.values())
saverow = lambda p, sub, t="cloud", tn="good": card(row(tile(t, tn, 38), grow(txt("Save a copy", 15, 700), sub), p, gap=10), pad="7px 8px 7px 10px")
last_copy = mono(f"Last {COPY}", 12, 500, FAINT)
p1 = phone(body(k.head("Team &amp; rules", pill("Hire", "navy", "plus")),
                row(txt(f"{len(day.TEAM)} people", 15, 700), row(mono(n(PAYROLL), 15), txt("a month", 12, 600, SOFT), gap=5), extra="justify-content: space-between; padding: 0 4px"), people,
                col(row(txt("Numbers", 15, 700), txt("Set by", 12, 700, SOFT, "width: 62px; margin-right: -4px"), extra="justify-content: space-between; padding: 0 4px"), nums, gap=6),
                saverow(pill("Save", "line", "in"), last_copy), row(half("sliders", "Set-up"), half("trash", "Delete or restore"), gap=8),
                gap=10, pad="12px 16px 0"), tabbar("Team & rules"))

# ---- 2 Ruth
RN = day.by("RN", "19:05"); out_ = [e for e in RN if e["why"]]
figs = (fig("Pay a month", n(wage["RN"]), "Esther hears", first=True, edit=True), fig("Decided", len(RN), "today"), fig("Stand out", len(out_), "today", AMBER))
more = len(RUTHS) - len(JOBS)
groups = lambda off="", note="": "".join(group(*g, off=off, note=note) for g in GROUPS)
rhead = person("RN", "", *figs) + day_seg()
p2 = phone(over(rhead, body(groups(), k.fold("Not used today", str(more)), gap=6, pad="7px 16px 0"), top=18))

# ---- 3 Void, switched off: the same page, the note opened under its row
p3 = phone(over(rhead, body(groups("Void", only_you()), gap=6, pad="7px 16px 0"), top=18))

# ---- 4 Hire
HIRE, HPAY = "Allan Mugisha", wage["JN"]
ricons = [("Sales", "chat"), ("Store", "box"), ("Buyer", "wallet"), ("Driver", "truck"), ("Manager", "check"), ("Accounts", "book"), ("Sourcing", "search")]
rl = lambda q, c: f'<div style="display: grid; grid-template-columns: repeat({c},1fr); gap: 6px">{"".join(role(r, i, r == "Store") for r, i in q)}</div>'
roles = col(rl(ricons[:4], 4), rl(ricons[4:], 3), gap=6)
paychip = lambda i, on: f'<button type="button" aria-pressed="{"true" if on else "false"}" style="flex: 1; height: 44px; border-radius: 12px; padding: 0 8px; border: {"2px solid " + NAVY if on else "1px solid " + LINE}; background: #fff; color: {INK}; display: flex; align-items: center; justify-content: center; gap: 6px">{av(i, 24)}{txt(k.PEOPLE[i][2], 13, 700)}{mono(f"{wage[i] // 1000}k", 13)}</button>'
payhire = card(row(tile("coins", "plain", 34), grow(txt("Pay a month", 12, 600, SOFT), mono(n(HPAY), 17), gap=1), gap=10), row(txt("Same as", 12, 600, SOFT, "white-space: nowrap"), paychip("JN", True), paychip("MK", False), gap=8, extra="margin-top: 8px"), pad="10px 12px")
p4 = phone(body(k.strip("Hire", "", close="x"),
                inp("user", "Name", txt(HIRE, 16, 700)), inp("phone", "Phone", mono("+256 7•• ••• •42", 16)), txt("Role", 13, 700, SOFT, "padding: 2px 4px 0; margin-bottom: -6px"), roles,
                payhire,
                row(txt("Allan gets", 13, 700, SOFT), told("Allan", "Store app link"), extra="justify-content: space-between; padding: 4px 4px 0"),
                bubble(f"Hi {HIRE.split()[0]}, you are in the team at Mukasa Hardware. Open your Store app:", f'<span style="color: #1A5A8A; text-decoration: underline; font-weight: 700">Your link</span>'), gap=11, pad="14px 16px 0"),
           f'<div style="position: absolute; left: 16px; right: 16px; bottom: 18px; display: flex; flex-direction: column; gap: 10px">{row(txt("Wages", 13, 600, SOFT), k.was_now(n(PAYROLL), n(PAYROLL + HPAY), 15), extra="justify-content: space-between; padding: 0 4px")}<span style="padding: 0 4px 4px">{sees("Esther, Ruth", f"{len(day.TEAM) + 1} people")}</span>{wide("Send link", "green", "whats")}</div>')

# ---- 5 November's goal
SOLD, G2 = day.sold("19:05"), day.NOV_GOAL
OCT_D, NOV_D = round(SOLD / (31 - day.DAYS_LEFT)), round(G2 / 30)
def gt(a, v, c, on=False): return f'<button type="button" style="flex: 1; min-width: 0; height: 52px; border-radius: 14px; border: 1.5px solid {MINT if on else "rgba(255,255,255,.1)"}; background: rgba(255,255,255,{.12 if on else .06}); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px">{txt(a, 12, 600, c)}{mono(v, 15, 600, "#fff")}</button>'
rest = day.GOAL - sum(s[3] for s in day.SELLERS)
shares = [(i, nm, g, c) for (i, nm, _, g), c in zip(day.SELLERS, ("#1A5A8A", "#0E5E57", "#7A3268"))]
assert sum(g for _, _, g, _ in shares) + rest == day.GOAL and rest > 0
share = card(row(txt("October, shared by Ruth", 14, 700, INK, "flex: 1"), av("RN", 26)), f'<div style="margin: 10px 0">{k.bar([(g / day.GOAL, c) for _, _, g, c in shares] + [(rest / day.GOAL, DASH)], 10)}</div>',
             row(*(row(av(i, 24), mono(short(g), 13), gap=5) for i, _, g, _ in shares), row(ic("shop", 18, 2, SOFT), mono(short(rest), 13), gap=5), extra="justify-content: space-between"))
goal_btn = f"Set {n(G2)} for November"
p5 = phone(over(row(txt("Goal for November", 19, 700, "#fff", "flex: 1"), k.round_btn("x", "dark"), gap=10)
                + f'<div style="display: flex; flex-direction: column; margin-top: -6px">{dial(G2, SOLD, day.GOAL)}</div>'
                + row(gt("Same", short(day.GOAL), ON), gt("+5M", short(G2), MINT, True), gt("+10M", short(day.GOAL + 10_000_000), ON), gap=8),
                body(card(row(txt("What it takes a day", 14, 700, INK, "flex: 1"), mono(n(NOV_D - OCT_D), 13, 600, WARN), txt("more", 12, 600, WARNINK), gap=5), f'<div style="margin-top: 10px; display: flex; flex-direction: column; gap: 8px">{bar_row("November", NOV_D, NOV_D, NAVY, 82)}{bar_row("Oct so far", OCT_D, NOV_D, GOOD, 82)}</div>'), share, gap=10),
                f'<div style="margin-top: auto; padding: 0 16px 18px; display: flex; flex-direction: column; gap: 10px"><span style="padding: 0 4px">{hears("E", "Ruth")}</span>{wide(goal_btn)}</div>'))

# ---- 6 Set-up
aisle = lambda t, i: f'<button type="button" style="height: 44px; padding: 0 12px; border-radius: 999px; border: 1px solid {LINE}; background: #fff; color: {INK}; font-size: 14px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px">{t}</button>'
FOOT = "Thank you. Come again"
payrow = card(row(tile("phone", "good", 38), grow(txt("Mobile payments", 15, 700), sees("Agents", "Mobile payments · on")), switch(True, label="Mobile payments"), gap=10), pad="8px 10px")
aisles = card(row(txt("Aisles", 15, 700, INK, "flex: 1"), sees("Musa, Joy, Moses", "Aisles")), f'<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px">{"".join(aisle(t, "edit") for t in ("Cement", "Roofing", "Steel", "Pipes", "Fixings"))}{pill("Aisle", "navy", "plus")}</div>')
page_head = lambda t, r="": row(k.round_btn("back", label="Back"), txt(t, 22, 700, INK, "flex: 1; letter-spacing: -.01em"), r, gap=12)
p6 = phone(k.hero(row(k.round_btn("back", "dark", label="Back"), txt("Set-up", 22, 700, "#fff", "flex: 1; letter-spacing: -.01em"), gap=12), row(txt("Receipt", 17, 700, "#fff", "flex: 1"), ic("desk", 15, 2, ON), txt("The desk prints it", 12, 600, ON), gap=5, extra="padding: 0 4px; margin-bottom: -6px"), receipt(foot_edit(FOOT)), extra="padding: 14px 16px 18px; gap: 12px"),
           body(payrow, aisles, gap=10, pad="12px 16px 0"), tabbar("Team & rules"))

# ---- 7 For good
saves = lambda *t: f'<div style="display: grid; grid-template-columns: repeat(4,1fr); gap: 6px; margin-top: 10px">{"".join(f"""<span style="height: 52px; border-radius: 12px; background: {GOODBG}; color: {GOOD}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px">{ic(i, 18)}{txt(w, 12, 700, GOOD)}</span>""" for w, i in t)}</div>'
def ever(icon, t, a, b, desk=False):
    """One permanent thing: what goes, what stays. On the desk: said so, and nothing to tap."""
    tag, end = ("div", chip("On the desk", "plain", "desk")) if desk else ('button type="button"', ic("chev", 16, 2, SOFT))
    return f'<{tag} style="width: 100%; box-sizing: border-box; border: 1px solid {LINE}; border-radius: 16px; background: {"transparent" if desk else "#fff"}; color: {SOFT if desk else INK}; text-align: left; padding: 11px 12px 12px; display: flex; flex-direction: column; gap: 10px">{row(tile(icon, "plain", 38), txt(t, 16, 700, "inherit", "flex: 1"), end, gap=10, extra="width: 100%")}<div style="width: 100%">{goes(a, b)}</div></{tag.split()[0]}>'
p7 = phone(body(page_head("Delete or restore"),
                card(row(tile("cloud", "good", 44), grow(txt("Save a copy", 17, 700), last_copy), pill("Save", "navy", "in"), gap=12), saves(("Orders", "bill"), ("Money", "cash"), ("People", "people"), ("Items", "box")), pad="14px"),
                ever("trash", "Delete for good", "One customer, supplier or item", "Its past orders"), ever("restore", "Restore a copy", f"All since {COPY}", "Today, saved first", True), ever("shop", "Clear all data", "The whole shop", "A copy, saved first", True), gap=14, pad="14px 16px 0"), tabbar("Team & rules"))

# ---- 8 Delete for good
item = "Flashing 2.4 m"                            # an item with stock on the shelf or on its way is refused; this one has none
carton = next(e for e in day.LOG if e["word"] == "Go ahead" and e["what"].startswith("Wall plugs"))   # the refused item
p8 = phone(k.sheet(row(grow(txt("Delete for good", 21, 700, INK, "letter-spacing: -.01em")), k.round_btn("x")), named("box", "Item", item), goes("Its price, markup and suppliers’ prices", "Past orders keep its name", 14),
                   card(row(tile("shelf", "good", 38), grow(txt("None on the shelf", 15, 700), txt("None on its way", 12, 600, SOFT)), ic("check", 20, 2.8, GOOD), gap=12)), top=252, gap=15),
           k.dock(row(ic("lock", 16, 2.2, ON), txt("Can’t be put back", 14, 700, "#fff", "flex: 1")), sees("Grace, Brian, Faith, Moses", "Not on the list", on=True), k.slide(f"Delete {item}")))

# ---- beside: scores, a number opened, the refused case, Restore, Clear
lab = lambda t, piece, note="": f'<div style="width: 360px; display: flex; flex-direction: column; gap: 8px"><div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}</div><div style="border: 1px solid {LINE}; border-radius: 24px; background: {BG}; padding: 14px; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px">{piece}</div><div style="{MFS}; font-size: 12px; font-weight: 500; color: {SOFT}">{note}</div></div>'
prices = lambda st="", new=8, line_=None: pick("Prices a day", "tag", (4, 6, 8, 10), 6, new, st, hears("F", "Moses") if line_ is None else line_)
refused = card(named("GS", "Customer", "Ggaba Stores", "warn"), f'<div style="margin-top: 12px; display: flex; align-items: center; justify-content: space-between; border-radius: 12px; background: {WARNBG}; padding: 10px 12px">{txt("Still owes", 13, 700, WARNINK)}{mono(n(OWES), 18, 600, WARNINK)}</div>', pad="14px") + k.dock(row(av("EA", 36, "rgba(255,255,255,.3)"), grow(txt("Collects it", 14, 700, "#fff")), pill("Call Esther", "white", "call"), gap=10), k.slide("Paid first, then delete", "off", "lock"), inline=True)
restore = guard(named("restore", "Restore a copy", f"Sat 17 Oct {COPY}"), f"{SINCE} decisions<br>{MOVES} money lines", "Today 19:05<br>Saved first", f"Restore 17 Oct {COPY}", line_=sees("Everyone", f"The shop as at {COPY}", on=True))
clear = guard(named("shop", "Clear all data", "Mukasa Hardware"), "Orders, money<br>People, items", "Today 19:05<br>Saved first", "Clear Mukasa Hardware", line_=sees("Everyone", "An empty shop", on=True))
T = {t[0]: t for t in flows.T}
tp = lambda j: f"{T[j][1]} → {T[j][2]}"
side = col(card("<!--SCORES-->", pad="16px", extra="width: 360px; box-sizing: border-box; min-height: 440px; margin-top: 22px"),
           lab("1 · A number, opened in its row · 19:05", prices(line_=row(soon("Moses"), pill("Undo", "line", "undo"), extra="justify-content: space-between")), f"Set prices a day · {tp('Set prices a day')} · the value is the Set"),
           lab("1 · Another value · 19:05", col(pick("Shop’s markup", "percent", ("None", "20%", "25%", "27%", "30%"), "25%", None, "", col(row(pill("Another value", "line", "edit")), hears("G", "Ruth"), gap=10)), inp("percent", "Percent", row(mono("22", 17), caret(), gap=0), True, pill("Set", "navy")), gap=10), "any value the shop takes; None again too"),
           lab("1 · A big team · 19:05", f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 8px 0 9px; display: flex; flex-direction: column; gap: 7px; align-items: center">{txt("Store", 12, 600, SOFT)}<div style="display: flex; flex-wrap: wrap; row-gap: 8px; width: 100%">' + "".join(f'<div style="flex: 0 0 16.666%; display: flex; flex-direction: column; align-items: center; gap: 4px">{av(i, 40)}{txt(k.PEOPLE[i][2], 13, 700)}</div>' for i in ("MK", "JN") * 5 + ("MK",)) + f'<div style="flex: 0 0 16.666%; display: flex; flex-direction: column; align-items: center; gap: 4px"><span style="width: 40px; height: 40px; border-radius: 999px; background: {TILE}; display: flex; align-items: center; justify-content: center">{mono("+10", 13, 700)}</span>{txt("More", 13, 700)}</div></div></div>', "six a row; past two rows, the rest behind one tap"),
           lab("2 · Joy’s pay, opened · 19:05", inp("coins", "Pay a month", row(k.was_now(n(wage["JN"]), "650,000", 17), caret(), gap=0), True, pill("Save")) + f'<span style="padding: 0 4px">{hears("C", "Esther")}</span>', f"Change someone’s pay · {tp('Change someone’s pay')}"),
           lab("8 · Can’t: still owes · 19:05", refused, "refused before the slide, not after"),
           lab("The guard on the desk · Restore", restore, "the phone’s guard, on the desk for now"),
           lab("The guard on the desk · Clear", clear, "the phone’s guard, on the desk for now"), gap=22)

grid = f'<div style="display: grid; grid-template-columns: repeat(4,360px); gap: 28px 40px; align-items: start">' + "".join([
    k.page(1, "Team &amp; rules", "19:05", p1, f"Save a copy · {tp('Save a copy')} · open a number to set it"), k.page(2, "Ruth", "19:05", p2, f"Change pay · {tp('Change someone’s pay')} · Off today · 3 taps"), k.page(3, "Void, switched off", "19:05", p3, f"Switch a job off · {tp('Switch a job off')}"), k.page(4, "Hire", "19:05", p4, f"Hire someone · {tp('Hire someone')} · pay is filled in"),
    k.page(5, "November’s goal", "19:05", p5, f"Set next month’s goal · {tp('Set next month’s goal')}"), k.page(6, "Set-up", "19:05", p6, f"Fix the receipt · {tp('Fix the receipt')}"), k.page(7, "Delete or restore", "19:05", p7, f"Save a copy · {tp('Save a copy')} on the tab · here too"), k.page(8, "Delete for good", "19:05", p8, "Delete for good · the name · slide")]) + "</div>"

# ---- states
def jr(on=True, st="", note=""): return f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; overflow: hidden">{job("Void", on, st)}{note}</div>'
JP, NP = n(wage["JN"]), "650,000"
def pay(val, st="ready"):
    b = {"ready": pill("Save"), "pressed": pill("Save", "pressed"), "off": pill("Save", "off"), "busy": pill("", "busy", "spin", label="Saving"), "again": pill("Try again")}[st]
    return inp("coins", "Joy · pay a month", val, st in ("ready", "pressed"), b)
newpay = k.was_now(JP, NP, 16)
ok = lambda icon, t, line_: card(row(tile(icon, "good", 38), grow(txt(t, 15, 700, GOOD), line_), gap=10), pad="8px 10px")
late = lambda icon, t: card(row(tile(icon, "warn", 38), grow(txt(t, 15, 700)), chip("Not sent yet", "warn", "clock"), gap=10), pad="8px 10px")
bad = lambda t, sub="": k.banner(t, sub, "bad", "alert", pill("Try again"))
offd = lambda **kw: told("Hassan, Ruth", OUT["D"][6], **kw)
A = k.states({
 "default": col(jr(), pay(mono(JP, 16)), day_seg(dark=False), gap=10), "pressed": col(jr(True, "pressed"), pay(newpay, "pressed"), day_seg("Off today", "pressed", False), gap=10),
 "disabled": col(card(row(av("JM", 38), grow(txt("Joseph", 15, 700), txt("Owner · every job", 12, 600, SOFT)), switch(True, "off", "Every job"), gap=10), pad="8px 10px"), pay(mono(JP, 16), "off"), day_seg("At work", "off", False), gap=10),
 "sending": col(jr(False, "busy"), pay(newpay, "busy"), day_seg("Off today", "busy", False), gap=10),
 "success": col(jr(False, "", only_you()), ok("coins", "Pay changed", hears("C", "Esther", done=True)), ok("moon", "Hassan is off today", offd(done=True)), gap=10),
 "error": col(bad("Not saved · Void still on"), bad(f"Not saved · still {JP}"), bad("Not saved · still at work"), gap=10),
 "offline": col(late("void", "Void · off"), late("coins", f"Joy · {NP}"), late("moon", "Hassan · off"), gap=10),
 "empty": col(card(row(tile("user", "plain", 38), grow(txt("No jobs yet", 15, 700), txt("Pick a role first", 12, 600, SOFT)), pill("Role", "navy"), gap=10), pad="8px 10px"), pay(mono("0", 16, 600, FAINT), "off"), gap=10)},
 {"default": "a job · pay · the day", "pressed": "flips at once · Save · flips at once", "disabled": "the owner’s own jobs · nothing typed · signed out", "sending": "after the 10 s · never a tick", "success": "Undo first; the bell line when it has gone", "error": "nothing lost", "offline": "sends itself", "empty": "someone hired with no role"})
sg = "Set 110,000,000"
def four(st, a, b, c, d): return col(a, b, c, d, gap=10)
B = k.states({
 "default": four("", prices("", None, told("Moses", "Prices a day")), wide(sg), wide("Send link", "green", "whats"), foot_edit(FOOT)),
 "pressed": four("", prices("pressed"), wide(sg, state="pressed"), wide("Send link", "green", "whats", "pressed"), foot_edit(FOOT, "pressed")),
 "disabled": four("", prices("off", None, quiet("Loading", "clock")), wide("Same as October", state="off"), wide("Add a phone", state="off"), foot_edit(FOOT, "off")),
 "sending": four("", prices("busy"), wide("Setting", state="busy"), wide("Making the link", state="busy"), foot_edit(FOOT, "busy")),
 "success": four("", k.toast(f'Prices a day · 8<br><span style="color: {ON}">{quiet("Moses hears in 10 s", "clock").replace(SOFT, ON)}</span>'), ok("target", "Shop’s goal · set", hears("E", "Ruth", done=True)), ok("user", "Link sent", told("Allan", "Store app link", done=True)), ok("receipt", "Receipt saved", quiet("The desk prints it", "desk"))),
 "error": four("", bad("Not saved · still 6"), bad("Not saved · no goal yet"), k.banner("Link not sent", "All you typed is kept", "bad", "alert", pill("Try again")), foot_edit(FOOT, "bad")),
 "offline": four("", late("tag", "Prices a day · 8"), late("target", "Goal · 110M"), late("user", "Allan · Store"), late("receipt", "Receipt")),
 "empty": four("", card(row(tile("target", "plain", 38), grow(txt("No goal yet", 15, 700)), pill("Set"), gap=10), pad="8px 10px"), inp("user", "Name", caret(), True), inp("coins", "Pay a month", mono("0", 16, 600, FAINT)), foot_edit(f'<span style="color: {FAINT}">Words at the foot</span>', "off"))},
 {"default": "1 · 5 · 4 · 6, top to bottom", "disabled": "the button says what is missing", "sending": "never a green tick here", "success": "a number has Undo for 10 s", "error": "nothing lost", "offline": "sent by itself when signal is back", "empty": "a new shop"})
dk = lambda st="ready", lab_=f"Delete {item}", icon="dbl", what=item: k.dock(row(txt(what, 18, 700, "#fff", "flex: 1"), txt("Item", 12, 600, ON)), k.slide(lab_, st, icon), inline=True)
C = k.states({
 "default": saverow(pill("Save", "navy", "in"), last_copy) + dk(), "pressed": saverow(pill("Save", "pressed", "in"), last_copy) + dk("pressed"),
 "disabled": saverow(pill("Saved", "off", "check"), mono("Just now, 19:05", 12, 500, FAINT)) + dk("off", f'{carton["now"]} bought', "lock", "Wall plugs"),
 "sending": saverow(pill("", "busy", "spin", label="Saving"), txt("Saving", 12, 600, SOFT)) + dk("busy", "Deleting"),
 "success": ok("cloud", "Copy saved", mono("Sat 17 Oct 19:05 · on this phone", 12, 500, FAINT)) + ok("check", f"{item} deleted", sees("Grace, Brian, Faith, Moses", "Not on the list", done=True)),
 "error": k.banner("Copy not saved", f"The {COPY} copy is safe", "bad", "alert", pill("Try again")) + k.banner("Not deleted", "Nothing changed", "bad", "alert") + dk("ready", "Try again", "retry"),
 "offline": k.banner("No signal", "As of 18:40") + saverow(pill("Save", "off", "in"), last_copy) + dk("off", "Needs signal", "wifi"),
 "empty": saverow(pill("Save", "navy", "in"), txt("No copy yet", 12, 700, WARNINK), tn="warn") + k.empty("search", "Pick one to delete", "item, customer or supplier")},
 {"default": "7 · 8 · the same guard on Restore and Clear", "pressed": "let go early and nothing goes", "disabled": "the slide says why not", "sending": "can’t be left half done", "success": "no Undo: the slide was the question", "error": "all or nothing", "offline": "a permanent thing is never kept to send later", "empty": "Restore shows only once a copy exists"})
def mp(line_, on=True, st="", tn="good"): return card(row(tile("phone", tn, 38), grow(txt("Mobile payments", 15, 700), line_), switch(on, st, "Mobile payments"), gap=10), pad="8px 10px")
seen6, look3 = sees("Agents", "Mobile payments · on"), sees("Musa, Joy, Moses", "Aisles", done=True)
hit = f"border: 1px solid {NAVY}; background: {TILE}; box-shadow: 0 0 0 4px rgba(22,32,60,.16)"
three = lambda first, plus: row(first, aisle("Roofing", ""), pill("Aisle", plus, "plus"), gap=8)
D = k.states({
 "default": col(mp(seen6), three(aisle("Cement", ""), "navy"), foot_edit("Roofing"), gap=10),
 "pressed": col(mp(seen6, st="pressed"), three(aisle("Cement", "").replace(f"border: 1px solid {LINE}; background: #fff", hit), "pressed"), foot_edit("Sheets", "pressed"), gap=10),
 "disabled": col(mp(txt("Add the shop’s number first", 12, 600, SOFT), False, "off", "plain"), foot_edit(f'<span style="color: {FAINT}">Aisle name</span>', "off"), gap=10),
 "sending": col(mp(txt("Sending", 12, 600, SOFT), st="busy"), foot_edit("Sheets", "busy"), gap=10),
 "success": col(ok("phone", "Mobile payments · on", sees("Agents", "Mobile payments · on", done=True)), ok("shelf", "Roofing is now Sheets", look3), ok("plus", "Paint added", look3), gap=10),
 "error": col(bad("Not saved · still off"), bad("Not saved · still Roofing"), bad("Not saved · Paint"), gap=10),
 "offline": col(late("phone", "Payments · on"), late("shelf", "Sheets"), late("plus", "Paint"), gap=10),
 "empty": col(mp(txt("Not set up", 12, 600, SOFT), False, "", "plain"), card(row(tile("shelf", "plain", 38), grow(txt("No aisles yet", 15, 700)), pill("Aisle", "navy", "plus"), gap=10), pad="8px 10px"), gap=10)},
 {"default": "tap an aisle and its name opens to type", "pressed": "the switch · an aisle · + Aisle · Save", "disabled": "says what is missing", "sending": "never a green tick", "success": "switched · renamed · added", "error": "what was typed is kept", "offline": "sent by itself", "empty": "a new shop"})
def head2(b, t): return row(f'<span style="height: 30px; min-width: 30px; box-sizing: border-box; padding: 0 11px; border-radius: 999px; background: {NAVY}; color: #fff; {MFS}; font-size: 13px; font-weight: 600; display: flex; align-items: center">{b}</span>', txt(t, 17, 700), gap=10)
IN = {q[0]: q[3] for q in flows.K}
top = col(k.ids("Set by others", [(3, IN[3]), (5, "Hold credit after 21 days"), (32, IN[32])], "in"),
          k.ids("Goes out", [(g[0], g[2]) for g in flows.G[:7]], "out"), k.ids("Goes out", [(g[0], g[2]) for g in flows.G[7:]] + [(p[0], p[1]) for p in flows.P], "out"), gap=8, extra="align-items: flex-end")
jobs_ = ["Switch a job off", "Change someone’s pay", "Hire someone", "Set next month’s goal", "Set prices a day", "Save a copy", "Fix the receipt"]
left = col(grid, head2("2 · 3", "Switch a job, change pay, At work or Off today"), A, head2("1 · 4 · 5 · 6", "Set a number or the goal, send the link, save the receipt"), B, head2("6", "Mobile payments, and the aisles"), D, head2("7 · 8", "Save a copy, and the slide on what can’t come back"), C, gap=20)
if __name__ == "__main__":
    print(k.board("Team", "Team &amp; rules", "owner.html · tab 3 of 3 · Sat 17 Oct 19:05 · mirrors Agent Clients, Profile and Goal", row(left, side, gap=40, a="flex-start") + k.taps([T[j][:3] for j in jobs_]), top=top, h=4994))
