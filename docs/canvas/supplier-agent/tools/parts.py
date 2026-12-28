"""The parts all three Supplier boards share: one drawing per job. Import it as `import parts as pt`; nothing runs on import.
 ask_card · face_head · line · switch · editor · quick · typed · foot · gets · has · held · says · steps · notice · done · error · offline · slide"""
import kit as k
from kit import n, mono, txt, row, col, grow, tile, card, ic
from kit import NAVY, NAVY2, TILE, LINE, DASH, INK, SOFT, ON, REDSOFT, REDDEEP, GOOD, GOODBG, WARN, WARNBG, WARNINK, MINT, MF

BLUE, BLUEBG = "#3A3F9B", "#E4E6FA"
struck = lambda v, s=13, c=SOFT: mono(n(v), s, 500, c, "text-decoration: line-through")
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


TONE = {"Yes": (GOOD, "#fff", "check"), "Have it": (GOOD, "#fff", "check"), "Same": (GOOD, "#fff", "check"), "New price": (NAVY, "#fff", "tag"), "Price": (NAVY, "#fff", "tag"), "Short": (WARN, "#fff", "minus"), "Out": (REDSOFT, REDDEEP, "ban")}


def switch(on="Yes", words=("Yes", "Out"), wide=False, state="", compact=False):
    """One tap: the answer | Out, one size everywhere, a picture on both halves. The lit half says the answer itself: Yes and Same green,
    New price navy (also the first price of an item), Short amber, Out red-soft. wide = the same switch across its own row.
    compact = for a long list: the picture only on the lit half, still 44px to the thumb. state: '' | pressed | off | busy."""
    words = (on if on in TONE and on != "Out" else words[0], words[1])
    def b(w):
        a = w == on; bg, fg, icn = TONE[w]
        st = f"background: {bg}; color: {fg}" if a else f"background: {'#DAD5CA' if state == 'pressed' else 'transparent'}; color: {INK}"
        if state == "off": st = f"background: transparent; color: {SOFT}"
        if state == "busy" and a: icn, st = "spin", f"background: {NAVY2}; color: #fff"
        return f'<button type="button" aria-pressed="{str(a).lower()}"{" disabled" if state in ("off", "busy") else ""} style="{"flex: 1" if wide else f"min-width: {75 if w == words[0] else 47}px; box-sizing: border-box; padding: 0 2px" if compact else "padding: 0 6px 0 5px"}; font-size: 14px; height: 44px; border: 0; border-radius: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 3px; white-space: nowrap; {st}">{"" if compact and not a else ic(icn, 14, 2.8)}{w}</button>'
    return f'<div role="group" style="flex: {"1" if wide else "none"}; display: flex; gap: 2px; padding: 2px; border-radius: 14px; background: {TILE}">{b(words[0])}{b(words[1])}</div>'


def line(name, icon, qty, unit, price, on=None, new=None, have=None, right=None, only_price=False, words=("Yes", "Out"), h=68, state=""):
    """A line of an ask, always one row: tile · the name with '60 × 38,000' and a pencil under it · its switch. The name and the figure
    are one button that opens the editor. new = their price; have = fewer than asked. Prices: only_price=True, words=("Same", "Out").
    right replaces the switch. Give it a card with 10px sides: 'Valley gutter 2.4 m' then fits beside Yes, Same, Short and Out."""
    on = on or ("New price" if new else "Short" if have is not None else words[0])
    out = on == "Out"; c = SOFT if out else INK
    fig = n(new or price) if only_price else f"{qty if have is None else have} × {n(new or price)}"
    ttl = txt(name, 15, 700, c, "line-height: 18px; letter-spacing: -.02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis" + ("; text-decoration: line-through" if out else ""))
    num = f'<span style="display: flex; align-items: center; gap: 5px; white-space: nowrap">{mono(fig, 14, 600, c, "line-height: 18px; letter-spacing: -.02em")}{"" if out else f"<span style={chr(34)}color: {INK}; display: flex{chr(34)}>{ic('edit', 15, 2.5)}</span>"}</span>'
    b = (f'<button type="button" aria-label="{name}: change how many or the price" style="flex: 1; min-width: 0; min-height: 52px; border: 0; background: none; padding: 0; color: {c}; text-align: left; display: flex; align-items: center; gap: 8px">'
         f'{tile(icon, "plain" if out else "blue", 40)}<span style="min-width: 0; display: flex; flex-direction: column; gap: 3px">{ttl}{num}</span></button>')
    return row(b, switch(on, words, state=state) if right is None else right, gap=5, extra=f"min-height: {h}px; padding: 4px 0; box-sizing: border-box")


def editor(name, icon, qty, unit, price, new=None, have=None, focus="price", on=None, only_price=False, h=70, words=("Yes", "Out"), labels=("How many", "Price"), sw=True):
    """The line opened where it stands, one drawing for Today and Prices. The name; the switch; a box each for How many and Price.
    The old figure stands struck beside its label, the new one is said once, in the box. The box the pad types into has the navy ring,
    the other a pencil. only_price = Prices: the Price box alone, across the row.
    new = '' is rubbed out. on = the lit answer; left out, it follows what was touched. sw=False: no switch."""
    short = have not in (None, qty)
    on = on or ("New price" if new is not None else "Short" if short else words[0])
    def f(key, label, val, tail, was=""):
        a = key == focus
        cur = f'<span style="width: 2px; height: 30px; border-radius: 2px; background: {NAVY}; margin-right: 4px"></span>' if a else ""
        edge = f"border: 1px solid {NAVY}; box-shadow: inset 0 0 0 1.5px {NAVY}" if a else f"border: 1px solid {DASH}"
        old = mono(was, 14, 500, SOFT, "text-decoration: line-through") if was else ""
        return (f'<button type="button" aria-label="{label}" style="flex: {"1.2" if key == "price" else "1"}; min-width: 0; height: {h}px; box-sizing: border-box; {edge}; border-radius: 14px; background: #fff; color: {INK}; text-align: left; padding: 7px 11px; display: flex; flex-direction: column; justify-content: space-between">'
                f'<span style="width: 100%; display: flex; align-items: center; gap: 7px; height: 18px; white-space: nowrap">{txt(label, 13, 600, SOFT)}{old}{f"<span style={chr(34)}margin-left: auto; display: flex{chr(34)}>{ic('edit', 15, 2.4)}</span>" if focus and not a else ""}</span>'
                f'<span style="display: flex; align-items: center; gap: 4px; height: 34px">{val}{cur}{tail}</span></button>')
    fq = f("qty", labels[0], mono(qty if have is None else have, 28), txt(unit, 13, 600, SOFT), str(qty) if short else "")
    fp = f("price", labels[1], mono(n(new) if new else "" if new == "" else n(price), 28), "", n(price) if new is not None and price else "")
    head = row(tile(icon, "plain" if on == "Out" else "blue", 40), grow(txt(name, 16, 700, INK, "white-space: nowrap")), gap=9)
    own = f'<div style="display: flex">{switch(on, words, True)}</div>' if sw else ""
    return (f'<div style="background: #fff; border-radius: 20px; box-shadow: 0 6px 20px rgba(27,36,56,.12); padding: 10px; display: flex; flex-direction: column; gap: 8px">'
            f'{head}{own}{"" if on == "Out" else row("" if only_price else fq, fp, gap=8)}</div>')


def quick(words, on=None, top=44):
    """Quick figures: ('+1,000', '+2,000', '+3,000') or a count's ('50', '40', '30'). One shape, a key, with the pad or without it."""
    return '<div style="display: grid; grid-template-columns: repeat(3,1fr); gap: 6px">' + "".join(f'<button type="button" aria-pressed="{str(w == on).lower()}" style="height: {top}px; border: 0; border-radius: 12px; background: {"#fff" if w == on else "rgba(179,188,210,.26)"}; color: {NAVY if w == on else "#fff"}; {MF}; font-size: 16px; font-weight: 600">{w}</button>' for w in words) + "</div>"


def typed(words, on=None):
    """The pad with its quick figures as the top row: one block of keys. Keys are 52px on every pad."""
    return f'<div style="display: flex; flex-direction: column; gap: 6px">{quick(words, on)}{k.keypad(52, True)}</div>'


def slide(t, state="ready", icon="dbl"):
    """kit.slide, with a label that can be read when it is off."""
    s = k.slide(t, state, icon)
    return s.replace(f"font-weight: 700; color: {ON};", "font-weight: 700; color: #D9DEEB;") if state == "off" else s


SEND_AGAIN = lambda: slide("Try again", "ready", "retry")


def foot(sl, who="", words="", label="", money=None, extra="", mode="card", was=None):
    """The navy foot, in this order: extra (the pad), who hears | the money, the slide. mode: card (an ask card's foot) | dock | inline.
    words only when they add to the slide; the money always has 'Total' over it; was = the old money struck beside it."""
    fig = col(txt(label or "Total", 12, 600, ON, "line-height: 14px"), row(struck(was, 13, ON) if was else "", mono(n(money), 22, 600, "#fff", "line-height: 24px"), gap=7, a="baseline"), gap=0, extra="align-items: flex-end") if money is not None else ""
    left = gets(who, words, stack=len(who + words) > 22) if who else ""
    top = f'<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 28px">{left or "<span></span>"}{fig}</div>' if left or fig else ""
    if mode != "card": return k.dock(extra, top, sl, inline=mode == "inline").replace("gap: 12px; box-shadow", "gap: 10px; box-shadow", 1)
    return f'<div style="background: {NAVY}; border-radius: 0 0 19px 19px; padding: 11px 12px 12px; display: flex; flex-direction: column; gap: 9px">{extra}{top}{sl}</div>'


def ask_card(head, lines, ft=""):
    """One card for every ask: who waits, the lines, the navy foot."""
    body = "".join(f'<div style="border-top: 1px solid {LINE}">{l}</div>' for l in lines)
    return f'<div style="background: #fff; border-radius: 20px; box-shadow: 0 6px 20px rgba(27,36,56,.12)"><div style="padding: 12px 10px 4px">{head}<div style="height: 8px"></div>{body}</div>{ft}</div>'


# ── the chain ────────────────────────────────────────────────────────────────
CHAIN = [("Yes", "hand"), ("Coming", "truck"), ("Ready", "box"), ("Collected", "out"), ("Checked in", "shop")]


def steps(done=0, now=None, times=(), dark=False, chain=None):
    """Yes → Coming → Ready → Collected → Checked in, at equal distances, the first circle and the
    last word equally far from the sides (give the card 4px at the sides, no more).
    done = how many the server has. now = the one going on. Being with someone ('With Moses') is always a solid ring; a step that
    happened and still goes on (Coming) is lit with its own picture. Every step still to come is a dashed outline, the next one too."""
    ch, out = chain or CHAIN, ""
    # each place is halfway between even circles and even gaps between the words, so the words never crowd and the circles look even
    last, wd = len(ch) - 1, [max(36, len(w) * 5.7) for w, _ in ch]
    a, z, tot = wd[0] / 2 + 8, wd[-1] / 2 + 8, sum(wd) + 16
    px = lambda i: ((a - (a + z) * i / last) + (8 + sum(wd[:i]) + wd[i] / 2 - tot * i / last)) / 2
    at = lambda i: f"{100 * i / last:.4f}% + {px(i):.1f}px"
    for i, (w, icn) in enumerate(ch):
        held_ = i == now and w.startswith("With "); d = i < done and not held_; on = d and i == now
        if held_: s = f"border: 2px solid {'#fff' if dark else NAVY}; color: {'#fff' if dark else NAVY}; box-sizing: border-box"
        elif on: s = f"background: {MINT}; color: {NAVY}; box-shadow: 0 0 0 5px rgba(111,220,176,.22)" if dark else f"background: {GOOD}; color: #fff; box-shadow: 0 0 0 4px {GOODBG}"
        elif d: s = f"background: {'rgba(111,220,176,.18)' if dark else GOODBG}; color: {MINT if dark else GOOD}"
        else: s = f"border: 1.5px dashed {'#6C789A' if dark else '#A39E93'}; color: {ON if dark else SOFT}; box-sizing: border-box"
        lit = d or held_
        ln = f'<span style="position: absolute; top: 17px; left: calc({at(i - 1)} + 23px); width: calc({100 / last:.4f}% + {px(i) - px(i - 1) - 46:.1f}px); height: 2px; border-radius: 2px; background: {(MINT if dark else GOOD) if lit else ("rgba(255,255,255,.2)" if dark else LINE)}"></span>' if i else ""
        c = (MINT if on else "#fff" if lit else ON) if dark else (INK if held_ else GOOD if d else SOFT)
        t = times[i] if i < len(times) else ""
        out += (f'{ln}<span style="position: absolute; top: 0; left: calc({at(i)}); transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 5px"><span style="width: 36px; height: 36px; border-radius: 999px; display: flex; align-items: center; justify-content: center; {s}">{ic("check" if d and not (on and i < last) else icn, 18, 2.4)}</span>'
                f'<span style="font-size: 12px; font-weight: {700 if lit else 600}; letter-spacing: -.03em; color: {c}; line-height: 14px; white-space: nowrap">{w}</span>{mono(t, 12, 500, ON if dark else SOFT, "line-height: 14px") if t else ""}</span>')
    return f'<div style="position: relative; height: {74 if any(times) else 55}px">{out}</div>'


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
