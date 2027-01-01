#!/usr/bin/env python3
# Generates Decided.dc.html: "All decided" made calm (Kevin, 1 Jan 2027: "this page is chaotic"). One decision, one row.
# Facts behind it: decision_log writes a line per side effect (a void: 4, a return: 3), all with one act_id (0203).
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'Decided.dc.html')
NAVY, INK, SOFT, FAINT, LINE, TILE, ONNAVY, MINT = "#16203C", "#1C2233", "#5F6980", "#6B7480", "#E6E3DD", "#F1EEE8", "#B3BCD2", "#6FDCB0"
MONO = "font-family: 'IBM Plex Mono', monospace; font-variant-numeric: tabular-nums; letter-spacing: 0"
I = {"check": '<path d="M20 6 9 17l-5-5"/>', "tag": '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
     "x": '<path d="M18 6 6 18M6 6l12 12"/>', "back": '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>', "box": '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
     "card": '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10.5h18"/>', "bill": '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6"/>'}
ic = lambda n, s=18, w=2: f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{I[n]}</svg>'
BACK = f'<div style="position: absolute; left: 16px; right: 16px; bottom: 18px"><button style="width: 100%; height: 56px; border: none; border-radius: 999px; background: {NAVY}; color: #fff; font-size: 16px; font-weight: 700">Back to Today</button></div>'


def phone(title, note, inner):
    return (f'<div style="display: flex; flex-direction: column; gap: 12px"><div style="display: flex; flex-direction: column; gap: 2px"><b style="font-size: 18px">{title}</b><span style="font-size: 13px; font-weight: 600; color: {SOFT}">{note}</span></div>'
            f'<div style="position: relative; width: 360px; height: 780px; box-sizing: border-box; border-radius: 32px; overflow: hidden; background: #F7F5F2; box-shadow: 0 0 0 1px {LINE}, 0 18px 40px rgba(22,32,60,.14)">{inner}{BACK}</div></div>')


def head(sub):
    return (f'<div style="background: {NAVY}; color: #fff; border-radius: 0 0 28px 28px; padding: 22px 20px; display: flex; align-items: center; gap: 14px">'
            f'<span style="width: 52px; height: 52px; flex: none; border-radius: 999px; background: rgba(111,220,176,.16); color: {MINT}; display: flex; align-items: center; justify-content: center">{ic("check", 28, 2.6)}</span>'
            f'<div style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 26px; font-weight: 800; line-height: 1.1">All decided</span><span style="font-size: 14px; font-weight: 600; color: {ONNAVY}">{sub}</span></div></div>')


# icon, order, who, the answer's word, who asked or how much of it, the figure, the time, by itself
ROWS = [("x", "#0551", "Lubowa Builders", "Voided", "Esther asked", "95,400", "16:02", 0), ("bill", "#0551", "Lubowa Builders", "Billed", "", "95,400", "16:00", 0),
        ("box", "#0549", "Nansana Hardware", "Packed short", "billed in full", "622,750", "15:59", 0), ("back", "#0548", "Kato Construction", "Credit note", "Musa asked", "46,000", "15:49", 0),
        ("check", "", "Aisle R · Hand tools", "Count taken", "4 items", "665,000", "15:08", 0), ("card", "", "Ggaba Stores", "Credit limit", "14 days", "1,000,000", "13:48", 0),
        ("tag", "#0546", "Mukono Roofing", "Price approved", "Grace asked", "170,000", "11:21", 0), ("bill", "#0547", "Kato Construction", "Billed itself", "", "775,000", "07:55", 1)]


def row(r, first):
    i, no, who, word, more, fig, t, auto = r
    num = f'<span style="{MONO}; font-size: 12px; font-weight: 600; color: {SOFT}">{no}</span> ' if no else ""
    return (f'<div style="display: flex; align-items: center; gap: 10px; height: 60px; padding: 0 12px; {"" if first else "border-top: 1px solid #EFECE6"}">'
            f'<span style="width: 36px; height: 36px; flex: none; border-radius: 12px; background: {TILE}; color: {SOFT if auto else NAVY}; display: flex; align-items: center; justify-content: center">{ic(i)}</span>'
            f'<span style="flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px"><b style="font-size: 15px; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{num}{who}</b>'
            f'<span style="font-size: 12px; font-weight: 600; color: {SOFT}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis"><b style="color: {SOFT if auto else INK}; font-weight: 700">{word}</b>{" · " + more if more else ""}</span></span>'
            f'<span style="flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 4px"><span style="{MONO}; font-size: 14px; font-weight: 600">{fig}</span><span style="{MONO}; font-size: 11px; font-weight: 500; color: {FAINT}">{t}</span></span></div>')


def rows(rs):
    return f'<div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; overflow: hidden">{"".join(row(r, i == 0) for i, r in enumerate(rs))}</div>'


H2 = f'<div style="padding: 0 4px; font-size: 17px; font-weight: 700">Today\'s answers</div>'
body = lambda x: f'<div style="padding: 14px 12px 0; display: flex; flex-direction: column; gap: 8px">{x}</div>'
STRIP = (f'<div style="height: 48px; border-radius: 999px; background: {NAVY}; color: #fff; display: flex; align-items: center; gap: 8px; padding: 0 6px 0 14px; font-size: 13px; font-weight: 700"><span style="color: {MINT}; display: flex">{ic("check", 16, 2.4)}</span>'
         f'<span style="flex: 1">Voided · #0551</span><span style="height: 36px; padding: 0 12px; border-radius: 999px; background: rgba(255,255,255,.12); display: flex; align-items: center">Undo&nbsp;<span style="{MONO}">8</span></span></div>')
NONE = f'<div style="padding: 120px 24px 0; display: flex; flex-direction: column; align-items: center; gap: 12px; color: {SOFT}; font-size: 15px; font-weight: 700"><span style="width: 60px; height: 60px; border-radius: 18px; background: #E4F4EA; color: #0F6B43; display: flex; align-items: center; justify-content: center">{ic("check", 28, 2.4)}</span>No answers yet today</div>'

# as it is on the live shop, 1 Jan 2027, with the sample shop's names
NOW = [("16:02", "Voided order #551 for Lubowa Builders", "#0551 · 95,400"), ("16:02", "Voided 0 supplier bill(s) raised by order #551; kept 1 with money paid", ""), ("16:02", "Put back on the shelf from a void: 2 × Garden hose — 30 m · Voided — INV-0551", "90,000"),
       ("16:02", "Accepted Esther Auma's ask to void order #551", "95,400"), ("16:00", "Billed INV-0551 for Lubowa Builders", "#0551 · 95,400"), ("15:59", "Billed the full quantity on Nansana Hardware", "#0549 · 622,750"),
       ("15:49", "Took back on a return: 1 × Garden hose — 30 m · Returned — CN-0005 on INV-0548", "45,000"), ("15:49", "Accepted Musa Kiggundu's ask to raise a credit note on order #548", "46,000"), ("15:49", "Credit note CN-0005 · 46,000 on INV-0548 for Kato Construction · 24,000 to refund", "#0548 · 46,000"),
       ("15:08", "Count taken: Aisle R · Hand tools · Hacksaw frame 12 in 0 → 10, Adjustable spanner 10 in 0 → 10, Combination pliers 8 in 0 → 10", "665,000")]
now = (f'<div style="background: {NAVY}; color: #fff; border-radius: 0 0 24px 24px; padding: 18px; display: flex; flex-direction: column; gap: 12px"><div style="display: flex; align-items: center; gap: 14px"><span style="width: 52px; height: 52px; border-radius: 999px; background: rgba(111,220,176,.16); color: {MINT}; display: flex; align-items: center; justify-content: center">{ic("check", 28, 2.6)}</span><span><b style="font-size: 26px; display: block">All decided</b><span style="{MONO}; font-size: 14px; font-weight: 600">0 waiting · 16:19</span></span></div>'
       f'<div style="display: flex; justify-content: space-between; font-size: 11px; font-weight: 700; letter-spacing: .08em; color: {ONNAVY}"><span>11 ANSWERED · WHO ASKED</span><span style="{MONO}; color: {MINT}">15:08–16:02</span></div><div style="height: 20px"></div></div>'
       + body(f'<div style="display: flex; justify-content: space-between; padding: 0 4px"><b style="font-size: 17px">Today\'s answers</b><span style="{MONO}; font-size: 13px; color: {SOFT}">0 told</span></div><div style="background: #fff; border: 1px solid {LINE}; border-radius: 16px; overflow: hidden; height: 520px">'
              + "".join(f'<div style="display: flex; align-items: center; gap: 10px; min-height: 42px; padding: 2px 12px; border-top: 1px solid #EFECE6"><span style="{MONO}; width: 40px; font-size: 12px; color: {SOFT}">{t}</span><span style="width: 24px; height: 24px; flex: none; border-radius: 999px; background: #E4F4EA; color: #0F6B43; display: flex; align-items: center; justify-content: center">{ic("check", 16, 2.2)}</span><span style="flex: 1; line-height: 1.12"><b style="font-size: 14px; display: block">{w}</b><span style="{MONO}; font-size: 11px; color: {FAINT}">{s}</span></span></div>' for t, w, s in NOW) + '</div>'))
mine = len([r for r in ROWS if not r[7]])
said = lambda n, t: f'<b style="{MONO}; color: #fff">{n}</b> answers today · last <span style="{MONO}">{t}</span>'
phones = [phone("Now", "One void fills four rows", now), phone("New", "One decision, one row", head(said(mine, "16:02")) + body(H2 + rows(ROWS))),
          phone("Just answered", "The Undo strip, ten seconds", head(said(mine - 1, "16:00")) + body(STRIP + H2 + rows(ROWS[1:]))), phone("Nothing yet", "Early in the day", head("Nothing waits on you") + NONE)]
W, HT = 1680, 940
open(OUT, 'w').write(f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Manager All decided</title>
<script src="./support.js"></script></head><body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700;800&amp;family=IBM+Plex+Mono:wght@500;600&amp;display=swap">
<style>body{{margin:0}} button{{font-family:inherit;cursor:pointer;margin:0}} svg{{flex:none}}</style>
</helmet>
<div style="width: {W}px; height: {HT}px; box-sizing: border-box; padding: 40px; background: #F7F5F2; font-family: Figtree, system-ui, sans-serif; color: {INK}; display: flex; gap: 53px">{"".join(phones)}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{W},"height":{HT}}}}}'>
class Component extends DCLogic {{ renderVals() {{ return {{}}; }} }}
</script></body></html>
''')
