"""The parts every Accounts board is drawn from (Agent app's language, docs/audit/buyer/agent-design-language.md).
Every function returns literal markup. Never restyle a part in a board: change it here."""
NAVY, NAVY2, NAVY3 = "#16203C", "#243052", "#2A3350"
BG, PANEL, TILE, LINE, DASH = "#F7F5F2", "#FFFFFF", "#F1EEE8", "#E6E3DD", "#C9C4BA"
INK, SOFT, FAINT, ON = "#1C2233", "#5F6980", "#6B7480", "#B3BCD2"
RED, REDDEEP, REDSOFT = "#C93A30", "#A82D24", "#FDE8E4"
GOOD, GOODBG, WARN, WARNBG, WARNINK = "#0F6B43", "#E4F4EA", "#95530C", "#FDEEE1", "#7A4A02"
BAD, BADBG, MINT, AMBER = "#8E2A22", "#FBE5E2", "#6FDCB0", "#F5B26B"
MF = "font-family: 'IBM Plex Mono', monospace; letter-spacing: -.02em"

# people: initials -> (tint, ink, name, role)
PEOPLE = {
    "EA": (NAVY, "#FFFFFF", "Esther", "Accounts"), "RN": ("#E4E6FA", "#3A3F9B", "Ruth", "Manager"),
    "GA": ("#DCEAF8", "#1A5A8A", "Grace", "Sales"), "BO": ("#DDF1EE", "#0E5E57", "Brian", "Sales"),
    "FN": ("#F6E4F1", "#7A3268", "Faith", "Sales"), "DO": ("#E8EBF0", "#3D4A5C", "Denis", "Buyer"),
    "MK": ("#E4F4EA", "#0F6B43", "Musa", "Store"), "JN": ("#FDEEE1", "#7A4A02", "Joy", "Store"),
    "PS": ("#FDEEE1", "#7A4A02", "Peter", "agent"), "AN": ("#E4F4EA", "#0F6B43", "Aisha", "agent"),
    "ML": ("#F1EEE8", "#1C2233", "Moses", "Sourcing"), "JM": ("#F1EEE8", "#1C2233", "Joseph", "Owner"),
    "SS": ("#E8EBF0", "#3D4A5C", "Ssali", "Driver"), "HS": ("#DCEAF8", "#1A5A8A", "Hassan", "Driver"),
}

I = {
 "x": '<path d="M6 6l12 12M18 6L6 18"/>', "chev": '<path d="M9 6l6 6-6 6"/>', "back": '<path d="M15 6l-6 6 6 6"/>',
 "down": '<path d="M6 9l6 6 6-6"/>', "updown": '<path d="M8 9l4-4 4 4M8 15l4 4 4-4"/>',
 "plus": '<path d="M12 5v14M5 12h14"/>', "minus": '<path d="M5 12h14"/>', "check": '<path d="M5 12l5 5 9-10"/>',
 "dbl": '<path d="M6 6l6 6-6 6"/><path d="M13 6l6 6-6 6"/>',
 "bell": '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
 "eye": '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', "spin": '<path d="M21 12a9 9 0 1 1-6.2-8.6"/>',
 "retry": '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', "undo": '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
 "in": '<path d="M12 4v12M7 11l5 5 5-5"/><path d="M4 20h16"/>', "out": '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/>',
 "swap": '<path d="M7 4L3 8l4 4"/><path d="M3 8h14"/><path d="M17 12l4 4-4 4"/><path d="M21 16H7"/>',
 "cash": '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
 "phone": '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/>',
 "bank": '<path d="M3 10l9-6 9 6"/><path d="M5 10v8M10 10v8M14 10v8M19 10v8"/><path d="M3 21h18"/>',
 "bill": '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
 "truck": '<path d="M2 6h12v11H2z"/><path d="M14 10h4l4 4v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
 "wallet": '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h16V9H5a2 2 0 0 1-2-2z"/><path d="M17 14h.01"/>',
 "book": '<path d="M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2z"/><path d="M4 21a2 2 0 0 0 2 0h14"/><path d="M9 8h7"/>',
 "people": '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.5A6.5 6.5 0 0 1 21.5 20"/>',
 "sun": '<path d="M12 3v3M5 7l2 2M19 7l-2 2M3 15h2M19 15h2"/><path d="M7 15a5 5 0 0 1 10 0z"/><path d="M4 19h16"/>',
 "camera": '<path d="M4 7h3l2-3h6l2 3h3v12H4z"/><circle cx="12" cy="13" r="3.5"/>', "search": '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
 "chat": '<path d="M4 4h16v12H9l-5 4z"/>', "lock": '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 "wifi": '<path d="M3 3l18 18"/><path d="M5 12.5a10 10 0 0 1 4-2.4M19 12.5a10 10 0 0 0-4.5-2.6M8.5 16a5 5 0 0 1 7 0M12 20h.01"/>',
 "alert": '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>', "calendar": '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 "home": '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>', "fuel": '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 8h4"/><path d="M14 11h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
 "bolt": '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', "send": '<path d="M21 3L10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>', "edit": '<path d="M4 20l4-1L20 7l-3-3L5 16z"/>',
 "link": '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1"/><path d="M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
 "coins": '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M15 11c3.300 0 6 1.300 6 3s-2.700 3-6 3-6-1.300-6-3"/><path d="M9 15v3c0 1.700 2.700 3 6 3s6-1.300 6-3v-4"/>',
 "shop": '<path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6z"/><path d="M9 20v-6h6v6"/>', "box": '<path d="M12 3l9 5v8l-9 5-9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
 "scale": '<path d="M12 4v16M7 20h10M5 7h14"/><path d="M5 7l-3 7h6zM19 7l-3 7h6z"/>', "back2": '<path d="M9 7H4V2"/><path d="M4 7a9 9 0 1 1-1 8"/>',
 "user": '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', "del": '<path d="M8 5h13v14H8l-6-7z"/><path d="M12 9l5 6M17 9l-5 6"/>',
 "chart": '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', "whats": '<path d="M3 21l1.700-5A9 9 0 1 1 8 19.300z"/><path d="M9 9c0 3 3 6 6 6"/>',
}


def ic(n, s=20, sw=2, c="currentColor"):
    return (f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{sw}" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true" style="flex: none">{I[n]}</svg>')


def n(v, sign=False):
    """Money: whole shillings with commas; a real minus sign."""
    s = f"{abs(round(v)):,}"
    return ("−" if v < 0 else "+" if sign and v > 0 else "") + s


def mono(t, size=14, w=600, c=INK, extra=""):
    return f'<span style="{MF}; font-size: {size}px; font-weight: {w}; color: {c}; white-space: nowrap; {extra}">{t}</span>'


def txt(t, size=14, w=600, c=INK, extra=""):
    return f'<span style="font-size: {size}px; font-weight: {w}; color: {c}; {extra}">{t}</span>'


def row(*k, gap=8, extra="", a="center"):
    return f'<div style="display: flex; align-items: {a}; gap: {gap}px; {extra}">{"".join(k)}</div>'


def col(*k, gap=8, extra=""):
    return f'<div style="display: flex; flex-direction: column; gap: {gap}px; {extra}">{"".join(k)}</div>'


def grow(*k, gap=2):
    return f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: {gap}px">{"".join(k)}</div>'


def av(i, s=28, ring=""):
    bg, fg = PEOPLE[i][:2]
    r = f"box-shadow: 0 0 0 2px {ring};" if ring else ""
    return (f'<span aria-hidden="true" style="width: {s}px; height: {s}px; flex: none; border-radius: 999px; background: {bg}; color: {fg}; '
            f'display: flex; align-items: center; justify-content: center; font-size: {max(10, round(s * .36))}px; font-weight: 700; {r}">{i}</span>')


TONES = {"plain": (TILE, INK), "good": (GOODBG, GOOD), "warn": (WARNBG, WARN), "bad": (BADBG, BAD), "blue": ("#E4E6FA", "#3A3F9B"), "navy": (NAVY, "#FFFFFF")}


def tile(what, tone="plain", s=40):
    """A 40px square: an icon name, or a customer's/supplier's initials."""
    bg, fg = TONES[tone]
    inner = ic(what, round(s * .5)) if what in I else f'<span style="font-size: {round(s * .33)}px; font-weight: 700">{what}</span>'
    return f'<span aria-hidden="true" style="width: {s}px; height: {s}px; flex: none; border-radius: 12px; background: {bg}; color: {fg}; display: flex; align-items: center; justify-content: center">{inner}</span>'


def pill(t, tone="navy", icon="", h=44, extra="", label=""):
    """An action on a row. navy = the action, line = the second answer, off, pressed, busy, white (in a dock)."""
    st = {"navy": f"background: {NAVY}; color: #fff; border: 0", "pressed": f"background: #0B1224; color: #fff; border: 0; transform: scale(.96); box-shadow: 0 0 0 4px rgba(22,32,60,.16)",
          "line": f"background: #fff; color: {INK}; border: 1.5px solid {NAVY}", "off": f"background: {TILE}; color: {FAINT}; border: 1px solid {LINE}",
          "busy": f"background: {NAVY2}; color: #fff; border: 0", "white": f"background: #fff; color: {NAVY}; border: 0",
          "ghost": "background: rgba(255,255,255,.08); color: #fff; border: 1px solid rgba(255,255,255,.3)", "soft": f"background: {TILE}; color: {INK}; border: 0"}[tone]
    i = ic(icon, 16) if icon else ""
    al = f' aria-label="{label}"' if label else ""
    dis = " disabled" if tone in ("off", "busy") else ""
    return (f'<button type="button"{al}{dis} style="flex: none; height: {h}px; min-width: 44px; padding: 0 16px; border-radius: 999px; font-size: 14px; font-weight: 700; '
            f'display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; {st}; {extra}">{i}{t}</button>')


def round_btn(icon, tone="plain", s=44, label="Close"):
    bg, fg = {"plain": (TILE, INK), "navy": (NAVY, "#fff"), "dark": ("rgba(255,255,255,.1)", "#fff"), "white": ("#fff", INK)}[tone]
    return f'<button type="button" aria-label="{label}" style="width: {s}px; height: {s}px; flex: none; border: 0; border-radius: 999px; background: {bg}; color: {fg}; display: flex; align-items: center; justify-content: center">{ic(icon, 20)}</button>'


def chip(t, tone="plain", icon=""):
    bg, fg = TONES[tone]
    if tone == "warn": fg = WARNINK
    return f'<span style="flex: none; height: 24px; padding: 0 9px; border-radius: 999px; background: {bg}; color: {fg}; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap">{ic(icon, 13) if icon else ""}{t}</span>'


def frm(i, ref="", verb="From"):
    """Where it came from: 'From Grace · #0555'."""
    r = f' · <span style="{MF}">{ref}</span>' if ref else ""
    return f'<span style="flex: none; height: 24px; padding: 0 9px 0 3px; border-radius: 999px; background: {TILE}; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 5px; white-space: nowrap">{av(i, 20)}{verb} {PEOPLE[i][2]}{r}</span>'


def told(who, words, on=False, done=False):
    """A real push: bell + who + the exact agreed words they get. Green only once it is done."""
    c, w = (ON, MINT if done else "#fff") if on else (SOFT, GOOD if done else INK)
    return f'<span style="font-size: 12px; font-weight: 600; color: {c}; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap">{ic("bell", 13)}{who} · <span style="color: {w}; font-weight: 700">{words}</span></span>'


def sees(who, words, on=False, done=False):
    """No push: what another app only shows."""
    c, w = (ON, MINT if done else "#fff") if on else (SOFT, GOOD if done else INK)
    return f'<span style="font-size: 12px; font-weight: 600; color: {c}; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap">{ic("eye", 13)}{who} · <span style="color: {w}; font-weight: 700">{words}</span></span>'


def card(*k, extra="", pad="12px"):
    return f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; padding: {pad}; {extra}">{"".join(k)}</div>'


def rows_card(rows):
    """Rows divided by hairlines in one white card (the Agent's Clients list)."""
    out = "".join(f'<div style="padding: 10px 12px; {"border-top: 1px solid " + LINE if i else ""}">{r}</div>' for i, r in enumerate(rows))
    return f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; overflow: hidden">{out}</div>'


def line(lead, title, sub="", right="", sub_c=FAINT, below=""):
    """One row: 40px lead, title 15/700, mono sub, right side, optional chips below."""
    s = mono(sub, 12, 500, sub_c, "overflow: hidden; text-overflow: ellipsis;") if sub else ""
    b = f'<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; align-items: center">{below}</div>' if below else ""
    return f'<div style="display: flex; align-items: center; gap: 12px; min-height: 44px">{lead}{grow(txt(title, 15, 700), s, b)}{right}</div>'


def need(lead, title, sub="", action="", below="", sub_c=FAINT):
    """A Needs-you row: its own white card, the action on the row."""
    return card(line(lead, title, sub, action, sub_c, below))


def sec(title, right="", dot=False, link=False):
    d = f'<span style="width: 8px; height: 8px; border-radius: 999px; background: {NAVY}; flex: none"></span>' if dot else ""
    r = mono(right + (" ›" if link else ""), 13, 600, SOFT) if right != "" else ""
    return f'<div style="display: flex; align-items: center; justify-content: space-between; padding: 0 4px; min-height: 24px"><span style="display: flex; align-items: center; gap: 8px; font-size: 17px; font-weight: 700">{d}{title}</span>{r}</div>'


def fold(title, right, tone=SOFT):
    """A section folded to one 48px line."""
    return card(f'<div style="display: flex; align-items: center; justify-content: space-between; min-height: 44px">{txt(title, 15, 700)}{mono(right + " ›", 14, 600, tone)}</div>', pad="0 14px")


def bar(parts, h=8, track=TILE):
    """parts: [(share 0..1, colour)]."""
    seg = "".join(f'<span style="width: {p * 100:.2f}%; background: {c}; height: 100%"></span>' for p, c in parts)
    return f'<div style="height: {h}px; border-radius: 999px; background: {track}; overflow: hidden; display: flex; gap: 1px">{seg}</div>'


def hero(*k, extra=""):
    return f'<div style="flex: none; background: {NAVY}; color: #fff; border-radius: 0 0 28px 28px; padding: 18px 20px 18px; display: flex; flex-direction: column; gap: 12px; {extra}">{"".join(k)}</div>'


def hello(greet, date, badge="Live"):
    lv = {"Live": (MINT, "Live"), "offline": (AMBER, "No signal"), "wait": (AMBER, badge)}.get(badge, (AMBER, badge))
    return row(grow(txt(greet, 24, 700, "#fff", "letter-spacing: -.01em"),
                    row(txt(date, 14, 600, ON), f'<span style="display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 9px; border-radius: 999px; background: rgba(255,255,255,.1); font-size: 12px; font-weight: 600; color: {ON}"><span style="width: 7px; height: 7px; border-radius: 999px; background: {lv[0]}"></span>{lv[1]}</span>', gap=8), gap=4), av("EA", 44, "rgba(255,255,255,.3)"))


def over(t):
    return f'<span style="font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: {ON}">{t}</span>'


def big(v, size=36, c="#fff", unit="UGX"):
    u = f'<span style="{MF}; font-size: {round(size * .42)}px; font-weight: 600; color: {ON if c == "#fff" else SOFT}">{unit}</span>' if unit else ""
    return f'<div style="display: flex; align-items: baseline; gap: 8px">{u}{mono(v, size, 600, c)}</div>'


TABS = [("Today", "sun"), ("Owed", "people"), ("Bills", "bill"), ("Cash book", "book")]


def tabbar(on="Today", badge="", plus=RED):
    """plus=NAVY on a tab that holds a slide: same + in the same place, so the knob is the one red thing."""
    def t(name, i):
        a = name == on
        return (f'<button type="button" style="border: 0; background: none; padding: 0; height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; '
                f'color: {NAVY if a else FAINT}; font-size: 12px; font-weight: {700 if a else 600}; white-space: nowrap"{" aria-current=page" if a else ""}>{ic(i, 22, 2.4 if a else 1.8)}{name}</button>')
    b = f'<span style="position: absolute; top: -2px; right: -2px; min-width: 22px; height: 22px; padding: 0 5px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 11px; font-weight: 600; display: flex; align-items: center; justify-content: center">{badge}</span>' if badge else ""
    fab = f'<div style="display: flex; justify-content: center"><button type="button" aria-label="Money in, money out, move money" style="position: relative; width: 64px; height: 64px; padding: 0; margin-top: -26px; border-radius: 999px; border: 4px solid {BG}; box-sizing: content-box; background: {plus}; color: #fff; display: flex; align-items: center; justify-content: center; box-shadow: 0 6px 20px {"rgba(201,58,48,.35)" if plus == RED else "rgba(22,32,60,.25)"}">{ic("plus", 28, 2.4)}{b}</button></div>'
    return (f'<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 72px; background: #fff; border-top: 1px solid {LINE}; display: grid; grid-template-columns: 1fr 1fr 84px 1fr 1fr; align-items: start; padding: 6px 8px 0; box-sizing: border-box">'
            f'{t(*TABS[0])}{t(*TABS[1])}{fab}{t(*TABS[2])}{t(*TABS[3])}</div>')


def slide(t, state="ready", icon="dbl"):
    """The one red move, for money that can't be un-moved by a tap. ready | pressed | off | busy | done."""
    knob = {"ready": RED, "pressed": REDDEEP, "off": "#4A5470", "busy": NAVY2, "done": GOOD}[state]
    k = {"busy": "spin", "done": "check"}.get(state, icon)
    pos = "margin-left: auto;" if state in ("busy", "done") else "margin-left: 96px;" if state == "pressed" else ""
    c = ON if state == "off" else "#fff"
    lab = f'<span style="position: absolute; left: 60px; right: {60 if state in ("busy", "done") else 16}px; text-align: center; font-size: 16px; font-weight: 700; color: {c}; {"opacity: 0;" if state == "pressed" else ""}">{t}</span>'
    return (f'<div role="button" aria-label="{t}" style="position: relative; height: 60px; border-radius: 999px; background: rgba(255,255,255,.08); display: flex; align-items: center; padding: 0 5px">{lab}'
            f'<span style="{pos} width: 50px; height: 50px; border-radius: 999px; background: {knob}; color: #fff; display: flex; align-items: center; justify-content: center">{ic(k, 22, 2.4)}</span></div>')


def dock(*k, inline=False):
    pos = "" if inline else "position: absolute; left: 0; right: 0; bottom: 0;"
    rad = "24px" if inline else "26px 26px 0 0"
    return f'<div style="{pos} background: {NAVY}; color: #fff; border-radius: {rad}; padding: 16px 16px 18px; display: flex; flex-direction: column; gap: 12px; box-shadow: 0 -8px 24px rgba(22,32,60,.18)">{"".join(k)}</div>'


def dock_total(left, value, under=""):
    return row(grow(left), col(mono(value, 22, 600, "#fff"), under, gap=2, extra="align-items: flex-end"), extra="justify-content: space-between")


def white_btn(t, icon="", state="ready"):
    st = {"ready": f"background: #fff; color: {NAVY}", "pressed": f"background: #DDE2EE; color: {NAVY}; transform: scale(.98)", "off": "background: rgba(255,255,255,.12); color: #B3BCD2", "busy": "background: rgba(255,255,255,.16); color: #fff"}[state]
    i = ic("spin", 18) if state == "busy" else ic(icon, 18) if icon else ""
    return f'<button type="button"{" disabled" if state in ("off", "busy") else ""} style="width: 100%; height: 56px; border: 0; border-radius: 999px; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px; {st}">{i}{t}</button>'


def seg(items, on, dark=False):
    """Segmented control: items [(word, icon or '')]."""
    g, c = ("rgba(255,255,255,.1)", ON) if dark else (TILE, SOFT)
    out = ""
    for w, i in items:
        a = w == on
        out += (f'<button type="button" aria-pressed="{"true" if a else "false"}" style="flex: 1; height: 44px; border: 0; border-radius: 999px; padding: 0 8px; background: {"#fff" if a else "transparent"}; color: {NAVY if a else c}; '
                f'font-size: 14px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; {"box-shadow: 0 1px 4px rgba(27,36,56,.14);" if a and not dark else ""}">{ic(i, 17) if i else ""}{w}</button>')
    return f'<div style="display: flex; gap: 2px; padding: 3px; border-radius: 999px; background: {g}">{out}</div>'


def chips(items, on):
    out = "".join(f'<button type="button" style="flex: none; height: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid {NAVY if w == on else LINE}; background: {NAVY if w == on else "#fff"}; color: {"#fff" if w == on else INK}; font-size: 14px; font-weight: 700; display: flex; align-items: center; gap: 6px; white-space: nowrap">{w}{mono(c, 13, 600, ON if w == on else SOFT) if c != "" else ""}</button>' for w, c in items)
    return f'<div style="display: flex; gap: 8px; overflow: hidden">{out}</div>'


def searchbar(ph):
    return f'<div style="height: 48px; border-radius: 14px; background: #fff; border: 1px solid {LINE}; display: flex; align-items: center; gap: 10px; padding: 0 14px; color: {FAINT}; font-size: 15px">{ic("search", 20)}{ph}</div>'


def head(title, right=""):
    """A tab's head on paper (Agent Clients)."""
    return f'<div style="display: flex; align-items: center; justify-content: space-between; min-height: 44px">{txt(title, 26, 700, INK, "letter-spacing: -.01em")}{right}</div>'


def strip(name, sub="", lead="", right="", dark=False, close="x"):
    """The top of a sheet or page: close · lead · name/sub · right."""
    c, s = ("#fff", ON) if dark else (INK, FAINT)
    return row(round_btn(close, "dark" if dark else "plain", label="Back" if close == "back" else "Close"), lead, grow(txt(name, 18, 700, c, "white-space: nowrap; overflow: hidden; text-overflow: ellipsis"), mono(sub, 12, 500, s) if sub else ""), right, gap=12)


def toast(t, undo=True, icon="check", tone="good", act="Undo"):
    c = {"good": MINT, "warn": AMBER, "bad": "#F0A8A0"}[tone]
    u = pill(act, "ghost", "undo" if act == "Undo" else "retry", 44) if undo else ""
    ring = f'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke-width="3" aria-hidden="true" style="flex: none"><circle cx="12" cy="12" r="9" stroke="rgba(255,255,255,.18)"/><path d="M12 3a9 9 0 1 1-8.500 6" stroke="{MINT}" stroke-linecap="round"/></svg>' if undo and act == "Undo" else ""
    return f'<div style="background: {NAVY}; color: #fff; border-radius: 16px; padding: 8px 8px 8px 14px; min-height: 60px; box-sizing: border-box; display: flex; align-items: center; gap: 10px; box-shadow: 0 6px 20px rgba(27,36,56,.18)"><span style="color: {c}; display: flex">{ic(icon, 20, 2.4)}</span><span style="flex: 1; min-width: 0; font-size: 14px; font-weight: 700">{t}</span>{ring}{u}</div>'


def banner(t, sub="", tone="warn", icon="wifi", act=""):
    bg, fg = {"warn": (WARNBG, WARNINK), "bad": (BADBG, BAD), "blue": ("#E4E6FA", "#3A3F9B"), "good": (GOODBG, GOOD)}[tone]
    return f'<div style="background: {bg}; color: {fg}; border-radius: 16px; padding: 10px 12px; min-height: 48px; box-sizing: border-box; display: flex; align-items: center; gap: 10px">{ic(icon, 20)}{grow(txt(t, 14, 700, fg), txt(sub, 12, 600, fg) if sub else "")}{act}</div>'


def empty(icon, t, sub="", act=""):
    return card(row(tile(icon, "good", 44), grow(txt(t, 15, 700), mono(sub, 12, 500, FAINT) if sub else ""), act, gap=12), pad="16px 14px")


def field(label, value, tone="line", right=""):
    b = {"line": f"1px solid {LINE}", "on": f"2px solid {NAVY}", "bad": f"2px solid {BAD}", "dash": f"1.5px dashed {SOFT}"}[tone]
    return f'<div style="min-height: 60px; box-sizing: border-box; border: {b}; border-radius: 16px; background: #fff; padding: 8px 14px; display: flex; align-items: center; gap: 10px"><div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px">{txt(label, 12, 600, SOFT)}{value}</div>{right}</div>'


def keypad(h=48, dark=False):
    g, c = ("rgba(255,255,255,.08)", "#fff") if dark else ("#fff", INK)
    ks = "123456789"
    b = "".join(f'<button type="button" style="height: {h}px; border: 0; border-radius: 12px; background: {g}; color: {c}; {MF}; font-size: 22px; font-weight: 600">{k}</button>' for k in list(ks) + ["000", "0"])
    b += f'<button type="button" aria-label="Rub out" style="height: {h}px; border: 0; border-radius: 12px; background: {g}; color: {c}; display: flex; align-items: center; justify-content: center">{ic("del", 22)}</button>'
    return f'<div style="display: grid; grid-template-columns: repeat(3,1fr); gap: 6px">{b}</div>'


def body(*k, gap=10, pad="12px 16px 0"):
    return f'<div style="padding: {pad}; display: flex; flex-direction: column; gap: {gap}px">{"".join(k)}</div>'


def sheet(*k, top=56, gap=12):
    """A paper sheet over a dimmed page."""
    return f'<div style="position: absolute; left: 0; right: 0; top: 0; height: {top + 30}px; background: {NAVY3}"></div><div style="position: absolute; left: 0; right: 0; top: {top}px; bottom: 0; background: {BG}; border-radius: 26px 26px 0 0; padding: 10px 16px 0; display: flex; flex-direction: column; gap: {gap}px"><span style="width: 40px; height: 5px; border-radius: 999px; background: {DASH}; align-self: center; flex: none"></span>{"".join(k)}</div>'


def phone(*k):
    return f'<div data-phone style="position: relative; width: 360px; height: 780px; box-sizing: border-box; border-radius: 32px; border: 1px solid {LINE}; overflow: hidden; background: {BG}">{"".join(k)}</div>'


def page(num, title, time, screen, note):
    """One phone with its label above and its taps line under it (before → after)."""
    return (f'<div style="width: 360px; flex: none; display: flex; flex-direction: column; gap: 8px"><div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{num} · {title} · <span style="{MF}">{time}</span></div>'
            f'{screen}<div style="{MF}; font-size: 12px; font-weight: 500; color: {SOFT}">{note}</div></div>')


STATES = ["default", "pressed", "disabled", "sending", "success", "error", "offline", "empty"]


def states(d, notes=None):
    """All eight states, 4 x 2. d: {state: markup}."""
    notes = notes or {}
    assert set(d) == set(STATES), set(STATES) ^ set(d)
    out = "".join(f'<div style="width: 360px; display: flex; flex-direction: column; gap: 8px"><div style="font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: {SOFT}">{s}</div>'
                  f'<div data-state="{s}" style="width: 360px; box-sizing: border-box; border-radius: 24px; border: 1px solid {LINE}; background: {BG}; padding: 14px; display: flex; flex-direction: column; gap: 10px; overflow: hidden">{d[s]}</div>'
                  f'<div style="{MF}; font-size: 12px; font-weight: 500; color: {SOFT}">{notes.get(s, "")}</div></div>' for s in STATES)
    return f'<div style="display: grid; grid-template-columns: repeat(4,360px); gap: 20px 40px; align-items: start">{out}</div>'


def ids(label, items, tone):
    """Top strip: which hand-offs (handover.md ids) this board touches."""
    bg, fg, ib, bb, bf = (NAVY, "#fff", "rgba(255,255,255,.1)", "#fff", NAVY) if tone == "in" else (REDSOFT, REDDEEP, "#fff", REDDEEP, "#fff")
    k = "".join(f'<span style="display: inline-flex; align-items: center; gap: 6px; height: 30px; padding: 0 10px 0 4px; border-radius: 999px; background: {ib}; font-size: 13px; font-weight: 700; white-space: nowrap"><b style="min-width: 24px; height: 22px; padding: 0 4px; box-sizing: border-box; border-radius: 999px; background: {bb}; color: {bf}; {MF}; font-size: 11px; display: flex; align-items: center; justify-content: center">{a}</b>{b}</span>' for a, b in items)
    return f'<div style="display: flex; align-items: center; gap: 8px; height: 44px; padding: 0 8px 0 16px; border-radius: 999px; background: {bg}; color: {fg}"><span style="font-size: 13px; font-weight: 700; white-space: nowrap">{label}</span>{k}</div>'


def taps(items):
    """Bottom strip: taps per job, before → after. items [(job, before, after)]."""
    out = ""
    for j, a, b in items:
        out += card(row(grow(txt(j, 14, 700)), mono(f"−{a - b}", 18, 600, GOOD)), row(txt("Today", 11, 600, SOFT, "width: 40px"), f'<span style="height: 8px; width: {a * 100 / max(a, 1) * .62:.0f}%; border-radius: 999px; background: {DASH}"></span>', mono(a, 12)), row(txt("New", 11, 600, SOFT, "width: 40px"), f'<span style="height: 8px; width: {b * 100 / max(a, 1) * .62:.0f}%; border-radius: 999px; background: {GOOD}"></span>', mono(b, 12)), extra="flex: 1; display: flex; flex-direction: column; gap: 5px", pad="10px 14px")
    return f'<div style="display: flex; gap: 16px">{out}</div>'


def board(fname, title, sub, inner, w=2040, h=1720, top=""):
    """Write <fname>.dc.html beside tools/."""
    import os
    html = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>{title}</title>
<script src="./support.js"></script></head><body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&amp;family=IBM+Plex+Mono:wght@500;600&amp;display=swap">
<style>body{{margin:0}} a{{color:#16203C}}a:hover{{color:#C93A30}} button{{font-family:inherit;cursor:pointer;margin:0}} svg{{flex:none}}</style>
</helmet>
<div style="width: {w}px; height: {h}px; box-sizing: border-box; padding: 40px; background: {BG}; font-family: Figtree, system-ui, sans-serif; color: {INK}; display: flex; flex-direction: column; gap: 20px; overflow: hidden">
<div style="min-height: 56px; display: flex; align-items: center; gap: 16px">{grow(txt(title, 28, 800, INK, "letter-spacing: -.01em"), mono(sub, 12, 500, SOFT))}{top}</div>
{inner}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{ renderVals() {{ return {{}}; }} }}
</script></body></html>
'''
    if "<!--SCORES-->" in html:
        import scores
        html = html.replace("<!--SCORES-->", scores.panel(fname))
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", fname + ".dc.html")
    open(p, "w").write(html)
    return p
