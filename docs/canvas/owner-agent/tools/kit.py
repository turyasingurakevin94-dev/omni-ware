"""The Owner boards' parts. Nothing is copied: the shared parts are loaded from ../../accounts-agent/tools/kit.py and
only what the owner's app adds is here (three tabs and no +, the verdict tiles, the log row, the reason chip, the step-in dock)."""
import importlib.util, os, sys
_h = os.path.dirname(os.path.abspath(__file__))
_s = importlib.util.spec_from_file_location("akit", os.path.join(_h, "../../accounts-agent/tools/kit.py"))
akit = importlib.util.module_from_spec(_s); _s.loader.exec_module(akit)
akit.__file__ = os.path.join(_h, "kit.py")          # board() writes beside our tools/
sys.path.insert(0, _h)
globals().update({n: v for n, v in vars(akit).items() if not n.startswith("__")})

akit.PEOPLE["JM"] = (NAVY2, "#FFFFFF", "Joseph", "Owner")
akit.PEOPLE["EA"] = ("#E8EBF0", "#3D4A5C", "Esther", "Accounts")   # navy is the owner's own face here
akit.PEOPLE["24"] = ("#ECEAE5", "#5F6980", "By itself", "24 h")
akit.I.update({
 "log": '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
 "team": '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20a6.500 6.500 0 0 1 13 0"/><path d="M19 7v6M16 10h6"/>',
 "tag": '<path d="M3 11V4a1 1 0 0 1 1-1h7l10 10-8 8z"/><path d="M7.500 7.500h.01"/>',
 "call": '<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
 "target": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 "sliders": '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
 "desk": '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>', "cloud": '<path d="M7 18a4.500 4.500 0 0 1-.6-9A6 6 0 0 1 18 8.500a4.300 4.300 0 0 1-.5 9.500z"/><path d="M9.500 13l2 2 3.500-3.500"/>',
 "restore": '<path d="M4 12a8 8 0 1 0 2.400-5.700"/><path d="M4 4v4h4"/>', "trash": '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
 "merge": '<path d="M6 4v5c0 3 6 4 6 7v4M18 4v5c0 3-6 4-6 7"/>', "receipt": '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
 "words": '<path d="M4 18l5-12 5 12M6 14h6"/><path d="M20 18v-7M20 14.500a2.500 2.500 0 1 0-5 0 2.500 2.500 0 0 0 5 0z"/>', "star": '<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3.100L6.400 20l1.200-6.200L3 9.500l6.300-.8z"/>',
 "flag": '<path d="M5 21V4h13l-3 4 3 4H5"/>', "up": '<path d="M12 19V5M6 11l6-6 6 6"/>', "dn": '<path d="M12 5v14M6 13l6 6 6-6"/>', "arrow": '<path d="M5 12h14M13 6l6 6-6 6"/>',
})


def av(i, s=28, ring=""):
    """A face: initials never under 12px. "24" is the run that bills by itself: a clock, not a person."""
    bg, fg = akit.PEOPLE[i][:2]
    r = f"box-shadow: 0 0 0 2px {ring};" if ring else ""
    inner = ic("clock", round(s * .5)) if i == "24" else i
    return (f'<span aria-hidden="true" style="width: {s}px; height: {s}px; flex: none; border-radius: 999px; background: {bg}; color: {fg}; display: flex; align-items: center; '
            f'justify-content: center; font-size: {max(12, round(s * .36))}px; font-weight: 700; {"letter-spacing: -.04em;" if s < 30 else ""} {r}">{inner}</span>')
akit.av = av
TABS = [("Today", "sun"), ("Log", "log"), ("Team & rules", "team")]


def hello(greet, date, badge="Live", who="JM"):
    lv = {"Live": (MINT, "Live"), "offline": (AMBER, "No signal")}.get(badge, (AMBER, badge))
    return row(grow(txt(greet, 24, 700, "#fff", "letter-spacing: -.01em; white-space: nowrap"),
                    row(txt(date, 14, 600, ON), f'<span style="display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 9px; border-radius: 999px; background: rgba(255,255,255,.1); font-size: 12px; font-weight: 600; color: {ON}"><span style="width: 7px; height: 7px; border-radius: 999px; background: {lv[0]}"></span>{lv[1]}</span>', gap=8), gap=4), av(who, 44, "rgba(255,255,255,.3)"))


def tabbar(on="Today"):
    """Three tabs, no + and never a badge: nothing waits for the owner, so nothing counts at them."""
    def t(name, i):
        a = name == on
        return (f'<button type="button" style="border: 0; background: none; padding: 0; height: 60px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; '
                f'color: {NAVY if a else SOFT}; font-size: 12px; font-weight: {700 if a else 600}; white-space: nowrap"{" aria-current=page" if a else ""}>{ic(i, 24, 2.4 if a else 1.8)}{name}</button>')
    return (f'<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 72px; background: #fff; border-top: 1px solid {LINE}; display: grid; grid-template-columns: repeat(3,1fr); align-items: start; padding: 4px 8px 0; box-sizing: border-box">{"".join(t(*x) for x in TABS)}</div>')
akit.hello, akit.tabbar = hello, tabbar


def ring(pct, s=112, w=10, inner="", c="#fff", pace=None, track="rgba(255,255,255,.12)"):
    """Agent Today's goal ring; pace = a tick at today's even pace."""
    import math
    r, C = (s - w) / 2, math.pi * (s - w)
    p = ""
    if pace is not None:
        a = 2 * math.pi * pace - math.pi / 2; x = lambda q: s / 2 + q * math.cos(a); y = lambda q: s / 2 + q * math.sin(a)
        p = f'<path d="M{x(r - w / 2 - 2):.1f} {y(r - w / 2 - 2):.1f}L{x(r + w / 2 + 1):.1f} {y(r + w / 2 + 1):.1f}" stroke="{AMBER}" stroke-width="3" stroke-linecap="round"/>'
    return (f'<div style="position: relative; width: {s}px; height: {s}px; flex: none"><svg width="{s}" height="{s}" viewBox="0 0 {s} {s}" fill="none" aria-hidden="true"><circle cx="{s / 2}" cy="{s / 2}" r="{r}" stroke="{track}" stroke-width="{w}"/>'
            f'<circle cx="{s / 2}" cy="{s / 2}" r="{r}" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-dasharray="{C * pct:.1f} {C:.1f}" transform="rotate(-90 {s / 2} {s / 2})"/>{p}</svg>'
            f'<div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center">{inner}</div></div>')


VT = {"good": (MINT, "check", "rgba(111,220,176,.16)"), "look": (AMBER, "eye", "rgba(245,178,107,.18)"), "none": (ON, "minus", "rgba(255,255,255,.08)")}


def verdict(name, word, sub, tone="good"):
    """One of the three answers in the hero (Money, Orders, Decided): the mark, the word, the figure. Agent Today's glass tiles."""
    c, i, bg = VT[tone]
    return (f'<button type="button" style="flex: 1; min-width: 0; min-height: 84px; border: 1px solid rgba(255,255,255,.1); border-radius: 16px; background: rgba(255,255,255,.05); color: #fff; padding: 10px; text-align: left; display: flex; flex-direction: column; gap: 5px">'
            f'<span style="display: flex; align-items: center; gap: 6px"><span style="width: 22px; height: 22px; flex: none; border-radius: 8px; background: {bg}; color: {c}; display: flex; align-items: center; justify-content: center">{ic(i, 14, 2.6)}</span>{txt(name, 12, 600, ON)}</span>'
            f'{txt(word, 15, 700, c, "white-space: nowrap")}{mono(sub, 12, 500, ON)}</button>')


def verdicts(*v): return f'<div style="display: flex; gap: 8px">{"".join(v)}</div>'


def was_now(a, b, size=14, on=False):
    """The old figure struck, the new one beside it."""
    return (f'<span style="display: inline-flex; align-items: center; gap: 6px; white-space: nowrap">{mono(a, size - 1, 500, ON if on else FAINT, "text-decoration: line-through")}'
            f'{ic("arrow", 13, 2.4, ON if on else SOFT)}{mono(b, size, 600, "#fff" if on else INK)}</span>')


def why(t, icon="flag"):
    """Why it stands out: the reason in two to four words, always amber, always with its mark."""
    return chip(t, "warn", icon)


def stepdock(title, value, told_line, button, state="ready", inline=False, extra=""):
    """Stepping in: what it goes back to, who hears it in their words, one white tap (it can be undone, so it is never a slide)."""
    return dock(row(grow(txt(title, 12, 600, ON), value), extra, a="flex-end"), told_line, white_btn(button, {"ready": "undo", "pressed": "undo", "off": "undo"}.get(state, ""), state), inline=inline)


def taps(items):
    """Taps per job, today -> new. before None = can't today."""
    top = max([a or 0 for _, a, _ in items] + [b for *_, b in items])
    def r(name, v, c): return row(txt(name, 12, 600, SOFT, "width: 44px"), f'<span style="height: 8px; width: {v * 60 / top:.0f}%; border-radius: 999px; background: {c}"></span>' if v is not None else "", mono(v if v is not None else "can’t", 12))
    return f'<div style="display: grid; grid-template-columns: repeat({min(len(items), 5)},1fr); gap: 16px">{"".join(card(row(grow(txt(j, 14, 700)), mono(f"−{a - b}" if a is not None and a != b else "=" if a == b else "new", 18, 600, GOOD)), r("Today", a, DASH), r("New", b, GOOD), extra="display: flex; flex-direction: column; gap: 5px", pad="10px 14px") for j, a, b in items)}</div>'
