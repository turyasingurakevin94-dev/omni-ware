"""Not right, once: the quiet button that opens it and the panel of reasons. Today (cash at the stall) and Money use it.
Every reason is (icon, word, the figure on their screen, what the shop reads). One set of words: How many / How much / Price /
Pay day / Item. One tap sends it to the one person who can fix it, and the tile says who. Nothing runs on import.

    why.panel("DO", why.CASH)                     open, in a dock at the foot of a phone
    why.panel("DO", why.CASH, inline=True)        open, in a state panel
    why.panel("DO", why.CASH, "pressed")          states: "" | pressed | sending | off (they have it) | kept (Send again)
    why.quiet()                                   the closed Not right, a 44px text row
    why.says("DO", why.CASH)                      "Not right · how much", for chips and toasts"""
import day, kit as k, parts as pt
from kit import NAVY, SOFT, ON, mono, txt, row, grow, ic

CASH = [("coins", "How much", k.n(day.pick_paid), "how much"), ("scale", "How many", f'{day.PICK["ready"]} pcs', "how many")]
BILL = [("scale", "How many", f'{day.BILL["qty"]} pcs', "how many"), ("tag", "Price", k.n(day.BILL["price"]), "price"),
        ("calendar", "Pay day", day.BILL["due"], "pay day"), ("box", "Item", day.BILL["item"], "item")]
LEFT = [("scale", "How many", f'{day.LEFT["sold"]} sold', f'sold {day.LEFT["sold"]}'), ("tag", "Price", k.n(day.LEFT["price"]), "price"),
        ("calendar", "Pay day", day.LEFT["due"], "pay day"), ("box", "Item", day.LEFT["item"], "item")]
paid = lambda ref, amount: [("bank", "Not in the bank", ref, "not in the bank"), ("coins", "How much", k.n(amount), "how much")]
name = lambda who: k.PEOPLE[who][2]
says = lambda reasons, pick=0: f"Not right · {reasons[pick][3]}"


def quiet(tone=""):
    """At rest: a text row, 44px, never louder than the page's good news. tone: "" | pressed | off."""
    c, bg = {"": (SOFT, "transparent"), "pressed": (k.INK, k.TILE), "off": (SOFT, "transparent")}[tone]
    return (f'<button type="button"{" disabled" if tone == "off" else ""} style="width: 100%; height: 44px; border: 0; border-radius: 999px; background: {bg}; color: {c}; font-size: 15px; font-weight: 700; '
            f'display: flex; align-items: center; justify-content: center; gap: 7px">{ic("alert", 17)}Not right</button>')


def tile(who, reason, on, state):
    icon, word, fig, reads = reason
    dim = state == "off" or (state in ("sending", "kept") and not on)
    bg, fg, sub, edge = ("#fff", NAVY, SOFT, "#fff") if on else ("transparent", ON, ON, "rgba(255,255,255,.16)") if dim else ("rgba(255,255,255,.1)", "#fff", ON, "rgba(255,255,255,.34)")
    ring = "box-shadow: 0 0 0 4px rgba(255,255,255,.22);" if on and state == "pressed" else ""
    under = txt(f"{name(who)} · {reads}", 12, 700, NAVY, "white-space: nowrap") if on else mono(fig, 12, 500, sub) if fig[0].isdigit() or fig[-1].isdigit() and " " not in fig else txt(fig, 12, 600, sub, "white-space: nowrap")
    lead = ic("spin" if state == "sending" else "bell", 18) if on else ic(icon, 20)
    return (f'<button type="button"{" disabled" if state in ("off", "sending") else ""} style="min-width: 0; height: 62px; box-sizing: border-box; border: 1.5px solid {edge}; border-radius: 16px; background: {bg}; color: {fg}; padding: 0 6px 0 10px; display: flex; align-items: center; gap: 8px; text-align: left; {ring}">'
            f'{lead}<span style="min-width: 0; display: flex; flex-direction: column; gap: 2px">{txt(word, 15, 700, fg, "white-space: nowrap")}{under}</span></button>')


def panel(who, reasons, state="", pick=0, inline=False):
    """The panel. Its bell line names who hears; the tile under the thumb says the exact words they get."""
    live = state in ("pressed", "sending", "kept")
    line = txt("Sending", 12, 700, ON) if state == "sending" else pt.gets(name(who), says(reasons, pick) if state else "Not right")
    tiles = "".join(tile(who, r, live and i == pick, state) for i, r in enumerate(reasons))
    shut = "" if inline else k.round_btn("down", "dark", label="Close")
    grid = f'<div style="display: grid; grid-template-columns: {"1fr" if len(reasons) < 3 else "1fr 1fr"}; gap: 8px">{tiles}</div>'
    return k.dock(row(k.av(who, 40, "rgba(255,255,255,.3)"), grow(txt("What is not right?", 18, 700, "#fff"), line), shut, gap=12), grid,
                  k.white_btn("Send again", "retry") if state == "kept" else "", inline=inline)
