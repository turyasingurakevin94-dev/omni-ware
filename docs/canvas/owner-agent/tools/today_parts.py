"""Today's own parts, in the kit's style. today.py composes them; figures come from day.py only."""
import kit as k, day
from kit import row, col, grow, txt, mono, ic, card, n, NAVY, INK, SOFT, FAINT, ON, LINE, TILE, DASH, GOOD, GOODBG, WARN, WARNBG, WARNINK, BAD, MINT, AMBER, MF

SICON = {"Checking": "search", "Buying": "tag", "Packing": "box", "On the road": "truck", "Delivered today": "check"}
HOLDS = {"Checking": "DO", "Buying": "DO", "Packing": "MK", "On the road": "SS"}      # manager/BRIEF.md: who has it in each stage
CUST = {"#0549": "Kyaligonza & Sons", "#0550": "Kato Construction", "#0551": "Nansana Hardware", "#0552": "Mukono Roofing", "#0553": "Ggaba Stores", "#0554": "Lubowa Builders",
        "#0555": "Kyaligonza & Sons", "#0557": "Lubowa Builders", "#0560": "Mukono Roofing", "#0562": "Mukono Roofing"}
TIGHT = "padding: 0 12px"
short = lambda name: name.split(" ")[0]


def tick(c=SOFT):
    """The key to the amber tick, on the ring and on the bars."""
    return f'<span style="display: inline-flex; align-items: center; gap: 5px"><span style="width: 3px; height: 12px; border-radius: 2px; background: {AMBER}"></span>{txt("even pace", 12, 600, c, "white-space: nowrap")}</span>'


# ── the hero ─────────────────────────────────────────────────────────────────
def goal(t, s=90):
    """Agent Today's ring: how much of the month is sold, the amber tick is today's even pace."""
    v = day.sold(t); p = v / day.GOAL
    inner = txt(f"{p * 100:.0f}%", 24, 700, "#fff", "line-height: 26px") + txt("of goal", 12, 600, ON)
    ahead = v - day.PACE
    return row(k.ring(p, s, 10, inner, pace=day.PACE / day.GOAL),
               grow(k.over("Shop · October"), k.big(n(v), 28), row(mono(f"of {n(day.GOAL)}", 12, 500, ON), tick(ON), extra="justify-content: space-between"),
                    row(f'<span style="display: inline-flex; align-items: center; gap: 4px">{ic("up", 13, 2.6, MINT)}{mono(n(ahead), 13, 600, MINT)}{txt("ahead", 12, 700, MINT)}</span>', txt(f"{day.DAYS_LEFT} days left", 12, 600, ON, "white-space: nowrap"), extra="justify-content: space-between; margin-top: 3px"), gap=1), gap=16)


def hero(greet, t, tiles, badge="Live"):
    return k.hero(k.hello(greet, "Sat 17 Oct", badge), goal(t), k.verdicts(*tiles), extra="padding: 16px 20px 15px; gap: 10px")


# ── worth a look ─────────────────────────────────────────────────────────────
def lrow(who, title, mid, tag, right):
    """One row that stands out: who did it, the agreed word and the thing, what moved, why; the step-in at the right."""
    return (f'<div style="display: flex; align-items: center; gap: 7px; min-height: 60px">{k.av(who, 32) if who in k.PEOPLE else who}'
            f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 2px">{txt(title, 14, 700, INK, "white-space: nowrap; line-height: 18px")}<span style="height: 17px; display: flex; align-items: center">{mid}</span>{tag}</div>{right}</div>')


def moved(a, b):
    """was -> now on a row. A word is set in the text face, so an exact figure keeps 12 px clear of the button."""
    if a[0].isdigit(): return k.was_now(a, b, 13)
    return row(txt(a, 12, 600, FAINT, "text-decoration: line-through; white-space: nowrap"), ic("arrow", 13, 2.4, SOFT), mono(b, 13), gap=5)


def undoing(e, again, who="Ruth", left=8):
    """Just put back: the bar stands where the row stood, so it covers nothing. Nobody has heard yet."""
    ring = k.ring(left / 10, 30, 3, mono(left, 12, 600, "#fff"), MINT)
    return (f'<div style="background: {NAVY}; border-radius: 16px; min-height: 70px; box-sizing: border-box; padding: 7px 10px 4px 14px; display: flex; align-items: center; gap: 10px">'
            f'{grow(txt(e["word"] + " · " + e["what"], 14, 700, "#fff", "white-space: nowrap; line-height: 18px"), row(ic("check", 14, 2.8, MINT), txt(again, 14, 700, MINT, "line-height: 18px"), gap=5), row(ic("clock", 13, 2, ON), txt(who + f" hears in {left} s", 12, 600, ON, "white-space: nowrap"), gap=5))}{ring}{k.pill("Undo", "ghost", "undo", extra=TIGHT)}</div>')


def heard(e, what, again, who, words):
    """The 10 seconds are over: the green new value, who heard, and the words they got."""
    return (f'<div style="display: flex; align-items: center; gap: 7px; min-height: 60px">{k.av(e["who"], 32)}{grow(row(txt(e["word"] + " · " + what, 14, 700, INK, "flex: 1; white-space: nowrap"), k.chip(again, "good", "check")), row(ic("bell", 13, 2, SOFT), txt(who, 12, 600, SOFT), gap=4), txt(words, 12, 700, GOOD, "white-space: nowrap"), gap=1)}</div>')


def sec(title, right):
    """A section head whose count opens the Log: a 44px target that takes no more room."""
    b = f'<button type="button" aria-label="{right}, open the Log" style="height: 44px; min-width: 44px; margin: -10px -8px -10px 0; padding: 0 8px; border: 0; background: none; color: {SOFT}; display: flex; align-items: center; justify-content: flex-end; gap: 4px">{mono(right, 14, 600, SOFT)}{ic("chev", 16, 2.2, SOFT)}</button>'
    return f'<div style="display: flex; align-items: center; justify-content: space-between; padding: 0 4px; height: 24px">{txt(title, 17, 700)}{b}</div>'


def entry(e, right=None, mid=None, tag=None):
    """A log entry as a row that stands out, with the step day.py allows."""
    if mid is None:
        now = e["now"].split(" · ")[0]
        mid = moved(e["was"], now) if e["was"] else mono(f'{e["ref"]} · {n(e["amount"])}', 12, 500, SOFT)
    if right is None:
        right = putback() if e["step"] == "set" else callpill(day.NAMES[e["who"]])
    what = e["what"] if e["word"] == "Markup" else short(e["what"])
    return lrow(e["who"], f'{e["word"]} · {what}', mid, k.why(e["why"]) if tag is None else tag, right)


def putback(tone="line", t="Put back", icon="undo"): return k.pill(t, tone, icon, extra="padding: 0 10px")


def callpill(who, tone="line", t=None, icon="call"):
    """Can't be put back by a tap: Call. The opened decision says why."""
    return k.pill(t or f"Call {who}", tone, icon, extra="padding: 0 10px")


def rows(*r):
    return f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; overflow: hidden">' + "".join(f'<div style="padding: 6px 10px; {"border-top: 1px solid " + LINE if i else ""}">{x}</div>' for i, x in enumerate(r)) + '</div>'


# ── on the move, and who decided ─────────────────────────────────────────────
def move(t, late=""):
    """Agent's On the move: four stages, open orders in each; an amber dot where one has passed its limit."""
    def one(name, c):
        hot = name == late
        dot = f'<span style="position: absolute; top: 7px; right: 7px; width: 9px; height: 9px; border-radius: 999px; background: {WARN}"></span>' if hot else ""
        return (f'<div style="position: relative; flex: 1; min-width: 0; min-height: 46px; border-radius: 12px; background: {WARNBG if hot else "#fff"}; border: 1px solid {LINE}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px">'
                f'<span style="display: flex; align-items: center; gap: 5px; color: {WARN if hot else INK}">{ic(SICON[name], 15)}{mono(c, 18, 600, WARN if hot else INK, "line-height: 22px")}</span>{txt(name, 12, 600, SOFT, "white-space: nowrap; line-height: 15px")}{dot}</div>')
    return f'<div style="display: flex; gap: 6px">{"".join(one(*s) for s in day.STAGES[t])}</div>'


def deciders(t):
    """Who decided how many, one quiet line. Opens the Log."""
    who = [(i, len(day.by(i, t))) for i in day.NAMES]
    assert sum(c for _, c in who) == len(day.until(t))
    f = "".join(f'<span style="display: inline-flex; align-items: center; gap: 5px">{k.av(i, 26)}{mono(c, 14)}</span>' for i, c in who if c)
    return (f'<button type="button" style="width: 100%; height: 46px; box-sizing: border-box; padding: 0 10px 0 12px; border: 1px solid {LINE}; border-radius: 14px; background: #fff; color: {INK}; display: flex; align-items: center; gap: 10px">'
            f'{txt("Decided", 14, 700, INK, "flex: 1; text-align: left")}{f}{ic("chev", 18, 2, FAINT)}</button>')


def sellers():
    """October by seller: each one's own goal, a tick at today's pace. Adds up to the shop's figure with the counter."""
    pace = day.PACE / day.GOAL
    def r(who, name, v, g):
        return row(k.av(who, 28), grow(row(txt(name, 14, 700, INK, "flex: 1"), mono(f"{v / g * 100:.0f}%", 14)),
                   f'<div style="position: relative">{k.bar([(v / g, NAVY)], 8)}<span style="position: absolute; left: {pace * 100:.1f}%; top: -3px; width: 3px; height: 14px; border-radius: 2px; background: {AMBER}"></span></div>', gap=5), gap=10, extra="min-height: 36px")
    return card(col(*[r(*s) for s in day.SELLERS], gap=8), pad="10px 12px")


# ── opened from a tile ───────────────────────────────────────────────────────
def opened(title, sub, *inner):
    """Agent Money / Track: a dark sheet head over the paper, close at the right."""
    x = k.round_btn("x", "dark")
    return (f'<div style="height: 52px; background: {k.NAVY3}"></div><div style="margin-top: -38px; background: {NAVY}; color: #fff; border-radius: 26px 26px 0 0; padding: 10px 20px 18px; display: flex; flex-direction: column; gap: 14px">'
            f'<span style="width: 40px; height: 5px; border-radius: 999px; background: rgba(255,255,255,.25); align-self: center"></span>{row(grow(txt(title, 20, 700, "#fff"), mono(sub, 12, 500, ON)), x)}{"".join(inner)}</div>')


ACC = [("cash", "cash", "#FFFFFF"), ("momo", "phone", "#8E9BC4"), ("bank", "bank", "#4F5E92")]


def accounts(t):
    tot = day.A.book(t); v = {a: day.A.book(t, a) for a, *_ in ACC}
    assert sum(v.values()) == tot
    tl = lambda a, i, c: (f'<div style="flex: 1; min-width: 0; border-radius: 14px; background: rgba(255,255,255,.06); padding: 9px 10px; display: flex; flex-direction: column; gap: 3px">'
                          f'<span style="display: flex; align-items: center; gap: 6px"><span style="width: 8px; height: 8px; border-radius: 3px; background: {c}"></span>{txt(day.A.ACC[a], 12, 600, ON)}</span>{mono(n(v[a]), 14, 600, "#fff")}</div>')
    return k.bar([(v[a] / tot, c) for a, _, c in ACC], 8, "rgba(255,255,255,.12)") + row(*[tl(*x) for x in ACC], gap=8)


def flowbars(t):
    """Opened + in - out - short = in hand, as bars to one scale. Each starts where the last one ended."""
    o, i, out, now = sum(day.A.OPEN.values()), day.A.money_in(t), day.A.money_out(t), day.A.book(t)
    gap = -sum(x[2] for x in day.A.LINES if x[4] == "gap" and x[0] <= t)
    assert o + i - out == now and gap == day.BY[32]["amount"]
    top = o + i
    def r(name, a, w, v, c, vc=INK):
        return row(txt(name, 13, 600, SOFT, "width: 80px; flex: none"), f'<span style="position: relative; flex: 1; height: 10px; border-radius: 999px; background: {TILE}"><span style="position: absolute; left: {min(a / top * 100, 97):.1f}%; width: {max(w / top * 100, 3):.1f}%; height: 10px; border-radius: 999px; background: {c}"></span></span>', mono(v, 14, 600, vc, "width: 88px; text-align: right; flex: none"), gap=10, extra="min-height: 30px")
    return card(r("Started with", 0, o, n(o), DASH), r("In", o, i, n(i, True), GOOD, GOOD), r("Out", now + gap, out - gap, n(-(out - gap)), NAVY), r("Short", now, gap, n(-gap), AMBER, WARN), pad="8px 12px")


def share(label, icon, v, parts, foot, right=""):
    """One figure, its split as a bar, the part to know in words."""
    return card(row(ic(icon, 16, 2, SOFT), txt(label, 14, 700, INK, "flex: 1"), mono(n(v), 16), gap=7), k.bar(parts, 8), row(foot, right, extra="justify-content: space-between"), pad="11px 12px", extra="display: flex; flex-direction: column; gap: 8px")


def columns(t, delivered):
    """Agent Standing's columns: open orders by stage, then the day's deliveries."""
    st = day.STAGES[t] + [("Delivered", delivered)]
    top = max(c for _, c in st)
    def one(name, c):
        d = name == "Delivered"
        return (f'<div style="flex: {1.45 if name == "On the road" else 1.15 if d else 1}; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px"><div style="width: 100%; height: {34 + 54 * c / top:.0f}px; border-radius: 12px; background: {MINT if d else "rgba(255,255,255,.12)"}; color: {NAVY if d else "#fff"}; display: flex; align-items: center; justify-content: center; gap: 5px">'
                f'{ic(SICON.get(name, "check"), 15, 2.2)}{mono(c, 18, 600, NAVY if d else "#fff")}</div>{txt(name, 12, 600, MINT if d else ON, "white-space: nowrap; letter-spacing: -.02em")}</div>')
    return f'<div style="display: flex; gap: 6px; align-items: flex-end">{"".join(one(*s) for s in st)}</div>'


def order_row(stage, o):
    """An open order: who has it, and its time in the stage against the limit, as a bar and in words."""
    lim, word = day.LIMIT[stage]
    return row(k.av(HOLDS[stage], 32), grow(row(mono(o, 14), txt(short(CUST[o]), 14, 700, INK, "flex: 1; white-space: nowrap"), mono(f"{day.span(day.BEEN[o])} of {word}", 12, 500, SOFT), gap=7),
               row(f'<span style="width: 92px; flex: none; display: flex; align-items: center; gap: 5px; color: {SOFT}">{ic(SICON[stage], 13, 2.2)}{txt(stage, 12, 600, SOFT)}</span>', f'<div style="flex: 1">{k.bar([(day.BEEN[o] / lim, NAVY)], 6)}</div>', gap=6), gap=4), gap=10, extra="min-height: 40px")


def delivered(ids):
    """The day's deliveries, two to a row, each ticked."""
    one = lambda o: f'<span style="display: flex; align-items: center; gap: 6px; min-height: 24px">{ic("check", 15, 2.8, GOOD)}{mono(o, 13)}{txt(short(CUST[o]), 13, 600, SOFT)}</span>'
    return card(txt("Delivered today", 14, 700), f'<div style="margin-top: 2px; display: grid; grid-template-columns: 1fr 1fr; gap: 2px 10px">{"".join(map(one, ids))}</div>', pad="8px 12px")


# ── the lock screen ──────────────────────────────────────────────────────────
def lock(clock, date, push_):
    return (f'<div style="position: absolute; inset: 0; background: linear-gradient(170deg, #2A3350 0%, #16203C 55%, #0F172C 100%); padding: 84px 12px 0; box-sizing: border-box; display: flex; flex-direction: column; gap: 44px">'
            f'<div style="text-align: center; display: flex; flex-direction: column; gap: 2px">{txt(date, 16, 600, "#D5DBEA")}{mono(clock, 76, 500, "#fff", "line-height: 84px; letter-spacing: -.05em")}</div>{push_}'
            f'<span style="position: absolute; left: 50%; bottom: 10px; margin-left: -62px; width: 124px; height: 5px; border-radius: 999px; background: rgba(255,255,255,.7)"></span></div>')


def notice(title, words="", when="now"):
    """A real push (Manager Today's): the app, a title, one line. The phone draws it, so there is nothing else to draw."""
    app = f'<span style="width: 20px; height: 20px; flex: none; border-radius: 6px; background: {NAVY}; box-shadow: inset 0 0 0 1px rgba(255,255,255,.25); color: #fff; display: flex; align-items: center; justify-content: center">{ic("shop", 12, 2.4)}</span>'
    return (f'<div style="background: rgba(255,255,255,.11); border-radius: 20px; padding: 13px 14px 14px; display: flex; flex-direction: column; gap: 5px">{row(app, txt("Mukasa Hardware", 12, 600, ON, "flex: 1"), txt(when, 12, 600, ON), gap=7, extra="margin-bottom: 2px")}'
            f'{txt(title, 16, 700, "#fff", "white-space: nowrap; letter-spacing: -.01em; line-height: 21px")}{txt(words, 13, 500, "#D5DBEA", "white-space: nowrap; line-height: 20px") if words else ""}</div>')


def otherday(label, clock, date, push_):
    """The same push on another day, small: only the top of its lock screen."""
    return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; background: {NAVY}; padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 8px"><div style="display: flex; justify-content: space-between; padding: 0 6px">{txt(date, 12, 600, ON)}{mono(clock, 12, 600, "#fff")}</div>{push_}</div>', gap=8)


# ── the owner's own sheet ────────────────────────────────────────────────────
EXIT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>'


def you_head():
    """Accounts' You, without its week: the face, the name, the shop, a cross."""
    return (f'<div style="background: {NAVY}; color: #fff; border-radius: 26px 26px 0 0; padding: 10px 16px 16px; display: flex; flex-direction: column; gap: 12px"><span style="width: 40px; height: 5px; border-radius: 999px; background: rgba(255,255,255,.25); align-self: center"></span>'
            f'{row(k.av("JM", 56, "rgba(255,255,255,.3)"), grow(txt("Joseph Mukasa", 19, 700, "#fff"), txt("Owner · Mukasa Hardware", 13, 600, ON, "white-space: nowrap"), gap=2), k.round_btn("x", "dark"), gap=12)}</div>')


def alerts(on=True, sub="Evening summary · 19:00", right=None):
    """Whether this phone hears the evening summary. Its hour is a number in Team & rules, so it is not set here."""
    return card(row(k.tile("bell", "good" if on else "warn", 40), grow(txt("Alerts", 15, 700), txt(sub, 12, 600, SOFT), gap=2), right or k.chip("On", "good", "check"), gap=12), extra="min-height: 68px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center")


def myname(name="Joseph Mukasa"):
    """What every phone and the log call the owner. With none yet it is an open line: a login is never a name."""
    if not name:
        return f'<div style="height: 52px; box-sizing: border-box; border: 1px solid {LINE}; border-radius: 14px; background: #fff; display: flex; align-items: center; gap: 8px; padding: 0 3px 0 12px"><span style="flex: 1; font-size: 14px; font-weight: 600; color: {FAINT}">Your name</span>{k.pill("Save", "off")}</div>'
    return card(row(k.tile("user", "plain", 40), grow(txt("Your name", 15, 700), txt(name, 12, 600, SOFT), gap=2), k.pill("Change", "line", "edit"), gap=12), extra="min-height: 68px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center")


def signout(state="line", t="Sign out"):
    """Outlined, never red: red is only for deleting for good."""
    st = {"line": f"background: #fff; color: {INK}; border: 1.5px solid {NAVY}", "pressed": "background: #0B1224; color: #fff; border: 1.5px solid #0B1224; transform: scale(.98); box-shadow: 0 0 0 4px rgba(22,32,60,.16)",
          "off": f"background: {TILE}; color: {FAINT}; border: 1px solid {LINE}", "busy": f"background: {k.NAVY2}; color: #fff; border: 0"}[state]
    i = {"off": ic("lock", 18), "busy": ic("spin", 18)}.get(state, EXIT)
    return f'<button type="button"{" disabled" if state in ("off", "busy") else ""} style="width: 100%; height: 50px; box-sizing: border-box; border-radius: 16px; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 9px; {st}">{i}{t}</button>'


def you(under):
    """Low over the page it was opened from: four things need no more room."""
    return (f'{under}<div style="position: absolute; inset: 0; background: rgba(12,19,38,.72)"></div><div style="position: absolute; left: 0; right: 0; bottom: 0; background: {k.BG}; border-radius: 26px 26px 0 0">{you_head()}'
            f'<div style="padding: 12px 16px 20px; display: flex; flex-direction: column; gap: 12px">{myname()}{alerts()}{signout()}</div></div>')


# ── board furniture ──────────────────────────────────────────────────────────
def head(num, t): return row(f'<span style="min-width: 28px; height: 28px; padding: 0 10px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 13px; font-weight: 600; display: flex; align-items: center; justify-content: center">{num}</span>', txt(t, 17, 700), gap=10)


def question(q, icon, answer, tone, amber, opens):
    """One of the three questions: how the tile answers it, when it turns amber, where a tap goes."""
    c, bg = {"look": (WARN, WARNBG), "good": (GOOD, GOODBG)}[tone]
    return card(row(f'<span style="width: 44px; height: 44px; flex: none; border-radius: 12px; background: {bg}; color: {c}; display: flex; align-items: center; justify-content: center">{ic(icon, 22, 2.2)}</span>', grow(txt(q, 17, 700), txt(answer, 14, 700, c)), k.chip("0 taps", "good"), gap=12),
                f'<div style="border-top: 1px solid {LINE}; padding-top: 10px; display: flex; flex-direction: column; gap: 8px">{"".join(row(ic("flag", 14, 2.2, WARN), txt(a, 13, 600, SOFT)) for a in amber)}{row(ic("arrow", 14, 2.2, NAVY), txt(opens, 13, 700))}</div>', extra="display: flex; flex-direction: column; gap: 12px", pad="14px 16px")


def pacehead(t):
    """A section head whose right side is the key to the amber tick."""
    return k.sec(t).replace("</span></div>", f'</span>{tick()}</div>')


def piece(label, note, *inner):
    return col(f'<div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{label}</div>',
               f'<div style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {k.BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px">{"".join(inner)}</div>', mono(note, 12, 500, SOFT), gap=8)
