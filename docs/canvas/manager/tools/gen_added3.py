# Generates Added3.dc.html: the five jobs Kevin kept on 24 Dec 2026 (OLD-APP-COVERAGE.md "Kept"):
# D-25 details, D-33 markups, D-31 move it on, D-31 give a trip, D-27 another amount or day.
# Reuses Added/Added2's parts (gen_added.py → gen_money.py), the ONE decision sheet (sheet.py)
# and the Orders board's parts (gen_orders.py, in its own namespace: its helpers share names).
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
_src = open(os.path.join(HERE, "gen_added.py")).read()
_src = _src[:_src.index("OUTD = ")]  # parts only, no writes
G = {"__file__": os.path.join(HERE, "gen_added.py")}
exec(compile(_src, "gen_added.py", "exec"), G)
globals().update({k: v for k, v in G.items() if not k.startswith("__")})
import sheet as SH  # noqa: E402

_osrc = open(os.path.join(HERE, "gen_orders.py")).read()
_osrc = _osrc[:_osrc.index("phones = [")]
O = {"__file__": os.path.join(HERE, "gen_orders.py")}
exec(compile(_osrc, "gen_orders.py", "exec"), O)

PEOPLE.update({"ML": ("#F1EEE8", "#1C2233"), "JN": ("#FDEEE1", "#7A4A02")})
P.update({
    "give": '<path d="M7 4L3 8l4 4"/><path d="M3 8h14"/><path d="M17 20l4-4-4-4"/><path d="M21 16H7"/>',
    "send": '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
    "next": '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "tag": '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    "pin": '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    "user": '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    "del": '<path d="M21 5H9l-6 7 6 7h12z"/><path d="M17 9l-6 6M11 9l6 6"/>',
    "box": '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    "pipe": '<path d="M3 9h12v6H3zM15 7h3v10h-3zM18 10h3v4h-3z"/>',
    "rebar": '<path d="M4 20L20 4M8 20L20 8M4 16L16 4"/>',
    "timber": '<rect x="3" y="7" width="18" height="10" rx="1"/><path d="M7 7v10M17 7v10"/>',
})


def wait_pill():
    return (f'<span style="flex: none; display: inline-flex; align-items: center; gap: 5px; height: 36px; padding: 0 12px; border-radius: 999px; background: {TILE}; '
            f'color: {SOFT}; font-size: 13px; font-weight: 700">{ic(P["clock"], 14)}Waits</span>')


def nosignal():
    return (f'<div style="display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 12px; border-radius: 12px; background: {WARNBG}; color: {WARNINK}; '
            f'font-size: 13px; font-weight: 700">{ic(P["wifioff"], 16)}No signal · it sends when back</div>')


def tile(icon, bg=TILE, col=INK, size=36):
    return (f'<span style="width: {size}px; height: {size}px; flex: none; border-radius: 12px; background: {bg}; color: {col}; display: flex; '
            f'align-items: center; justify-content: center">{ic(P[icon], 18)}</span>')


def lockcard(app, title, body):
    return (f'<div style="background: #0B1020; border-radius: 16px; padding: 8px"><div style="background: #232A3B; border-radius: 12px; padding: 8px 12px; display: flex; flex-direction: column; gap: 3px">'
            f'<span style="display: flex; align-items: center; gap: 6px; font-size: 11px; font-weight: 600; color: {ONNAVY}">{ic(P["bell"], 12)}{app} · now</span>'
            f'<b style="font-size: 14px; color: #fff">{title}</b><span style="font-size: 12px; font-weight: 600; color: #D5DAE6">{body}</span></div></div>')


# ===================================================================== 1 · D-25 details (from Money p4)
def details_row(state_="default"):
    btn = pill("Change", "line", 44, aria="Change Ggaba Stores' name, phone or area")
    if state_ == "pressed":
        btn = pill("Change", "line", 44, extra="; background: #E1E6F2; transform: scale(.95); box-shadow: inset 0 0 0 1.5px #16203C")
    return card(f'<div style="display: flex; align-items: center; gap: 10px">{tile("user")}'
                f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 12px; font-weight: 600; color: {SOFT}">Details</span>'
                f'<span style="font-size: 14px; font-weight: 700; white-space: nowrap">{M("0772 418 330", 14, 600, INK)} · Ggaba</span></span>{btn}</div>', pad="8px 14px", gap=0)


def money_p4_details():
    h = money_p4()
    i = h.index("Look alike")
    j = h.rfind('<div style="background: #FFFFFF', 0, i)
    return h[:j] + details_row() + h[j:]


def dfield(label, icon, value, kind="filled", was=None):
    ring = {"filled": f"inset 0 0 0 1px {LINE}", "focus": f"inset 0 0 0 2px {NAVY}", "bad": f"inset 0 0 0 2px {BAD}"}[kind]
    caret = f'<i style="width: 2px; height: 22px; background: {NAVY}; margin-left: 1px"></i>' if kind == "focus" else ""
    mono_ = icon == "call"
    v = M(value, 16, 600, INK) if mono_ else f'<span style="font-size: 15px; font-weight: 700">{value}</span>'
    w = (f'<span style="display: flex; align-items: center; gap: 6px; padding: 0 4px; font-size: 12px; font-weight: 600; color: {SOFT}">was '
         f'<span style="{MONO}; letter-spacing: 0; text-decoration: line-through; color: {FAINT}">{was}</span>{chip("changed", "warn")}</span>') if was else ""
    return (f'<label style="display: flex; flex-direction: column; gap: 6px"><span style="font-size: 12px; font-weight: 700; color: {SOFT}; padding: 0 4px">{label}</span>'
            f'<span style="height: 52px; box-sizing: border-box; border-radius: 14px; background: #fff; box-shadow: {ring}; padding: 0 14px; display: flex; align-items: center; gap: 10px">'
            f'<span style="color: {SOFT}">{ic(P[icon], 18)}</span>{v}{caret}</span>{w}</label>')


def details_body():
    return (sheet_title(cust("GS", 40), "Details", "Ggaba Stores · Grace sells here")
            + dfield("Name", "store", "Ggaba Stores")
            + dfield("Phone", "call", "0701 266 914", "focus", was="0772 418 330")
            + dfield("Area", "pin", "Ggaba"))


def details_dock(state_="default"):
    if state_ == "disabled":
        return SH.sheet_dock(SH.s_sees("Grace", "Ggaba Stores changed"), SH.s_primary("Nothing to save", state="disabled"))
    return SH.sheet_dock(SH.s_sees("Grace", "Ggaba Stores changed"),
                         SH.s_primary("Save · new phone", aria="Save: Ggaba Stores' new phone 0701 266 914. Grace sees Ggaba Stores changed", state=state_))


def p_details():
    return money_p4_details() + dim() + sheet_wrap(262, details_body()) + abs_dock(details_dock())


# ===================================================================== 2 · D-33 markups (from Money p1)
ITEMS = [("sheet", "Iron sheet G28", "38,000", "47,500"), ("bag", "Cement 50 kg", "34,000", "42,500"),
         ("rebar", "Y12 rebar 12 m", "31,000", "38,750"), ("ridge", "Ridge cap 3 m", "27,000", "33,750"),
         ("timber", "Timber 2×4", "9,000", "11,250"), ("box", "Wall plugs", "3,000", "3,750")]


def stepper(v, pressed=None, own=False):
    def b(sign, aria):
        p = pressed == sign
        st = (f"background: #0C1326; color: #fff; transform: scale(.92); box-shadow: 0 0 0 4px rgba(22,32,60,.15)" if p
              else f"background: #fff; color: {INK}; box-shadow: inset 0 0 0 1px {LINE}")
        return (f'<button aria-label="{aria}" style="width: 44px; height: 44px; flex: none; border-radius: 999px; border: none; {st}; display: flex; align-items: center; '
                f'justify-content: center; padding: 0">{ic('<path d="M5 12h14"/>' + ('<path d="M12 5v14"/>' if sign == "+" else ""), 18, 2.4)}</button>')
    col = NAVY if own else INK
    return (f'<span style="flex: none; display: flex; align-items: center; gap: 2px">{b("−", "Markup down")}'
            f'<span style="{MONO}; letter-spacing: 0; font-size: 15px; font-weight: 600; min-width: 42px; text-align: center; color: {col}">{v}</span>{b("+", "Markup up")}</span>')


def item_row(key, first=False, val="25%", sell=None, pressed=None, own=False):
    icn, name, cost, price = [x for x in ITEMS if x[1] == key][0]
    bt = "" if first else f"border-top: 1px solid {TILE};"
    sub = f'{cost} → {sell or price}'
    tag = chip("its own", "navy") if own else ""
    return (f'<div style="display: flex; align-items: center; gap: 10px; min-height: 48px; {bt}">'
            f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 700; white-space: nowrap">{name}{tag}</span>'
            f'{M(sub, 11, 600, FAINT)}</span>{stepper(val, pressed, own)}</div>')


def pick_chips(on="25%"):
    out = []
    for pct, price in (("20%", "33,600"), ("25%", "35,000"), ("30%", "36,400")):
        sel = pct == on
        st = f"background: {NAVY}; color: #fff" if sel else f"background: #fff; color: {INK}; box-shadow: inset 0 0 0 1px {LINE}"
        out.append(f'<button aria-pressed="{str(sel).lower()}" style="flex: 1; min-width: 0; height: 52px; border: none; border-radius: 14px; {st}; display: flex; flex-direction: column; '
                   f'align-items: center; justify-content: center; gap: 1px; padding: 0">{M(pct, 15, 600)}{M(price, 11, 600)}</button>')
    return f'<div role="radiogroup" aria-label="Markup for PVC pipe 4 in" style="display: flex; gap: 6px">{"".join(out)}</div>'


def toset_card(state_="default"):
    head = (f'<div style="display: flex; align-items: center; gap: 10px">{tile("pipe", WARNBG, WARN)}'
            f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 15px; font-weight: 700">PVC pipe 4 in</span>'
            f'<span style="display: flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 600; color: {SOFT}; white-space: nowrap">{dot("ML")}Moses listed it · cost {M("28,000", 12, 600, INK)}</span></span></div>')
    rivals = (f'<div style="position: relative; height: 26px"><div style="position: absolute; left: 0; right: 0; top: 6px; height: 6px; border-radius: 999px; background: #ECE8E1"></div>'
              f'<i style="position: absolute; left: 25%; width: 50%; top: 6px; height: 6px; border-radius: 999px; background: #8D99B5"></i>'
              f'<i style="position: absolute; left: 50%; top: 1px; width: 16px; height: 16px; margin-left: -8px; border-radius: 999px; background: {NAVY}; box-shadow: 0 0 0 3px #fff"></i>'
              f'<span style="position: absolute; left: 0; top: 14px">{M("rivals 34,000", 11, 600, FAINT)}</span><span style="position: absolute; right: 0; top: 14px">{M("36,000", 11, 600, FAINT)}</span></div>')
    if state_ == "sending":
        btn = f'<button aria-busy="true" style="width: 100%; height: 48px; border: none; border-radius: 999px; background: {NAVY3}; color: {ONNAVY}; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px">{ic(P["spin"], 16, 2.4)}Markup 25% · 35,000</button>'
    else:
        btn = f'<button aria-label="Markup 25%: PVC pipe 4 in sells at 35,000" style="width: 100%; height: 48px; border: none; border-radius: 999px; background: {NAVY}; color: #fff; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px">{ic(P["check"], 16, 2.6)}Markup 25% · {M("35,000", 15, 600)}</button>'
    return card(head + pick_chips() + rivals + btn, pad="10px 14px", gap=8, extra=f"; box-shadow: inset 0 0 0 1px {WARNBG}")


def markups_hero(val="25%"):
    b = lambda s, a: (f'<button aria-label="{a}" style="width: 44px; height: 44px; flex: none; border-radius: 999px; border: none; background: rgba(255,255,255,.10); color: #fff; '
                      f'font-size: 22px; font-weight: 700; padding: 0; display: flex; align-items: center; justify-content: center">{s}</button>')
    segs = "".join(f'<i style="flex: 1; height: 6px; border-radius: 999px; background: {"#fff" if i < 6 else "#F5B26B"}"></i>' for i in range(7))
    return (f'<div style="background: {NAVY}; color: #fff; border-radius: 0 0 28px 28px; padding: 12px 20px 14px; display: flex; flex-direction: column; gap: 10px">'
            f'<div style="display: flex; align-items: center; gap: 10px">'
            f'<button aria-label="Back to Money" style="width: 44px; height: 44px; border-radius: 999px; border: none; background: rgba(255,255,255,.08); color: #fff; display: flex; align-items: center; justify-content: center; padding: 0">{ic(P["back"], 18)}</button>'
            f'<span style="flex: 1; font-size: 20px; font-weight: 800">Markups</span>{log_line()}</div>'
            f'<div style="display: flex; align-items: flex-end; justify-content: space-between; gap: 10px"><span style="display: flex; flex-direction: column; gap: 6px">'
            f'<span style="font-size: 12px; font-weight: 600; letter-spacing: .06em; color: {ONNAVY}">SHOP\'S MARKUP</span>{M(val, 34, 600, "#FFFFFF")}</span>'
            f'<span style="display: flex; gap: 8px">{b("−", "Shop markup down")}{b("+", "Shop markup up")}</span></div>'
            f'<div style="display: flex; gap: 3px">{segs}</div>'
            f'<div style="display: flex; gap: 14px; font-size: 12px; font-weight: 600; color: {ONNAVY}">'
            f'<span style="display: flex; align-items: center; gap: 5px"><i style="width: 8px; height: 8px; border-radius: 999px; background: #fff"></i>Shop\'s 25% {M("· 6", 12, 600, "#FFFFFF")}</span>'
            f'<span style="display: flex; align-items: center; gap: 5px"><i style="width: 8px; height: 8px; border-radius: 999px; background: #F5B26B"></i>To set {M("· 1", 12, 600, "#FFFFFF")}</span></div></div>')


def p_markups():
    rows = "".join(item_row(n[1], i == 0) for i, n in enumerate(ITEMS))
    body = (f'<div style="padding: 12px 16px 0; display: flex; flex-direction: column; gap: 8px">'
            f'{sec("To set", "1", dotc="#F5B26B")}{toset_card()}'
            f'{sec("Each item", "cost → sells", extra="; margin-top: 4px")}'
            + card(rows, pad="0 6px 0 14px", gap=0) + '</div>')
    return markups_hero() + body


# ===================================================================== 3 · D-31 move it on (Orders p3, the stuck order)
def move_btn(to="Buying", state_="default"):
    base = ("all: unset; box-sizing: border-box; flex: none; height: 44px; padding: 0 14px; border-radius: 999px; font-size: 13px; font-weight: 700; "
            "display: inline-flex; align-items: center; gap: 6px; white-space: nowrap")
    if state_ == "pressed":
        return f'<button style="{base}; background: #E1E6F2; color: {NAVY}; transform: scale(.95); box-shadow: inset 0 0 0 1.5px {NAVY}">{ic(P["next"], 15, 2.2)}Move it on</button>'
    if state_ == "sending":
        return f'<button aria-busy="true" style="{base}; background: {NAVY}; color: #fff">{ic(P["spin"], 15, 2.4)}Moving</button>'
    if state_ == "waits":
        return wait_pill()
    if state_ == "blocked":
        return (f'<button disabled aria-disabled="true" style="{base}; background: {TILE}; color: {SOFT}">{ic(P["lock"], 14)}Waits on Ndeeba\'s yes</button>')
    return f'<button aria-label="Move it on to {to}" style="{base}; background: #fff; color: {INK}; box-shadow: inset 0 0 0 1px {LINE}">{ic(P["next"], 15, 2.2)}Move it on</button>'


def stage_hop(frm, to, dark=False):
    c1 = ONNAVY if dark else SOFT
    c2 = "#FFFFFF" if dark else INK
    return (f'<span style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; white-space: nowrap">'
            f'<span style="color: {c1}">{frm}</span><span style="color: {c1}">{ic(P["next"], 13)}</span><span style="color: {c2}">{to}</span></span>')


def move_row(frm="Checking", to="Buying", state_="default"):
    if state_ == "blocked":
        return (f'<div style="display: flex; flex-direction: column; gap: 8px; padding: 8px 12px; border-radius: 14px; box-shadow: inset 0 0 0 1px {LINE}; background: #fff">'
                f'<div style="display: flex; align-items: center; gap: 10px">{av("RN", 32)}<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><b style="font-size: 14px">Yourself · {M("#0554", 13, 600, SOFT)}</b>{stage_hop(frm, to)}</span></div>'
                + move_btn(to, "blocked").replace("flex: none;", "flex: none; width: 100%; justify-content: center;", 1) + '</div>')
    return (f'<div style="display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 4px 0 12px; border-radius: 14px; box-shadow: inset 0 0 0 1px {LINE}; background: #fff">'
            f'{av("RN", 32)}<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><b style="font-size: 14px">Yourself</b>{stage_hop(frm, to)}</span>'
            f'{move_btn(to, state_)}</div>')


def p_move():
    m, ic_ = O["m"], O["ic"]
    hero = (f'<div style="background: {NAVY}; color: #fff; border-radius: 0 0 28px 28px; padding: 14px 16px 18px; display: flex; flex-direction: column; gap: 12px">'
            f'<div style="display: flex; align-items: center; gap: 10px">'
            f'<button aria-label="Back to Orders" style="all: unset; width: 44px; height: 44px; border-radius: 999px; background: rgba(255,255,255,.10); display: flex; align-items: center; justify-content: center; flex: none">{ic_("back", 20, "#fff")}</button>'
            f'<div style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px"><span style="font-size: 19px; font-weight: 800; white-space: nowrap">Kyaligonza &amp; Sons</span>'
            f'<span style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: {ONNAVY}; white-space: nowrap">{O["av"]("BO", 22, fs=11)}From Brian · {m("#0549", 12, "#fff", 600)}</span></div></div>'
            f'<div style="display: flex; align-items: baseline; justify-content: space-between"><span style="display: flex; align-items: baseline; gap: 6px">{m("1,425,000", 28, "#fff", 600, "letter-spacing: -.02em; line-height: 1")}<span style="font-size: 13px; font-weight: 700; color: {ONNAVY}">UGX</span></span>{m("1 line", 11, ONNAVY, 600)}</div>'
            + O["track"](3) + '</div>')
    road = (f'<div style="display: flex; align-items: center; gap: 10px">{tile("truck")}'
            f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><b style="font-size: 14px">Ssali drives it</b>{M("On the road · not marked delivered", 11, 600, FAINT)}</span></div>')
    mv = (f'<div style="background: #fff; border: 1.5px solid {NAVY}; border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 10px">'
          f'{road}<div style="height: 1px; background: {TILE}"></div>'
          f'<div style="display: flex; align-items: center; gap: 10px">{av("RN", 36)}<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><b style="font-size: 15px">Yourself</b>{stage_hop("On the road", "Delivered")}</span></div>'
          f'<span style="display: flex; align-items: center; gap: 6px; padding: 8px 10px; border-radius: 12px; background: {TILE}; font-size: 12px; font-weight: 600; color: {SOFT}">{ic_("bolt", 13, GOOD)}Bills itself 24 h after delivery</span>'
          f'<button aria-label="Move it on: #0549 delivered. Brian sees it" style="width: 100%; height: 52px; border: none; border-radius: 999px; background: {NAVY}; color: #fff; font-size: 15px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px">{ic(P["next"], 17, 2.4)}Move it on · Delivered</button></div>')
    lines = (O["sec"]("Lines", "1")
             + O["line_card"]("check", GOOD, GOODBG, "Iron sheet G28", "30 sht × 47,500 = 1,425,000", "price approved 07:55 · Ruth", O["chip"]("Packed", "good")))
    stuck = (f'<div style="display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 4px 0 12px; border-radius: 14px; border: 1px dashed {DASH}; background: #fff">'
             f'<span style="flex: 1; min-width: 0; white-space: nowrap">{M("#0554 · Checking", 12, 600, SOFT)}</span>{move_btn("Buying", "blocked")}</div>')
    body = (f'<div style="padding: 14px 16px 0; display: flex; flex-direction: column; gap: 10px">'
            f'{O["sec"]("Move it on", "1", NAVY)}{mv}{O["sees"]("BO", "Brian", "Delivered")}{lines}{stuck}</div>')
    return hero + body + O["tabbar"]("8")


# ===================================================================== 4 · D-31 give a trip (Team p4, Give it to)
def team_head(on="give"):
    def seg_(label, icon, sel):
        st = f"background: rgba(255,255,255,.14); color: #fff; box-shadow: inset 0 0 0 1.5px rgba(255,255,255,.55)" if sel else f"background: none; color: {ONNAVY}"
        return (f'<button role="radio" aria-checked="{str(sel).lower()}" style="flex: 1; height: 44px; border: none; border-radius: 999px; {st}; font-size: 14px; font-weight: 700; '
                f'display: flex; align-items: center; justify-content: center; gap: 6px">{ic(P[icon], 16)}{label}</button>')
    return (f'<div style="background: {NAVY}; color: #fff; border-radius: 0 0 28px 28px; padding: 10px 20px 18px; display: flex; flex-direction: column; gap: 14px">'
            f'<span style="align-self: center; width: 36px; height: 4px; border-radius: 999px; background: rgba(255,255,255,.3)"></span>'
            f'<div style="display: flex; align-items: center; gap: 14px">'
            f'<span style="width: 52px; height: 52px; flex: none; border-radius: 999px; background: #E4E6FA; color: #3A3F9B; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; box-shadow: 0 0 0 3px {NAVY}, 0 0 0 5px #F5B26B">DO</span>'
            f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px"><span style="font-size: 21px; font-weight: 700">Denis Okello</span>'
            f'<span style="font-size: 13px; font-weight: 600; color: {ONNAVY}">Buyer · trip from {M("11:30", 13, 600, "#FFFFFF")}</span></span>'
            f'<button aria-label="Close" style="width: 44px; height: 44px; flex: none; border-radius: 999px; border: none; background: rgba(255,255,255,.08); color: #fff; display: flex; align-items: center; justify-content: center; padding: 0">{ic(P["close"], 18, 2.2)}</button></div>'
            f'<div role="radiogroup" aria-label="Nudge or give it to someone" style="display: flex; padding: 3px; border-radius: 999px; background: rgba(255,255,255,.08)">'
            f'{seg_("Nudge", "send", on == "nudge")}{seg_("Give it to", "give", on == "give")}</div></div>')


def trip_card():
    sup = "".join(chip(s, "soft", 26, 12) for s in ("Namanve Sheets", "Katwe", "Ndeeba"))
    return card(f'<div style="display: flex; align-items: center; gap: 10px">{tile("truck")}'
                f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 15px; font-weight: 700">Trip · {M("11:30", 15, 600, INK)}</span>'
                f'{M("3 suppliers · #0552 · #0553 · #0554", 11, 600, FAINT)}</span>{chip("not out yet", "soft")}</div>'
                f'<div style="display: flex; gap: 6px; flex-wrap: wrap">{sup}</div>', pad="12px 14px", gap=10)


def rider(ini, name, sub, sel=False, current=False, first=False):
    ring = f"inset 0 0 0 6px {NAVY}" if sel else f"inset 0 0 0 2px {DASH}"
    bt = "" if first else f"border-top: 1px solid {TILE};"
    right = chip("has it now", "soft") if current else (chip("free", "good") if not current else "")
    col = SOFT if current else INK
    dis = ' disabled aria-disabled="true"' if current else ""
    return (f'<button role="radio" aria-checked="{str(sel).lower()}"{dis} style="width: 100%; display: flex; align-items: center; gap: 12px; min-height: 60px; padding: 6px 12px; border: none; {bt} background: none; text-align: left; color: {col}">'
            + (f'<span style="width: 20px; height: 20px; flex: none; border-radius: 999px; box-shadow: {ring}"></span>' if not current else '<span style="width: 20px; flex: none"></span>')
            + f'{av(ini, 36)}<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><b style="font-size: 15px">{name}</b>'
            f'<span style="font-size: 12px; font-weight: 600; color: {SOFT}; white-space: nowrap">{sub}</span></span>{right}</button>')


def give_dock(state_="default"):
    sees_ = SH.s_sees("Joy · Denis", "Given to Joy")
    if state_ == "disabled":
        return SH.sheet_dock(sees_, SH.s_primary("Nobody else buys", state="disabled"))
    return SH.sheet_dock(sees_, SH.s_primary("Give it to Joy", aria="Give the 11:30 trip to Joy. Joy and Denis see it", state=state_))


def p_trip():
    riders = card(rider("JN", "Joy Namata", "Store · may ride a trip", sel=True, first=True)
                  + rider("DO", "Denis Okello", "Buyer · 3 orders", current=True), pad="0", gap=0, extra="; overflow: hidden")
    body = (f'<div style="padding: 12px 16px 0; display: flex; flex-direction: column; gap: 8px">'
            f'{sec("The trip", "1")}{trip_card()}{sec("Who rides it", "1 free", extra="; margin-top: 4px")}{riders}'
            f'{sec("Joy gets", "", extra="; margin-top: 4px")}'
            + lockcard("Store", "A trip is yours now", "A round, starting at Namanve Sheets: open it to set off.") + '</div>')
    inner = (f'<div style="position: absolute; left: 0; right: 0; top: 14px; bottom: 0; border-radius: 26px 26px 0 0; overflow: hidden; background: {BG}">'
             + team_head() + body + abs_dock(give_dock()) + '</div>')
    return inner


# ===================================================================== states
def st(label, inner, caption):
    return (f'<div style="display: flex; flex-direction: column; gap: 8px; width: 360px; flex: none">'
            f'<span style="font-size: 11px; font-weight: 700; letter-spacing: .08em; color: {SOFT}">{label}</span>'
            f'<div style="width: 360px; box-sizing: border-box; border-radius: 20px; border: 1px solid {LINE}; background: {BG}; padding: 12px; display: flex; flex-direction: column; gap: 10px; overflow: hidden">{inner}</div>'
            f'<span style="{MONO}; letter-spacing: 0; font-size: 12px; color: {SOFT}; line-height: 1.4">{caption}</span></div>')


def order_mini(frm="On the road", to="Delivered", state_="default"):
    hero = (f'<div style="background: {NAVY}; color: #fff; border-radius: 16px; padding: 10px 14px 12px; display: flex; flex-direction: column; gap: 8px">'
            f'<div style="display: flex; align-items: baseline; justify-content: space-between"><span style="font-size: 15px; font-weight: 800">Kyaligonza &amp; Sons</span>{M("1,425,000", 14, 600, "#FFFFFF")}</div>'
            f'<span style="display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: {ONNAVY}">{dot("BO")}From Brian · {M("#0549", 12, 600, "#FFFFFF")} · Ssali</span>'
            + O["track"](3) + '</div>')
    return hero + move_row(frm, to, state_)


def keypad():
    keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0", "del"]
    out = "".join(
        (f'<button aria-label="Delete" style="height: 44px; border: none; border-radius: 12px; background: transparent; color: {INK}; display: flex; align-items: center; justify-content: center; padding: 0">{ic(P["del"], 20)}</button>' if k == "del"
         else f'<button style="height: 44px; border: none; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 1px {LINE}; color: {INK}; {MONO}; letter-spacing: 0; font-size: 18px; font-weight: 600; padding: 0">{k}</button>')
        for k in keys)
    return f'<div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px">{out}</div>'


def amount_state():
    def ch(label, sel, icon=None, mono_=False):
        st_ = f"background: {NAVY}; color: #fff" if sel else f"background: #fff; color: {INK}; box-shadow: inset 0 0 0 1px {LINE}"
        i = ic(P[icon], 14) if icon else ""
        t = M(label, 13, 600) if mono_ else label
        return (f'<button role="radio" aria-checked="{str(sel).lower()}" style="flex: none; height: 44px; border: none; border-radius: 999px; {st_}; font-size: 13px; font-weight: 700; '
                f'padding: 0 12px; display: flex; align-items: center; gap: 5px; white-space: nowrap">{i}{t}</button>')
    chips_ = (f'<div role="radiogroup" aria-label="Opening balance" style="display: flex; gap: 6px">'
              f'{ch("180,000", False, mono_=True)}{ch("Another amount", True)}{ch("Another day", False, "cal")}</div>')
    shown = (f'<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; height: 52px; box-sizing: border-box; padding: 0 14px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 2px {NAVY}">'
             f'<span style="display: flex; align-items: center; gap: 2px">{M("150,000", 24, 600, INK)}<i style="width: 2px; height: 24px; background: {NAVY}"></i></span>'
             f'<span style="display: flex; flex-direction: column; align-items: flex-end; gap: 1px; {MONO}; letter-spacing: 0; font-size: 11px; font-weight: 600; color: {FAINT}"><span>since 1 Oct</span><span>owes 0 → 150,000</span></span></div>')
    return chips_ + shown + keypad()


def refusal():
    row = lambda ok, t, s: (f'<div style="display: flex; align-items: center; gap: 10px; min-height: 44px">'
                            f'<span style="width: 28px; height: 28px; flex: none; border-radius: 999px; background: {GOODBG if ok else BADBG}; color: {GOOD if ok else BAD}; display: flex; align-items: center; justify-content: center">{ic(P["check" if ok else "close"], 14, 2.6)}</span>'
                            f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px"><b style="font-size: 14px">{t}</b>{M(s, 11, 600, FAINT)}</span></div>')
    return (f'<div role="alert" style="background: #fff; border: 1.5px solid {BAD}; border-radius: 16px; padding: 10px 12px; display: flex; flex-direction: column; gap: 4px">'
            f'<div style="display: flex; align-items: center; gap: 8px"><span style="flex: 1; font-size: 15px; font-weight: 800">Kept in Checking</span>{M("#0554", 12, 600, SOFT)}</div>'
            f'{stage_hop("Checking", "Buying")}'
            + row(False, "Ndeeba's yes", "asked 07:00 · no reply")
            + f'<div style="display: flex; gap: 8px; margin-top: 4px">{pill("Nudge Denis", "navy", 44, "send", extra="; flex: 1")}{pill("Close", "line", 44)}</div></div>')


def states():
    s = []
    s.append(st("DEFAULT · THE WAYS IN",
                card(f'<div style="display: flex; align-items: center; gap: 10px">{tile("tag")}<span style="flex: 1; display: flex; flex-direction: column; gap: 2px"><b style="font-size: 14px">Markups</b>'
                     f'{M("shop 25% · 1 to set", 11, 600, FAINT)}</span>{chip("1", "warn")}<span style="color: {SOFT}">{ic(P["chev"], 18)}</span></div>', pad="10px 14px", gap=0)
                + details_row(),
                "Money p1's last row · Money p4 under Limit now"))
    s.append(st("OLD BOOKS · NANSANA HARDWARE · ANOTHER AMOUNT", amount_state(),
                "no bill yet, so it may open · Another day opens Promise's day strip · then the slide · 150,000"))
    s.append(st("PRESSED · A MARKUP STEP",
                card(item_row("Timber 2×4", True, "30%", "11,700", "+", True) + item_row("Iron sheet G28"), pad="0 6px 0 14px", gap=0)
                + abs_free(SH.sheet_dock(log_line(), SH.s_primary("Save · 1 markup", aria="Save: Timber 2×4 markup 30%, sells 11,700")))
                + details_row("pressed"),
                "+ darkens · 25 → 30% · 11,250 → 11,700 · own · Save shows · Change presses"))
    s.append(st("CHECKING GATE · REFUSED", refusal(),
                "the race: the gate changed after the tap · nothing moves"))
    s.append(st("SENDING",
                move_row("On the road", "Delivered", "sending") + frag(give_dock("sending")),
                "spinner on the one tapped · nothing else moves"))
    s.append(st("DISABLED",
                move_row("Checking", "Buying", "blocked") + frag(details_dock("disabled")),
                "#0554: the gate is asked first, the reason is the button · fields as they were"))
    s.append(st("SUCCESS · UNDO 10 S",
                SH.s_toast("#0549 · Delivered", "Brian sees it", 10) + SH.s_toast("Given to Joy · trip 11:30", "Joy · Denis see it", 10),
                "Undo 10 s on every tap · markups and details the same"))
    err = (f'<div style="display: flex; align-items: center; gap: 10px; background: #fff; border: 1.5px solid {BAD}; border-radius: 16px; padding: 10px 12px">'
           f'<span style="width: 36px; height: 36px; flex: none; border-radius: 12px; background: {BADBG}; color: {BAD}; display: flex; align-items: center; justify-content: center">{ic(P["alert"], 18)}</span>'
           f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px"><span style="font-size: 14px; font-weight: 700; white-space: nowrap">New phone · Ggaba</span>{M("Not sent · Try again", 11, 600, BAD)}</span>'
           f'{pill("Try again", "navy", 44, "retry")}</div>')
    s.append(st("ERROR", err + move_row("On the road", "Delivered")
                + f'<span style="padding: 0 4px; {MONO}; letter-spacing: 0; font-size: 11px; font-weight: 600; color: {BAD}">#0549 · Not sent · Try again</span>',
                "the typing stays · the row stays"))
    s.append(st("OFFLINE · WAITS", nosignal() + move_row("On the road", "Delivered", "waits")
                + card(f'<div style="display: flex; align-items: center; gap: 10px">{cust("GS", 32)}<span style="flex: 1; display: flex; flex-direction: column; gap: 2px"><b style="font-size: 14px">Ggaba Stores</b>{M("new phone 0701 266 914", 11, 600, FAINT)}</span>{wait_pill()}</div>', pad="8px 12px", gap=0),
                "taps queue · a slide never does"))
    emp = (f'<div style="height: 56px; border-radius: 16px; border: 1.5px dashed {DASH}; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 600; color: {SOFT}">'
           f'<span style="color: {GOOD}">{ic(P["check"], 18, 2.4)}</span>Every item has a markup</div>'
           f'<div style="height: 56px; border-radius: 16px; border: 1.5px dashed {DASH}; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 600; color: {SOFT}">'
           f'{ic(P["truck"], 18)}Nobody else buys</div>')
    s.append(st("EMPTY", sec("To set", "0", dotc=DASH) + emp, "To set folds away · Give it to greys: only Denis buys"))
    return s


def abs_free(d):
    return f'<div style="border-radius: 20px; overflow: hidden">{d.replace("border-radius: 24px 24px 0 0", "border-radius: 20px")}</div>'


def board3(strip, phones, panel, sts):
    rows = "".join(f'<div style="display: flex; gap: 40px; align-items: flex-start">{"".join(sts[i:i + 5])}</div>' for i in (0, 5))
    b = board("Manager Added 3", strip, phones, panel, [])
    return b.replace('<div style="display: flex; gap: 40px"></div>\n<div style="display: flex; gap: 40px"></div>', rows)


def added3():
    strip = top_strip("Added while building · 3", "manager.html · kept jobs (24 Dec) · Sat 17 Oct · 09:40",
                      [("31", "Over its limit"), ("33", "A new item to price")],
                      [("25", "Ggaba Stores changed"), ("33", "Markup 25%"), ("31", "Move it on"), ("31", "Give it to Joy"), ("27", "Opening balance")])
    phones = [
        phone("1 · DETAILS · D-25 · MONEY P4", p_details(), "Change details (D-25): 8 → 4 taps (Money, Ggaba, Change, Save) · Grace sees Ggaba Stores changed"),
        phone("2 · MARKUPS · D-33 · FROM MONEY", p_markups(), "Markup (D-33): 7 → 3 taps (Money, Markups, Markup 25%) · any item: step, Save"),
        phone("3 · MOVE IT ON · ONE ORDER #0549 · D-31", p_move(), "Move it on (D-31): — → 2 taps (the order, Move it on) · Undo 10 s · a stuck order shows why it waits"),
        phone("4 · GIVE A TRIP · DENIS · D-31", p_trip(), "Give a trip (D-31): — → 4 taps (Team, Denis, Give it to, Give it to Joy) · Undo 10 s", bg=NAVY3),
    ]
    AS = (9, 9, 8, 8, 8); AC = (9, 8, 8, 8, 8)
    panel = score_panel("Scores · added · 3", "Manager today", [
        ("1 · Details", (3, 3, 3, 3, 3), AS, (9, 9, 9, 8, 9)),
        ("2 · Markups", (3, 3, 4, 4, 3), AC, (9, 9, 9, 8, 8)),
        ("3 · Move it on", (4, 4, 4, 4, 3), AC, (9, 9, 8, 8, 8)),
        ("4 · Give a trip", (4, 4, 3, 4, 4), AS, (9, 9, 9, 8, 9)),
    ], "Decision sheet + basket dock · Clients",
        "Details and Give it to rise as sheets with the navy dock · Markups = Clients rows with a stepper on the row · Move it on = the answer card on one order, a stuck order shows why it waits")
    return board3(strip, phones, panel, states())


with open(os.path.join(HERE, "..", "Added3.dc.html"), "w") as f:
    f.write(added3())
print("ok")
