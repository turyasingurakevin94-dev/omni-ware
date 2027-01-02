"""Draws every console board from Main.dc.html's own head, side bar and parts. Figures: the sample day, Sat 17 Oct 2026, 19:05."""
import json,os,re
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../')
M=open(P+'Main.dc.html').read()
f=lambda v:f"{v:,}"
m=lambda t,x='':f'<span class="m"{x}>{t}</span>'
R='text-align: right'
head_end=M.index('<main'); main_end=M.index('</main>')+7
HEADER=M[M.index('<header'):M.index('</header>')+9]
def strip(cells,label):
    o=[]
    for k,v,s,c in cells:
        o.append(f'<button type="button" class="fig"><span style="display: block; font-size: 13px; font-weight: 600; color: #B3BCD2">{k}</span><span class="m" style="display: block; margin: 4px 0; font-size: 24px; font-weight: 600">{v}</span><span style="font-size: 12px; font-weight: 600; color: {c}">{s}</span></button>')
    return f'<section aria-label="{label}" style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border-radius: 16px; overflow: hidden; background: radial-gradient(120% 200% at 100% 0%, #243A6B 0%, #16203C 60%)">'+''.join(o)+'</section>'
ON,MINT,AMB='#B3BCD2','#6FDCB0','#F5B26B'
def chips(title,cs):
    return f'<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px"><h2 style="margin: 0 8px 0 4px; font-size: 16px; font-weight: 700">{title}</h2>'+''.join(f'<button type="button" class="chip" aria-pressed="{"true" if i==0 else "false"}">{a} {m(n)}</button>' for i,(a,n) in enumerate(cs))+'</div>'
def table(cols,rows,foot=None,sel=None,sort=None):
    h='<table class="t"><thead><tr>'+''.join(f'<th scope="col"{" aria-sort=\"descending\"" if n==sort else ""} style="width: {w}%{"; "+R if r else ""}{"; color: #1C2233" if n==sort else ""}">{n}{" ↓" if n==sort else ""}</th>' for n,w,r in cols)+'</tr></thead><tbody>'
    for i,row in enumerate(rows):
        bg='background: #EEF1F7; ' if i==sel else ''
        h+='<tr>'
        for j,(c,col) in enumerate(zip(row,cols)):
            st=(bg+(R if col[2] else '')).strip('; '); st=f' style="{st}"' if st else ''
            if j==0:
                inner=f'<button type="button" class="open"{" aria-expanded=\"true\"" if i==sel else ""}>{c}</button>'
                h+=f'<th scope="row"{st}>{inner}</th>'
            else: h+=f'<td{st}>{c}</td>'
        h+='</tr>'
    h+='</tbody>'
    if foot: h+='<tfoot><tr>'+''.join((f'<th scope="row">{c}</th>' if j==0 else f'<td style="{R if cols[j][2] else ""}">{c or "<br>"}</td>') for j,c in enumerate(foot))+'</tr></tfoot>'
    return h+'</table>'
CARD='background: #fff; border: 1px solid #E6E3DD; border-radius: 16px; overflow: hidden'
def sec(label,inner,flex='999 1 560px'): return f'<section aria-label="{label}" style="flex: {flex}; min-width: 0; box-sizing: border-box; {CARD}">{inner}</section>'
def body(*k): return '<div style="display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start">'+''.join(k)+'</div>'
CSS='''.t tfoot td,.t tfoot th[scope="row"]{border-top:1px solid #E6E3DD;border-bottom:0;font-weight:700}
.open{border:0;background:none;padding:0;font-size:14px;font-weight:700;color:#1C2233;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.seg{display:flex;padding:4px;border-radius:999px;background:#F1EEE8}.seg a{padding:0 14px;height:32px;display:flex;align-items:center;border-radius:999px;font-size:13px;font-weight:600;color:#5F6980}.seg a[aria-current]{background:#fff;color:#1C2233;font-weight:700}
.p dl{margin:0}.p h3{margin:16px 0 4px;font-size:13px;font-weight:600;color:#5F6980}.ln{display:flex;align-items:center;gap:8px;min-height:36px;font-size:14px;font-weight:500;border-bottom:1px solid #EFECE6}.ln:last-child{border-bottom:0}.ln>:last-child{margin-left:auto}
'''
def page(name,place,w,h,title,header,inner):
    s=M[:head_end]; s=s.replace(' aria-current="page"','')
    for l in ('Today','Orders','People'):
        if l==place: s=re.sub(r'<a href="([^"]+)">((?:(?!</a>).)*'+l+'</a>)',r'<a href="\1" aria-current="page">\2',s,count=1,flags=re.S) if l!='Today' else s.replace('<a href="Main.dc.html">','<a href="Main.dc.html" aria-current="page">')
    s=s.replace('</style>\n</helmet>',CSS+'</style>\n</helmet>').replace('<title>Console · Today</title>',f'<title>Console · {title}</title>')
    s+='<main style="flex: 999 1 760px; min-width: 0; box-sizing: border-box; padding: 20px 24px 24px; display: flex; flex-direction: column; gap: 16px">'+header+inner+'</main>'+M[main_end:]
    s=s.replace('"width":1440,"height":860',f'"width":{w},"height":{h}').replace('min-height: 860px',f'min-height: {h}px')
    open(P+name+'.dc.html','w').write(s)
QUIET='<button type="button" class="chip" style="height: 40px; padding: 0 18px; font-size: 14px; font-weight: 700">Print list</button>'
def hdr(t,extra='',btn=QUIET):
    h=HEADER.replace('>Today</h1>',f'>{t}</h1>'+extra).replace('flex: 0 1 280px','flex: 0 1 180px' if extra else 'flex: 0 1 280px')
    return re.sub(r'<button type="button" style="height: 40px; padding: 0 18px;.*?</button>',btn,h,flags=re.S)
CLOSE='<button type="button" aria-label="Close" style="width: 36px; height: 36px; flex: none; margin-left: auto; border: 0; border-radius: 999px; background: #F1EEE8; color: #1C2233; display: flex; align-items: center; justify-content: center; cursor: pointer"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'
ln=lambda *k:'<div class="ln">'+''.join(f'<span>{x}</span>' for x in k)+'</div>'
soft=lambda t:f'<span style="font-size: 13px; color: #5F6980">{t}</span>'
def facts(*k): return '<div style="display: grid; grid-template-columns: repeat(3, auto); justify-content: space-between; gap: 12px; margin-top: 16px; padding: 12px; border-radius: 12px; background: #F7F5F2">'+''.join(f'<div><div style="font-size: 12px; font-weight: 600; color: #5F6980">{a}</div>{m(b," style=\"font-size: 16px; font-weight: 600"+(f"; color: {c}" if c else "")+"\"")}</div>' for a,b,c in k)+'</div>'
def panel(label,inner,w): return f'<section aria-label="{label}" class="p" style="flex: 1 0 {w}px; max-width: 100%; box-sizing: border-box; {CARD}; padding: 16px">{inner}</section>'

# ---- Today, 1280: the same page, narrower
open(P+'Today1280.dc.html','w').write(M.replace('"width":1440','"width":1280'))

# ---- Orders
DOT={'Checking':'#F5B26B','Buying':'#9DB7E0','Packing':'#3F6FB5','On the road':'#3FB98A','Delivered':'#0F6B43','Billed':'#5F6980'}
st=lambda s:f'<span style="display: inline-flex; align-items: center; gap: 8px"><span aria-hidden="true" style="width: 8px; height: 8px; border-radius: 999px; background: {DOT[s]}"></span>{s}</span>'
O=[('#0562','Mukono Roofing','Checking','40 min of 2 h','Denis',425000,340000,0),('#0554','Lubowa Builders','Buying','8 h 40 of 1 day','Denis',450000,360000,0),
('#0552','Mukono Roofing','Packing','1 h 35 of 2 h','Musa',1287500,1030000,0),('#0553','Ggaba Stores','Packing','1 h 10 of 2 h','Musa',775000,620000,0),('#0560','Mukono Roofing','Packing','45 min of 2 h','Musa',510000,408000,210000),
('#0555','Kyaligonza &amp; Sons','On the road','2 h 30 of 4 h','Ssali',1380000,1140000,0),
('#0550','Kato Construction','Delivered','at 16:30','Hassan',1710000,1368000,0),('#0551','Nansana Hardware','Delivered','at 11:30','Ssali',1240000,992000,0),('#0549','Kyaligonza &amp; Sons','Delivered','at 10:40','Ssali',1425000,1140000,0),('#0557','Lubowa Builders','Delivered','at 08:50','Hassan',318000,254400,0),
('#0548','Kato Construction','Billed','at 17:00','By itself',430000,344000,0),('#0546','Mukono Roofing','Billed','at 08:30','By itself',400000,320000,0)]
T=sum(o[5] for o in O);K=T-sum(o[6] for o in O)
assert T==10350500 and K==2034100 and sum(o[5] for o in O[:6])==4827500 and sum(o[5] for o in O[6:10])==4693000
pct=lambda o:f'{(o[5]-o[6])/o[5]*100:.1f}%'
OS=strip([('Open now','6',f'{m("4,827,500")} · was 8 this morning',ON),('Late','0','was 1 this morning',MINT),('Delivered today','4',m('4,693,000'),ON),('Kept on today’s orders','19.7%',f'{m("2,034,100")} after the goods',ON)],'How orders stand')
OC=chips('Today’s orders',[('All',12),('Checking',1),('Buying',1),('Packing',3),('On the road',1),('Delivered',4),('Billed',2)])
full=table([('Order',9,0),('Customer',19,0),('Stage',13,0),('In this stage',14,0),('With',11,0),('UGX',13,1),('Kept',9,1),('Paid',12,1)],[(m(o[0]),o[1],st(o[2]),re.sub(r'(\d\d:\d\d)',m(r'\1'),o[3]),o[4],m(f(o[5])),m(pct(o)),m(f(o[7])) if o[7] else '—') for o in O],['12 orders','','','','',m(f(T)),m('19.7%'),m('210,000')])
page('Orders1440','Orders',1440,860,'Orders',hdr('Orders'),OS+body(sec('Today’s orders',OC+full)))
OCN=OC.replace('gap: 8px; padding: 12px','gap: 6px; padding: 12px 10px').replace('class="chip"','class="chip" style="padding: 0 9px"').replace('margin: 0 8px 0 4px; font-size: 16px','position: absolute; width: 1px; height: 1px; overflow: hidden; margin: 0; font-size: 16px')
nar=table([('Order',13,0),('Customer',31,0),('Stage',21,0),('UGX',21,1),('Kept',14,1)],[(m(o[0]),o[1],st(o[2]),m(f(o[5])),m(pct(o))) for o in O],['12 orders','','',m(f(T)),m('19.7%')],sel=2)
op=panel('Order #0552','<div style="display: flex; align-items: center; gap: 12px"><div><h2 style="margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -.01em">Mukono Roofing</h2><div style="font-size: 13px; font-weight: 600; color: #5F6980">'+m('#0552')+' · Faith’s · on credit, 30 days</div></div>'+CLOSE+'</div>'
 +facts(('Total','1,287,500',''),('Kept','257,500',''),('Paid','0',''))
 +'<h3>Items</h3>'+ln('Iron sheet G28',soft(m('20 × 47,500')),m('950,000'))+ln('Ridge cap 3 m',soft(m('10 × 33,750')),m('337,500'))
 +'<h3>Bought from</h3>'+ln('Namanve Sheets',m('1,030,000'))
 +'<h3>So far</h3>'+ln('Taken',soft('Faith'),m('07:30'))+ln('Price set',soft('Ruth'),m('09:46'))+ln('Credit given',soft('Ruth'),m('13:10'))+ln('Packing since',soft('Musa'),m('17:30'))
 +'<p style="margin: 16px 0 0; font-size: 13px; font-weight: 500; color: #5F6980">The Store app moves it on.</p>',340)
page('Orders1280','Orders',1280,900,'Orders, one open',hdr('Orders'),OS+body(sec('Today’s orders',OCN+nar,'999 1 520px'),op))

# ---- Customers
C=[('Kato Construction',16420000,20.1,1188000,4,'Today'),('Mukono Roofing',11250000,19.4,614000,12,'Today'),('Kyaligonza &amp; Sons',9380000,17.8,1450000,38,'Today'),('Nansana Hardware',7236250,21.0,0,0,'Fri 16 Oct'),('Ggaba Stores',6150000,18.9,1615000,16,'Fri 16 Oct'),('Lubowa Builders',4097500,16.2,329750,11,'Today')]
B=sum(c[1] for c in C);W=sum(c[3] for c in C);assert B==23510000+16113750+14910000 and W==5196750
kp=sum(c[1]*c[2] for c in C)/B
CS=strip([('Bought in October',f(B),'by 6 customers',ON),('Owed to us',f(W),f'was {m("6,679,000")} this morning',MINT),('Late','1,450,000','1 customer · 38 days, limit 21',AMB),('Gone quiet','8','of 38 customers',ON)],'How customers stand')
CC=chips('Customers',[('Bought in October',6),('Owe',5),('Late',1),('Gone quiet',8),('All',38)])
old=lambda c:'—' if not c[4] else (f'<span style="color: #8E2A22; font-weight: 700">{c[4]} days</span>' if c[4]>21 else f'{c[4]} days')
ow=lambda c:m(f(c[3])) if c[3] else '—'
wide=table([('Customer',27,0),('Bought',18,1),('Kept',12,1),('Owes',16,1),('Oldest bill',14,1),('Last order',13,1)],[(c[0],m(f(c[1])),m(f'{c[2]:.1f}%'),ow(c),old(c),c[5].replace('Fri 16 Oct','Fri')) for c in C],['6 customers',m(f(B)),m(f'{kp:.1f}%'),m(f(W)),'',''],sel=2,sort='Bought')
slim=table([('Customer',34,0),('Bought',25,1),('Owes',22,1),('Oldest bill',19,1)],[(c[0],m(f(c[1])),ow(c),old(c)) for c in C],['6 customers',m(f(B)),m(f(W)),''],sel=2,sort='Bought')
cp=lambda w:panel('Kyaligonza and Sons','<div style="display: flex; align-items: center; gap: 12px"><span aria-hidden="true" style="width: 44px; height: 44px; flex: none; border-radius: 999px; background: #F6E4F1; color: #7A3268; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700">KS</span><div><h2 style="margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -.01em">Kyaligonza &amp; Sons</h2><div style="font-size: 13px; font-weight: 600; color: #5F6980">Grace sells here · every 14 days</div></div>'+CLOSE+'</div>'
 +facts(('Owes','1,450,000','#8E2A22'),('Bought','9,380,000',''),('Kept','17.8%',''))
 +'<h3>Not paid</h3>'+ln('Wed 9 Sep','<span style="font-size: 13px; font-weight: 700; color: #8E2A22">17 days late</span>',m('1,450,000'))
 +'<h3>Orders now</h3>'+ln(m('#0555'),soft('On the road'),m('1,380,000'))+ln(m('#0549'),soft('Delivered, not billed yet'),m('1,425,000'))
 +'<h3>Paid</h3>'+ln('Today',soft('Mobile'),m('860,000'))+ln('Mon 21 Sep',soft('Cash'),m('400,000'))
 +'<h3>What they bought in October</h3>'+ln('Iron sheet G28',m('6,120,000'))+ln('Cement 50 kg',m('2,040,000'))+ln('Y12 rebar',m('1,220,000'))
 +'<div style="display: flex; align-items: center; gap: 12px; margin-top: 16px"><button type="button" style="height: 40px; padding: 0 18px; flex: none; border: 0; border-radius: 999px; background: #16203C; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer">Print statement</button><span style="font-size: 13px; font-weight: 500; color: #5F6980">Accounts takes payments.</span></div>',w)
SEG='<nav class="seg" aria-label="People"><a href="#" aria-current="page">Customers</a><a href="#">Agents</a><a href="#">Staff</a><a href="#">Messages</a></nav>'
page('Customers1440','People',1440,900,'Customers, one open',hdr('People',SEG),CS+body(sec('Customers',CC+wide,'999 1 560px'),cp(384)))
page('Customers1280','People',1280,920,'Customers, one open',hdr('People',SEG),CS+body(sec('Customers',CC+slim,'999 1 500px'),cp(360)))

# ---- The four states of a table
def state(t,inner): return f'<div style="flex: 1 1 300px; min-width: 0"><h2 style="margin: 0 0 8px; font-size: 14px; font-weight: 700">{t}</h2><section aria-label="{t}" style="{CARD}; min-height: 280px; box-sizing: border-box">{inner}</section></div>'
def msg(a,b,btn=''): return f'<div style="display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding: 24px"><div style="font-size: 16px; font-weight: 700">{a}</div><div style="font-size: 14px; font-weight: 500; color: #5F6980">{b}</div>{btn}</div>'
BTN=lambda t:f'<button type="button" style="margin-top: 8px; height: 40px; padding: 0 18px; border: 0; border-radius: 999px; background: #16203C; color: #fff; font-size: 14px; font-weight: 700">{t}</button>'
bars=''.join(f'<div style="display: flex; gap: 16px; align-items: center; height: 40px; padding: 0 16px; border-bottom: 1px solid #EFECE6">'+''.join(f'<span style="height: 12px; width: {w}%; border-radius: 8px; background: #EDEAE4"></span>' for w in ws)+'</div>' for ws in [(16,40,24),(16,32,20),(16,44,24),(16,36,16),(16,40,20),(16,28,24)])
small=table([('Order',24,0),('Customer',46,0),('UGX',30,1)],[(m(o[0]),o[1],m(f(o[5]))) for o in O[:5]])
note='<div role="status" style="display: flex; align-items: center; gap: 8px; padding: 10px 16px; background: #FDEEE1; color: #7A4A02; font-size: 13px; font-weight: 600">No signal · figures from '+m('18:50')+'</div>'
s=M[:M.index('<div style="display: flex; flex-wrap: wrap; min-height')].replace('</style>\n</helmet>',CSS+'</style>\n</helmet>').replace('Console · Today','Console · a table’s four states')
s+='<div style="min-height: 380px; box-sizing: border-box; padding: 24px; font-family: Figtree, system-ui, sans-serif; color: #1C2233; background: #F7F5F2; display: flex; flex-wrap: wrap; gap: 16px">'+state('Loading',f'<div role="status" aria-label="Loading">{bars}</div>')+state('Empty',msg('Nothing late','A bill shows here when it passes its days.'))+state('No signal',note+small)+state('It failed',msg('Orders did not load','Nothing was changed. The shop’s books are safe.',BTN('Try again')))+'</div>'
s+=M[M.index('\n</x-dc>'):].replace('"width":1440,"height":860','"width":1440,"height":380')
open(P+'States.dc.html','w').write(s)
B_=[('Main',0,0,1440,860,'Today · 1440'),('Orders1440',1520,0,1440,860,'Orders · 1440'),('Customers1440',3040,0,1440,900,'Customers, one open · 1440'),('Today1280',0,1020,1280,860,'Today · 1280'),('Orders1280',1520,1020,1280,900,'Orders, one open · 1280'),('Customers1280',3040,1020,1280,920,'Customers, one open · 1280'),('States',0,2080,1440,380,'A table’s four states')]
j=json.load(open(P+'canvas.json'));j['boards']={n+'.dc.html':dict(x=x,y=y,w=w,h=h,title=t,**({} if n=='States' else {'expand':'fill'})) for n,x,y,w,h,t in B_};j['order']=list(j['boards']);json.dump(j,open(P+'canvas.json','w'),ensure_ascii=False)
