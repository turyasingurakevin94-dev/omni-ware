"""The parts all three Supplier boards share: one drawing per job. Import it as `import parts as pt`; nothing runs on import.
 ask_card · face_head · line · switch · editor · quick · typed · foot · gets · has · held · says · steps · notice · done · error · offline · slide"""
import kit as k
from kit import n, mono, txt, row, col, grow, tile, card, ic
from kit import NAVY, NAVY2, TILE, LINE, DASH, INK, SOFT, ON, REDSOFT, REDDEEP, GOOD, GOODBG, WARN, WARNBG, WARNINK, MINT, MF

BLUE, BLUEBG = "#3A3F9B", "#E4E6FA"
struck = lambda v, s=13, c=SOFT: mono(n(v), s, 500, c, "text-decoration: line-through")
unwrap = lambda nm: nm.replace(" m", "\u00a0m") if nm.endswith(" m") else nm      # "2.4 m" never breaks
name_of = lambda who: k.PEOPLE[who][2]


# ── who hears ────────────────────────────────────────────────────────────────
IDS = {v[2]: i for i, v in k.PEOPLE.items()}


def gets(who, words="", on=True, stack=False):
    """Who hears, before it is sent. The slide already says the answer, so by default it is the bell, the face and the name.
    words only when they add something: 'Denis gets: New price 27,000'. stack = the words under it."""
    c, w = (ON, "#fff") if on else (SOFT, INK)
    if not words:
        faces = "".join(f'<span style="display: flex; margin-left: {3 if i else 0}px; border-radius: 999px; box-shadow: 0 0 0 2px {NAVY if on else "#fff"}">{k.av(IDS[x], 26)}</span>' for i, x in enumerate(who.split(", ")))
        return f'<span style="font-size: 14px; font-weight: 700; color: {w}; display: inline-flex; align-items: center; gap: 7px; white-space: nowrap"><span style="color: {c}; display: flex">{ic("bell", 15)}</span><span style="display: flex">{faces}</span>{who}</span>'
    return f'<span style="font-size: 12px; font-weight: 600; color: {c}; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap">{ic("bell", 14)}<span>{who} get{"" if "," in who else "s"}: {"<br>" if stack else ""}<b style="color: {w}; font-weight: 700">{words}</b></span></span>'


def held(*who):
    """The one phrase for waiting: 'With Denis', his face in it. held("DO"), held("ML"), or both: held("DO", "ML")."""
    return f'<span style="flex: none; height: 28px; padding: 0 10px 0 3px; border-radius: 999px; background: {WARNBG}; color: {WARNINK}; font-size: 13px; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap"><span style="display: flex; gap: 2px">{"".join(k.av(w, 22) for w in who)}</span>With {", ".join(name_of(w) for w in who)}</span>'


def says(*parts):
    """The slide's words, counted by answer: says((2, "Yes")) = 'Yes · all 2'; says((1, "Yes"), (1, "New price")) = '1 Yes · 1 New price'."""
    ps = [(n_, w) for n_, w in parts if n_]
    if len(ps) == 1:
        c, w = ps[0]
        return f"All same · {c}" if w == "Same" else f"{w} · all {c}" if c > 1 else w
    return " · ".join(f"{c} {w}" for c, w in ps)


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


TONE = {"Yes": (GOOD, "#fff", "check"), "Have it": (GOOD, "#fff", "check"), "Same": (GOOD, "#fff", "check"), "New price": (NAVY, "#fff", "tag"), "Short": (WARN, "#fff", "minus"), "Out": (REDSOFT, REDDEEP, "ban")}


def switch(on="Yes", words=("Yes", "Out"), wide=False, state="", lean=False):
    """One tap: the answer | Out. The lit half says the answer itself: Yes green, New price navy, Short amber, Out red-soft.
    wide = its own row; lean = no icon on New price, to sit beside a name. state: '' | pressed | off | busy."""
    words = (on if on in TONE and on != "Out" else words[0], words[1])
    def b(w):
        a = w == on; bg, fg, icn = TONE[w]
        st = f"background: {bg}; color: {fg}" if a else f"background: {'#DAD5CA' if state == 'pressed' else 'transparent'}; color: {INK}"
        if state == "off": st = f"background: transparent; color: {SOFT}"
        if state == "busy" and a: icn, st = "spin", f"background: {NAVY2}; color: #fff"
        size = "flex: 1; font-size: 15px;" if wide else "padding: 0 9px 0 7px; font-size: 14px;"
        i = "" if lean == "all" or lean and w == "New price" else ic(icn, 16, 2.6)
        return f'<button type="button" aria-pressed="{str(a).lower()}"{" disabled" if state in ("off", "busy") else ""} style="{size} height: 44px; border: 0; border-radius: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; {st}">{i}{w}</button>'
    return f'<div role="group" style="flex: {"1" if wide else "none"}; display: flex; gap: 2px; padding: 2px; border-radius: 14px; background: {TILE}">{b(words[0])}{b(words[1])}</div>'


def line(name, icon, qty, unit, price, on=None, new=None, have=None, right=None, only_price=False, words=("Yes", "Out"), h=68, state="", slim=False):
    """A line of an ask, one row like an Agent order row: tile · the name with '60 × 38,000' and a pencil under it · its switch.
    The name and the figure are one button that opens the editor. new = their price; have = fewer than asked. A long name
    has the whole row, with the figure and the switch under it; no name wraps.
    Prices: only_price=True, words=("Same", "Out"). right replaces the switch. slim: words only on the switch, so a long name stays on one row and the rows are even."""
    on = on or ("New price" if new else "Short" if have is not None else words[0])
    out = on == "Out"; tight = on == "New price"; c = SOFT if out else INK
    fig = n(new or price) if only_price else f"{qty if have is None else have} × {n(new or price)}"
    pic = tile(icon, "plain" if out else "blue", 40 if tight else 44)
    ttl = txt(unwrap(name), 15, 700, c, "line-height: 18px; white-space: nowrap" + ("; text-decoration: line-through" if out else ""))
    num = f'<span style="display: flex; align-items: center; gap: 5px; white-space: nowrap">{mono(fig, 14, 600, c, "line-height: 18px; letter-spacing: -.02em")}{"" if out else f"<span style={chr(34)}color: {INK}; display: flex{chr(34)}>{ic('edit', 14, 2.3)}</span>"}</span>'
    if tight and len(name) > 13: num = num.replace(" × ", "×").replace("gap: 5px", "gap: 4px")
    label = f'aria-label="{name}: change how many or the price"'
    if slim: pic, tight = tile(icon, "plain" if out else "blue", 40), "all"
    if right is None and not slim and len(name) > (13 if tight else 15):                        # a long name has the whole row; the figure and the switch sit under it
        fb = f'<button type="button" {label} style="flex: 1; min-width: 0; height: 48px; border: 0; background: none; padding: 0; color: {c}; text-align: left; display: flex; align-items: center">{num}</button>'
        return row(pic, grow(ttl, row(fb, switch(on, words, lean=tight, state=state), gap=6), gap=2), gap=10, extra=f"min-height: {h}px; padding: 8px 0 4px; box-sizing: border-box")
    b = (f'<button type="button" {label} style="flex: 1; min-width: 0; min-height: 52px; border: 0; background: none; padding: 0; color: {c}; text-align: left; display: flex; align-items: center; gap: {6 if tight else 10}px">'
         f'{pic}<span style="min-width: 0; display: flex; flex-direction: column; gap: 3px">{ttl}{num}</span></button>')
    return row(b, switch(on, words, lean=tight, state=state) if right is None else right, gap=6, extra=f"min-height: {h}px; padding: 4px 0; box-sizing: border-box")


def editor(name, icon, qty, unit, price, new=None, have=None, focus="price", on=None, only_price=False, h=70, words=("Yes", "Out"), labels=("How many", "Price"), sw=True):
    """The line opened where it stands, one drawing for Today and Prices: the name with was → now under it, the switch on its own row,
    then a box each for How many and Price. Both are outlined; the one the pad types into has the navy ring, the other a pencil.
    new = '' is rubbed out. only_price = Prices. on = the lit answer; left out, it follows what was touched.
    words = ("Same", "Out") on Prices. sw=False: no switch."""
    short = have not in (None, qty)
    on = on or ("New price" if new is not None else "Short" if short else words[0])
    def f(key, label, val, tail):
        a = key == focus
        cur = f'<span style="width: 2px; height: 30px; border-radius: 2px; background: {NAVY}; margin-right: 4px"></span>' if a else ""
        edge = f"border: 1px solid {NAVY}; box-shadow: 0 0 0 1.5px {NAVY}" if a else f"border: 1px solid {DASH}"
        return (f'<button type="button" aria-label="{label}" style="flex: {"1.2" if key == "price" else "1"}; min-width: 0; height: {h}px; box-sizing: border-box; {edge}; border-radius: 14px; background: #fff; color: {INK}; text-align: left; padding: 7px 12px; display: flex; flex-direction: column; justify-content: space-between">'
                f'<span style="width: 100%; display: flex; align-items: center; justify-content: space-between; height: 18px">{txt(label, 13, 600, SOFT)}{ic("edit", 14, 2.2) if focus and not a else ""}</span>'
                f'<span style="display: flex; align-items: center; gap: 4px; height: 34px">{val}{cur}{tail}</span></button>')
    fq = f("qty", labels[0], mono(qty if have is None else have, 28), txt(unit, 13, 600, SOFT))
    fp = f("price", labels[1], mono(n(new) if new else "" if new == "" else n(price), 28), "")
    to = lambda a, b: row(mono(a, 14, 500, SOFT, "text-decoration: line-through"), txt("→", 14, 700, SOFT) if b else "", mono(b, 15, 600, INK) if b else "", gap=6)
    was = to(n(price), n(new) if new else "") if new is not None and price else to(f"{qty} {unit}", f"{have} {unit}") if short else "" if only_price or not price else mono(f"{qty} × {n(price)}", 14, 500, SOFT)
    head = row(tile(icon, "plain" if on == "Out" else "blue", 44), grow(txt(name, 16, 700, INK, "line-height: 20px; white-space: nowrap"), was, gap=2), gap=10)
    return (f'<div style="background: #fff; border-radius: 20px; box-shadow: 0 6px 20px rgba(27,36,56,.12); padding: 10px; display: flex; flex-direction: column; gap: 8px">'
            f'{head}{f"<div style={chr(34)}display: flex{chr(34)}>{switch(on, words, True)}</div>" if sw else ""}{"" if on == "Out" else row("" if only_price else fq, fp, gap=8)}</div>')


def quick(words, on=None):
    """Quick figures above the pad: ('+1,000', '+2,000', '+3,000') or a count's ('50', '40', '30')."""
    return row(*[f'<button type="button" aria-pressed="{str(w == on).lower()}" style="flex: 1; height: 44px; border: 1.5px solid {"#fff" if w == on else "rgba(255,255,255,.3)"}; border-radius: 999px; background: {"#fff" if w == on else "transparent"}; color: {NAVY if w == on else "#fff"}; {MF}; font-size: 15px; font-weight: 600">{w}</button>' for w in words], gap=8)


def typed(words, on=None, key=52, top=44):
    """The pad with its quick figures as the top row: one block of keys, not two bands. Keys are 52px on every pad."""
    qs = "".join(f'<button type="button" aria-pressed="{str(w == on).lower()}" style="height: {top}px; border: 0; border-radius: 12px; background: {"#fff" if w == on else "rgba(179,188,210,.26)"}; color: {NAVY if w == on else "#fff"}; {MF}; font-size: 16px; font-weight: 600">{w}</button>' for w in words)
    return f'<div style="display: flex; flex-direction: column; gap: 6px"><div style="display: grid; grid-template-columns: repeat(3,1fr); gap: 6px">{qs}</div>{k.keypad(key, True)}</div>'


def slide(t, state="ready", icon="dbl"):
    """kit.slide, with a label that can be read when it is off."""
    s = k.slide(t, state, icon)
    return s.replace(f"font-weight: 700; color: {ON};", "font-weight: 700; color: #D9DEEB;") if state == "off" else s


SEND_AGAIN = lambda: slide("Try again", "ready", "retry")


def foot(sl, who="", words="", label="", money=None, extra="", mode="card", was=None):
    """The navy foot, in this order: extra (the pad), who hears | the money, the slide. mode: card (an ask card's foot) | dock | inline.
    words only when they add to the slide; was = the money struck beside it."""
    fig = row(txt(label, 12, 600, ON, "white-space: nowrap"), struck(was, 13, ON) if was else "", mono(n(money), 22, 600, "#fff", "line-height: 26px"), gap=7, a="baseline") if money is not None else ""
    if fig and (was or "," in who): fig = col(txt(label, 12, 600, ON, "line-height: 14px"), row(struck(was, 13, ON) if was else "", mono(n(money), 22, 600, "#fff", "line-height: 26px"), gap=7, a="baseline"), gap=0, extra="align-items: flex-end")
    left = gets(who, words, stack=len(who + words) > 22) if who else ""
    top = f'<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px">{left or "<span></span>"}{fig}</div>' if left or fig else ""
    if mode != "card": return k.dock(extra, top, sl, inline=mode == "inline").replace("gap: 12px; box-shadow", "gap: 10px; box-shadow", 1)
    return f'<div style="background: {NAVY}; border-radius: 0 0 19px 19px; padding: 11px 12px 12px; display: flex; flex-direction: column; gap: 9px">{extra}{top}{sl}</div>'


def ask_card(head, lines, ft=""):
    """One card for every ask: who waits, the lines, the navy foot."""
    body = "".join(f'<div style="border-top: 1px solid {LINE}">{l}</div>' for l in lines)
    return f'<div style="background: #fff; border-radius: 20px; box-shadow: 0 6px 20px rgba(27,36,56,.12)"><div style="padding: 12px 12px 4px">{head}<div style="height: 8px"></div>{body}</div>{ft}</div>'


# ── the chain ────────────────────────────────────────────────────────────────
CHAIN = [("Yes", "hand"), ("Coming", "truck"), ("Ready", "box"), ("Collected", "out"), ("Checked in", "shop")]


def steps(done=0, now=None, times=(), dark=False, chain=None):
    """Yes → Coming → Ready → Collected → Checked in, in equal columns across the card (give it 4px at the sides, no more).
    done = how many the server has. now = the one going on. Being with someone ('With Moses') is always a solid ring; a step that
    happened and still goes on (Coming) is lit with its own picture. Every step still to come is a dashed outline, the next one too."""
    ch, out = chain or CHAIN, ""
    last, pc = len(ch) - 1, 100 / len(ch)
    for i, (w, icn) in enumerate(ch):
        held_ = i == now and w.startswith("With "); d = i < done and not held_; on = d and i == now
        if held_: s = f"border: 2px solid {'#fff' if dark else NAVY}; color: {'#fff' if dark else NAVY}; box-sizing: border-box"
        elif on: s = f"background: {MINT}; color: {NAVY}; box-shadow: 0 0 0 5px rgba(111,220,176,.22)" if dark else f"background: {GOOD}; color: #fff; box-shadow: 0 0 0 4px {GOODBG}"
        elif d: s = f"background: {'rgba(111,220,176,.18)' if dark else GOODBG}; color: {MINT if dark else GOOD}"
        else: s = f"border: 1.5px dashed {'#6C789A' if dark else '#A39E93'}; color: {ON if dark else SOFT}; box-sizing: border-box"
        lit = d or held_
        ln = f'<span style="position: absolute; top: 17px; left: calc(-50% + 23px); right: calc(50% + 23px); height: 2px; border-radius: 2px; background: {(MINT if dark else GOOD) if lit else ("rgba(255,255,255,.2)" if dark else LINE)}"></span>' if i else ""
        c = (MINT if on else "#fff" if lit else ON) if dark else (INK if held_ else GOOD if d else SOFT)
        t = times[i] if i < len(times) else ""
        out += (f'<span style="flex: none; width: {pc:.4f}%; position: relative; display: flex; flex-direction: column; align-items: center; gap: 5px">{ln}<span style="width: 36px; height: 36px; border-radius: 999px; display: flex; align-items: center; justify-content: center; {s}">{ic("check" if d and not (on and i < last) else icn, 18, 2.4)}</span>'
                f'<span style="font-size: 12px; font-weight: {700 if lit else 600}; letter-spacing: -.03em; color: {c}; line-height: 14px; white-space: nowrap">{w}</span>{mono(t, 12, 500, ON if dark else SOFT, "line-height: 14px") if t else ""}</span>')
    return f'<div style="display: flex">{out}</div>'


def money_line(words="Denis pays cash", when="when collected", dark=False):
    """The money, on its own line under the track: who pays and at which step. Never a step itself."""
    c, w, e = (ON, "#fff", "rgba(255,255,255,.14)") if dark else (SOFT, INK, LINE)
    return f'<div style="border-top: 1px solid {e}; padding-top: 10px; display: flex; align-items: center; gap: 8px"><span style="color: {MINT if dark else GOOD}; display: flex">{ic("cash", 20, 2.2)}</span>{txt(words, 14, 700, w, "flex: 1; white-space: nowrap")}{txt(when, 13, 600, c, "white-space: nowrap")}</div>'


def steps_done(first, last, count=5):
    """A finished track folded to one line: the ticks, then the first and the last step with their times. A tap opens the whole track."""
    tick = f'<span style="width: 24px; height: 24px; flex: none; border-radius: 999px; background: {GOODBG}; color: {GOOD}; display: flex; align-items: center; justify-content: center">{ic("check", 14, 3)}</span>'
    bar = f'<span style="flex: 1; height: 2px; border-radius: 2px; background: {GOOD}"></span>'
    end = lambda p: f'<span style="display: inline-flex; gap: 6px; align-items: baseline">{txt(p[0], 12, 700, GOOD)}{mono(p[1], 12, 500, SOFT)}</span>'
    return col(row(*[x for i in range(count) for x in ([bar] if i else []) + [tick]], gap=5), f'<div style="display: flex; justify-content: space-between">{end(first)}{end(last)}</div>', gap=7)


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
