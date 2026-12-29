"""The Supplier boards' parts. Nothing is copied: the shared parts are loaded from ../../accounts-agent/tools/kit.py
and only what a supplier's app needs differently is added here (three tabs, no +; the ask card; the shop's people)."""
import importlib.util, os, sys
_h = os.path.dirname(os.path.abspath(__file__))
_s = importlib.util.spec_from_file_location("akit", os.path.join(_h, "../../accounts-agent/tools/kit.py"))
akit = importlib.util.module_from_spec(_s); _s.loader.exec_module(akit)
akit.__file__ = os.path.join(_h, "kit.py")          # board() writes beside our tools/
sys.path.insert(0, _h)
globals().update({n: v for n, v in vars(akit).items() if not n.startswith("__")})

NS = ("#F1EEE8", "#1C2233")                          # a supplier is a business: neutral tile, initials
akit.PEOPLE["NS"] = (*NS, "Namanve Sheets", "Supplier")
akit.PEOPLE["KF"] = (*NS, "Katwe Fabricators", "Supplier")
akit.I.update({
 "tag": '<path d="M3 11V4a1 1 0 0 1 1-1h7l10 10-8 8z"/><path d="M7.500 7.500h.01"/>',
 "roof": '<path d="M3 8c1.500-2.500 3-2.500 4.500 0s3 2.500 4.500 0 3-2.500 4.500 0 3 2.500 4.500 0"/><path d="M3 8v9M7.500 8v9M12 8v9M16.500 8v9M21 8v9"/><path d="M3 17c1.500-2.500 3-2.500 4.500 0s3 2.500 4.500 0 3-2.500 4.500 0 3 2.500 4.500 0"/>',
 "ridge": '<path d="M2 16L12 7l10 9"/><path d="M2 20l10-9 10 9"/>', "valley": '<path d="M3 7l9 9 9-9"/><path d="M3 12l9 9 9-9"/>',
 "gutter": '<path d="M3 8h18v4a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M7 16v4M17 16v4"/>',
 "screw": '<path d="M7 4h10M12 4v14l-2 3M9 8l6 2M9 12l6 2"/>', "barrow": '<path d="M2 6h3l3 9h9l3-7H6"/><circle cx="9" cy="19" r="2"/><path d="M17 15l3 5"/>',
 "call": '<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
 "ban": '<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>', "hand": '<path d="M8 12V5a1.500 1.500 0 0 1 3 0v6M11 10V4a1.500 1.500 0 0 1 3 0v7M14 11V6a1.500 1.500 0 0 1 3 0v8a7 7 0 0 1-7 7c-3 0-4.500-1.500-6-4l-2-4a1.500 1.500 0 0 1 2.600-1.500L8 14"/>',
})


def av(i, s=28, ring=""):
    """A face. Initials never under 12px; one tint each, as everywhere."""
    bg, fg = akit.PEOPLE[i][:2]
    r = f"box-shadow: 0 0 0 2px {ring};" if ring else ""
    return (f'<span aria-hidden="true" style="width: {s}px; height: {s}px; flex: none; border-radius: 999px; background: {bg}; color: {fg}; display: flex; align-items: center; '
            f'justify-content: center; font-size: {max(12, round(s * .36))}px; font-weight: 700; {"letter-spacing: -.04em;" if s < 30 else ""} {r}">{i}</span>')
akit.av = av
TABS = [("Today", "sun"), ("Prices", "tag"), ("Money", "wallet")]


def hello(greet, date, badge="Live", who="NS"):
    lv = {"Live": (MINT, "Live"), "offline": (AMBER, "No signal")}.get(badge, (AMBER, badge))
    return row(grow(txt(greet, 24, 700, "#fff", "letter-spacing: -.01em; white-space: nowrap"),
                    row(txt(date, 14, 600, ON), f'<span style="display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 9px; border-radius: 999px; background: rgba(255,255,255,.1); font-size: 12px; font-weight: 600; color: {ON}"><span style="width: 7px; height: 7px; border-radius: 999px; background: {lv[0]}"></span>{lv[1]}</span>', gap=8), gap=4), av(who, 44, "rgba(255,255,255,.3)"))


def tabbar(on="Today", badge=None):
    """Three tabs, no +: a supplier starts nothing, the shop asks. So the one red thing is the slide. badge: {tab: n}."""
    badge = badge or {}
    def t(name, i):
        a = name == on; b = badge.get(name)
        dot = f'<span style="position: absolute; top: -7px; left: 19px; min-width: 18px; height: 18px; padding: 0 4px; box-sizing: border-box; border-radius: 999px; background: {NAVY}; color: #fff; {MF}; font-size: 12px; font-weight: 600; display: flex; align-items: center; justify-content: center">{b}</span>' if b else ""
        return (f'<button type="button" style="border: 0; background: none; padding: 0; height: 60px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; '
                f'color: {NAVY if a else SOFT}; font-size: 12px; font-weight: {700 if a else 600}"{" aria-current=page" if a else ""}><span style="position: relative; display: flex">{ic(i, 24, 2.4 if a else 1.8)}{dot}</span>{name}</button>')
    return (f'<div style="position: absolute; left: 0; right: 0; bottom: 0; height: 72px; background: #fff; border-top: 1px solid {LINE}; display: grid; grid-template-columns: repeat(3,1fr); align-items: start; padding: 4px 8px 0; box-sizing: border-box">{"".join(t(*x) for x in TABS)}</div>')
akit.hello, akit.tabbar = hello, tabbar


def taps(items):
    """Taps per job, both sides: the cheaper of WhatsApp and a call -> new."""
    top = max(a for _, a, _ in items)
    def r(name, v, c): return row(txt(name, 12, 600, SOFT, "width: 62px"), f'<span style="height: 8px; width: {v * 60 / top:.0f}%; border-radius: 999px; background: {c}"></span>', mono(v, 12))
    return f'<div style="display: flex; gap: 16px">{"".join(card(row(grow(txt(j, 14, 700)), mono(f"−{a - b}", 18, 600, GOOD)), r("By phone", a, DASH), r("New", b, GOOD), extra="flex: 1; display: flex; flex-direction: column; gap: 5px", pad="10px 14px") for j, a, b in items)}</div>'
