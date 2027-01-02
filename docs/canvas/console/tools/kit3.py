import sys,json
sys.path.insert(0,'/home/claude/omni-ware/docs/canvas/accounts-agent/tools')
import kit
ic=kit.ic;I=kit.I
I['gear']='<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>'
I['pin']='<path d="M12 21s7-6.200 7-11a7 7 0 0 0-14 0c0 4.800 7 11 7 11z"/><circle cx="12" cy="10" r="2.500"/>'
I['leave']='<path d="M14 4H5v16h9"/><path d="M10 12h11M17 8l4 4-4 4"/>'
I['print']='<path d="M7 8V3h10v5"/><path d="M7 17H4v-8h16v8h-3"/><path d="M7 14h10v7H7z"/>'
INK,SOFT,LINE,NAVY='#1C2233','#5F6980','#E6E3DD','#16203C'
f=lambda v:f"{v:,}"
m=lambda t,s=13,c=INK,w=600:f'<span class="m" style="font-size: {s}px; font-weight: {w}; color: {c}">{t}</span>'
t_=lambda x,s=12,c=SOFT,w=500:f'<span style="font-size: {s}px; font-weight: {w}; color: {c}">{x}</span>'
CU={'KC':('#DCEAF8','#1A5A8A'),'MR':('#E4E6FA','#3A3F9B'),'KS':('#F6E4F1','#7A3268'),'NH':('#DDF1EE','#0E5E57'),'GS':('#E8EBF0','#3D4A5C'),'LB':('#FDEEE1','#7A4A02')}
def face(k,s=32):
    b,c=CU[k] if k in CU else kit.PEOPLE[k][:2]
    return f'<span aria-hidden="true" style="width: {s}px; height: {s}px; flex: none; border-radius: 999px; background: {b}; color: {c}; display: flex; align-items: center; justify-content: center; font-size: {max(11,round(s*.34))}px; font-weight: 700">{k}</span>'
TONE={'warn':('#FDEEE1','#7A4A02'),'info':('#DCEAF8','#1A5A8A'),'good':('#E4F4EA','#0F6B43'),'bad':('#FBE5E2','#8E2A22'),'plain':('#F1EEE8','#4F586C')}
def chip(x,tone,h=22): b,c=TONE[tone]; return f'<span style="height: {h}px; padding: 0 8px; border-radius: 6px; background: {b}; color: {c}; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; white-space: nowrap">{x}</span>'
CSS='''body{margin:0;background:#F7F5F2}a{color:inherit;text-decoration:none}a:hover{color:inherit}button,input{font-family:inherit}button{cursor:pointer}h1,h2{margin:0}
input::placeholder{color:#B3BCD2;opacity:1}
:focus-visible{outline:2px solid #1A5A8A;outline-offset:2px}
.m{font-family:'IBM Plex Mono',monospace;font-variant-numeric:tabular-nums;letter-spacing:-.02em;white-space:nowrap}
.nav a{display:flex;align-items:center;gap:12px;height:40px;padding:0 12px;border-radius:9px;font-size:14px;font-weight:600;color:#B3BCD2}.nav a:hover{background:rgba(255,255,255,.08);color:#fff}.nav a[aria-current]{background:#fff;color:#16203C}
.c{background:#fff;border:1px solid #E6E3DD;border-radius:12px;box-sizing:border-box;min-width:0;overflow:hidden}
.b{height:36px;padding:0 14px;border:1px solid #E6E3DD;border-radius:9px;background:#fff;color:#1C2233;font-size:13px;font-weight:600;display:inline-flex;align-items:center;gap:8px;white-space:nowrap}.b:hover{background:#FCFBF9}
.f{height:30px;padding:0 12px;border:1px solid #E6E3DD;border-radius:999px;background:#fff;color:#1C2233;font-size:12px;font-weight:600}.f[aria-pressed="true"]{background:#16203C;border-color:#16203C;color:#fff}
.t{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0}.t th[scope="col"]{height:34px;padding:0 12px;font-size:12px;font-weight:600;color:#5F6980;text-align:left;border-bottom:1px solid #E6E3DD;white-space:nowrap}
.t td,.t th[scope="row"]{height:48px;padding:0 12px;font-size:13px;font-weight:500;text-align:left;border-bottom:1px solid #EFECE6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.t tbody tr:hover td,.t tbody tr:hover th{background:#FCFBF9}.t tbody tr:last-child td,.t tbody tr:last-child th{border-bottom:0}
.h{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-bottom:1px solid #EFECE6}.h h2{font-size:14px;font-weight:700}
.k{border:1px solid #E6E3DD;background:#fff;border-radius:8px;padding:0;text-align:left;overflow:hidden;display:block;width:100%;color:inherit}.k:hover{border-color:#B9BFCC}'''
def page(fn,here,h,inner,rail=False,crumb=None):
    w=68 if rail else 208
    nav=''.join(f'<a href="{u}" aria-label="{n}"{" aria-current=\"page\"" if n==here else ""}{" style=\"justify-content: center; padding: 0\"" if rail else ""}>{ic(i,19)}{"" if rail else n}</a>' for n,i,u in [('Today','sun','Main.dc.html'),('Orders','bill','Orders1440.dc.html'),('Money','cash','#'),('Stock','box','#'),('People','people','Customers1440.dc.html'),('Manager','chat','#'),('Settings','gear','#')])
    s=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Console · {crumb or here}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap">
<style>
{CSS}
</style>
</helmet>
<div style="min-height: {h}px; display: flex; flex-direction: column; font-family: Figtree, system-ui, sans-serif; color: {INK}; background: #F7F5F2">
<div style="height: 54px; box-sizing: border-box; padding: 0 20px 0 {16 if rail else 20}px; background: {NAVY}; display: flex; align-items: center; gap: 12px">
<span aria-hidden="true" style="width: 34px; height: 34px; border-radius: 9px; background: #C93A30; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700">MH</span><span style="font-size: 15px; font-weight: 700; color: #fff">Mukasa Hardware</span>
<label style="margin-left: 32px; flex: 0 1 360px; height: 34px; box-sizing: border-box; padding: 0 12px; display: flex; align-items: center; gap: 8px; border-radius: 9px; background: rgba(255,255,255,.08)">{ic('search',16,2,'#B3BCD2')}<input aria-label="Search" placeholder="Search orders, customers, items" style="flex: 1; min-width: 0; border: 0; background: none; font-size: 13px; color: #fff"></label>
<span style="margin-left: auto; font-size: 13px; font-weight: 600; color: #6FDCB0; display: flex; align-items: center; gap: 6px"><span aria-hidden="true" style="width: 7px; height: 7px; border-radius: 999px; background: #6FDCB0"></span>Live</span><span style="font-size: 13px; font-weight: 600; color: #fff; display: flex; align-items: center; gap: 8px"><span aria-hidden="true" style="width: 32px; height: 32px; border-radius: 999px; background: #33426B; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700">JM</span>Joseph</span></div>
<div style="flex: 1; display: flex; min-width: 0">
<aside style="flex: none; width: {w}px; box-sizing: border-box; padding: 16px 12px; background: {NAVY}; display: flex; flex-direction: column"><nav class="nav" aria-label="Places" style="display: flex; flex-direction: column; gap: 4px">{nav}</nav><a href="#" aria-label="Sign out" style="margin-top: auto; height: 40px; display: flex; align-items: center; gap: 12px; {"justify-content: center" if rail else "padding: 0 12px"}; font-size: 13px; font-weight: 600; color: #B3BCD2">{ic('leave',17)}{"" if rail else "Sign out"}</a></aside>
<main style="flex: 1; min-width: 0; box-sizing: border-box; padding: 20px 24px 24px; display: flex; flex-direction: column; gap: 16px; position: relative">
{inner}
</main>
</div>
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
    open(f'project/{fn}.dc.html','w').write(s)
def head(t,sub,right): return f'<header style="display: flex; align-items: center; gap: 12px; min-height: 40px"><div><h1 style="font-size: 20px; font-weight: 700; letter-spacing: -.01em">{t}</h1><span style="font-size: 13px; font-weight: 500; color: {SOFT}">{sub}</span></div><div style="margin-left: auto; display: flex; align-items: center; gap: 8px">{right}</div></header>'
def strip(cells): return '<section class="c" aria-label="How it stands" style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr))">'+''.join(f'<div style="padding: 14px 16px; {"border-left: 1px solid #EFECE6" if i else ""}"><div style="font-size: 12px; font-weight: 600; color: {SOFT}">{a}</div><div style="margin: 4px 0 2px">{m(b,22,c)}</div><div style="font-size: 12px; font-weight: 500; color: {SOFT}">{d}</div></div>' for i,(a,b,c,d) in enumerate(cells))+'</section>'
DAY=f'<button type="button" class="b">{ic("calendar",16)}Sat 17 October</button>'
PR=f'<button type="button" class="b">{ic("print",16)}Print</button>'

