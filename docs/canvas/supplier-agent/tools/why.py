"""Not right, once: one white card on the page with its reasons already on it. Today and Money both use it.
A reason is (icon, word, the figure on their screen, what the shop reads, more the shop reads). One set of words: How many /
How much / Price / Pay day / Item. One tap sends it to the one person who can fix it, named on the card. Nothing runs on import.

    why.card("DO", why.CASH)                      about 118px high, as wide as its place
    why.card("DO", why.CASH, "pressed")           states: "" | pressed | sending | off (they have it) | kept (error: Try again) | wait (offline: Undo)
    why.sent("DO", "how much")                    the one success: "Not right · how much", "Denis has it", Undo
    why.says(why.CASH) / why.push(why.CASH)       "Not right · how much" / "Not right · how much · paid 2,128,000", as handoffs.py
    panel() and quiet() are the old two-step form: they go when no board calls them."""
import day, kit as k, parts as pt
from kit import NAVY, SOFT, ON, mono, txt, row, grow, ic

CASH = [("coins", "How much", k.n(day.pick_paid), "how much", f"paid {k.n(day.pick_paid)}"), ("scale", "How many", f'{day.PICK["ready"]} pcs', "how many", f'{day.PICK["ready"]} checked in')]
BILL = [("scale", "How many", f'{day.BILL["qty"]} pcs', "how many", ""), ("tag", "Price", k.n(day.BILL["price"]), "price", ""),
        ("calendar", "Pay day", day.BILL["due"], "pay day", ""), ("box", "Item", day.BILL["item"], "item", "")]
LEFT = [("scale", "How many", f'{day.LEFT["sold"]} sold', f'sold {day.LEFT["sold"]}', ""), ("tag", "Price", k.n(day.LEFT["price"]), "price", ""),
        ("calendar", "Pay day", day.LEFT["due"], "pay day", "")]
taken = lambda amount, never: [("coins", "How much", k.n(amount), f"taken off {k.n(amount)}", ""), ("scale", "How many", f"{never} never came", "how many", "")]
paid = lambda ref, amount: [("bank", "Not in the bank", ref, "not in the bank", ""), ("coins", "How much", k.n(amount), "how much", "")]
name = lambda who: k.PEOPLE[who][2]
says = lambda reasons, pick=0: f"Not right · {reasons[pick][3]}"
push = lambda reasons, pick=0: says(reasons, pick) + (f" · {reasons[pick][4]}" if reasons[pick][4] else "")
sent = lambda who, words: pt.done(f"Not right · {words}", name(who))


def card(who, reasons, state="", pick=0):
    """One tap on a reason sends it. The picked one is navy; who gets it is always at the right of the title."""
    live, out = state in ("pressed", "sending", "kept", "wait"), ""
    for i, (icon, word, *_) in enumerate(reasons):
        on, dim = live and i == pick, state == "off" or (live and state != "pressed")
        look = f"background: {NAVY}; color: #fff; border: 1.5px solid {NAVY};" if on else f"background: {k.TILE}; color: {SOFT}; border: 1.5px solid {k.TILE};" if dim else f"background: #fff; color: {k.INK}; border: 1.5px solid {k.DASH};"
        if on and state == "pressed": look += " transform: scale(.97); box-shadow: 0 0 0 4px rgba(22,32,60,.16);"
        pic = {"sending": "spin", "wait": "clock"}.get(state, icon) if on else icon
        out += (f'<button type="button"{" disabled" if state in ("off", "sending", "wait") else ""} style="flex: {1.2 if len(word) > 7 and len(reasons) > 3 else 1}; min-width: 0; height: 54px; box-sizing: border-box; border-radius: 14px; padding: 0; {look} font-size: 13px; font-weight: 700; '
                f'display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; white-space: nowrap">{ic(pic, 19)}{word}</button>')
    right = (pt.held(who) if state == "off" else k.pill("Try again", "navy", "retry", 44) if state == "kept" else k.pill("Undo", "line", "undo", 44) if state == "wait"
             else txt("Sending", 13, 700, SOFT) if state == "sending" else pt.gets(name(who), on=False))
    return k.card(row(ic("alert", 19), txt("Not right?", 16, 700, k.INK, "flex: 1; white-space: nowrap"), right, gap=8, extra="height: " + ("44px" if state in ("kept", "wait") else "28px")),
                  f'<div style="display: flex; gap: 6px; margin-top: 10px">{out}</div>', pad="12px")


def quiet(tone="", who=""):
    """At rest: one outlined white button, 52px, as wide as its place; the face at its right is who gets it.
    Tappable, never the page's main move. tone: "" | pressed | off."""
    bg, c, edge = {"": ("#fff", k.INK, NAVY), "pressed": (k.TILE, k.INK, NAVY), "off": (k.TILE, SOFT, k.LINE)}[tone]
    face = f'<span style="margin-left: auto; display: flex; align-items: center; gap: 7px">{k.av(who, 28)}{txt(name(who), 14, 700, c)}</span>' if who else ""
    return (f'<button type="button"{" disabled" if tone == "off" else ""} style="width: 100%; height: 52px; box-sizing: border-box; border: 1.5px solid {edge}; border-radius: 999px; background: {bg}; color: {c}; padding: 0 {14 if who else 18}px 0 18px; font-size: 16px; font-weight: 700; '
            f'display: flex; align-items: center; justify-content: {"flex-start" if who else "center"}; gap: 9px; white-space: nowrap">{ic("alert", 19)}Not right{face}</button>')


def reason(who, r, on, state):
    """One row: its own picture and word stay; under the thumb the figure gives way to who gets it."""
    icon, word, fig, reads = r[:4]
    dim = state == "off" or (state in ("sending", "kept") and not on)
    bg, fg, sub, edge = ("#fff", NAVY, SOFT, "#fff") if on else ("transparent", ON, ON, "rgba(255,255,255,.16)") if dim else ("rgba(255,255,255,.1)", "#fff", ON, "rgba(255,255,255,.34)")
    ring = "box-shadow: 0 0 0 4px rgba(255,255,255,.22);" if on and state == "pressed" else ""
    if on and state == "sending": right = ic("spin", 20)
    elif on: right = row(ic("bell", 14), txt(f"{name(who)} · {reads}", 13, 700, NAVY, "white-space: nowrap"), gap=5)
    else: right = mono(fig, 14, 600, sub) if fig[0].isdigit() or fig[-1].isdigit() and " " not in fig else txt(fig, 14, 600, sub, "white-space: nowrap")
    return (f'<button type="button"{" disabled" if state in ("off", "sending") else ""} style="width: 100%; height: 50px; box-sizing: border-box; border: 1.5px solid {edge}; border-radius: 14px; background: {bg}; color: {fg}; padding: 0 12px; display: flex; align-items: center; gap: 10px; text-align: left; {ring}">'
            f'{ic(icon, 20)}<span style="flex: 1; font-size: 15px; font-weight: 700; white-space: nowrap">{word}</span>{right}</button>')


def panel(who, reasons, state="", pick=0, inline=False):
    """The panel. Its bell line is the push, word for word."""
    live = state in ("pressed", "sending", "kept")
    line = txt("Sending", 12, 700, ON) if state == "sending" else pt.gets(name(who), push(reasons, pick) if state else "Not right", stack=len(push(reasons, pick)) > 30 and bool(state))
    rows = "".join(reason(who, r, live and i == pick, state) for i, r in enumerate(reasons))
    shut = "" if inline else k.round_btn("down", "dark", label="Close")
    return k.dock(row(k.av(who, 40, "rgba(255,255,255,.3)"), grow(txt("What is not right?", 18, 700, "#fff"), line), shut, gap=12), f'<div style="display: flex; flex-direction: column; gap: 6px">{rows}</div>',
                  k.white_btn("Try again", "retry") if state == "kept" else "", inline=inline)
