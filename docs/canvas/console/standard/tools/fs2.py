"""Statements, third version: formal statements on full-width pages, with the workings drawn under them."""
from stock2 import *
import fs
MN=['N','D','J','F','M','A','M','J','J','A','S','O']
S_=[71000,88000,62000,69000,78000,74000,83000,86000,90000,97000,99000,61564];GM=[17.6,17.9,17.2,17.5,17.8,18.0,18.2,18.3,18.5,18.7,18.8]
CO=[round(s*(100-g_)/100) for s,g_ in zip(S_,GM)]+[49806]
BA={'Wages and salaries':[8300]*4+[8700]*4+[9100]*3+[4990],'Transport and fuel':[1500,1800,1350,1450,1600,1550,1700,1750,1800,1900,1950,1420],'Rent':[1100]*2+[1200]*9+[658],'Depreciation':[690]*6+[700]*5+[412],'Electricity, water, airtime':[480,520,470,480,500,500,520,530,540,560,570,342],'Sales commission':[90,110,80,90,110,110,130,140,150,170,180,124],'Stock written off':[0,140,0,60,0,0,90,0,0,110,0,102],'Other expenses':[210,260,190,200,220,210,230,240,240,250,240,197],'Finance costs':[175,170,163,156,149,141,134,126,118,110,102,94]}
GP=[a-b for a,b in zip(S_,CO)];EX=[k for k in BA if k!='Finance costs'];TE=[sum(BA[k][i] for k in EX) for i in range(12)];TE[-1]=8244
OP=[a-b for a,b in zip(GP,TE)];NP=[a-b for a,b in zip(OP,BA['Finance costs'])];assert NP[-1]==3420
def spark(v,neg=False,dark=False):
    mx=max(max(v),1);mn=min(min(v),0);H_=24;sc=(H_-2)/(mx-mn);z=H_-1-(-mn)*sc
    c1,c2=(('rgba(255,255,255,.35)','#7BE3BC') if dark else ('#C9CFDC',NAVY))
    return f'<svg aria-hidden="true" viewBox="0 0 142 {H_}" width="142" height="{H_}" style="display: block; margin-left: auto">'+''.join(f'<rect x="{i*12}" y="{(z-x*sc) if x>=0 else z:.1f}" width="8" height="{max(abs(x)*sc,1):.1f}" rx="1.500" fill="{c2 if i==11 else ("#E3B4AC" if x<0 and not dark else c1)}"/>' for i,x in enumerate(v))+'</svg>'
CSS2=CSS+'<style>.fr{display:grid;column-gap:16px;align-items:center;padding:0 16px;width:100%;box-sizing:border-box;border:0;background:none;font-family:inherit;color:inherit;font-size:13px;text-align:left}.fr>span{white-space:nowrap}button.fr{cursor:pointer}button.fr:hover{background:#FCFBF9}button.fr[aria-pressed=true]{background:#EEF1F7}button.fr:focus-visible{outline:2px solid #1A5A8A;outline-offset:-2px}</style>'
def pct(a,b): return '—' if not b or a==b else f'{(a-b)/abs(b)*100:+.1f}%'.replace('-','−')
PICK=set()
def tick(on=0): return f'<span role="checkbox" aria-checked="{"true" if on else "false"}" aria-label="Pick" style="width: 16px; height: 16px; box-sizing: border-box; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #fff; background: {NAVY if on else "#fff"}; border: 1px solid {NAVY if on else "#8A92A3"}">{ic("check",12) if on else ""}</span>'
def tools(ph,rng,srt,found='',q='',W=1440):
    b=lambda i,x,d=1,cls='b':f'<button type="button" class="{cls}">{ic(i)}{x}{ic("down") if d else ""}</button>'
    sep='<span style="width: 1px; height: 20px; background: #E6E3DD"></span>'
    return f'<div style="display: flex; align-items: center; gap: 8px; padding: 0 16px 12px"><label style="display: flex; align-items: center; gap: 8px; flex: 1; min-width: 0; height: 36px; box-sizing: border-box; padding: 0 12px; border-radius: 9px; box-shadow: inset 0 0 0 {"2px #1A5A8A" if q else "1px #E6E3DD"}">{ic("search",16,SOFT)}<input aria-label="{ph}" placeholder="{ph}" value="{q}" style="flex: 1; min-width: 0; border: 0; outline: 0; background: none; font-size: 13px; font-weight: {600 if q else 500}">{t_(found) if found else ""}{f"<span style=\"color: {SOFT}; display: flex\">{ic("x")}</span>" if q else ""}</label>{b("calendar",rng) if rng else ""}{b("updown",srt)}'+(b('gear','Filter',0) if W==1440 else f'<button type="button" class="b" aria-label="Filter" title="Filter" style="width: 36px; padding: 0; justify-content: center">{ic("gear")}</button>')+(b('book','Columns',0) if W==1440 else f'<button type="button" class="b" aria-label="Columns" title="Columns" style="width: 36px; padding: 0; justify-content: center">{ic("book")}</button>')+f'{sep}<button type="button" class="b"{"" if W==1440 else " aria-label=\"Print\" style=\"width: 36px; padding: 0; justify-content: center\""}>{ic("print")}{"Print" if W==1440 else ""}</button><button type="button" class="b" aria-label="Export to Excel" title="Export to Excel" style="width: 36px; padding: 0; justify-content: center">{ic("out")}</button></div>'
def table(cols,rows,h=36,pick=None,srt=None):
    if pick is not None:
        cols=[('#','16px','l')]+list(cols);n=-1;out=[]
        for r in rows:
            if r[0]=='l': n+=1
            out.append((r[0],[tick(n in pick) if r[0]=='l' and not re.search(r'>\s*\d+ more',str(r[1][0])) else '']+list(r[1]),*r[2:]))
        rows=out
    """cols (label,width css,align). rows (kind,cells,selected) kind h band head, l line, t subtotal band, T final navy"""
    gt='grid-template-columns: '+' '.join(c[1] for c in cols)
    o=f'<div class="fr" style="{gt}; min-height: 40px; box-shadow: inset 0 -1px 0 {INK}">'+''.join(f'<span style="{R if a=="r" else ""}">{(tick() if l=="#" else (t_(l,12,INK,700)+f"<span style=\"display: inline-flex; vertical-align: -2px; margin-left: 4px\">{ic('down',12)}</span>" if l==srt else t_(l,12,SOFT,600)))}</span>' for l,_,a in cols)+'</div>'
    last=''
    for k,c,*s in rows:
        st={'h':f'background: #FBFAF7; min-height: 32px','l':f'min-height: {h}px'+('; box-shadow: inset 0 1px 0 #EFECE6' if last=='l' else ''),'t':f'background: #F1EEE8; min-height: 40px','T':f'background: {NAVY}; color: #fff; min-height: 48px'}[k]
        tg='button type="button"' if k=='l' else 'div';pr=f' aria-pressed="{"true" if s and s[0] else "false"}"' if k=='l' else ''
        o+=f'<{tg} class="fr"{pr} style="{gt}; {st}">'+''.join(f'<span style="{(R if a=="r" else "")}{("; padding-left: 16px" if i==(1 if pick is not None else 0) and k=="l" else "")}" class="{"cut" if i==(1 if pick is not None else 0) else ""}">{x}</span>' for i,(x,(_,_w,a)) in enumerate(zip(c,cols)))+f'</{tg.split()[0]}>';last=k
    return o
def top(name,sub,right=''): return f'<div style="display: flex; align-items: flex-end; padding: 16px 16px 8px"><div><h2 style="font-size: 20px; font-weight: 700; letter-spacing: -.01em">{name}</h2><span style="display: block; margin-top: 4px">{t_(sub,13)}</span></div><span style="margin-left: auto; display: flex; align-items: center; gap: 16px">{right}{t_("Uganda shillings")}</span></div>'
def box(t,sub,body,right='',foot=''): return block(t,f'<div style="display: flex; align-items: flex-start; padding: 16px 16px 8px"><div><h2 style="font-size: 14px; font-weight: 700">{t}</h2><span style="display: block; margin-top: 4px">{t_(sub)}</span></div><span style="margin-left: auto">{right}</span></div>{body}{foot}','display: flex; flex-direction: column')
def fall(steps,W_,h=150,unit=1e6):
    """steps: (label, value, kind) kind s start/end, d delta. A bridge from one total to another."""
    n=len(steps);bw=min(56,(W_/n)*.62);gp=(W_-n*bw)/(n-1);run=0;P_=[]
    for l,v,k in steps:
        if k=='s': P_.append((l,0,v,v,k));run=v
        else: P_.append((l,run,run+v,v,k));run+=v
    hi=max(max(a,b) for _,a,b,_,_ in P_);lo=min(min(a,b) for _,a,b,_,_ in P_);lo=min(lo,0) if lo<0 else (lo if all(k=='d' or True for *_,k in P_) else 0);lo=0 if lo>=0 else lo
    sc=h/(hi-lo);y=lambda v:24+(hi-v)*sc;o=''
    for i,(l,a,b,v,k) in enumerate(P_):
        x=i*(bw+gp);t=min(y(a),y(b));hh=max(abs(y(a)-y(b)),2);c=NAVY if k=='s' else ('#2E8B63' if v>0 else '#C9776C')
        if i<n-1: o+=f'<path d="M{x+bw:.1f} {y(b):.1f}H{x+bw+gp:.1f}" stroke="#9AA3B5" stroke-dasharray="3 3"/>'
        tx=(f'{v/unit:.1f}M' if k=='s' else f'{(1 if v>0 else -1)*int(abs(v)/1e5+.5)/10:+.1f}M'.replace('-','−')) if abs(v)>=1e5 or k=='s' else f'{v/1000:+.0f}K'.replace('-','−')
        o+=f'<rect x="{x:.1f}" y="{t:.1f}" width="{bw:.1f}" height="{hh:.1f}" rx="3" fill="{c}"/><text x="{x+bw/2:.1f}" y="{t-8:.1f}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="600" fill="{INK}">{tx}</text>'
        for j,w in enumerate(l.split('|')): o+=f'<text x="{x+bw/2:.1f}" y="{h+44+j*16}" text-anchor="middle" fill="{SOFT}">{w}</text>'
    return f'<div style="padding: 8px 16px 16px; margin-top: auto"><svg role="img" aria-label="Bridge: {", ".join(l.replace("|"," ") for l,_,_ in steps)}" viewBox="0 0 {W_} {h+64}" style="display: block; width: 100%" font-family="Figtree, sans-serif" font-size="12" font-weight="500">{o}</svg></div>'
def sh(on,fo,st,extra=''):
    a,b=fs.shead(on,fo,st,extra);return a,b
L3=lambda W,*b:f'<div style="display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr); gap: 16px">{"".join(b)}</div>'
def pl3(W):
    hd,pi=sh('Profit and loss',focal('Net profit','3,420,000',nchip('+14.8%')+o_('on September')),[('Gross margin','19.1%',dict(sub='was 18.8%')),('Operating margin','5.7%',dict(sub='was 5.4%')),('Net margin','5.6%',dict(sub='was 5.2%')),('In profit since','<span class="uw">13 October</span>',dict(sub='at 43,657,000 sold'))],fs.SW(0))
    sm=W==1280
    cols=[('','minmax(0, 1fr)','l'),('October','104px','r'),('Of sales','64px','r'),('September','104px','r'),('Change','96px','r'),('%','64px','r'),('12 months','150px','r')]
    def ln(n,a,b,v,k='l',s=0,good=1):
        c=a-b;up=c*good>0;bo=k!='l';dk=k=='T';base='#fff' if dk else INK;so='#C9D1E4' if dk else SOFT
        big_=abs(c)>=.25*abs(b or 1) and abs(c)>50000
        pc=pct(a,b) if b else ('new' if a else '—')
        return (k,[f'<span style="font-weight: {700 if bo else 500}">{n}</span>',M(a,base,600,16 if dk else 13),M(f'{a/61563750*100:.1f}%',so,500),M(b,so,500) if b else t_('—',13,so),M(par(c),so,500),M(pc,(MINT if dk else (GOOD if up else BAD)) if (bo or big_) and c else so,600 if (bo or big_) and c else 500),spark(v,dark=dk)],s)
    R_=[ln('Revenue',61563750,56900000,S_),ln('Cost of sales',49805750,46200000,CO,good=0),ln('Gross profit',11758000,10700000,GP,'t'),('h',['<span style="font-weight: 700">Operating expenses</span>']+['']*6)]
    R_+=[ln(n,a,b,BA[n],s=(n=='Transport and fuel'),good=-1) for n,_,a,b in fs.OX]
    R_+=[ln('Total operating expenses',8244250,7618000,TE,'t',good=-1),ln('Operating profit',3513750,3082000,OP,'t'),ln('Finance costs',93750,102000,BA['Finance costs'],good=-1),ln('Profit for the period',3420000,2980000,NP,'T')]
    t=block('Profit or loss',top('Statement of profit or loss','For the period 1 to 17 October 2026, with 1 to 17 September 2026')+table(cols,R_))
    br=box('What moved profit','from September to October',fall([('Sept',2980000,'s'),('Gross|profit',1058000,'d'),('Transport',-380000,'d'),('Other|costs',-246250,'d'),('Interest',8250,'d'),('Oct',3420000,'s')],520 if W==1440 else 440))
    K=[('Iron sheets',18787500,3757500),('Cement',11475000,2160000),('Steel',9240000,1672000),('Plumbing',4060000,812000),('Timber',1755000,351000),('Other goods',16246250,3005500)]
    assert sum(k[1] for k in K)==61563750 and sum(k[2] for k in K)==11758000
    gd=box('Which goods earn it','gross profit',tbl([('Goods',42,'l'),('Margin',24,'r'),('Profit',34,'r')],[[x_(n),M(f'{p/s*100:.1f}%',SOFT,500),M(p)] for n,s,p in K]+[('tot',[x_('Total',INK,700),M('19.1%'),M(11758000)])],'s'))
    nt=box('Transport and fuel','26 records',tbl([('What',40,'l'),('October',30,'r'),('Sept',30,'r')],[[x_(a),M(b),Q(c) if c else DASH] for a,b,c in (('Truck fuel',640000,600000),('Motorcycle fuel',310000,290000),('Hired truck',300000,0),('Truck service',170000,150000))]+[('tot',[x_('Total',INK,700),M(1420000),M(1040000,SOFT)])],'s'),bt('Open'))
    P('St','Money','Statements: profit and loss',W,860,CSS2+hd,pi+t+L3(W,br,gd,nt))
def bs3(W):
    hd,pi=sh('Balance sheet',focal('Net assets','54,541,750',nchip('+6.7%')+o_('since 30 September')),[('Current ratio','2.3×',dict(sub='1.5× or more')),('Quick ratio','0.99×',dict(sub='1.0× or more',c=AMB)),('Debt to equity','0.32×',dict(sub='1.0× or less')),('Owed to us, late','1,450,000',dict(sub='1 of 5 customers',c=ROSE))])
    cols=[('','minmax(0, 1fr)','l'),('17 October','96px','r'),('30 Sept','96px','r'),('Change','88px','r')]
    def ln(n,a,b,k='l',s=0):
        bo=k!='l';dk=k=='T';so='#C9D1E4' if dk else SOFT
        return (k,[f'<span style="font-weight: {700 if bo else 500}">{n}</span>',M(a,'#fff' if dk else INK,600,14 if dk else 13),M(b,so,500) if b else t_('—',13,so),M(par(a-b),so,500)],s)
    hh=lambda n:('h',[f'<span style="font-weight: 700">{n}</span>','','',''])
    A=[hh('Current assets'),ln('Inventories',23222000,21221750),ln('Trade receivables',5196750,3773000,s=1),ln('Cash and bank',12249000,6969000),ln('Total current assets',40667750,31963750,'t'),hh('Non-current assets'),ln('Vehicles',27600000,27962500),ln('Equipment and fittings',3800000,2599500),ln('Total non-current assets',31400000,30562000,'t')]
    assert 27600000==24500000+3100000 and 27962500+2599500==30562000
    B=[hh('Current liabilities'),ln('Trade payables',3788000,3300000),ln('Goods held for suppliers',380000,380000),ln('Accrued wages and rent',5648000,14000),ln('Customer deposits',210000,210000),ln('Bank loan',7500000,7500000),ln('Total liabilities',17526000,11404000,'t'),hh('Equity'),ln('Capital and earlier profits',51121750,51121750),ln('Profit for the period',3420000,0),ln('Total equity',54541750,51121750,'t')]
    a_=f'<div style="display: flex; flex-direction: column; min-width: 0"><div style="flex: 1">{table(cols,A)}</div>{table(cols,[ln("Total assets",72067750,62525750,"T")]).split("</div>",1)[1]}</div>'
    b_=f'<div style="display: flex; flex-direction: column; min-width: 0; box-shadow: inset 1px 0 0 #E6E3DD"><div style="flex: 1">{table(cols,B)}</div>{table(cols,[ln("Total liabilities and equity",72067750,62525750,"T")]).split("</div>",1)[1]}</div>'
    t=block('Financial position',top('Statement of financial position','As at 17 October 2026, with 30 September 2026',f'<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 600; color: {GOOD}">{ic("check")}Both sides agree</span>')+f'<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr))">{a_}{b_}</div>')
    c=months('Net assets each month',[('May',39.6),('Jun',42.3),('Jul',45.0),('Aug',47.9),('Sep',51.1),('17 Oct',54.5)],'Net assets at each month end, rising from 39.6 to 54.5 million',t_('month end'),h=136,w=520 if W==1440 else 440)
    r=box('Trade receivables','who owes us',tbl([('Customer',44,'l'),('Oldest',24,'r'),('Owes',32,'r')],[[x_(a),x_(b,BAD if b=='38 days' else SOFT,600 if b=='38 days' else 500),M(v)] for a,b,v in (('Kyaligonza &amp; Sons','38 days',1450000),('Ggaba Stores','16 days',1615000),('Mukono Roofing','12 days',614000),('Lubowa Builders','11 days',329750),('Kato Construction','4 days',1188000))]+[('tot',[x_('Total',INK,700),'',M(5196750)])],'s'),bt('Open'))
    d=box('When the debts fall due','17,526,000 owed',tbl([('When',56,'l'),('Amount',44,'r')],[[x_('By 24 October'),M(380000+658000+448000+2660000)],[x_('By 31 October'),M(680000+4990000)],[x_('To September 2027'),M(7500000)],[x_('When they buy'),M(210000)],('tot',[x_('Total',INK,700),M(17526000)])],'s'),bt('To pay'))
    assert 380000+658000+448000+2660000+680000+4990000+7500000+210000==17526000
    P('StB','Money','Statements: balance sheet',W,860,CSS2+hd,pi+t+L3(W,c,r,d))
def cf3(W):
    hd,pi=sh('Cash flow',focal('Cash and bank','12,249,000',nchip('+5,280,000')+o_('since 1 October')),[('Bank','8,000,000',dict(sub='Centenary')),('Mobile money','2,400,000',dict(sub='MTN MoMo')),('Drawer','1,849,000',dict(sub='counted 18:12')),('To pay by 31 October','15,155,500',dict(sub='2,906,500 short',c=ROSE))])
    w=box('Where the cash came from and went','1 to 17 October',fall([('1 Oct',6969000,'s'),('Profit',3420000,'d'),('Depreciation',412000,'d'),('Wages, rent|not paid yet',5634000,'d'),('Suppliers|not paid yet',488000,'d'),('More stock',-2000250,'d'),('Customers|owe more',-1423750,'d'),('Cutting|machine',-1250000,'d'),('17 Oct',12249000,'s')],1284 if W==1440 else 1124,h=150))
    cols=[('','minmax(0, 1fr)','l'),('October','112px','r'),('September','112px','r'),('Change','112px','r')]
    def ln(n,a,b,k='l',s=0):
        bo=k!='l';dk=k=='T';so='#C9D1E4' if dk else SOFT
        return (k,[f'<span style="font-weight: {700 if bo else 500}">{n}</span>',M(par(a),'#fff' if dk else INK,600,16 if dk else 13),M(par(b),so,500),M(par((a or 0)-(b or 0)),so,500)],s)
    hh=lambda n:('h',[f'<span style="font-weight: 700">{n}</span>','','',''])
    R_=[hh('Operating activities'),ln('Profit for the period',3420000,2980000),ln('Depreciation',412000,391000),ln('Increase in inventories',-2000250,-1240000),ln('Increase in trade receivables',-1423750,-610000),ln('Increase in trade payables',488000,220000),ln('Increase in accrued wages and rent',5634000,5420000,s=1),ln('Net cash from operating activities',6530000,7161000,'t'),hh('Investing and financing'),ln('Purchase of equipment',-1250000,0),ln('Loan repayments',0,0),ln('Net increase in cash',5280000,7161000,'t'),ln('Cash at the start',6969000,4108000),ln('Cash at the end',12249000,11269000,'T')]
    t=block('Cash flows',top('Statement of cash flows','For the period 1 to 17 October 2026, with 1 to 17 September 2026')+table(cols,R_))
    n=box('Accrued wages and rent','earned, not paid yet',tbl([('What',42,'l'),('Due',26,'r'),('Amount',32,'r')],[[x_('Wages, 17 days'),x_('31 October',SOFT),M(4990000)],[x_('Rent, 17 days'),x_('20 October',SOFT),M(658000)],('tot',[x_('Total',INK,700),'',M(5648000)])],'s'),bt('To pay'))
    m_=months('Cash at each month end',[('May',5.2),('Jun',5.9),('Jul',6.1),('Aug',4.1),('Sep',7.0),('17 Oct',12.2)],'Cash at each month end, from 5.2 million in May to 12.2 on 17 October',h=150,w=336)
    P('StC','Money','Statements: cash flow',W,860,CSS2+hd,pi+w+g('minmax(0, 1fr) 368px',t,col(n,m_)))
def ra3(W):
    hd,pi=sh('Ratios',focal('On target','11<span class="uw" style="margin-left: 8px; font-size: 20px; letter-spacing: -.01em">of 13</span>',o_('2 to lift')),[('Gross margin','19.1%',dict(c=AMB,sub='554,750 more profit')),('Quick ratio','0.99×',dict(c=AMB,sub='80,250 more cash')),('Return on equity','135%',dict(sub='a year')),('Interest cover','37.5×',dict(sub='3.0× or more'))])
    G=[('Profitability','Does the shop make money?',[('Gross margin','19.1%','18.8%','20%',0,GP),('Net margin','5.6%','5.2%','above 0',1,NP),('Return on assets','102%','102%','above 0',1,None),('Return on equity','135%','125%','above 0',1,None)]),('Liquidity','Can it pay what it owes?',[('Current ratio','2.32×','2.80×','1.5×',1,None),('Quick ratio','0.99×','0.94×','1.0×',0,None),('Cash ratio','0.70×','0.61×','0.5×',1,None)]),('Efficiency','Does money move fast?',[('Stock turnover','46×','47×','4×',1,None),('Days of stock','8 days','8 days','up to 90',1,None),('Days to get paid','1 day','1 day','up to 30',1,None)]),('Borrowing','Is the debt safe?',[('Debt to equity','0.32×','0.22×','up to 1.0×',1,None),('Debt to assets','24%','18%','up to 50%',1,None),('Interest cover','37.5×','30.2×','3.0×',1,None)])]
    def card(h,q,L):
        bad=sum(1-x[4] for x in L)
        r=''.join(f'<div class="fr" style="grid-template-columns: minmax(0, 1fr) 72px 72px 88px 72px; min-height: 48px; box-shadow: inset 0 1px 0 #EFECE6{"; background: #FEF8F2" if not k else ""}"><span style="font-weight: 600">{n}</span><span style="{R}">{M(a,INK if k else WARN,600,16)}</span><span style="{R}">{Q(b)}</span><span style="{R}">{x_(t,SOFT)}</span><span style="display: flex; justify-content: flex-end">{f"<span style=\"color: {GOOD}; display: flex\">{ic("check",18)}</span>" if k else chip("Low","warn")}</span></div>' for n,a,b,t,k,_ in L)
        return block(h,f'<div style="display: flex; align-items: center; padding: 16px"><div><h2 style="font-size: 16px; font-weight: 700">{h}</h2><span style="display: block; margin-top: 4px">{t_(q,13)}</span></div><span style="margin-left: auto">{chip("1 low","warn") if bad else chip("On target","good")}</span></div><div class="fr" style="grid-template-columns: minmax(0, 1fr) 72px 72px 88px 72px; min-height: 32px; background: #FBFAF7"><span>{t_("Ratio",12,SOFT,600)}</span>'+''.join(f'<span style="{R}">{t_(x,12,SOFT,600)}</span>' for x in ('October','Sept','Target'))+'<span></span></div>'+r)
    P('StR','Money','Statements: ratios',W,860,CSS2+hd,pi+f'<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start">{"".join(card(*x) for x in G)}</div>')
def mo3(W):
    hd,pi=sh('Profit and loss',focal('Net profit, 12 months',f(sum(NP)*1000),o_('November 2025 to 17 October 2026')),[('Revenue',f(sum(S_)*1000),dict(sub='12 months')),('Best month','<span class="uw">September</span>',dict(sub='4,570,000 profit')),('Worst month','<span class="uw">January</span>',dict(sub='1,779,000 loss',c=ROSE)),('Net margin','2.1%',dict(sub='5.6% now'))],fs.SW(1))
    w_=70 if W==1440 else 58;cols=[('','minmax(0, 1fr)','l')]+[(x,f'{w_}px','r') for x in ('Nov','Dec','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','1–17 Oct')]+[('Total','72px','r')]
    def ln(n,v,k='l'):
        bo=k!='l';dk=k=='T'
        return (k,[f'<span style="font-weight: {700 if bo else 500}">{n}</span>']+[m(par(x),12,(('#F5A79B' if x<0 else '#fff') if dk else (BAD if x<0 else (INK if bo or i==12 else SOFT))),600 if bo or i==12 else 500) for i,x in enumerate(v+[sum(v)])])
    R_=[ln('Revenue',S_),ln('Cost of sales',CO),ln('Gross profit',GP,'t'),('h',['<span style="font-weight: 700">Operating expenses</span>']+['']*13)]+[ln(k,BA[k]) for k in EX]+[ln('Total expenses',TE,'t'),ln('Operating profit',OP,'t'),ln('Finance costs',BA['Finance costs']),ln('Profit',NP,'T')]
    gw=8
    t=block('By month',top('Profit or loss by month','November 2025 to 17 October 2026').replace('Uganda shillings','Thousands of shillings')+table(cols,R_,32).replace('class="fr" ','class="fr" data-m="" '))
    mx,mn=max(NP),min(NP);H_=150;WW=1284 if W==1440 else 1124;sc=H_/(mx-mn);z=24+mx*sc;bw=56;gp=(WW-12*bw)/11;b=''
    for i,x in enumerate(NP):
        y=z-x*sc if x>=0 else z;X=i*(bw+gp);b+=f'<rect x="{X:.1f}" y="{y:.1f}" width="{bw}" height="{max(abs(x)*sc,2):.1f}" rx="3" fill="{"#C9776C" if x<0 else (NAVY if i==11 else "#C9CFDC")}"/><text x="{X+bw/2:.1f}" y="{(y-8) if x>=0 else (y+abs(x)*sc+16):.1f}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="600" fill="{BAD if x<0 else INK}">{x/1000:.1f}M</text><text x="{X+bw/2:.1f}" y="{H_+64}" text-anchor="middle" fill="{SOFT}">{("Nov","Dec","Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","1–17 Oct")[i]}</text>'.replace('-','−') if False else f'<rect x="{X:.1f}" y="{y:.1f}" width="{bw}" height="{max(abs(x)*sc,2):.1f}" rx="3" fill="{"#C9776C" if x<0 else (NAVY if i==11 else "#C9CFDC")}"/><text x="{X+bw/2:.1f}" y="{(y-8) if x>=0 else (y+abs(x)*sc+16):.1f}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="600" fill="{BAD if x<0 else INK}">{("−" if x<0 else "")+f"{abs(x)/1000:.{2 if abs(x)<50 else 1}f}"}M</text><text x="{X+bw/2:.1f}" y="{H_+64}" text-anchor="middle" fill="{SOFT}">{("Nov","Dec","Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","1–17 Oct")[i]}</text>'
    c=box('Profit each month','millions',f'<div style="padding: 0 16px 16px"><svg role="img" aria-label="Profit each month: losses in November, January and February, then rising to 4.6 million in September" viewBox="0 0 {WW} {H_+72}" style="display: block; width: 100%" font-family="Figtree, sans-serif" font-size="12" font-weight="500"><path d="M0 {z:.1f}H{WW}" stroke="#C9C4BA"/>{b}</svg></div>')
    P('StM','Money','Statements: 12 months',W,860,CSS2+'<style>.fr[data-m]{column-gap:8px}</style>'+hd,pi+c+t)
if __name__=='__main__':
    for W in (1440,1280):
        for p in (pl3,bs3,cf3,ra3,mo3): p(W)
