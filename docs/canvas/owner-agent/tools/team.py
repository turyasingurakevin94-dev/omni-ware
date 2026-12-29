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
             number("lock", "Hold after", "RN", "21 days"), number("moon", "Evening summary", "JM", "19:00"))
ROWS = [("Manager", "Accounts", "Sourcing", "Drivers"), ("Buyer", "Sales", "Store")]
people = col(*(row(*(team(r, who(r), len(who(r))) for r in rs), gap=6) for rs in ROWS), gap=6)
assert sorted(r for rs in ROWS for r in rs) == sorted(r for r, _ in day.ROLES)
assert sum(len(p) for _, p in day.ROLES) == len(day.TEAM) and PAYROLL == sum(wage.values())
saverow = lambda p, sub, t="cloud", tn="good": card(row(tile(t, tn, 38), grow(txt("Save a copy", 15, 700), sub), p, gap=10), pad="7px 8px 7px 10px")
last_copy = mono(f"Last {COPY}", 12, 500, FAINT)
p1 = phone(body(k.head("Team &amp; rules", pill("Hire", "navy", "plus")),
                row(txt(f"{len(day.TEAM)} people", 15, 700), row(mono(n(PAYROLL), 15), txt("a month", 12, 600, SOFT), gap=5), extra="justify-content: space-between; padding: 0 4px"), people,
                row(txt("Numbers", 15, 700), txt("Set by", 12, 600, SOFT, "margin-right: 28px"), extra="justify-content: space-between; padding: 0 4px"), nums,
                row(onetap("cloud", "Save a copy", last_copy), small("sliders", "Set-up"), small("lock", "For good"), gap=6),
                gap=13, pad="16px 16px 0"), tabbar("Team & rules"))

# ---- 2 Ruth
RN = day.by("RN", "19:05"); out_ = [e for e in RN if e["why"]]
figs = (fig("Pay a month", n(wage["RN"]), "Esther hears", first=True, edit=True), fig("Decided", len(RN), "today"), fig("Stand out", len(out_), "today", AMBER))
names = [w for _, w, _ in JOBS]
more = len(RUTHS) - len(JOBS)
offrow = card(row(tile("sun", "plain", 38), grow(txt("Off today", 15, 700), told("Ruth", "Off today")), switch(False, label="Off today"), gap=10), pad="8px 10px")
p2 = phone(over(person("RN", "", *figs), body(k.sec("Jobs", f"{len(RUTHS)} on"), jobs(names), k.fold("Not used today", str(more)), offrow, gap=10)))

# ---- 3 Void, switched off
def voided(state="", on=False, sub=True):
    return card(row(tile("void", "warn" if not on else "plain", 40), grow(txt("Void", 17, 700), txt("Off" if not on else "On", 12, 700, WARNINK if not on else GOOD)), switch(on, state, "Void"), gap=12),
                f'<div style="margin-top: 12px; border-top: 1px solid {LINE}; padding-top: 12px; display: flex; flex-direction: column; gap: 12px">{nobody()}{row(k.why("Nobody else can", "alert"), extra="justify-content: space-between")}{hears("A", "Ruth")}</div>' if sub else "")
p3 = phone(over(person("RN", ""), body(voided(), k.sec("Jobs", f"{len(RUTHS) - 1} on"), jobs([w for w in names if w != "Void"][:10]), gap=12)),
           f'<div style="position: absolute; left: 12px; right: 12px; bottom: 16px">{k.toast("Void · off")}</div>')

# ---- 4 Hire
HIRE, HPAY = "Allan Mugisha", wage["JN"]
ricons = [("Sales", "chat"), ("Store", "box"), ("Buyer", "wallet"), ("Driver", "truck"), ("Manager", "check"), ("Accounts", "book"), ("Sourcing", "search")]
rl = lambda q, c: f'<div style="display: grid; grid-template-columns: repeat({c},1fr); gap: 6px">{"".join(role(r, i, r == "Store") for r, i in q)}</div>'
roles = col(rl(ricons[:4], 4), rl(ricons[4:], 3), gap=6)
paychip = lambda i, on: f'<button type="button" style="height: 44px; border-radius: 12px; padding: 0 8px; border: {"2px solid " + NAVY if on else "1px solid " + LINE}; background: #fff; display: flex; align-items: center; gap: 6px">{av(i, 24)}{mono(f"{wage[i] // 1000}k", 13)}</button>'
p4 = phone(body(k.strip("Hire", "", close="x"),
                inp("user", "Name", txt(HIRE, 16, 700)), inp("phone", "Phone", mono("+256 7•• ••• •42", 16)), txt("Role", 13, 700, SOFT, "padding: 2px 4px 0; margin-bottom: -6px"), roles,
                inp("coins", "Pay a month", mono(n(HPAY), 16), right=row(paychip("JN", True), paychip("MK", False), gap=6)),
                row(txt("Allan gets", 13, 700, SOFT), told("Allan", "Store app link"), extra="justify-content: space-between; padding: 4px 4px 0"),
                bubble(f"Hi {HIRE.split()[0]}, you are in the team at Mukasa Hardware. Open your Store app:", f'<span style="color: #1A5A8A; text-decoration: underline; font-weight: 700">Your link</span>'), gap=13, pad="14px 16px 0"),
           f'<div style="position: absolute; left: 16px; right: 16px; bottom: 18px; display: flex; flex-direction: column; gap: 10px">{row(txt("Wages", 13, 600, SOFT), k.was_now(n(PAYROLL), n(PAYROLL + HPAY), 15), extra="justify-content: space-between; padding: 0 4px")}<span style="padding: 0 4px">{sees("Esther", f"Wages · {len(day.TEAM) + 1} people")}</span>{wide("Send link", "green", "whats")}</div>')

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
p5 = phone(over(row(grow(txt("Shop’s goal", 19, 700, "#fff"), txt(f"October · {day.DAYS_LEFT} days left", 13, 600, ON)), k.round_btn("x", "dark"), gap=10)
                + f'<div style="display: flex; flex-direction: column; margin: -16px 0 -4px">{dial(G2, SOLD, day.GOAL)}</div>'
                + row(f'<span style="width: 9px; height: 9px; border-radius: 3px; background: #fff"></span>', txt("October so far", 13, 600, ON), mono(n(SOLD), 15, 600, "#fff"), gap=7, extra="justify-content: center")
                + row(gt("Same", short(day.GOAL), ON), gt("+5M", short(G2), MINT, True), gt("+10M", short(day.GOAL + 10_000_000), ON), gap=8),
                body(card(row(txt("What it takes a day", 14, 700, INK, "flex: 1"), mono(n(NOV_D - OCT_D, True), 13, 600, WARN)), f'<div style="margin-top: 10px; display: flex; flex-direction: column; gap: 8px">{bar_row("November", NOV_D, NOV_D, NAVY, 82)}{bar_row("Oct so far", OCT_D, NOV_D, GOOD, 82)}</div>'), share, gap=10),
                f'<div style="margin-top: auto; padding: 0 16px 18px; display: flex; flex-direction: column; gap: 10px"><span style="padding: 0 4px">{hears("E", "Ruth")}</span>{wide(goal_btn)}</div>'))

# ---- 6 Set-up
aisle = lambda t, i: f'<button type="button" style="height: 44px; padding: 0 12px; border-radius: 999px; border: 1px solid {LINE}; background: #fff; color: {INK}; font-size: 14px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px">{t}{ic(i, 14, 2, SOFT)}</button>'
FOOT = "Thank you. Come again"
payrow = card(row(tile("phone", "good", 38), grow(txt("Mobile payments", 15, 700), sees("Agents", "clients pay by phone")), switch(True, label="Mobile payments"), gap=10), pad="8px 10px")
aisles = card(row(txt("Aisles", 15, 700, INK, "flex: 1"), sees("Musa, Joy, Moses", "Aisles")), f'<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px">{"".join(aisle(t, "edit") for t in ("Cement", "Roofing", "Steel", "Pipes", "Fixings"))}{pill("Aisle", "navy", "plus")}</div>')
page_head = lambda t, r="": row(k.round_btn("back", label="Back"), txt(t, 22, 700, INK, "flex: 1; letter-spacing: -.01em"), r, gap=12)
p6 = phone(k.hero(row(k.round_btn("back", "dark", label="Back"), txt("Set-up", 22, 700, "#fff", "flex: 1; letter-spacing: -.01em"), row(ic("desk", 15, 2, ON), txt("The desk prints it", 12, 600, ON), gap=5), gap=12), receipt(foot_edit(FOOT)), extra="padding: 14px 16px 20px; gap: 14px"),
           body(payrow, aisles, gap=12, pad="16px 16px 0"), tabbar("Team & rules"))

# ---- 7 For good
saves = lambda *t: f'<div style="display: grid; grid-template-columns: repeat(4,1fr); gap: 6px; margin-top: 10px">{"".join(f"""<span style="height: 52px; border-radius: 12px; background: {GOODBG}; color: {GOOD}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px">{ic(i, 18)}{txt(w, 12, 700, GOOD)}</span>""" for w, i in t)}</div>'
ever = lambda icon, t, a, b: f'<button type="button" style="width: 100%; border: 1px solid {LINE}; border-radius: 16px; background: #fff; color: {INK}; text-align: left; padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 9px">{row(tile(icon, "plain", 36), txt(t, 15, 700, INK, "flex: 1"), ic("chev", 16, 2, SOFT), gap=10, extra="width: 100%")}<div style="width: 100%">{goes(a, b)}</div></button>'
p7 = phone(body(page_head("For good"),
                card(row(tile("cloud", "good", 44), grow(txt("Save a copy", 17, 700), last_copy), pill("Save", "navy", "in"), gap=12), saves(("Orders", "bill"), ("Money", "cash"), ("People", "people"), ("Items", "box")), pad="14px"),
                row(ic("lock", 15, 2.2, SOFT), txt("Can’t be put back", 15, 700), gap=7, extra="padding: 4px 4px 0"),
                ever("trash", "Delete for good", "One name you pick", "Its past orders"), ever("restore", "Restore a copy", f"All since {COPY}", "Today, saved first"), ever("shop", "Clear all data", "The whole shop", "A copy, saved first"), gap=13, pad="14px 16px 0"), tabbar("Team & rules"))

# ---- 8 Delete for good
item = "Flashing 2.4 m"                            # an item with stock on the shelf or on its way is refused; this one has none
carton = next(e for e in day.LOG if e["word"] == "Go ahead" and e["what"].startswith("Wall plugs"))   # the refused item
fact = lambda i, tn, t, u, r: row(tile(i, tn, 38), grow(txt(t, 14, 700), txt(u, 12, 600, SOFT) if u else ""), r, gap=12)
tick, gone = ic("check", 20, 2.8, GOOD), txt("Goes", 12, 700, SOFT)
p8 = phone(k.sheet(row(grow(txt("Delete for good", 15, 700, SOFT)), k.round_btn("x")), named("box", "Item", item),
                   k.rows_card([fact("shelf", "good", "None on the shelf", "None on its way", tick), fact("book", "good", "Past orders keep its name", "", tick)]),
                   k.rows_card([fact("tag", "plain", "Its price and markup", "", gone), fact("people", "plain", "Its suppliers’ prices", "", gone)]), top=140, gap=16),
           k.dock(row(grow(txt("Can’t be put back", 12, 600, ON), txt(item, 20, 700, "#fff")), ic("trash", 22, 2, ON)), sees("Sales, Sourcing", "Not on the list", on=True), k.slide(f"Delete {item}")))

# ---- beside: scores, a number opened, the refused case, Restore, Clear
lab = lambda t, piece, note="": f'<div style="width: 360px; display: flex; flex-direction: column; gap: 8px"><div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{t}</div><div style="border: 1px solid {LINE}; border-radius: 24px; background: {BG}; padding: 14px; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px">{piece}</div><div style="{MFS}; font-size: 12px; font-weight: 500; color: {SOFT}">{note}</div></div>'
prices = lambda st="", new=8, line_=None: pick("Prices a day", "tag", (4, 6, 8, 10), 6, new, st, hears("F", "Moses") if line_ is None else line_)
refused = card(named("GS", "Customer", "Ggaba Stores", "warn"), f'<div style="margin-top: 12px; display: flex; align-items: center; justify-content: space-between; border-radius: 12px; background: {WARNBG}; padding: 10px 12px">{txt("Still owes", 13, 700, WARNINK)}{mono(n(OWES), 18, 600, WARNINK)}</div>', pad="14px") + k.dock(row(av("EA", 36, "rgba(255,255,255,.3)"), grow(txt("Esther collects it", 14, 700, "#fff")), pill("Call", "white", "call"), gap=10), k.slide("Paid first, then delete", "off", "lock"), inline=True)
restore = guard(named("restore", "Restore a copy", f"Sat 17 Oct {COPY}"), f"{SINCE} decisions<br>{MOVES} money lines", "Today 19:05<br>Saved first", f"Restore 17 Oct {COPY}", line_=sees("Everyone", f"The shop as at {COPY}", on=True))
clear = guard(named("shop", "Clear all data", "Mukasa Hardware"), "Orders, money<br>People, items", "Today 19:05<br>Saved first", "Clear Mukasa Hardware", line_=sees("Everyone", "An empty shop", on=True))
T = {t[0]: t for t in flows.T}
tp = lambda j: f"{T[j][1]} → {T[j][2]}"
side = col(card("<!--SCORES-->", pad="16px", extra="width: 360px; box-sizing: border-box; min-height: 440px; margin-top: 22px"),
           lab("1 · A number, opened in its row · 19:05", prices(), "Prices a day · 3 → 3 · the value is the Set"),
           lab("2 · Joy’s pay, opened · 19:05", inp("coins", "Pay a month", row(k.was_now(n(wage["JN"]), "650,000", 17), caret(), gap=0), True, pill("Save")) + f'<span style="padding: 0 4px">{hears("C", "Esther")}</span>', f"Change someone’s pay · {tp('Change someone’s pay')}"),
           lab("8 · Can’t: still owes · 19:05", refused, "refused before the slide, not after"),
           lab("8 · Restore a copy · 19:05", restore, "same guard · the desk until built"),
           lab("8 · Clear all data · 19:05", clear, "same guard · the desk until built"), gap=22)

grid = f'<div style="display: grid; grid-template-columns: repeat(4,360px); gap: 28px 40px; align-items: start">' + "".join([
    k.page(1, "Team &amp; rules", "19:05", p1, f"Save a copy · {tp('Save a copy')} · open a number to set it"), k.page(2, "Ruth", "19:05", p2, f"Pay {tp('Change someone’s pay')} · Off today 3 · Call 3"), k.page(3, "Void, switched off", "19:05", p3, f"Switch a job off · {tp('Switch a job off')}"), k.page(4, "Hire", "19:05", p4, f"Hire someone · {tp('Hire someone')} · pay is filled in"),
    k.page(5, "November’s goal", "19:05", p5, f"Set next month’s goal · {tp('Set next month’s goal')}"), k.page(6, "Set-up", "19:05", p6, f"Fix the receipt · {tp('Fix the receipt')}"), k.page(7, "For good", "19:05", p7, f"Save a copy · {tp('Save a copy')} on the tab · here too"), k.page(8, "Delete for good", "19:05", p8, "For good · Delete · the name · slide")]) + "</div>"

# ---- states
void_row = lambda on, st="", line_="", lead=None: card(row(lead or tile("void", "plain" if on else "warn", 38), grow(txt("Void", 15, 700), line_), switch(on, st, "Void"), gap=10), pad="8px 10px")
nob = row(k.why("Nobody else can", "alert"))
latechip = row(chip("Not sent yet", "warn", "clock"))
A = k.states({
 "default": void_row(True, "", mono("1 today", 12, 500, FAINT)), "pressed": void_row(True, "pressed", mono("1 today", 12, 500, FAINT)),
 "disabled": card(row(av("JM", 38), grow(txt("Joseph", 15, 700), txt("Owner · every job", 12, 600, SOFT)), switch(True, "off", "Every job"), gap=10), pad="8px 10px"),
 "sending": void_row(False, "busy", txt("Sending", 12, 600, SOFT)), "success": void_row(False, "", nob) + k.toast(f'Void · off<br>{told("Ruth", "Void · off for you", on=True, done=True)}'),
 "error": k.banner("Not switched off", "Ruth can still void", "bad", "alert", pill("Try again", "navy")) + void_row(True, "", mono("1 today", 12, 500, FAINT)),
 "offline": k.banner("Not sent yet", "Kept on this phone") + void_row(False, "", latechip),
 "empty": card(row(tile("user", "plain", 38), grow(txt("No jobs yet", 15, 700), txt("Pick a role first", 12, 600, SOFT)), pill("Role", "navy"), gap=10), pad="8px 10px")},
 {"default": "2 · green is on", "pressed": "flips at once", "disabled": "the owner’s own can’t be switched off", "sending": "after the 10 s · never a tick", "success": "3 · Ruth hears after 10 s", "error": "the switch goes back", "offline": "sends itself", "empty": "someone hired with no role"})
sg = "Set 110,000,000"
def four(st, a, b, c, d): return col(a, b, c, d, gap=10)
ok = lambda icon, t, line_: card(row(tile(icon, "good", 38), grow(txt(t, 15, 700, GOOD), line_), gap=10), pad="8px 10px")
late = lambda icon, t: card(row(tile(icon, "warn", 38), grow(txt(t, 15, 700)), chip("Not sent yet", "warn", "clock"), gap=10), pad="8px 10px")
B = k.states({
 "default": four("", prices("", None, told("Moses", "Prices a day")), wide(sg), wide("Send link", "green", "whats"), foot_edit(FOOT)),
 "pressed": four("", prices("pressed"), wide(sg, state="pressed"), wide("Send link", "green", "whats", "pressed"), foot_edit(FOOT, "pressed")),
 "disabled": four("", prices("off", None, quiet("Loading", "clock")), wide("Same as October", state="off"), wide("Add a phone", state="off"), foot_edit(FOOT, "off")),
 "sending": four("", prices("busy"), wide("Setting", state="busy"), wide("Making the link", state="busy"), foot_edit(FOOT, "busy")),
 "success": four("", k.toast(f'Prices a day · 8<br>{hears("F", "Moses", on=True, done=True)}'), ok("target", "Shop’s goal · set", hears("E", "Ruth", done=True)), ok("user", "Link sent", told("Allan", "Store app link", done=True)), ok("receipt", "Receipt saved", quiet("The desk prints it", "desk"))),
 "error": four("", k.banner("Not set. Still 6 a day", "", "bad", "alert", pill("Try again")), k.banner("Goal not set", "Your 110,000,000 is kept", "bad", "alert", pill("Try again")), k.banner("Link not sent", "All you typed is kept", "bad", "alert", pill("Try again")), foot_edit(FOOT, "bad")),
 "offline": four("", late("tag", "Prices a day · 8"), late("target", "Goal · 110M"), late("user", "Allan · Store"), late("receipt", "Receipt")),
 "empty": four("", card(row(tile("target", "plain", 38), grow(txt("No goal yet", 15, 700)), pill("Set"), gap=10), pad="8px 10px"), inp("user", "Name", caret(), True), inp("coins", "Pay a month", mono("0", 16, 600, FAINT)), foot_edit(f'<span style="color: {FAINT}">Words at the foot</span>', "off"))},
 {"default": "1 · 5 · 4 · 6, top to bottom", "disabled": "the button says what is missing", "sending": "never a green tick here", "success": "a number has Undo for 10 s", "error": "nothing lost", "offline": "sent by itself when signal is back", "empty": "a new shop"})
dk = lambda st="ready", lab_=f"Delete {item}", icon="dbl", what=item: k.dock(row(txt(what, 18, 700, "#fff", "flex: 1"), txt("Item", 12, 600, ON)), k.slide(lab_, st, icon), inline=True)
C = k.states({
 "default": saverow(pill("Save", "navy", "in"), last_copy) + dk(), "pressed": saverow(pill("Save", "pressed", "in"), last_copy) + dk("pressed"),
 "disabled": saverow(pill("Saved", "off", "check"), mono("Just now, 19:05", 12, 500, FAINT)) + dk("off", f'{carton["now"]} bought', "lock", "Wall plugs"),
 "sending": saverow(pill("", "busy", "spin", label="Saving"), txt("Saving", 12, 600, SOFT)) + dk("busy", "Deleting"),
 "success": ok("cloud", "Copy saved", mono("Sat 17 Oct 19:05 · on this phone", 12, 500, FAINT)) + ok("check", f"{item} deleted", sees("Sales, Sourcing", "Not on the list", done=True)),
 "error": k.banner("Copy not saved", f"The {COPY} copy is safe", "bad", "alert", pill("Try again")) + k.banner("Not deleted", "Nothing changed", "bad", "alert") + dk("ready", "Try again", "retry"),
 "offline": k.banner("No signal", "As of 18:40") + saverow(pill("Save", "off", "in"), last_copy) + dk("off", "Needs signal", "wifi"),
 "empty": saverow(pill("Save", "navy", "in"), txt("No copy yet", 12, 700, WARNINK), tn="warn") + k.empty("search", "Pick one to delete", "item, customer or supplier")},
 {"default": "7 · 8 · the same guard on Restore and Clear", "pressed": "let go early and nothing goes", "disabled": "the slide says why not", "sending": "can’t be left half done", "success": "no Undo: the slide was the question", "error": "all or nothing", "offline": "a permanent thing is never kept to send later", "empty": "Restore shows only once a copy exists"})
def head2(b, t): return row(f'<span style="height: 30px; min-width: 30px; box-sizing: border-box; padding: 0 11px; border-radius: 999px; background: {NAVY}; color: #fff; {MFS}; font-size: 13px; font-weight: 600; display: flex; align-items: center">{b}</span>', txt(t, 17, 700), gap=10)
IN = {q[0]: q[3] for q in flows.K}
top = col(k.ids("Set by others", [(3, IN[3]), (5, "Hold after 21 days"), (32, IN[32])], "in"),
          k.ids("Goes out", [(g[0], g[2]) for g in flows.G[:7]], "out"), k.ids("Goes out", [(g[0], g[2]) for g in flows.G[7:]] + [(p[0], p[1]) for p in flows.P], "out"), gap=8, extra="align-items: flex-end")
jobs_ = ["Switch a job off", "Change someone’s pay", "Hire someone", "Set next month’s goal", "Set prices a day", "Save a copy", "Fix the receipt"]
left = col(grid, head2("2 · 3", "Switch a job off · one tap, Undo 10 s"), A, head2("1 · 4 · 5 · 6", "Set a number or the goal, send the link, save the receipt"), B, head2("7 · 8", "Save a copy, and the slide on what can’t come back"), C, gap=20)
if __name__ == "__main__":
    print(k.board("Team", "Team &amp; rules", "owner.html · tab 3 of 3 · Sat 17 Oct 19:05 · mirrors Agent Clients, Profile and Goal", row(left, side, gap=40, a="flex-start") + k.taps([T[j][:3] for j in jobs_]), top=top, h=4130))
