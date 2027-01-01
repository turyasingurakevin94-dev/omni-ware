"""One customer, one page (LINEUP Ma-28): money/debtor and money/customer were two pages, each hiding half behind a small "OWES >"."""
import json, os
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
M="font-family:'IBM Plex Mono',monospace;letter-spacing:-.02em"
def ico(d,s=18,c='#16203C',w=2): return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round">{d}</svg>'
REC='<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'; TEL='<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'; PER='<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'; BACK='<path d="M15 5l-7 7 7 7"/>'; CAL='<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>'
card='background:#fff;border:1px solid #ECE8E1;border-radius:18px;padding:12px 16px;display:flex;align-items:center;gap:12px;min-height:60px;box-sizing:border-box'
def pill(t,navy=False): return f'<button style="min-height:44px;padding:0 16px;border-radius:999px;border:1.5px solid {"#16203C" if navy else "#E6E3DD"};background:{"#16203C" if navy else "#fff"};color:{"#fff" if navy else "#16203C"};font-weight:700;font-size:13px">{t}</button>'
def sec(t,m=''): return f'<div style="display:flex;justify-content:space-between;align-items:baseline;padding:6px 4px 0"><b style="font-size:17px">{t}</b><span style="{M};font-size:13px;color:#5F6980">{m}</span></div>'
def line(k,v): return f'<span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><span style="font-size:12px;color:#5F6980">{k}</span><b style="{M};font-size:14px">{v}</b></span>'
def lim(v): return f'<div style="{card}">{line("Limit",v)}{pill("Change")}</div>'
DET=f'<div style="{card}">{line("Details","0700 000 000")}<button aria-label="Call" style="width:44px;height:44px;border-radius:999px;border:1.5px solid #E6E3DD;background:#fff;display:grid;place-items:center">{ico(TEL)}</button>{pill("Change")}</div>'
def head(fig,bar,soft,track=''):
    b=f'<div style="height:6px;border-radius:9px;background:rgba(255,255,255,.16);margin-top:6px"><i style="display:block;height:6px;border-radius:9px;background:#fff;width:{bar}%"></i></div>' if bar is not None else ''
    return f'<div style="background:#16203C;color:#fff;border-radius:0 0 28px 28px;padding:12px 20px 18px"><div style="display:flex;align-items:center;gap:12px"><span style="width:44px;height:44px;border-radius:999px;background:rgba(255,255,255,.1);display:grid;place-items:center">{ico(BACK,20,"#fff",2.4)}</span><span style="width:40px;height:40px;border-radius:12px;background:rgba(255,255,255,.1);display:grid;place-items:center;font-weight:700;font-size:13px">KH</span><span><b style="font-size:17px">Kato Hardware</b><br><span style="font-size:12px;opacity:.75">Grace sells here</span></span></div><div style="font-size:12px;font-weight:700;letter-spacing:.06em;opacity:.75;margin-top:18px">OWES</div><div style="{M};font-size:32px;font-weight:600"><span style="font-size:14px;opacity:.7">UGX</span> {fig}</div>{b}<div style="font-size:12px;margin-top:8px;opacity:.85">{soft}</div>{track}</div>'
DOCK=f'<div style="position:absolute;left:0;right:0;bottom:0;background:#16203C;border-radius:28px 28px 0 0;padding:16px;display:flex;gap:10px"><button style="flex:1.6;height:54px;border:0;border-radius:999px;background:#fff;color:#16203C;font-weight:700;font-size:15px">Nudge Grace</button><button style="flex:1;height:54px;border:1.5px solid rgba(255,255,255,.5);border-radius:999px;background:transparent;color:#fff;font-weight:700;font-size:15px">Promise</button></div>'
def bill(d,s,v): return f'<div style="{card}"><span style="width:40px;height:40px;border-radius:12px;background:#F2EEE6;display:grid;place-items:center">{ico(REC)}</span><span style="flex:1"><b style="{M};font-size:14px">{d}</b><br><span style="{M};font-size:12px;color:#5F6980">{s}</span></span><b style="{M};font-size:14px">{v}</b></div>'
ASK=f'<div style="background:#fff;border:1.5px solid #16203C;border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:12px"><span><b style="font-size:14px">From Grace · Credit asked</b><br><span style="{M};font-size:12px;color:#5F6980">09:40 · pays every Friday</span></span><span style="{M};font-size:14px">500,000 &rsaquo; <b>1,000,000 · 14 days</b></span><span style="display:flex;gap:8px">{pill("Limit 1,000,000",True)}{pill("Keep 500,000")}</span></div>'
def phone(name,note,body,dock=''): return f'<div style="display:flex;flex-direction:column;gap:10px"><b style="font-size:15px">{name}</b><div style="width:360px;height:800px;border-radius:32px;overflow:hidden;background:#F7F5F2;position:relative;box-shadow:0 0 0 1px #E0DBD2">{body}{dock}</div><span style="font-size:13px;color:#5F6980;width:360px">{note}</span></div>'
def body(*x): return '<div style="padding:12px 16px;display:flex;flex-direction:column;gap:10px">'+''.join(x)+'</div>'
P=[phone('Owes','Bills, limit and details on one page. The head says how much of the limit is used and how old the debt is.',head('420,000',42,'<b>42%</b> of the <b>1,000,000</b> limit · oldest <b>9 d</b> · held at <b>21 d</b>')+body(sec('Bills','2'),bill('Wed 8 Oct','oldest bill · 9 d','300,000'),bill('Tue 14 Oct','bill · 3 d','120,000'),lim('1,000,000 · 14 days'),DET),DOCK),
 phone('Credit asked','The ask comes first: one tap answers it, where it is.',head('480,000',96,'<b>96%</b> of the <b>500,000</b> limit · oldest <b>4 d</b> · held at <b>21 d</b>')+body(ASK,sec('Bills','1'),bill('Mon 13 Oct','oldest bill · 4 d','480,000'),lim('500,000 · 7 days'),DET),DOCK),
 phone('Owes nothing','No bills, no promises, no dock: only what can still be done.',head('0',None,'No limit set')+body(lim('Cash only'),DET))]
html=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>One customer, one page</title>
<script src="./support.js"></script></head><body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700;800&amp;family=IBM+Plex+Mono:wght@500;600&amp;display=swap">
<style>body{{margin:0}} button{{font-family:inherit;cursor:pointer;margin:0;white-space:nowrap}} svg{{flex:none}}</style>
</helmet>
<div style="width:1240px;height:960px;box-sizing:border-box;padding:32px 40px;background:#fff;font-family:Figtree,system-ui,sans-serif;color:#1C2233;display:flex;gap:40px">{"".join(P)}</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1240,"height":960}}}}'>
class Component extends DCLogic {{ renderVals() {{ return {{}}; }} }}
</script>
</body></html>
'''
open(D+'/OneCustomer.dc.html','w').write(html)
j=json.load(open(D+'/canvas.json')); j['boards']['OneCustomer.dc.html']=dict(x=2120,y=9220,w=1240,h=960,title='One customer, one page (was two)')
if 'OneCustomer.dc.html' not in j['order']: j['order'].append('OneCustomer.dc.html')
open(D+'/canvas.json','w').write(json.dumps(j,indent=1,ensure_ascii=False)+'\n')
