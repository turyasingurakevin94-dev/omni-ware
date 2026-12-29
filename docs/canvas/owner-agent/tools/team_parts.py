"""Parts only the Team & rules board needs, in the kit's style. Figures come from day.py; the Manager's jobs are held against docs/decision-rights.md."""
import math, os, re
import kit as k, day
from kit import ic, txt, mono, row, col, grow, card, av, chip, pill, tile, told, sees, n
from kit import NAVY, NAVY2, NAVY3, BG, TILE, LINE, DASH, INK, SOFT, FAINT, ON, GOOD, GOODBG, WARN, WARNBG, WARNINK, BAD, BADBG, MINT, AMBER

k.akit.I.update({
 "percent": '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.500"/><circle cx="17" cy="17" r="2.500"/>', "moon": '<path d="M20 14.500A8 8 0 1 1 9.500 4a6.500 6.500 0 0 0 10.500 10.500z"/>',
 "shelf": '<path d="M4 3v18M20 3v18M4 9h16M4 17h16"/><path d="M8 9V5h4v4M13 17v-4h4v4"/>', "belloff": '<path d="M18 13V8a6 6 0 0 0-9.500-4.900M6 8c0 7-3 9-3 9h14M10.300 21a1.940 1.940 0 0 0 3.400 0M3 3l18 18"/>',
 "void": '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9.500 8.500l5 5M14.500 8.500l-5 5"/>'})

FULL = {"RN": "Ruth Nakato"}
OWES = day.A.owes("Ggaba Stores", "19:05")
PAYROLL = sum(x[2] for x in day.TEAM)
COPY = "09:40"                                    # the sample copy: saved this morning; what is lost since is counted from the day
SINCE = len(day.until("19:05")) - len(day.until(COPY))
MOVES = len([x for x in day.A.LINES if COPY < x[0] <= "19:05"])

# The Manager's jobs: task, the word on the switch, the log's words for it today
JOBS = [("price.approve", "Prices", ("Price approved", "Price set", "Given away")), ("credit.release", "On credit", ("On credit",)), ("markup.set", "Markups", ("Markup",)), ("credit.set", "Limits", ("Limit",)),
        ("invoice.void", "Void", ("Voided",)), ("order.cancel", "Cancel", ("Cancelled",)), ("credit_note.raise", "Credit notes", ("Credit note",)), ("pick.settle", "Packed short", ("Packed short",)),
        ("agent.change", "Agents’ asks", ("Agreed",)), ("stock.writeoff", "Write-offs", ("Written off",)), ("trip.difference", "Check-ins", ("Took the check-in",)), ("restock.hold", "Restock", ("Go ahead",))]
_r = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../decision-rights.md")).read().split("## 2. The decision table")[1].split("\n## 3.")[0]
_held = {}
for _l in _r.splitlines():
    c = [x.strip() for x in _l.split("|")]
    if len(c) >= 7 and re.match(r"`[a-z_]+\.[a-z_]+`", c[2]):
        for t in re.findall(r"`([a-z_]+\.[a-z_]+)`", c[2]): _held.setdefault(t, set()).update(x.strip() for x in c[3].split(","))
RUTHS = {t for t, w in _held.items() if "Manager" in w}
USED = {w: sum(e["word"] in ws for e in day.by("RN", "19:05")) for _, w, ws in JOBS}
assert {t for t, *_ in JOBS} <= RUTHS and all(USED.values()) and sum(USED.values()) == len(day.by("RN", "19:05"))
assert _held["invoice.void"] == {"Manager"}       # nobody else can


def switch(on=True, state="", label="", calm=False):
    """The Agent's Alerts switch: 44 x 26 inside a 44px tap. state: '' | pressed | off (can't) | busy."""
    bg = {"off": LINE}.get(state, GOOD if on else DASH)
    if calm:                                       # a page of jobs: pale track, the knob says it
        ring = "box-shadow: 0 0 0 4px rgba(22,32,60,.16);" if state == "pressed" else ""
        dot = "transparent" if state == "busy" else GOOD if on else DASH
        return (f'<button type="button" role="switch" aria-checked="{"true" if on else "false"}" aria-label="{label}"{" disabled" if state == "busy" else ""} style="flex: none; width: 44px; height: 44px; padding: 0; border: 0; background: none; display: flex; align-items: center; justify-content: center">'
                f'<span style="width: 38px; height: 22px; box-sizing: border-box; border: 1px solid {"#BFE0CC" if on else DASH}; border-radius: 999px; background: {GOODBG if on else TILE}; {ring} display: flex; align-items: center; justify-content: {"flex-end" if on else "flex-start"}; padding: 2px"><span style="width: 16px; height: 16px; border-radius: 999px; background: {dot}; display: flex; align-items: center; justify-content: center">{ic("spin", 15, 2.6, SOFT) if state == "busy" else ""}</span></span></button>')
    ring = "box-shadow: 0 0 0 4px rgba(22,32,60,.16);" if state == "pressed" else ""
    knob = ic("spin", 14, 2.6, SOFT) if state == "busy" else ""
    return (f'<button type="button" role="switch" aria-checked="{"true" if on else "false"}" aria-label="{label}"{" disabled" if state in ("off", "busy") else ""} style="flex: none; width: 44px; height: 44px; padding: 0; border: 0; background: none; display: flex; align-items: center">'
            f'<span style="width: 44px; height: 26px; border-radius: 999px; background: {bg}; {ring} display: flex; align-items: center; justify-content: {"flex-end" if on else "flex-start"}; padding: 3px; box-sizing: border-box"><span style="width: 20px; height: 20px; border-radius: 999px; background: #fff; display: flex; align-items: center; justify-content: center">{knob}</span></span></button>')


def wide(t, tone="navy", icon="", state="ready"):
    """The one button at the foot of a paper page (Agent Goal, DelSetup); green = it opens WhatsApp (Agent ShopContact)."""
    bg = {"navy": NAVY, "green": GOOD}[tone]
    st = {"ready": f"background: {bg}; color: #fff", "pressed": f"background: {'#0B1224' if tone == 'navy' else '#0A4F31'}; color: #fff; transform: scale(.98)", "off": f"background: {TILE}; color: {FAINT}", "busy": f"background: {NAVY2}; color: #fff"}[state]
    i = ic("spin" if state == "busy" else icon, 19) if state == "busy" or icon else ""
    return f'<button type="button"{" disabled" if state in ("off", "busy") else ""} style="width: 100%; height: 54px; flex: none; border: 0; border-radius: 16px; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 9px; {st}">{i}{t}</button>'


def quiet(t, icon="belloff"):
    """Nobody is pushed: said as plainly as a bell line."""
    return f'<span style="font-size: 12px; font-weight: 600; color: {SOFT}; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap">{ic(icon, 13)}{t}</span>'


def over(*kids, top=36, paper=BG, dim=""):
    """A sheet whose head is navy (Agent Profile): kids[0] is the head, the rest is paper."""
    return (f'<div style="position: absolute; left: 0; right: 0; top: 0; height: 120px; background: {NAVY3}">{dim}</div><div style="position: absolute; left: 0; right: 0; top: {top}px; bottom: 0; background: {paper}; border-radius: 26px 26px 0 0; overflow: hidden; display: flex; flex-direction: column">'
            f'<div style="flex: none; background: {NAVY}; color: #fff; padding: 10px 16px 16px; display: flex; flex-direction: column; gap: 12px"><span style="width: 40px; height: 5px; border-radius: 999px; background: rgba(255,255,255,.28); align-self: center"></span>{kids[0]}</div>{"".join(kids[1:])}</div>')


def face(i, wide_name=True, s=40):
    """One person on the team grid: a 45px wide tap, the face and the name."""
    name = dict((a, b) for a, b, _ in day.TEAM)[i]
    return f'<button type="button" aria-label="{name}" style="flex: 1; min-width: 44px; border: 0; background: none; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 4px">{av(i, s)}{txt(name, 13, 700, INK, "white-space: nowrap")}</button>'


def team(role, who, n_):
    """A role and its people: n_ faces wide."""
    return f'<div style="flex: {n_} 1 0; min-width: 0; background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: 8px 0 9px; display: flex; flex-direction: column; gap: 7px; align-items: center">{txt(role, 12, 600, SOFT)}<div style="display: flex; width: 100%">{"".join(face(i) for i in who)}</div></div>'


def number(icon, name, who, value, sub="", last=False):
    """A policy number: its name, who set it last (face and name), its value."""
    return (f'<button type="button" style="width: 100%; border: 0; border-top: {"0" if last == "first" else "1px solid " + LINE}; background: none; padding: 0 12px; height: 45px; display: flex; align-items: center; gap: 10px; text-align: left; color: {INK}">{tile(icon, "plain", 34)}'
            f'<span style="flex: 1; min-width: 0; font-size: 15px; font-weight: 700; white-space: nowrap">{name}</span>{mono(value, 15)}<span role="img" aria-label="set last by {k.PEOPLE[who][2]}" style="display: flex">{av(who, 24)}</span>{ic("chev", 15, 2, SOFT)}</button>')


def plate(*rows_):
    return f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; overflow: hidden">{"".join(rows_)}</div>'


def fig(label, value, under, c="#fff", first=False, edit=False):
    e = ic("edit", 13, 2, ON) if edit else ""
    return (f'<div style="flex: 1 1 auto; min-width: 0; padding: 8px 12px; {"" if first else "border-left: 1px solid rgba(255,255,255,.12);"} display: flex; flex-direction: column; gap: 3px"><span style="display: flex; align-items: center; justify-content: space-between; gap: 5px">{txt(label, 12, 600, ON)}{e}</span>{mono(value, 17, 600, c)}{txt(under, 12, 600, ON, "white-space: nowrap")}</div>')


def person(i, chip_, *figs):
    """The head of a person's page (Agent Client): face, name, role, Call, close, three figures."""
    r = next(x for x, p in day.ROLES if i in p)
    return (row(av(i, 56, "rgba(255,255,255,.3)"), grow(txt(FULL[i], 19, 700, "#fff", "white-space: nowrap"), txt(r, 13, 600, ON), gap=3), k.round_btn("call", "dark", label="Call Ruth"), k.round_btn("x", "dark"), gap=10)
            + (f'<div style="background: rgba(255,255,255,.07); border-radius: 16px; display: flex">{"".join(figs)}</div>' if figs else ""))


GROUPS = [("Prices", "tag", ("Prices", "Markups")), ("Credit", "wallet", ("On credit", "Limits")), ("Orders", "bill", ("Void", "Cancel", "Credit notes", "Agents’ asks")), ("Stock", "box", ("Packed short", "Write-offs", "Check-ins", "Restock"))]
assert sorted(w for *_, ws in GROUPS for w in ws) == sorted(w for _, w, _ in JOBS)


def soon(who): return quiet(f"{who} hears in 10 s", "clock")


def job(name, on=True, state=""):
    """One job: its word, how often it was used today under it, its switch."""
    under = mono(f"{USED[name]} today", 12, 500, FAINT) if on else txt("Off", 12, 700, WARNINK)
    return f'<div style="height: 45px; padding: 0 6px 0 12px; display: flex; align-items: center; min-width: 0">{grow(txt(name, 14, 700, INK, "white-space: nowrap"), under, gap=0)}{switch(on, state, name, calm=True)}</div>'


def only_you():
    """The note under a job nobody else on the team holds: who asks for it, that it is the owner's now, Undo."""
    ring_ = lambda i, j: f'<span style="margin-left: {0 if not j else -3}px; border-radius: 999px; box-shadow: 0 0 0 2px {WARNBG}">{av(i, 28)}</span>'
    asks = f'<span role="img" aria-label="Grace, Brian, Faith and Esther ask" style="display: flex">{"".join(ring_(i, j) for j, i in enumerate(["GA", "BO", "FN", "EA"]))}</span>'
    return (f'<div style="grid-column: 1 / -1; background: {WARNBG}; padding: 7px 10px 8px 12px; display: flex; flex-direction: column; gap: 3px">{row(asks, ic("arrow", 16, 2.4, WARN), av("JM", 28), f"<span style=&#39;flex: 1&#39;></span>".replace("&#39;", chr(39)), pill("Undo", "line", "undo"), gap=8)}'
            f'{row(txt("Only you can now", 14, 700, WARNINK), soon("Ruth"), extra="justify-content: space-between")}</div>')


def group(name, icon, jobs_, off="", note=""):
    """A kind of work: its head, its jobs two to a row; a note opens under the row it belongs to, so no job moves sideways."""
    o = ""
    for i in range(0, len(jobs_), 2):
        o += "".join(f'<div style="min-width: 0; border-top: 1px solid {LINE}; {"border-left: 1px solid " + LINE + ";" if j else ""}">{job(w, w != off)}</div>' for j, w in enumerate(jobs_[i:i + 2])) + (note if off in jobs_[i:i + 2] else "")
    return f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; overflow: hidden"><div style="height: 26px; padding: 0 12px; display: flex; align-items: center; gap: 7px; color: {SOFT}">{ic(icon, 15)}{txt(name, 13, 700, SOFT)}</div><div style="display: grid; grid-template-columns: 1fr 1fr">{o}</div></div>'


def day_seg(on="At work", state="", dark=True):
    """At work or off, both words always there: never a switch that is off."""
    if state == "busy": return k.seg([("At work", ""), ("Sending", "spin")], "Sending", dark)
    h = k.seg([("At work", "check" if on == "At work" else ""), ("Off today", "moon" if on != "At work" else "")], on, dark)
    if state == "off": h = h.replace('<button type="button"', '<button type="button" disabled').replace(f"color: {NAVY};", f"color: {FAINT};")
    if state == "pressed": h = h.replace('aria-pressed="true" style="', 'aria-pressed="true" style="box-shadow: 0 0 0 4px rgba(22,32,60,.16); ').replace("0 1px 4px rgba(27,36,56,.14)", "0 0 0 4px rgba(22,32,60,.16)")
    return h


def half(icon, name):
    return f'<button type="button" style="flex: 1 1 auto; height: 50px; border: 1px solid {LINE}; border-radius: 16px; background: #fff; color: {INK}; padding: 0 12px; display: flex; align-items: center; justify-content: center; gap: 8px">{ic(icon, 18)}{txt(name, 14, 700, INK, "white-space: nowrap")}</button>'


def role(name, icon, on=False):
    st = f"background: {NAVY}; color: #fff; border: 1px solid {NAVY}" if on else f"background: #fff; color: {INK}; border: 1px solid {LINE}"
    return f'<button type="button" aria-pressed="{"true" if on else "false"}" style="height: 68px; min-width: 0; border-radius: 14px; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; {st}">{ic(icon, 20, 2)}{txt(name, 13, 700, "inherit")}</button>'


def inp(icon, label, value, on=False, right=""):
    b = f"2px solid {NAVY}; box-shadow: 0 0 0 3px rgba(22,32,60,.1)" if on else f"1px solid {LINE}"
    return f'<div style="height: 60px; box-sizing: border-box; border: {b}; border-radius: 14px; background: #fff; padding: 0 14px; display: flex; align-items: center; gap: 12px; color: {SOFT}">{ic(icon, 20)}{grow(txt(label, 12, 600, SOFT), value, gap=1)}{right}</div>'


def caret(c=NAVY): return f'<span style="display: inline-block; width: 2px; height: 18px; background: {c}; vertical-align: -3px; margin-left: 1px"></span>'


def bubble(*lines):
    """The WhatsApp message as it will be sent (Agent ShopContact)."""
    return f'<div style="background: #EAE3DA; border-radius: 14px; padding: 10px 10px 10px 40px"><div style="background: #D9FDD3; border-radius: 12px 4px 12px 12px; padding: 9px 12px; font-size: 14px; font-weight: 500; line-height: 1.35; color: {INK}">{"<br>".join(lines)}</div></div>'


def short(v): return f"{v / 1e6:.0f}M"


def dial(goal, now, last, top_=150_000_000, s=252):
    """Agent Goal's dial: the white arc is the goal being set; what October did stands outside the ring, as Agent Goal's Sep and Best."""
    w, r, c = 18, s / 2 - 24, s / 2
    A0, SP = 150, 240
    pt = lambda v, q: (c + q * math.cos(math.radians(A0 + SP * v / top_)), c + q * math.sin(math.radians(A0 + SP * v / top_)))
    def arc(a, b, col_):
        (x1, y1), (x2, y2) = pt(a, r), pt(b, r)
        return f'<path d="M{x1:.1f} {y1:.1f}A{r} {r} 0 {1 if (b - a) / top_ * SP > 180 else 0} 1 {x2:.1f} {y2:.1f}" stroke="{col_}" stroke-width="{w}" stroke-linecap="round"/>'
    (hx, hy), (lx, ly), (nx, ny) = pt(goal, r), pt(last, r + 21), pt(now, r + 21)
    h = round(c + r * .5 + 14)
    return (f'<div style="position: relative; width: {s}px; height: {h}px; align-self: center"><svg width="{s}" height="{h}" viewBox="0 0 {s} {h}" fill="none" aria-hidden="true">{arc(0, top_, "rgba(255,255,255,.1)")}{arc(0, goal, "#fff")}'
            f'<circle cx="{lx:.1f}" cy="{ly:.1f}" r="4.5" fill="{AMBER}"/><circle cx="{nx:.1f}" cy="{ny:.1f}" r="4.5" fill="{MINT}"/><circle cx="{hx:.1f}" cy="{hy:.1f}" r="13" fill="{NAVY}" stroke="#fff" stroke-width="3"/><path d="M{hx - 2:.1f} {hy - 4:.1f}l-3 4 3 4M{hx + 2:.1f} {hy - 4:.1f}l3 4-3 4" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
            f'<span style="position: absolute; left: {lx + 11:.0f}px; top: {ly - 18:.0f}px; line-height: 18px; white-space: nowrap">{txt("Oct goal", 12, 600, ON)}<br>{mono(short(last), 13, 600, AMBER)}</span>'
            f'<span style="position: absolute; right: {s - nx + 11:.0f}px; top: {ny - 18:.0f}px; line-height: 18px; text-align: right; white-space: nowrap">{txt("Oct so far", 12, 600, ON)}<br>{mono(f"{now / 1e6:.1f}M", 13, 600, MINT)}</span>'
            f'<div style="position: absolute; left: 0; right: 0; top: {round(c - 24)}px; display: flex; flex-direction: column; align-items: center; gap: 6px"><span style="border-bottom: 2px dashed rgba(255,255,255,.4); padding-bottom: 3px">{mono(n(goal), 24, 600, "#fff")}</span>{txt("November", 13, 600, ON)}</div></div>')


def bar_row(name, v, top_, c, w=104):
    return row(txt(name, 13, 600, SOFT, f"width: {w}px; white-space: nowrap"), f'<span style="flex: 1; height: 9px; border-radius: 999px; background: {TILE}; overflow: hidden"><span style="display: block; height: 100%; width: {v / top_ * 100:.1f}%; border-radius: 999px; background: {c}"></span></span>', mono(n(v), 13), gap=10)


def goes(what, safe, size=13):
    """What goes and what stays, side by side: the same two halves on every permanent thing."""
    h = lambda t, w, i, bg, c: f'<div style="flex: 1; min-width: 0; border-radius: 12px; background: {bg}; padding: 9px 11px; display: flex; flex-direction: column; gap: 3px"><span style="display: flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 700; color: {c}">{ic(i, 13, 2.8)}{t}</span>{txt(w, size, 700, INK)}</div>'
    return row(h("Goes", what, "minus", TILE, SOFT), h("Stays", safe, "check", GOODBG, GOOD), gap=8, a="stretch")


def receipt(foot, tone="line"):
    """The receipt as it prints; a line is edited where it stands. The sale is the day's own (11:25, Cement 50 kg)."""
    e = next(x for x in day.LOG if x["ref"] == "Counter" and x["word"] == "Price approved"); price = int(e["now"].replace(",", "")); q = e["amount"] // price
    sold = next(x for x in day.A.LINES if x[4] == "sale" and x[2] == e["amount"] and x[5] == e["asked"])   # the counter sale itself
    assert q * price == sold[2]
    pen = lambda inner: f'<button type="button" style="width: 100%; min-height: 46px; border: 0; border-radius: 12px; background: {BG}; padding: 0 12px 0 34px; color: {SOFT}; display: flex; align-items: center; gap: 6px"><span style="flex: 1; text-align: center">{inner}</span>{ic("edit", 16)}</button>'
    dash = f'<div style="border-top: 1.5px dashed {DASH}"></div>'
    return card(pen(txt("Mukasa Hardware", 22, 800, INK, "letter-spacing: -.01em")), '<div style="height: 6px"></div>', pen(mono("Kampala · 07•• ••• •10", 13, 500, SOFT)), '<div style="height: 10px"></div>', dash,
                f'<div style="padding: 14px 0; display: flex; flex-direction: column; gap: 10px">{row(mono(f"Sat 17 Oct {sold[0]}", 12, 500, FAINT, "flex: 1"), txt(k.PEOPLE[e["asked"]][2], 12, 600, SOFT))}{row(txt(e["what"], 15, 600, INK, "flex: 1"), mono(f"{q} × {n(price)}", 13, 500, SOFT))}{row(txt("Total", 15, 700, INK, "flex: 1"), mono(n(e["amount"]), 22))}</div>', dash, f'<div style="padding-top: 14px">{foot}</div>', pad="14px 16px 14px")


def foot_edit(text, state="ready"):
    """The line being typed, with its own Save so no keyboard can hide it."""
    b = {"off": f"1px solid {LINE}", "bad": f"2px solid {BAD}"}.get(state, f"2px solid {NAVY}")
    p = {"ready": pill("Save"), "pressed": pill("Save", "pressed"), "off": pill("Save", "off"), "busy": pill("", "busy", "spin", label="Saving"), "bad": pill("Try again", "navy")}[state]
    return f'<div style="height: 52px; box-sizing: border-box; border: {b}; border-radius: 14px; background: #fff; display: flex; align-items: center; gap: 8px; padding: 0 3px 0 12px"><span style="flex: 1; min-width: 0; font-size: 14px; font-weight: 600; color: {INK}; white-space: nowrap">{text}{caret() if state in ("ready", "bad") else ""}</span>{p}</div>'


def pick(name, icon, opts, now, new=None, state="", line_=""):
    """A number opened where it stands: the usual values, one tap sets it."""
    b = "".join(f'<button type="button"{" disabled" if state in ("off", "busy") else ""} style="flex: 1; height: 44px; border-radius: 12px; {MFS}; font-size: 16px; font-weight: 600; ' + (f'border: 1px solid {NAVY}; background: {"#0B1224" if state == "pressed" else NAVY2 if state == "busy" else NAVY}; color: #fff' + ("; box-shadow: 0 0 0 4px rgba(22,32,60,.16)" if state == "pressed" else "") if o == (new or now) else f'border: 1px solid {LINE}; background: {TILE if state == "off" else "#fff"}; color: {FAINT if state == "off" else INK}') + f'">{ic("spin", 16) if state == "busy" and o == new else o}</button>' for o in opts)
    v = k.was_now(now, new, 16) if new else mono(now, 16)
    return card(row(tile(icon, "plain", 34), grow(txt(name, 15, 700)), v, gap=10), f'<div style="display: flex; gap: 6px; margin: 10px 0 {10 if line_ else 0}px">{b}</div>', line_)


MFS = k.MF


def named(icon, kind, name, tone="plain", right=""):
    """The one thing, by its full name, large."""
    return row(tile(icon, tone, 52), grow(txt(kind, 12, 600, SOFT), txt(name, 22, 700, INK, "letter-spacing: -.01em; white-space: nowrap")), right, gap=12)


def guard(name_row, a, b, label, state="ready", line_="", inline=True, icon="dbl"):
    """The guard on everything permanent: named in full, what goes and what stays, then the red slide with the name on it."""
    return card(name_row, f'<div style="margin-top: 12px">{goes(a, b)}</div>', pad="14px") + k.dock(line_, k.slide(label, state, icon), inline=inline)
