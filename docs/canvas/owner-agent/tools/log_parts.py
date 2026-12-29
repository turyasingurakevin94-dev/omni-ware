"""Parts only the Log board draws, in the kit's style. Every figure comes from day.py; the kit is never changed here."""
import re
import kit as k, day
from kit import *
f, BY = day.f, day.BY
T = "19:05"
C = day.CEMENT
OUT = {e["id"]: e for e in day.look(T)}
SHORT = {"Nansana Hardware": "Nansana", "Mukono Roofing": "Mukono", "Kato Construction": "Kato", "Wall plugs · 2 packs": "Wall plugs"}
# The week behind Sat 17 Oct. day.py holds one day only, so the others are bars with no figure: share of the tallest day, did some stand out.
WEEK = [("Mon", 12, .70, False), ("Tue", 13, .55, True), ("Wed", 14, .62, False), ("Thu", 15, .48, False), ("Fri", 16, .80, True)]


def price(p): return C["cost"] * (100 + p) // 100


# ── the hero ─────────────────────────────────────────────────────────────────
def day_strip(total, look, h=40):
    """Week strip (Agent Clients, "the week ahead"): a bar a day, amber on top where some stood out. Only the open day has its figure."""
    def one(name, d, share, amber, on=False):
        b = round(h * share)
        cap = f'<span style="height: {round(b * look / total) if on else 6}px; background: {AMBER}"></span>' if amber else ""
        fig = f'<span style="position: absolute; left: 0; right: 0; bottom: 6px; text-align: center; {MF}; font-size: 15px; font-weight: 600; color: {NAVY}">{total}</span>' if on else ""
        col_ = f'<span style="position: absolute; left: 0; right: 0; bottom: 0; height: {b}px; border-radius: 9px; overflow: hidden; display: flex; flex-direction: column; gap: 2px">{cap}<span style="flex: 1; background: {"#fff" if on else "#4A5678"}"></span></span>{fig}'
        return (f'<button type="button" aria-label="{name} {d} Oct" style="flex: 1; min-width: 0; border: 0; background: none; padding: 0; display: flex; flex-direction: column; gap: 5px; align-items: stretch">'
                f'<span style="position: relative; height: {h}px; border-radius: 9px; background: rgba(255,255,255,.07); display: block">{col_}</span>'
                f'<span style="font-size: 12px; font-weight: {700 if on else 600}; color: {"#fff" if on else ON}; text-align: center; white-space: nowrap">{name} {d}</span></button>')
    return f'<div style="display: flex; gap: 6px">{"".join(one(*w) for w in WEEK)}{one("Sat", 17, 1, True, True)}</div>'


def log_hero(decided, look):
    return k.hero(row(grow(row(txt("Log", 26, 700, "#fff", "letter-spacing: -.01em"), mono(decided, 20, 600, MINT), f'<span style="margin-left: 8px; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: {ON}; white-space: nowrap"><span style="width: 14px; height: 6px; border-radius: 3px; background: {AMBER}"></span>stands out</span>', gap=10, a="baseline")),
                      k.round_btn("search", "dark", 44, "Search"), k.round_btn("calendar", "dark", 44, "Another day"), gap=8),
                  day_strip(decided, look), extra="padding: 14px 16px 14px; gap: 10px")


def tiles(items, on="All"):
    """The filter: one tile a person or a kind, the count over the word, the picked one navy. They add up to All. items: (word, count)."""
    assert sum(c for _, c in items[1:]) == items[0][1]
    return f'<div style="display: grid; grid-template-columns: .8fr repeat({len(items) - 1},1fr); gap: 6px">' + "".join(
        f'<button type="button" aria-pressed="{"true" if w == on else "false"}" style="height: 50px; border: 1px solid {NAVY if w == on else LINE}; border-radius: 14px; background: {NAVY if w == on else "#fff"}; padding: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0">{mono(c, 17, 600, "#fff" if w == on else INK, "line-height: 21px")}{txt(w, 12, 700 if w == on else 600, "#fff" if w == on else SOFT, "white-space: nowrap; line-height: 15px")}</button>' for w, c in items) + "</div>"


# ── a decision in a list ─────────────────────────────────────────────────────
BP = "width: 100px; padding: 0"


def back_pill(tone="line"):
    """Row buttons are outlined: a log, not a list of jobs."""
    return pill("", "busy", "spin", label="Sending", extra=BP) if tone == "busy" else pill("Put back", tone, "undo", extra=BP)


def call_pill(tone="line", who="Ruth"): return pill("", "busy", "spin", label="Calling", extra="width: 104px") if tone == "busy" else pill(f"Call {who}", tone, "call", extra="padding: 0 11px")


def short(v): return f"{int(v.replace(',', '')) / 1e6:g}M" if v.endswith("00,000") else v
def reason(e): return {24: "Largest this month"}.get(e["id"], e["why"])     # as short as a row needs


def look_row(e, act=None, last="", sub=None):
    """One that stands out: the face, what it was -> is, the one amber reason, the step-in in the middle of the row. Ranked, so no time."""
    act = act if act is not None else (back_pill() if e["step"] in ("set", "back") else call_pill(who=k.PEOPLE[e["who"]][2]))
    b = sub if sub is not None else k.was_now(e["was"], short(e["now"].split(" · ")[0]), 13) if e["was"] else ""
    head = txt(f'{e["word"]} · {SHORT.get(e["what"], e["what"])}', 14, 700, INK, "white-space: nowrap; line-height: 18px")
    return row(av(e["who"], 30), col(head, b, row(last or k.why(reason(e))), gap=2, extra="flex: 1; min-width: 0"), act, gap=10, extra="min-height: 44px")


def more_line(c): return f'<button type="button" style="width: 100%; height: 44px; padding: 0; border: 0; border-top: 1px solid {LINE}; background: none; display: flex; align-items: center; justify-content: center; gap: 6px; color: {INK}; font-size: 14px; font-weight: 700">{c} more{ic("down", 16, 2.2)}</button>' if c else ""


def look_card(rows, pad=6, more=0):
    return f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; overflow: hidden">' + "".join(f'<div style="padding: {pad}px 10px; {"border-top: 1px solid " + LINE if i else ""}">{r}</div>' for i, r in enumerate(rows)) + more_line(more) + "</div>"


def hears(who, words):
    """k.told on two lines, for a push too long for one at 360."""
    return row(ic("bell", 13, 2, ON), col(txt(who, 12, 600, ON), txt(words, 12, 700, "#fff", "white-space: nowrap"), gap=1), gap=6, a="flex-start")


def usual(title, items):
    """What was routine, folded: one face and one count a person."""
    fs = "".join(f'<button type="button" aria-label="{k.PEOPLE[w][2]}, {c}" style="border: 0; background: none; padding: 0; min-width: 48px; height: 44px; display: flex; align-items: center; justify-content: center; gap: 4px">{av(w, 26)}{mono(c, 14)}</button>' for w, c in items)
    return card(row(txt(title, 15, 700, INK, "flex: 1; white-space: nowrap"), fs, ic("chev", 16, 2.2, FAINT), gap=6), pad="0 8px 0 12px")


KIND = {"Prices": {"Price approved", "Price set", "Markup", "Given away"}, "Credit": {"On credit", "Limit"},
        "Orders": {"Credit note", "Cancelled", "Packed short", "Agreed", "Voided"}, "Stock": {"Written off", "Go ahead", "Took the check-in"}}


def kinds(es):
    """What the person decided about, for the filter."""
    return [("All", len(es))] + [(n_, sum(e["word"] in ws for e in es)) for n_, ws in KIND.items()]


UNIT = {6: "bags", 15: "pieces", 20: "bags"}
def tidy(s): return s.replace(" · 14 d", "").replace(" · 30 d", "")


def figures(e):
    """The right of a line: the old figure struck over the new one, or the amount. A count always has its unit."""
    was, now = e["was"], tidy(e["now"])
    if e["word"] == "Given away": was, now = f(e["amount"]), "Free"
    if was and now: return col(mono(was, 12, 500, FAINT, "text-decoration: line-through; line-height: 14px"), mono(now + (" " + UNIT[e["id"]] if e["id"] in UNIT else ""), 14, 600, INK, "line-height: 17px"), gap=1, extra="align-items: flex-end")
    if e["word"] in ("Voided", "Cancelled"): return mono(f(e["amount"]), 14, 600, INK, "text-decoration: line-through")
    return mono("−" + f(e["amount"]) if e["word"] == "Refund given" else now or f(e["amount"]), 14)


def thin(e, face=False, same=False, flag=False, h=48):
    """One decision, one line: the time, what, the word, was over now. flag: its amber reason in place of the word's reference."""
    ref = f' · <span style="{MF}">{e["ref"]}</span>' if e["ref"].startswith("#") else ""
    title, under = e["what"], txt(e["word"] + ref, 12, 600, SOFT, "white-space: nowrap; line-height: 14px")
    if same:                                            # every line is about the same thing: the word leads, the rest is under it
        title, under = e["word"], txt(" · ".join(x for x in (k.PEOPLE[e["who"]][2], e["what"].partition(" · ")[2], f'<span style="{MF}">{e["ref"]}</span>' if e["ref"].startswith("#") else e["ref"]) if x), 12, 600, SOFT, "white-space: nowrap; line-height: 14px")
    if flag: title, under = f'{e["word"]} · {SHORT.get(e["what"], e["what"])}', row(k.why(reason(e)))
    return row(mono(e["t"], 12, 500, FAINT, "width: 37px; flex: none"), av(e["who"], 28) if face else "", col(txt(title, 14, 700, INK, "white-space: nowrap; line-height: 17px"), under, gap=3 if flag else 2, extra="flex: 1; min-width: 0"), figures(e), ic("chev", 16, 2.2, FAINT), gap=8, extra=f"height: {h}px")


def thin_card(es, more=0, face=False, same=False, flag=False, h=48):
    return card(*(f'<div style="{"border-top: 1px solid " + LINE if i else ""}">{thin(e, face, same, flag, h)}</div>' for i, e in enumerate(es)), more_line(more), pad="0 8px 0 12px")


# ── one decision, opened ─────────────────────────────────────────────────────
def top(e, title, sub="", right=""):
    return k.strip(title, f'{k.PEOPLE[e["who"]][2]} · {e["word"]} {e["t"]}' + sub, av(e["who"], 44), right)


def side(label, v, sub, tone="now"):
    """Half of a was -> now card."""
    c = {"was": FAINT, "now": INK, "back": GOOD}[tone]
    return grow(txt(label, 12, 600, SOFT), mono(v, 26 if len(v) < 7 else 20, 600, c, ("text-decoration: line-through; text-decoration-thickness: 2px; " if tone == "was" else "") + "line-height: 32px"), mono(sub, 13, 600 if tone != "was" else 500, SOFT) if sub else "", gap=1)


def sides(a, b, *under):
    arrow = f'<span style="width: 32px; height: 32px; flex: none; border-radius: 999px; background: {TILE}; display: flex; align-items: center; justify-content: center">{ic("arrow", 17, 2.4, SOFT)}</span>'
    return card(row(a, arrow, b, gap=14), *under, pad="12px 14px")


def track(now, was, pick=None, back=False, w=300):
    """Price scale: what it costs, then what a bag earns, to scale. The part Ruth took off is hatched; a new pick is ringed."""
    lo, hi = C["cost"] - 4_000, C["cost"] + 11_000
    x = lambda v: round((v - lo) * w / (hi - lo))
    cur = pick if pick is not None else now
    c = GOOD if back else NAVY
    a, b, o = x(C["cost"]), x(price(cur)), x(price(was))
    lost = f'<span style="position: absolute; left: {b}px; width: {o - b}px; top: 24px; height: 14px; background: repeating-linear-gradient(135deg, {AMBER} 0 3px, {WARNBG} 3px 7px)"></span>' if o > b else ""
    def mark(px, c_): return f'<span style="position: absolute; left: {px - 1}px; top: 19px; width: 3px; height: 24px; border-radius: 3px; background: {c_}"></span>'
    def lab(px, y, t, c_, wt=600): return f'<span style="position: absolute; left: {min(max(px, 24), w - 24)}px; top: {y}px; transform: translateX(-50%); font-size: 12px; font-weight: {wt}; color: {c_}; white-space: nowrap; line-height: 15px">{t}</span>'
    m = lambda v: f'<span style="{MF}">{f(v)}</span>'
    return (f'<div style="position: relative; height: 62px; width: {w}px"><span style="position: absolute; left: 0; width: {a}px; top: 24px; height: 14px; border-radius: 7px 0 0 7px; background: {DASH}"></span><span style="position: absolute; left: {a}px; right: 0; top: 24px; height: 14px; border-radius: 0 7px 7px 0; background: {TILE}"></span>'
            f'<span style="position: absolute; left: {a}px; width: {b - a}px; top: 24px; height: 14px; background: {c}"></span>{lost}{mark(a, INK)}{mark(b, c)}{mark(o, WARN) if o != b else ""}'
            f'{lab(a, 46, "Cost " + m(C["cost"]), SOFT)}{lab(b, 46, m(price(cur)), c, 700)}{lab(o, 0, f'<span style="text-decoration: line-through">{m(price(was))}</span>', WARNINK) if o != b else ""}</div>')


def earns(a, b, tone=INK):
    """What one bag earns, before and after."""
    return row(txt("A bag earns", 13, 600, SOFT, "flex: 1"), k.was_now(f(price(a) - C["cost"]), f'<span style="color: {tone}">{f(price(b) - C["cost"])}</span>', 15), extra=f"border-top: 1px solid {LINE}; margin-top: 10px; padding-top: 10px")


def thread(steps):
    """What happened, in order: face, word, figure, and a line that joins them. steps: (who, time, word, sub, right, tone)."""
    o = ""
    for i, (w, t, word, sub, right, tone) in enumerate(steps):
        ln = f'<span style="position: absolute; left: 17px; top: 40px; bottom: -8px; width: 2px; background: {LINE}"></span>' if i < len(steps) - 1 else ""
        o += (f'<div style="position: relative; display: flex; gap: 12px; align-items: flex-start; {"" if i == len(steps) - 1 else "padding-bottom: 14px"}">{ln}{av(w, 36)}'
              f'{grow(row(txt(word, 15, 700, GOOD if tone == "good" else INK, "white-space: nowrap"), mono(t, 12, 500, FAINT), gap=8), sub, gap=3)}<span style="flex: none; padding-top: 1px">{right}</span></div>')
    return card(o, pad="12px 14px")


def ghost(t, icon="edit", tone="ghost"): return pill(t, tone, icon, extra="padding: 0 14px")


def pick_tiles(items, on):
    """Values as tiles, each with the price it makes: a tap picks, nothing to type. items: (value, big, small, tag)."""
    def one(v, big_, small, tag_):
        a = v == on
        return (f'<button type="button" aria-pressed="{"true" if a else "false"}" style="height: 72px; border-radius: 14px; border: {"2px solid " + NAVY if a else "1px solid " + LINE}; background: {NAVY if a else "#fff"}; padding: 0; color: {INK}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px">'
                f'{mono(big_, 18, 600, "#fff" if a else INK)}{mono(small, 12, 500, ON if a else SOFT)}{txt(tag_, 12, 700, AMBER if a else WARNINK) if tag_ else ""}</button>')
    return f'<div style="display: grid; grid-template-columns: repeat(4,1fr); gap: 8px">{"".join(one(*i) for i in items)}</div>'


def day_cells(n_, a, b):
    """The days to pay, one cell a day from tomorrow (Agent Client's rhythm cells); the last one is pay day."""
    cs = "".join(f'<span style="flex: 1; height: 18px; border-radius: 5px; background: {AMBER if i == n_ - 1 else TILE}"></span>' for i in range(n_))
    return col(f'<div style="display: flex; gap: 3px">{cs}</div>', row(txt(a, 12, 600, SOFT, "flex: 1"), txt(b, 12, 700, WARNINK)), gap=6)


def later(t="Ruth hears in 10 s", on=True):
    """While Undo runs nobody has heard yet: the clock, muted."""
    return f'<span style="font-size: 12px; font-weight: 600; color: {ON if on else SOFT}; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap">{ic("clock", 13)}{t}</span>'


def undo_bar(t, left=8):
    """k.toast with the seconds left inside its ring, as on Today."""
    ring = f'<span style="flex: none; position: relative; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center"><svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke-width="3" aria-hidden="true" style="position: absolute; inset: 0"><circle cx="14" cy="14" r="12" stroke="rgba(255,255,255,.18)"/><circle cx="14" cy="14" r="12" stroke="{MINT}" stroke-linecap="round" stroke-dasharray="{left * 7.54:.1f} 75.4" transform="rotate(-90 14 14)"/></svg>{mono(left, 12, 600, "#fff")}</span>'
    out, hit = re.subn(r'<svg width="22" height="22".*?</svg>', ring, k.toast(f'<span style="display: flex; flex-direction: column; gap: 1px">{t}{later(f"Ruth hears in {left} s")}</span>'))
    assert hit == 1
    return out


def search(q="", on=False, x=True):
    """The search field with what was typed (k.searchbar only draws its hint)."""
    caret = f'<span style="width: 2px; height: 20px; background: {NAVY}; border-radius: 2px"></span>' if on else ""
    t = txt(q, 16, 700) if q else txt("Name, item or #0545", 15, 500, FAINT)
    r = f'<button type="button" aria-label="Clear" style="width: 44px; height: 44px; flex: none; border: 0; background: none; color: {SOFT}; display: flex; align-items: center; justify-content: center">{ic("x", 20)}</button>' if q and x else ""
    return f'<div style="flex: 1; min-width: 0; box-sizing: border-box; height: 48px; border-radius: 14px; background: #fff; border: {"2px solid " + NAVY if on else "1px solid " + LINE}; display: flex; align-items: center; gap: 8px; padding: 0 1px 0 13px">{ic("search", 20, 2, SOFT)}<span style="flex: 1; display: flex; align-items: center; gap: 2px">{t}{caret}</span>{r}</div>'


def day_line(es, a=9, b=18, w=304):
    """When in the day each one happened: a face on an 08 to 19 line."""
    x = lambda t: (int(t[:2]) + int(t[3:]) / 60 - a) / (b - a) * (w - 24)
    dots = "".join(f'<span style="position: absolute; left: {x(e["t"]):.0f}px; top: 0">{av(e["who"], 24, AMBER if e["why"] else "#fff")}</span>' for e in es)
    ends = f'<span style="position: absolute; left: 0; top: 32px">{mono(f"{a:02}:00", 12, 500, FAINT)}</span><span style="position: absolute; right: 0; top: 32px">{mono(f"{b}:00", 12, 500, FAINT)}</span>'
    return f'<div style="position: relative; height: 48px; width: {w}px"><span style="position: absolute; left: 0; right: 0; top: 11px; height: 3px; border-radius: 3px; background: {TILE}"></span>{dots}{ends}</div>'
