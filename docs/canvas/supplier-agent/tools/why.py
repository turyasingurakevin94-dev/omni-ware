"""Not right, once: the quiet button that opens it, the panel of reasons, and its success. Today and Money both use it.
A reason is (icon, word, the figure on their screen, what the shop reads, more the shop reads). One set of words: How many /
How much / Price / Pay day / Item. One tap sends it to the one person who can fix it, and the row says who. Nothing runs on import.

    why.panel("DO", why.CASH)                     open, in a dock at the foot of a phone (inline=True in a state panel)
    why.panel("DO", why.CASH, "pressed")          states: "" | pressed | sending | off (they have it) | kept (Send again)
    why.quiet("", "DO")                           the closed Not right, a 44px text row; with who, it names who gets it
    why.sent("DO", "how much")                    the one success: "Not right · how much", "Denis has it", Undo
    why.says(why.CASH) / why.push(why.CASH)       "Not right · how much" / "Not right · how much · paid 2,128,000", as handoffs.py"""
import day, kit as k, parts as pt
from kit import NAVY, SOFT, ON, mono, txt, row, grow, ic

CASH = [("coins", "How much", k.n(day.pick_paid), "how much", f"paid {k.n(day.pick_paid)}"), ("scale", "How many", f'{day.PICK["ready"]} pcs', "how many", f'{day.PICK["ready"]} checked in')]
BILL = [("scale", "How many", f'{day.BILL["qty"]} pcs', "how many", ""), ("tag", "Price", k.n(day.BILL["price"]), "price", ""),
        ("calendar", "Pay day", day.BILL["due"], "pay day", ""), ("box", "Item", day.BILL["item"], "item", "")]
LEFT = [("scale", "How many", f'{day.LEFT["sold"]} sold', f'sold {day.LEFT["sold"]}', ""), ("tag", "Price", k.n(day.LEFT["price"]), "price", ""),
        ("calendar", "Pay day", day.LEFT["due"], "pay day", ""), ("box", "Item", day.LEFT["item"], "item", "")]
paid = lambda ref, amount: [("bank", "Not in the bank", ref, "not in the bank", ""), ("coins", "How much", k.n(amount), "how much", "")]
name = lambda who: k.PEOPLE[who][2]
says = lambda reasons, pick=0: f"Not right · {reasons[pick][3]}"
push = lambda reasons, pick=0: says(reasons, pick) + (f" · {reasons[pick][4]}" if reasons[pick][4] else "")
sent = lambda who, words: pt.done(f"Not right · {words}", name(who))


def quiet(tone="", who=""):
    """At rest: a text row, 44px, never louder than the page's good news. tone: "" | pressed | off."""
    c, bg = {"": (SOFT, "transparent"), "pressed": (k.INK, k.TILE), "off": (SOFT, "transparent")}[tone]
    return (f'<button type="button"{" disabled" if tone == "off" else ""} style="width: 100%; height: 44px; border: 0; border-radius: 999px; background: {bg}; color: {c}; font-size: 15px; font-weight: 700; '
            f'display: flex; align-items: center; justify-content: center; gap: 7px">{ic("alert", 17)}Not right{f"<span style={chr(34)}margin-left: 9px; display: flex{chr(34)}>{pt.gets(name(who), on=False)}</span>" if who else ""}</button>')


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
                  k.white_btn("Send again", "retry") if state == "kept" else "", inline=inline)
