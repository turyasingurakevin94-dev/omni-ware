"""Money > Statements as professional financial statements. Figures tie: profit -> equity, cash flow -> cash, 30 September -> 17 October."""
from sums import *
par=lambda v,z='—':z if v is None or v==0 else (f'({f(-v)})' if v<0 else f(v))
CS='''<style>.fs{display:grid;align-items:center;padding:0 24px;min-height:32px;font-size:13px;width:100%;box-sizing:border-box;border:0;background:none;text-align:left;font-family:inherit;color:inherit}button.fs{cursor:pointer}button.fs:hover{background:#FCFBF9}button.fs:focus-visible{outline:2px solid #1A5A8A;outline-offset:-2px}button.fs[aria-pressed=true]{background:#EEF1F7}.fs>span{white-space:nowrap}.fs .n{text-align:right;padding:0 2px 0 0;height:32px;line-height:32px}.fs .sb{box-shadow:inset 0 1px 0 #1C2233}.fs .db{box-shadow:inset 0 1px 0 #1C2233,inset 0 -1px 0 #1C2233,inset 0 -3px 0 #fff,inset 0 -4px 0 #1C2233;height:36px}</style>'''
def sheet(name,sub,cols,rows,W,sel=None):
    """cols: (label, width). rows: (kind, text, note, [values]) kind: s section, l line, t subtotal, T final, g gap"""
    gt='minmax(0, 1fr) 48px '+' '.join(f'{w}px' for _,w in cols);G=f'grid-template-columns: {gt}; column-gap: 16px'
    o=f'<div style="padding: 24px 24px 16px"><div style="display: flex; align-items: flex-end"><div><span style="display: block; font-size: 13px; font-weight: 600; color: {SOFT}">Mukasa Hardware</span><h2 style="margin: 4px 0 0; font-size: 20px; font-weight: 700; letter-spacing: -.01em">{name}</h2><span style="display: block; margin-top: 4px; font-size: 13px; font-weight: 500; color: {SOFT}">{sub}</span></div><span style="margin-left: auto; font-size: 12px; font-weight: 500; color: {SOFT}">Uganda shillings</span></div></div>'
    o+=f'<div class="fs" style="{G}; min-height: 36px; box-shadow: inset 0 2px 0 {INK}, inset 0 -1px 0 {INK}"><span></span><span class="n" style="font-size: 12px; font-weight: 600; color: {SOFT}">Note</span>'+''.join(f'<span class="n" style="font-size: 12px; font-weight: {700 if i==0 else 600}; color: {INK if i==0 else SOFT}">{c}</span>' for i,(c,_) in enumerate(cols))+'</div>'
    for i,(k,t,n,v) in enumerate(rows):
        if k=='g': o+='<div style="height: 8px"></div>';continue
        if k=='s': o+=f'<div class="fs" style="{G}"><span style="font-weight: 700">{t}</span></div>';continue
        b=k in 'tT';cl={'l':'n','t':'n sb','T':'n db'}[k]
        cells=''
        for j,x in enumerate(v):
            num=j<2 or (len(cols)>=3 and j==2)
            tx=par(x) if isinstance(x,(int,type(None))) else x
            cells+=f'<span class="{cl if j<2 else "n"}"><span class="m" style="font-weight: {(600 if b else 500)}; color: {INK if j==0 or (b and j<2) else SOFT}">{tx}</span></span>'
        tag='button type="button"' if k=='l' and n else 'div'
        o+=f'<{tag} class="fs"{f" aria-pressed=\"{"true" if i==sel else "false"}\"" if tag!="div" else ""} style="{G}{"; min-height: 36px" if k=="T" else ""}"><span style="font-weight: {700 if b else 500}; padding-left: {0 if b else 16}px">{t}</span><span class="n" style="color: {SOFT}; font-size: 12px; font-weight: 500">{n or ""}</span>{cells}</{tag.split()[0]}>'
    return f'<section class="c" aria-label="{name}">{o}<div style="height: 24px"></div></section>'
ch=lambda a,b:[a,b,(a or 0)-(b or 0) or None,(f'{((a or 0)-(b or 0))/abs(b)*100:+.1f}%'.replace('-','−') if b and (a or 0)!=b and abs(((a or 0)-b)/b)<10 else ('new' if a and not b else '—'))]
def shead(on,fo,st,extra=''):
    V=('Profit and loss','Balance sheet','Cash flow','Ratios')
    per=nbt('1 to 17 October','calendar')+nbt('Against September','down')+nbt('Export','out')+f'<button type="button" class="b go">{ic("clip")}Bank papers</button>'
    return CS+title(first(MT,0),per)+f'<div class="hd" style="margin-top: 0"><div style="min-width: 232px; flex: none">{fo}</div><div style="flex: 1; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; align-items: last baseline">{"".join(stat(*a[:2],**dict(dict(s=20),**(a[2] if len(a)>2 else {}))) for a in st)}</div></div>',f'<div style="display: flex; align-items: center; gap: 8px">{"".join(f"<button type=\"button\" class=\"f\" aria-pressed=\"{"true" if v==on else "false"}\">{v}</button>" for v in V)}<span style="margin-left: auto; display: flex; gap: 8px">{extra}</span></div>'
SW=lambda m_:''.join(f'<button type="button" class="f" aria-pressed="{"true" if i==m_ else "false"}">{n}</button>' for i,n in enumerate(('Two periods','12 months')))
C4=lambda a,b,W:[(a,104),(b,104),('Change',96),('%',56)]
OX=[('Wages and salaries','2',4990000,4990000),('Transport and fuel','3',1420000,1040000),('Rent','4',658000,658000),('Depreciation','5',412000,391000),('Electricity, water, airtime','6',342000,318000),('Sales commission','7',123600,112000),('Stock written off','8',102000,0),('Other expenses','9',196650,109000)]
assert sum(x[2] for x in OX)==8244250 and sum(x[3] for x in OX)==7618000
def note(n,t,v,was,rows_,btn,foot=''):
    return block(t,f'<div style="display: flex; align-items: flex-start; padding: 24px 16px 12px"><div>{t_(f"Note {n}",12,SOFT,600)}<h2 style="margin-top: 4px; font-size: 14px; font-weight: 700">{t}</h2></div><span style="margin-left: auto">{btn}</span></div>'+tbl([('',44,'l'),('October',28,'r'),('September',28,'r')],[[x_(a),M(b),Q(c) if c else DASH] for a,b,c in rows_]+[('tot',[x_('Total',INK,700),M(v),M(was,SOFT)])],'s')+foot)
def pl(W):
    hd,pi=shead('Profit and loss',focal('Net profit','3,420,000',nchip('+14.8%')+o_('on September')),[('Gross margin','19.1%',dict(sub='was 18.8%')),('Operating margin','5.7%',dict(sub='was 5.4%')),('Net margin','5.6%',dict(sub='was 5.2%')),('Break-even','43,657,000',dict(sub='passed 13 October'))],SW(0))
    R=[('l','Revenue','1',ch(61563750,56900000)),('l','Cost of sales','',ch(49805750,46200000)),('t','Gross profit','',ch(11758000,10700000)),('g',0,0,0),('s','Operating expenses',0,0)]+[('l',n,k,ch(a,b or None)) for n,k,a,b in OX]+[('t','Total operating expenses','',ch(8244250,7618000)),('g',0,0,0),('t','Operating profit','',ch(3513750,3082000)),('l','Finance costs','10',ch(93750,102000)),('T','Profit for the period','',ch(3420000,2980000))]
    sh=sheet('Statement of profit or loss','For the period 1 to 17 October 2026, with 1 to 17 September 2026',C4('October','September',W),R,W,sel=6)
    nt=note(3,'Transport and fuel',1420000,1040000,[('Fuel, Isuzu truck',640000,600000),('Fuel, motorcycle',310000,290000),('Hired truck',300000,0),('Truck service',170000,150000)],bt('26 records'))
    P('St','Money','Statements: profit and loss',W,860,hd,pi+g('minmax(0, 1fr) 368px',sh,nt))
def bs(W):
    hd,pi=shead('Balance sheet',focal('Net assets','54,541,750',nchip('+6.7%')+o_('on 30 September')),[('Total assets','72,067,750'),('Total liabilities','17,526,000'),('Current ratio','2.3×'),('Debt to equity','0.32×')],'')
    A=dict(ppe=(31400000,30562000),inv=(23222000,21221750),rec=(5196750,3773000),cash=(12249000,6969000))
    ca=tuple(A['inv'][i]+A['rec'][i]+A['cash'][i] for i in (0,1));ta=tuple(ca[i]+A['ppe'][i] for i in (0,1))
    L=dict(tp=(3788000,3300000),con=(380000,380000),acc=(5648000,14000),dep=(210000,210000),loan=(7500000,7500000));tl=tuple(sum(v[i] for v in L.values()) for i in (0,1))
    eq=(54541750,51121750);assert ta[0]==72067750 and ta[0]-tl[0]==eq[0] and ta[1]-tl[1]==eq[1]
    R=[('s','Non-current assets',0,0),('l','Property, vehicles and equipment','11',ch(*A['ppe'])),('g',0,0,0),('s','Current assets',0,0),('l','Inventories','12',ch(*A['inv'])),('l','Trade receivables','13',ch(*A['rec'])),('l','Cash and bank','14',ch(*A['cash'])),('t','Total current assets','',ch(*ca)),('T','Total assets','',ch(*ta)),('g',0,0,0),('s','Equity',0,0),('l','Capital and earlier profits','15',ch(51121750,51121750)),('l','Profit for the period','',ch(3420000,None)),('t','Total equity','',ch(*eq)),('g',0,0,0),('s','Current liabilities',0,0),('l','Trade payables','16',ch(*L['tp'])),('l','Goods held for suppliers','17',ch(*L['con'])),('l','Accrued wages and rent','18',ch(*L['acc'])),('l','Customer deposits','19',ch(*L['dep'])),('l','Bank loan','20',ch(*L['loan'])),('t','Total liabilities','',ch(*tl)),('T','Total equity and liabilities','',ch(*ta))]
    sh=sheet('Statement of financial position','As at 17 October 2026, with 30 September 2026',C4('17 October','30 Sept',W),R,W,sel=5)
    age=[('Kyaligonza &amp; Sons','38 days, late',1450000),('Ggaba Stores','16 days',1615000),('Mukono Roofing','12 days',614000),('Lubowa Builders','11 days',329750),('Kato Construction','4 days',1188000)];assert sum(a[2] for a in age)==5196750
    nt=block('Trade receivables',f'<div style="display: flex; align-items: flex-start; padding: 24px 16px 12px"><div>{t_("Note 13",12,SOFT,600)}<h2 style="margin-top: 4px; font-size: 14px; font-weight: 700">Trade receivables</h2></div><span style="margin-left: auto">{bt("Customers")}</span></div>'+tbl([('Customer',46,'l'),('Oldest',26,'l'),('Owes',28,'r')],[[x_(a),x_(b,BAD if 'late' in b else SOFT,600 if 'late' in b else 500),M(c)] for a,b,c in age]+[('tot',[x_('Total',INK,700),'',M(5196750)])],'s'))
    P('StB','Money','Statements: balance sheet',W,860,hd,pi+g('minmax(0, 1fr) 368px',sh,nt))
def cfs(W):
    hd,pi=shead('Cash flow',focal('Cash and bank','12,249,000',nchip('+5,280,000')+o_('since 1 October')),[('From operations','6,530,000'),('Investing','(1,250,000)'),('Financing','—'),('Owed by 31 October','15,155,500',dict(c=AMB))],'')
    O=[('Profit for the period','',3420000,2980000),('Depreciation','5',412000,391000)];K=[('Increase in inventories','12',-2000250,-1240000),('Increase in trade receivables','13',-1423750,-610000),('Increase in trade payables','16',488000,220000),('Increase in accrued wages and rent','18',5634000,5420000)]
    op=tuple(sum(x[i] for x in O+K) for i in (2,3));assert op[0]==6530000
    assert 6969000+op[0]-1250000==12249000
    R=[('s','Operating activities',0,0)]+[('l',n,k,ch(a,b)) for n,k,a,b in O+K]+[('t','Net cash from operating activities','',ch(*op)),('g',0,0,0),('s','Investing activities',0,0),('l','Purchase of equipment','11',ch(-1250000,None)),('t','Net cash used in investing','',ch(-1250000,None)),('g',0,0,0),('s','Financing activities',0,0),('l','Loan repayments','20',ch(None,None)),('t','Net cash from financing','',ch(None,None)),('g',0,0,0),('t','Net increase in cash','',ch(op[0]-1250000,op[1])),('l','Cash at the start','',ch(6969000,4108000)),('T','Cash at the end','14',ch(12249000,4108000+op[1]))]
    sh=sheet('Statement of cash flows','For the period 1 to 17 October 2026, with 1 to 17 September 2026',[('October',112),('September',112),('Change',112)],[(k,t,n,v[:3] if v else 0) for k,t,n,v in R],W,sel=6)
    nt=note(18,'Accrued wages and rent',5648000,14000,[('Wages, 17 days',4990000,0),('Rent, 17 days',658000,0),('Electricity',0,14000)],bt('To pay'))
    P('StC','Money','Statements: cash flow',W,860,hd,pi+g('minmax(0, 1fr) 368px',sh,nt))
def rat(W):
    hd,pi=shead('Ratios',focal('In range','11<span class="uw" style="margin-left: 8px; font-size: 20px; letter-spacing: -.01em">of 13</span>'),[('Gross margin','19.1%',dict(c=AMB,sub='554,750 short of 20%')),('Quick ratio','0.99×',dict(c=AMB,sub='80,250 short of 1.0×'))],'')
    G_=[('Profitability',[('Gross margin','19.1%','18.8%','20% or more',0),('Net margin','5.6%','5.2%','above 0',1),('Return on assets, a year','102%','102%','above 0',1),('Return on equity, a year','135%','125%','above 0',1)]),('Liquidity',[('Current ratio','2.32×','2.80×','1.5× or more',1),('Quick ratio','0.99×','0.94×','1.0× or more',0),('Cash to current liabilities','0.70×','0.61×','0.5× or more',1)]),('Efficiency',[('Stock turnover, a year','46×','47×','4× or more',1),('Days of stock','8 days','8 days','90 or fewer',1),('Days to get paid','1 day','1 day','30 or fewer',1)]),('Borrowing',[('Debt to equity','0.32×','0.22×','1.0× or less',1),('Debt to assets','24%','18%','50% or less',1),('Interest cover','37.5×','30.2×','3.0× or more',1)])]
    c='display: grid; grid-template-columns: minmax(0, 1fr) 120px 120px 160px 120px; column-gap: 16px; align-items: center; padding: 0 24px; min-height: 36px; font-size: 13px'
    o=f'<div style="padding: 24px 24px 16px"><span style="display: block; font-size: 13px; font-weight: 600; color: {SOFT}">Mukasa Hardware</span><h2 style="margin: 4px 0 0; font-size: 20px; font-weight: 700; letter-spacing: -.01em">Financial ratios</h2><span style="display: block; margin-top: 4px; font-size: 13px; font-weight: 500; color: {SOFT}">1 to 17 October 2026, with September 2026</span></div><div style="{c}; box-shadow: inset 0 2px 0 {INK}, inset 0 -1px 0 {INK}"><span></span>'+''.join(f'<span style="{R}">{t_(x,12,INK if x=="October" else SOFT,600)}</span>' for x in ('October','September','Target','Result'))+'</div>'
    for h,L in G_:
        o+=f'<div style="{c}; margin-top: 8px"><span style="font-weight: 700">{h}</span></div>'+''.join(f'<div style="{c}"><span style="font-weight: 500; padding-left: 16px">{n}</span><span style="{R}">{M(a)}</span><span style="{R}">{Q(b)}</span><span style="{R}">{x_(w,SOFT)}</span><span style="{R}">{x_("In range",SOFT) if k else chip("Below","warn")}</span></div>' for n,a,b,w,k in L)
    P('StR','Money','Statements: ratios',W,860,hd,pi+f'<section class="c" aria-label="Ratios">{o}<div style="height: 24px"></div></section>')
def mon(W):
    hd,pi=shead('Profit and loss',focal('Net profit, 12 months','45,870,000' if 0 else '—'),[],SW(1))
    S_=[71,88,62,69,78,74,83,86,90,97,99];N=['Nov','Dec','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct*']
    gm=[17.6,17.9,17.2,17.5,17.8,18.0,18.2,18.3,18.5,18.7,18.8]
    L={'Revenue':[x*1000 for x in S_]+[61564]};L['Cost of sales']=[round(s*1000*(100-m_)/100) for s,m_ in zip(S_,gm)]+[49806]
    base={'Wages and salaries':[8300]*4+[8700]*4+[9100]*3+[4990],'Transport and fuel':[1500,1800,1350,1450,1600,1550,1700,1750,1800,1900,1950,1420],'Rent':[1100]*2+[1200]*9+[658],'Depreciation':[690]*6+[700]*5+[412],'Electricity, water, airtime':[480,520,470,480,500,500,520,530,540,560,570,342],'Sales commission':[90,110,80,90,110,110,130,140,150,170,180,124],'Stock written off':[0,140,0,60,0,0,90,0,0,110,0,102],'Other expenses':[210,260,190,200,220,210,230,240,240,250,240,197],'Finance costs':[175,170,163,156,149,141,134,126,118,110,102,94]}
    gp=[a-b for a,b in zip(L['Revenue'],L['Cost of sales'])]
    exp=[k for k in base if k!='Finance costs'];te=[sum(base[k][i] for k in exp) for i in range(12)];te[-1]=8244;opp=[a-b for a,b in zip(gp,te)];np_=[a-b for a,b in zip(opp,base['Finance costs'])];assert np_[-1]==3420
    tot=sum(np_)
    hd=hd.replace('>—</span>',f'>{f(tot*1000)}</span>',1)
    hd=hd.replace('<div style="flex: 1; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; align-items: last baseline"></div>',f'<div style="flex: 1; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; align-items: last baseline">{stat("Revenue",f(sum(L["Revenue"])*1000),s=20)}{stat("Best month","September",s=20)}{stat("Net margin",f"{tot/sum(L["Revenue"])*100:.1f}%",s=20)}</div>')
    w=64 if W==1440 else 56;gt=f'display: grid; grid-template-columns: minmax(0, 1fr) repeat(12, {w}px) {w+16}px; column-gap: 8px; align-items: center; padding: 0 24px; min-height: 32px; font-size: 12px'
    def rw(n,v,k='l'):
        b=k!='l';st='box-shadow: inset 0 1px 0 #1C2233' if k=='t' else ('box-shadow: inset 0 1px 0 #1C2233, inset 0 -1px 0 #1C2233, inset 0 -3px 0 #fff, inset 0 -4px 0 #1C2233' if k=='T' else '')
        return f'<div style="{gt}"><span class="cut" style="font-size: 13px; font-weight: {700 if b else 500}; padding-left: {0 if b else 16}px">{n}</span>'+''.join(f'<span style="{R}; line-height: 32px; {st}">{m(par(x),12,INK if b or i==12 else SOFT,600 if b or i==12 else 500)}</span>' for i,x in enumerate(v+[sum(v)]))+'</div>'
    o=f'<div style="padding: 24px 24px 16px; display: flex; align-items: flex-end"><div><span style="display: block; font-size: 13px; font-weight: 600; color: {SOFT}">Mukasa Hardware</span><h2 style="margin: 4px 0 0; font-size: 20px; font-weight: 700; letter-spacing: -.01em">Statement of profit or loss, by month</h2><span style="display: block; margin-top: 4px; font-size: 13px; font-weight: 500; color: {SOFT}">November 2025 to October 2026. *October to the 17th</span></div><span style="margin-left: auto">{t_("Thousands of Uganda shillings")}</span></div><div style="{gt}; min-height: 36px; box-shadow: inset 0 2px 0 {INK}, inset 0 -1px 0 {INK}"><span></span>'+''.join(f'<span style="{R}">{t_(x,12,INK if x=="Total" else SOFT,600)}</span>' for x in N+['Total'])+'</div>'
    o+=rw('Revenue',L['Revenue'])+rw('Cost of sales',L['Cost of sales'])+rw('Gross profit',gp,'t')+'<div style="height: 8px"></div>'+''.join(rw(k,base[k]) for k in exp)+rw('Operating expenses' if W==1280 else 'Total operating expenses',te,'t')+'<div style="height: 8px"></div>'+rw('Operating profit',opp,'t')+rw('Finance costs',base['Finance costs'])+rw('Profit',np_,'T')
    P('StM','Money','Statements: 12 months',W,860,hd,pi+f'<section class="c" aria-label="By month">{o}<div style="height: 24px"></div></section>')
if __name__=='__main__':
    for W in (1440,1280):
        for p in (pl,bs,cfs,rat,mon): p(W)
