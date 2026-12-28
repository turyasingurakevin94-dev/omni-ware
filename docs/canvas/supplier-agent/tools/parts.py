"""The parts all three Supplier boards share: one drawing per job. Import it as `import parts as pt`; nothing runs on import.
 ask_card · face_head · line · switch · editor · quick · foot · gets · has · steps · notice · done · error · offline · slide"""
import kit as k
from kit import n, mono, txt, row, col, grow, tile, card, ic
from kit import NAVY, NAVY2, TILE, LINE, DASH, INK, SOFT, ON, REDSOFT, REDDEEP, GOOD, GOODBG, WARN, WARNBG, WARNINK, MINT, MF

BLUE, BLUEBG = "#3A3F9B", "#E4E6FA"
struck = lambda v, s=13, c=SOFT: mono(n(v), s, 500, c, "text-decoration: line-through")
name_of = lambda who: k.PEOPLE[who][2]


# ── who hears ────────────────────────────────────────────────────────────────
def gets(who, words, on=True, stack=False):
    """Before it is sent: bell, 'Denis gets: Yes · all 2'. who = 'Denis' or 'Denis, Moses' (then 'get'). stack = the words under it."""
    c, w = (ON, "#fff") if on else (SOFT, INK)
    return f'<span style="font-size: 12px; font-weight: 600; color: {c}; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap">{ic("bell", 14)}<span>{who} get{"" if "," in who else "s"}: {"<br>" if stack else ""}<b style="color: {w}; font-weight: 700">{words}</b></span></span>'


def has(who, on=True):
    """After the server has it: 'Denis has it'. Never before."""
    return f'<span style="font-size: 13px; font-weight: 700; color: {MINT if on else GOOD}; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap">{ic("bell", 14)}{who} ha{"ve" if "," in who else "s"} it</span>'


# ── the ask ──────────────────────────────────────────────────────────────────
def clock(mins):
    """How long they have waited. Past 20 min it turns solid."""
    late = mins >= 20
    bg, fg = (WARN, "#fff") if late else (WARNBG, WARNINK)
    return f'<span style="flex: none; height: 30px; padding: 0 11px 0 8px; border-radius: 999px; background: {bg}; color: {fg}; font-size: 14px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap">{ic("clock", 16, 2.3)}{mins} min</span>'


def face_head(who, title, sub, mins=None, lead="", s=48):
    """The face, the ask, how long. lead = a close button when the ask is open."""
    return row(lead, k.av(who, s), grow(txt(title, 20 if len(title) < 12 else 18, 700, INK, "letter-spacing: -.01em; white-space: nowrap"), txt(sub, 13, 600, SOFT, "white-space: nowrap"), gap=0), clock(mins) if mins is not None else "", gap=10)


def switch(on="Yes", words=("Yes", "Out"), wide=False, state=""):
    """Two words, one tap: Yes | Out on an ask, Have it | Out on an item. state: '' | pressed | off | busy."""
    def b(w, i):
        a = w == on; icn = i
        st = (f"background: {REDSOFT}; color: {REDDEEP}" if w == "Out" else f"background: {GOOD}; color: #fff") if a else f"background: {'#DAD5CA' if state == 'pressed' else 'transparent'}; color: {INK}"
        if state == "off": st = f"background: transparent; color: {SOFT}"
        if state == "busy" and a: icn, st = "spin", f"background: {NAVY2}; color: #fff"
        size = "flex: 1; font-size: 15px;" if wide else "padding: 0 9px 0 7px; font-size: 14px;"
        return f'<button type="button" aria-pressed="{str(a).lower()}"{" disabled" if state in ("off", "busy") else ""} style="{size} height: 44px; border: 0; border-radius: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; {st}">{ic(icn, 16, 2.6)}{w}</button>'
    return f'<div role="group" style="flex: none; display: flex; gap: 2px; padding: 2px; border-radius: 14px; background: {TILE}">{b(words[0], "check")}{b(words[1], "ban")}</div>'


def tap_field(value, unit="", was=None, flex=1, size=20, gone=False):
    """A figure they can change: hairline field, small pencil. One look for how many and price."""
    x = f"color: {SOFT}; text-decoration: line-through" if gone else ""
    return (f'<button type="button" style="flex: {flex}; min-width: 0; height: 44px; box-sizing: border-box; border: 1px solid {DASH}; border-radius: 12px; background: #fff; color: {INK}; padding: 0 9px 0 11px; display: flex; align-items: center; gap: 5px; text-align: left">'
            f'{struck(was, 12) if was else ""}{mono(value, size, 600, INK, x)}{txt(unit, 12, 600, SOFT, "white-space: nowrap") if unit else ""}<span style="margin-left: auto; color: {SOFT}; display: flex">{"" if gone else ic("edit", 14, 2.2)}</span></button>')


def line(name, icon, qty, unit, price, on="Yes", new=None, have=None, right=None, fields=True):
    """A line of an ask: its Yes | Out switch, then how many and the price, both open to a tap.
    new = their price; have = fewer than asked; right replaces the switch; fields=False folds it to one row."""
    out = on == "Out"
    ttl = txt(name, 15, 700, SOFT if out else INK, ("text-decoration: line-through; " if out else "") + "white-space: nowrap")
    sub = "" if fields else mono(f"{qty if have is None else f'{have} of {qty}'} × {n(new or price)}", 13, 500, SOFT)
    top = row(tile(icon, "plain" if out else "blue", 44), grow(ttl, sub, gap=1), switch(on) if right is None else right, gap=8)
    if not fields: return f'<div style="padding: 8px 0">{top}</div>'
    q = tap_field(qty if have is None else have, unit if have is None else f"of {qty}", gone=out, size=22)
    return f'<div style="padding: 6px 0 8px; display: flex; flex-direction: column; gap: 6px">{top}{"" if out else row(q, tap_field(n(new or price), "each" if not new else "", new and price, 1.3), gap=8)}</div>'


def editor(name, icon, qty, unit, price, new=None, have=None, focus="price", on="Yes", ctl=None, only_price=False, note=""):
    """The line opened where it stands: two equal fields, was → now; the pad in the dock types into the ringed one.
    new = '' is rubbed out. only_price = Prices. ctl replaces the switch; note = one line at the foot."""
    def f(key, label, val, was, tail):
        a = key == focus
        cur = f'<span style="width: 2px; height: 30px; border-radius: 2px; background: {NAVY}"></span>' if a else ""
        return (f'<div style="flex: 1; min-width: 0; height: 86px; box-sizing: border-box; border: {f"2px solid {NAVY}" if a else f"1px solid {DASH}"}; border-radius: 14px; background: #fff; padding: {9 if a else 10}px {10 if a else 11}px; display: flex; flex-direction: column; justify-content: space-between">'
                f'<span style="display: flex; align-items: center; justify-content: space-between; height: 18px">{txt(label, 13, 600, SOFT)}{was or f"<span style={chr(34)}color: {SOFT}; display: flex{chr(34)}>{ic("edit", 14, 2.2)}</span>"}</span>'
                f'<span style="display: flex; align-items: center; gap: 4px; height: 34px">{val}{cur}{tail}</span></div>')
    fq = f("qty", "How many", mono(qty if have is None else have, 28), f'<span style="display: inline-flex; align-items: center; gap: 3px">{mono(qty, 13, 500, SOFT, "text-decoration: line-through")}</span>' if have not in (None, qty) else "", txt(unit, 13, 600, SOFT))
    fp = f("price", "Price", mono(n(new) if new else "" if new == "" else n(price), 28 if not only_price else 30), struck(price) if new is not None else "", "")
    gap = f'<div style="display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 700; color: {WARNINK}">{ic("clock", 15, 2.3)}{note}</div>' if note else ""
    return (f'<div style="background: #fff; border: 2px solid {NAVY}; border-radius: 20px; padding: 11px 10px; display: flex; flex-direction: column; gap: 10px">'
            f'{row(tile(icon, "blue", 44), grow(txt(name, 16, 700, INK, "white-space: nowrap")), switch(on) if ctl is None else ctl, gap=8)}{row("" if only_price else fq, fp, gap=8)}{gap}</div>')


def quick(words, on=None):
    """Quick figures above the pad: ('+1,000', '+2,000', '+3,000') or a count's ('50', '40', '30')."""
    return row(*[f'<button type="button" aria-pressed="{str(w == on).lower()}" style="flex: 1; height: 44px; border: 1.5px solid {"#fff" if w == on else "rgba(255,255,255,.3)"}; border-radius: 999px; background: {"#fff" if w == on else "transparent"}; color: {NAVY if w == on else "#fff"}; {MF}; font-size: 15px; font-weight: 600">{w}</button>' for w in words], gap=8)


def slide(t, state="ready", icon="dbl"):
    """kit.slide, with a label that can be read when it is off."""
    s = k.slide(t, state, icon)
    return s.replace(f"font-weight: 700; color: {ON};", "font-weight: 700; color: #D9DEEB;") if state == "off" else s


SEND_AGAIN = lambda: slide("Send again", "ready", "retry")


def foot(sl, who="", words="", label="", money=None, extra="", mode="card"):
    """The navy foot: who gets what, the money and what it is, the slide. mode: card (an ask card's foot) | dock | inline."""
    fig = col(txt(label, 12, 600, ON), mono(n(money), 22, 600, "#fff", "line-height: 26px"), gap=0, extra="align-items: flex-end") if money is not None else ""
    left = gets(who, words, stack=len(who + words) > 22) if who else ""
    top = f'<div style="display: flex; align-items: flex-end; justify-content: space-between; gap: 8px">{left or "<span></span>"}{fig}</div>' if left or fig else ""
    if mode != "card": return k.dock(top, extra, sl, inline=mode == "inline")
    return f'<div style="background: {NAVY}; border-radius: 0 0 19px 19px; padding: 11px 12px 12px; display: flex; flex-direction: column; gap: 9px">{top}{extra}{sl}</div>'


def ask_card(head, lines, ft=""):
    """One card for every ask: who waits, the lines, the navy foot."""
    body = "".join(f'<div style="border-top: 1px solid {LINE}">{l}</div>' for l in lines)
    return f'<div style="background: #fff; border-radius: 20px; box-shadow: 0 6px 20px rgba(27,36,56,.12)"><div style="padding: 10px 12px 0">{head}<div style="height: 8px"></div>{body}</div>{ft}</div>'


# ── the chain ────────────────────────────────────────────────────────────────
CHAIN = [("Yes", "hand"), ("Coming", "truck"), ("Ready", "box"), ("Collected", "out"), ("Checked in", "shop")]


def steps(done=0, now=None, times=(), paid=False, dark=False, chain=None):
    """Yes → Coming → Ready → Collected → Checked in. done = how many the server has (a tick each); now = the one ringed, if any.
    Paid is a chip under Collected. A step still to come is dashed."""
    ch, out = chain or CHAIN, ""
    wide = [1.16 if len(w) > 8 else .9 for w, _ in ch]
    for i, (w, icn) in enumerate(ch):
        d, on = i < done, i == now
        if on: s = f"background: {MINT}; color: {NAVY}; box-shadow: 0 0 0 5px rgba(111,220,176,.22)" if dark else f"background: #fff; border: 2.5px solid {NAVY}; box-sizing: border-box; color: {NAVY}; box-shadow: 0 0 0 4px rgba(22,32,60,.10)"
        elif d: s = f"background: {'rgba(111,220,176,.18)' if dark else GOODBG}; color: {MINT if dark else GOOD}"
        else: s = f"border: 1.5px dashed {'#6C789A' if dark else '#A39E93'}; color: {ON if dark else SOFT}; box-sizing: border-box"
        lit = d or on
        ln = "" if i == 0 else f'<span style="position: absolute; top: 17px; left: calc(-{wide[i - 1] / wide[i] * 50:.1f}% + 22px); right: calc(50% + 22px); height: 2px; border-radius: 2px; background: {(MINT if dark else GOOD) if lit else ("rgba(255,255,255,.2)" if dark else LINE)}"></span>'
        c = (MINT if on else "#fff" if d else ON) if dark else (INK if on else GOOD if d else SOFT)
        t = times[i] if i < len(times) else ""
        pc = f'<span style="height: 22px; padding: 0 7px 0 5px; border-radius: 999px; background: {MINT if dark else GOODBG}; color: {NAVY if dark else GOOD}; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 3px">{ic("cash", 13, 2.2)}Paid</span>' if paid and w == "Collected" else ""
        out += (f'<span style="flex: {wide[i]}; min-width: 0; position: relative; display: flex; flex-direction: column; align-items: center; gap: 5px">{ln}<span style="width: 36px; height: 36px; border-radius: 999px; display: flex; align-items: center; justify-content: center; {s}">{ic("check" if d else icn, 18, 2.4)}</span>'
                f'<span style="font-size: 12px; font-weight: {700 if lit else 600}; color: {c}; line-height: 14px; white-space: nowrap">{w}</span>{mono(t, 12, 500, ON if dark else SOFT, "line-height: 14px") if t else ""}{pc}</span>')
    return f'<div style="display: flex">{out}</div>'


# ── a push on the lock screen ────────────────────────────────────────────────
def things(*rows):
    """What it is about, named: (icon, name, figure)."""
    return col(*[row(ic(i, 18, 2, BLUE), txt(nm, 14, 700, INK, "flex: 1; white-space: nowrap"), mono(f, 16), gap=8) for i, nm, f in rows], gap=5)


def notice(who, title, body="", answers=(), when="now"):
    """One notification: the shop, the face, the words, the things by name, up to two answers (the first is the quick one)."""
    bt = [k.pill(a, "navy" if i == 0 else "soft", "check" if i == 0 and len(answers) > 1 else "", 48, "flex: 1") for i, a in enumerate(answers)]
    return (f'<div style="background: #fff; border-radius: 22px; padding: 13px 14px 14px; display: flex; flex-direction: column; gap: 10px">{row(ic("shop", 16, 2, SOFT), txt("Mukasa Hardware", 13, 700, SOFT, "flex: 1"), mono(when, 12, 500, SOFT), gap=6)}'
            f'{row(k.av(who, 40), txt(title, 18, 700, INK, "white-space: nowrap"), gap=10)}{body}{row(*bt, gap=8) if bt else ""}</div>')


# ── one success, one error, one offline ──────────────────────────────────────
def done(title, who="", undo=True):
    """The answer once, a check, and who has it. 10 s of Undo."""
    return k.toast(f'<span style="font-size: {16 if len(title) < 20 else 14}px; white-space: nowrap">{title}</span>{f"<br>{has(who)}" if who else ""}', undo)


def error(): return k.banner("Not sent", "Your answer is kept", "bad", "alert")                 # with SEND_AGAIN()
def offline(): return k.banner("Not sent yet", "Sends itself when signal is back", "warn", "wifi")
