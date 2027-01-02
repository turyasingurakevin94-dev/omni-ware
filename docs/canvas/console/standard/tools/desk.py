"""The console's drawing kit: tokens, frame and pieces. Every page is built from these and nothing else."""
import sys,re,os
REPO=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../../..'))
sys.path.insert(0,f'{REPO}/docs/canvas/accounts-agent/tools')
import kit
I=kit.I
I['gear']='<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>'
I['leave']='<path d="M14 4H5v16h9"/><path d="M10 12h11M17 8l4 4-4 4"/>'
I['clip']='<path d="M6 3h9l4 4v14H6z"/><path d="M10 11h6M10 15h6"/>'
I['print']='<path d="M7 9V3h10v6M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/>'
def ic(n,s=16,c='currentColor'): return kit.ic(n,s,1.8,c)
# tokens, as in src/ui/tokens.css
NAVY,INK,SOFT,LINE,GROUND='#16203C','#1C2233','#5F6980','#E6E3DD','#F7F5F2'
ON,ON2='#B3BCD2','#8D99B5';MINT,AMB,ROSE='#6FDCB0','#F5B26B','#F7A196'
GOOD,WARN,BAD='#0F6B43','#95530C','#8E2A22'
T=[('#DCEAF8','#1A5A8A'),('#F6E4F1','#7A3268'),('#DDF1EE','#0E5E57'),('#E4E6FA','#3A3F9B'),('#E8EBF0','#3D4A5C'),('#FDEEE1','#7A4A02')]
WHO=dict(KC=0,MR=3,KS=1,NH=2,GS=4,LB=5,SH=3,OS=4,NB=1, GA=0,BO=2,FN=1,RN=3,DO=4,MK=2,JN=5,PS=5,AN=2,SS=4,HA=0,JM=4,EA=3,ML=5,AM=0,NS=4,KK=5,NC=1)
TONE=dict(good=('#E4F4EA',GOOD),warn=('#FDEEE1','#7A4A02'),bad=('#FBE5E2',BAD),info=('#E3EEFB','#1A5A8A'),plain=('#F1EEE8','#4F586C'))
STAGE={'Checking':'#F5B26B','Buying':'#9DB7E0','Packing':'#7FA2D6','On the road':'#6FDCB0','Delivered':'#C9C4BA'}
# art of the store app, for an item with no photo yet
src=open(f'{REPO}/src/ui/ItemArt.tsx').read()
def art(k,s=32):
    soft=dict(re.findall(r"(\w+): '(#\w+)'",src))[k]
    if k=='bag': g=re.search(r'viewBox="0 0 64 64" aria-hidden="true">\s*(.*?)\{p\.torn \? TORN : <>(.*?)</>\}',src,re.S);b=g[1]+g[2]
    else: b=re.search((r'default:' if k=='timber' else rf"case '{k}':")+r".*?<svg[^>]*?>(.*?)</svg>",src[src.index('function Picture'):],re.S)[1]
    b=re.sub(r'\s+',' ',b);z=round(s*.9)
    return f'<span aria-hidden="true" style="flex: none; width: {s}px; height: {s}px; border-radius: 9px; background: {soft}; display: flex; align-items: center; justify-content: center"><svg width="{z}" height="{z}" viewBox="0 0 64 64">{b}</svg></span>'
CSS='''body{margin:0;background:#F7F5F2;-webkit-font-smoothing:antialiased}a{color:inherit;text-decoration:none}a:hover{color:inherit}button,input{font-family:inherit;color:inherit}button{cursor:pointer}h1,h2,p{margin:0}
:focus-visible{outline:2px solid #1A5A8A;outline-offset:2px}.nv :focus-visible{outline-color:#fff}
.m{font-family:'IBM Plex Mono',monospace;font-variant-numeric:tabular-nums;letter-spacing:-.02em;white-space:nowrap}
.find::placeholder{color:#B3BCD2;opacity:1}
.ra{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;height:56px;border-radius:9px;font-size:12px;font-weight:600;color:#B3BCD2;transition:background .12s}.ra:hover{background:rgba(255,255,255,.08);color:#fff}.ra[aria-current]{background:#fff;color:#16203C}
.tb{font-size:14px;font-weight:600;color:#B3BCD2;transition:color .12s}.tb:hover{color:#fff}
.nb{height:36px;box-sizing:border-box;padding:0 12px;border:0;border-radius:9px;background:rgba(255,255,255,.08);color:#fff;font-size:13px;font-weight:600;display:inline-flex;align-items:center;gap:8px;white-space:nowrap;transition:background .12s}.nb:hover,.nb.hov{background:rgba(255,255,255,.16)}.nb[aria-pressed="true"]:hover{background:#fff}
.st{border:0;background:none;padding:8px 12px;margin:-8px -12px;border-radius:9px;text-align:left;color:#fff;transition:background .12s}button.st:hover,.st.hov{background:rgba(255,255,255,.08)}.st[aria-pressed="true"]{background:rgba(255,255,255,.14)}
.c{background:#fff;border-radius:12px;box-sizing:border-box;border:1px solid #E6E3DD;min-width:0;overflow:hidden}
.b{height:36px;box-sizing:border-box;padding:0 12px;border:0;box-shadow:inset 0 0 0 1px #E6E3DD;border-radius:9px;background:#fff;color:#1C2233;font-size:13px;font-weight:600;display:inline-flex;align-items:center;gap:8px;white-space:nowrap;transition:background .12s}.b:hover,.b.hov{background:#F7F5F2}
.go{background:#C93A30;color:#fff;box-shadow:none;font-weight:700;padding:0 16px}.go:hover,.go.hov{background:#A82D24}.b:disabled,.nb:disabled{background:#F1EEE8;color:#66707C;box-shadow:none;cursor:default}.nv .nb:disabled{background:rgba(255,255,255,.06);color:#8D99B5}
.f{height:32px;padding:0 12px;border:0;border-radius:999px;background:#fff;box-shadow:inset 0 0 0 1px #E6E3DD;font-size:13px;font-weight:600;display:inline-flex;align-items:center;gap:8px;white-space:nowrap;transition:background .12s}.f:hover,.f.hov{background:#F1EEE8}.f[aria-pressed="true"]{background:#16203C;box-shadow:none;color:#fff}
.t.rest{position:relative}.t.rest thead.v{position:static;width:auto;height:auto;clip-path:none}.t.rest th[scope="col"]{height:0;line-height:0;font-size:0;padding-top:0;padding-bottom:0}.t.rest tbody tr:first-child>*{border-top:0}
.fl{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;color:#5F6980}.fl input,.fl textarea{height:36px;box-sizing:border-box;width:100%;padding:0 12px;border:0;box-shadow:inset 0 0 0 1px #E6E3DD;border-radius:9px;background:#fff;font:500 13px Figtree,sans-serif;color:#1C2233}.fl textarea{height:80px;padding:8px 12px;line-height:20px;resize:none}
.win{background:#fff;border-radius:12px;box-shadow:0 1px 2px rgba(22,32,60,.05),0 10px 28px rgba(22,32,60,.25);overflow:hidden;width:100%;box-sizing:border-box}
.uw{font-family:Figtree,sans-serif;letter-spacing:0}
.end{padding-bottom:8px}.tint td,.tint th{background:#FDF8F2}
.h{display:flex;align-items:center;gap:12px;height:48px;padding:0 16px}.h h2{font-size:14px;font-weight:700}
.r{font-size:13px;line-height:18px;width:100%;box-sizing:border-box;border:0;background:none;text-align:left;display:flex;align-items:center;gap:12px;height:48px;padding:0 16px;transition:background .12s}button.r:hover,a.r:hover,.r.hov{background:#FCFBF9}
.ln>*+*{box-shadow:inset 0 1px 0 #EFECE6}
.k{display:flex;flex-direction:column;gap:8px;width:100%;box-sizing:border-box;border:0;background:#fff;border-radius:12px;box-shadow:inset 0 0 0 1px #E6E3DD;padding:12px;text-align:left;transition:box-shadow .12s}.k:hover,.k.hov{box-shadow:inset 0 0 0 1px #9AA1AE}.k.on{box-shadow:inset 0 0 0 2px #16203C}
.t{width:100%;table-layout:fixed;border-collapse:separate;border-spacing:0}.t th[scope="col"]{height:36px;padding:0 8px;font-size:12px;font-weight:600;color:#5F6980;text-align:left;white-space:nowrap}
.t td,.t th[scope="row"]{height:48px;padding:0 8px;font-size:13px;font-weight:500;text-align:left;border-top:1px solid #EFECE6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .12s}.t.s td,.t.s th[scope="row"]{height:40px}
.t th:first-child{padding-left:16px!important}.t td:last-child,.t th:last-child{padding-right:16px!important}.t tbody tr:hover td,.t tbody tr:hover th,.t .hov td,.t .hov th{background:#FCFBF9}.t .sel td,.t .sel th{background:#EEF1F7}
.cut{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.t.w th:first-child{padding-left:24px!important}.t.w td:last-child,.t.w th:last-child{padding-right:24px!important}
.lane{font-size:12px;line-height:18px;min-width:0;display:flex;flex-direction:column;gap:8px;background:#F1EEE8;border-radius:12px;padding:8px}
.sk{display:block;border-radius:9px;background:#E6E3DD}.k.am{box-shadow:inset 0 0 0 1px #F5B26B}.t.x td,.t.x th[scope="row"]{height:56px}tr.tot>*{box-shadow:inset 0 2px 0 #1C2233}.nv .sk{background:rgba(255,255,255,.1)}
.hd{display:flex;align-items:last baseline;gap:32px}
.v{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}'''
R='text-align: right'
def unit(t):
    t=str(t)
    if '<' in t or '&' in t: return t
    if not re.search(r'\d',t): return f'<span class="uw">{t}</span>'
    return re.sub(r'(?<=[\d%]) ((?:a )?[a-z]{2,}(?: [a-z]{2,})*)( |$)',r'<span class="uw"> \1\2</span>',t)
def m(t,s=13,c=INK,w=600,x=''): return f'<span class="m" style="font-size: {s}px; font-weight: {w}; color: {c}{"; "+x if x else ""}">{unit(t)}</span>'
def t_(x,s=12,c=SOFT,w=500,e=''): return f'<span style="font-size: {s}px; font-weight: {w}; color: {c}{"; "+e if e else ""}">{x}</span>'
def face(k,s=32,ring=''):
    b,c=T[WHO[k]];return f'<span aria-hidden="true" style="width: {s}px; height: {s}px; flex: none; border-radius: 999px; background: {b}; color: {c}; display: flex; align-items: center; justify-content: center; font-size: {20 if s>50 else 12}px; font-weight: 700{"; "+ring if ring else ""}">{k}</span>'
def tile(i,bg='#F1EEE8',c='#4F586C',s=32): return f'<span aria-hidden="true" style="width: {s}px; height: {s}px; flex: none; border-radius: 9px; background: {bg}; color: {c}; display: flex; align-items: center; justify-content: center">{ic(i,16)}</span>'
def chip(x,tone): b,c=TONE[tone];return f'<span style="height: 24px; padding: 0 8px; border-radius: 999px; background: {b}; color: {c}; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; white-space: nowrap">{x}</span>'
def two(a,b,w=600): return f'<span class="cut" style="display: flex; flex-direction: column; gap: 0"><span class="cut" style="font-size: 13px; font-weight: {w}; color: {INK}; line-height: 18px">{a}</span><span class="cut" style="font-size: 12px; font-weight: 500; color: {SOFT}; line-height: 16px">{b}</span></span>'
def H(t,right=''): return f'<div class="h"><h2>{t}</h2><span style="margin-left: auto; display: flex; align-items: center; gap: 12px">{right}</span></div>'
def block(name,inner,x=''): return f'<section class="c" aria-label="{name}"{f" style=\"{x}\"" if x else ""}>{inner}</section>'
def stat(l,v,sub='',c='#fff',s=16,btn=None,cls=''):
    b=f'<span style="display: block; font-size: 12px; font-weight: 500; color: {"#DDE3F0" if btn else ON}">{l}</span><span class="m" style="display: block; margin-top: 4px; font-size: {s}px; font-weight: 600; color: {c}; line-height: {s+6}px">{unit(v)}</span>'+(f'<span style="display: block; margin-top: 4px; font-size: 12px; font-weight: 500; color: {ON}">{sub}</span>' if sub else '')
    return f'<button type="button" class="st {cls}" aria-pressed="{"true" if btn else "false"}">{b}</button>' if btn is not None else f'<div>{b}</div>'
def focal(l,v,sub='',c='#fff'): return f'<div><span style="display: block; font-size: 13px; font-weight: 600; color: {ON}">{l}</span><span class="m" style="display: block; margin-top: 4px; font-size: 32px; font-weight: 600; letter-spacing: -.03em; line-height: 40px; color: {c}">{v}</span>{f"<span style=\"display: flex; align-items: center; gap: 8px; margin-top: 8px\">{sub}</span>" if sub else ""}</div>'
def nchip(x,c=MINT): return f'<span style="height: 24px; padding: 0 8px; border-radius: 999px; background: rgba(255,255,255,.1); color: {c}; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap">{x}</span>'
OFF=False
RAIL=[('Today','sun','Main'),('Orders','bill','Orders'),('Money','cash','Statements'),('Stock','box','Items'),('People','people','Customers'),('Settings','gear','Settings')]
TABS=[['Order tracking','Invoices','What sells'],['Statements','To pay','Assets and loans','Day check'],['Items','Purchases','Fastener guide'],['Customers','Messages','Sales agents','Staff']]
def title(items,right=''):
    """items[0] is the open tab; every tab stays in its own place"""
    cur=items[0][0];order=next((t for t in TABS if cur in t),[cur]);u=dict(items)
    a=''.join(f'<h1 style="font-size: 20px; font-weight: 700; letter-spacing: -.01em; color: #fff">{n}</h1>' if n==cur else f'<a class="tb" href="{u[n]}.dc.html">{n}</a>' for n in order if n in u)
    return f'<div style="display: flex; align-items: baseline; gap: 24px; height: 36px; line-height: 36px">{a}<span style="margin-left: auto; display: flex; align-items: center; gap: 8px; line-height: normal; align-self: center">{right}</span></div>'
def page(fn,here,name,W,h,head,body,live=True,over='',pad='16px 24px 24px',out='project'):
    live=live and not OFF
    nav=''.join(f'<a class="ra" href="{u}.dc.html"{" aria-current=\"page\"" if n==here else ""}>{ic(i,20)}{n}</a>' for n,i,u in RAIL)
    lv=f'<span style="font-size: 13px; font-weight: 600; color: {MINT}; display: flex; align-items: center; gap: 8px"><span aria-hidden="true" style="width: 8px; height: 8px; border-radius: 999px; background: {MINT}"></span>Live</span>' if live else f'<span style="font-size: 13px; font-weight: 600; color: {AMB}; display: flex; align-items: center; gap: 8px">{ic("wifi",16)}No signal, figures from 18:40</span>'
    s=f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Console · {name}</title>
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
<div style="min-height: {h}px; display: flex; flex-direction: column; font-family: Figtree, system-ui, sans-serif; color: {INK}; background: radial-gradient(1100px 340px at 100% 0, #243A6B 0%, #16203C 100%) no-repeat {NAVY}; position: relative">
<div class="nv" style="height: 56px; box-sizing: border-box; padding: 0 24px 0 20px; display: flex; align-items: center; gap: 12px">
<span aria-hidden="true" style="width: 36px; height: 36px; border-radius: 9px; background: #C93A30; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700">MH</span><span style="margin-left: 8px; font-size: 14px; font-weight: 700; color: #fff; white-space: nowrap">Mukasa Hardware</span>
<label style="margin-left: 24px; flex: 0 1 400px; height: 36px; box-sizing: border-box; padding: 0 12px; display: flex; align-items: center; gap: 8px; border-radius: 9px; background: rgba(255,255,255,.08)">{ic('search',16,ON)}<input class="find" aria-label="Search" placeholder="Order, customer, item, supplier" style="flex: 1; min-width: 0; border: 0; background: none; font-size: 13px; font-weight: 500; color: #fff"></label>
<span style="margin-left: auto; margin-right: 8px">{lv}</span><button type="button" class="nb">{ic("calendar")}Sat 17 October</button><button type="button" class="nb" aria-label="Print" style="width: 36px; padding: 0; justify-content: center">{ic("print")}</button><button type="button" class="nb" style="background: none; padding: 0 0 0 8px">{face("JM")}Joseph{ic("down")}</button></div>
<div style="flex: 1; display: flex; min-width: 0">
<aside class="nv" style="flex: none; width: 76px; box-sizing: border-box; padding: 4px 8px 16px"><nav aria-label="Places" style="display: flex; flex-direction: column; gap: 4px">{nav}</nav></aside>
<main style="flex: 1; min-width: 0; display: flex; flex-direction: column">
<div class="nv" style="padding: 8px 24px 24px; display: flex; flex-direction: column; gap: 16px; color: #fff">{head}</div>
<div style="flex: 1; box-sizing: border-box; padding: {pad}; background: {GROUND}; border-radius: 12px 0 0 0; display: flex; flex-direction: column; gap: 16px">{body}</div>
</main>
</div>{over}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{W},"height":{h}}}}}'>
class Component extends DCLogic {{
  renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
'''
    os.makedirs(out,exist_ok=True);open(f'{out}/{fn}.dc.html','w').write(s)
