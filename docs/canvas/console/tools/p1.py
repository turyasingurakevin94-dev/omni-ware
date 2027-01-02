# The rest of the console's pages. Every total is worked out from its lines.
def bar2(items,a,right=''): return f'<nav aria-label="Sections" style="display: flex; align-items: center; gap: 22px; min-height: 34px">'+''.join(f'<a href="{u}"{" aria-current=\"page\"" if i==a else ""} style="font-size: {18 if i==a else 14}px; font-weight: {700 if i==a else 600}; color: {INK if i==a else SOFT}; letter-spacing: -.01em">{n}</a>' for i,(n,u) in enumerate(items))+f'<span style="margin-left: auto; display: flex; align-items: center; gap: 6px">{right}</span></nav>'
ORD=[('Order tracking','Orders1440.dc.html'),('Invoices','Invoices.dc.html'),('What sells','Sales.dc.html')]
MON=[('Statements','Statements.dc.html'),('To pay','ToPay.dc.html'),('Assets and loans','Assets.dc.html'),('Day check','DayCheck.dc.html')]
STK=[('Items','Items.dc.html'),('Purchases','Purchases.dc.html'),('Fastener guide','Fasteners.dc.html')]
PPL=[('Customers','Customers1440.dc.html'),('Messages','Messages.dc.html'),('Sales agents','Agents.dc.html'),('Staff','Staff.dc.html')]
sb=lambda n,i=None,on=False:f'<button type="button" class="b" style="height: 32px">{ic(i,15) if i else ""}{n}</button>'
def D(a,b,r=False,c=SOFT): return f'<span style="display: block{"; text-align: right" if r else ""}">{a}</span><span style="display: block; font-size: 12px; font-weight: 500; color: {c}{"; text-align: right" if r else ""}">{b}</span>'
B=lambda x:f'<span style="font-weight: 600">{x}</span>'
G=lambda u,x:f'<a class="go" href="{u}" style="font-weight: 600">{x}</a>'
bad='#8E2A22';good='#0F6B43';warn='#95530C'
def T(label,cols,rows,foot=None,h=46,top='',end='',pad=12):
    c=''.join(f'<th scope="col" style="width: {w}%; padding-left: {16 if i==0 else pad}px; padding-right: {16 if i==len(cols)-1 else pad}px{"; "+R if r else ""}">{n}</th>' for i,(n,w,r) in enumerate(cols))
    def tr(x,f_=False):
        o='';s=''
        if isinstance(x,tuple): x,s=x
        for i,v_ in enumerate(x):
            st=f'height: {h if not f_ else 42}px; padding-left: {16 if i==0 else pad}px; padding-right: {16 if i==len(cols)-1 else pad}px; {R+"; " if cols[i][2] else ""}{s}{"; border-top: 1px solid "+LINE if f_ else ""}'
            o+=f'<th scope="row" style="{st}">{v_}</th>' if i==0 else f'<td style="{st}">{v_ or "<br>"}</td>'
        return f'<tr>{o}</tr>'
    return f'<section class="c" aria-label="{label}">{top}<table class="t"><thead><tr>{c}</tr></thead><tbody>{"".join(tr(x) for x in rows)}</tbody>'+(f'<tfoot>{tr(foot,True)}</tfoot>' if foot else '')+f'</table>{end}</section>'
def ST(cells): return f'<section class="c" aria-label="In short" style="display: grid; grid-template-columns: repeat({len(cells)}, minmax(0, 1fr))">'+''.join(f'<div style="padding: 12px 16px; {"border-left: 1px solid #EFECE6" if i else ""}">{t_(a,12,SOFT,600)}<div style="margin: 3px 0 2px">{m(b,19,c)}</div>{t_(d)}</div>' for i,(a,b,c,d) in enumerate(cells))+'</section>'
def P2(label,right,body,foot=''): return f'<section class="c" aria-label="{label}">{H(label,right)}{body}{foot}</section>'
def LR(a,b,c='',d='',last=False): return f'<div style="display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 4px 16px; box-sizing: border-box{"" if last else "; border-bottom: 1px solid #EFECE6"}"><span style="flex: 1; min-width: 0"><span style="display: block; font-size: 13px; font-weight: 600">{a}</span>{t_(b) if b else ""}</span><span style="text-align: right; white-space: nowrap">{c}{"<br>"+d if d else ""}</span></div>'
def GR(w,*k): return f'<div style="display: grid; grid-template-columns: {w}; gap: 12px; align-items: start">{"".join(k)}</div>'
def COL(*k): return f'<div style="display: flex; flex-direction: column; gap: 12px; min-width: 0">{"".join(k)}</div>'
Kn=lambda v_,c=INK,s=13,w=600:m(f(v_).replace('-','−'),s,c,w)
pc=lambda a,b:f'{a/b*100:.1f}%'

# ============ INVOICES
IV=[('#0548','Sat 17 Oct','KC','Kato Construction',430000,'On our shelf',344000,0,''),('#0546','Sat 17 Oct','MR','Mukono Roofing',400000,'On our shelf',320000,0,''),
('#0545','Fri 16 Oct','KC','Kato Construction',320000,'Voided 14:20',None,0,'void'),('#0544','Fri 16 Oct','KC','Kato Construction',320000,'Nakawa Cement Depot',256000,0,''),
('#0541','Wed 14 Oct','NH','Nansana Hardware',980000,None,None,980000,'nobill'),('#0539','Tue 13 Oct','KC','Kato Construction',438000,'Owino Plumbing',350400,0,''),
('#0532','Fri 9 Oct','GS','Ggaba Stores',600000,'Namanve Sheets',488000,600000,''),('#0528','Tue 6 Oct','LB','Lubowa Builders',329750,'Kiseka Steel',300000,0,''),
('#0526','Mon 5 Oct','MR','Mukono Roofing',814000,'Namanve Sheets',660000,600000,''),('#0519','Thu 1 Oct','GS','Ggaba Stores',1325000,'Kiseka Steel',1073000,0,''),
('#0498','Wed 9 Sep','KS','Kyaligonza &amp; Sons',1850000,'Namanve Sheets',1482000,400000,'late')]
op=sum(x[4]-x[7] for x in IV if x[8]!='void');assert op+290000==5196750
def ivr(x):
    no,d,k,n,tot,sup,co,pd,fl_=x
    if fl_=='void': return ([m(no,13,SOFT,500),t_(d),f'<span style="color: {SOFT}">{n}</span>',chip('Voided','plain',20),f'<s style="color: {SOFT}">{m(f(tot),13,SOFT,500)}</s>',t_('by Ruth · 200,000 given back'),'','','',''])
    le=tot-co if co else None;o=tot-pd
    s=chip('Paid','good',20) if o==0 else chip('38 days','bad',20) if fl_=='late' else chip('Part paid','info',20) if pd else chip('Open','warn',20)
    src=chip('No bill yet','bad',20) if not sup else (t_(sup,13,INK) if sup.startswith('On') else G('Supplier.dc.html',sup))
    return [G('OrderOpen.dc.html',m(no)),t_(d),G('Customer.dc.html',n),s,Kn(tot),src,Kn(co,SOFT,13,500) if co else t_('—',13),Kn(le) if le else t_('—',13),m(pc(le,tot),13,bad if le/tot<.1 else SOFT,600 if le/tot<.1 else 500) if le else t_('—',13),Kn(o,bad if fl_=='late' else INK) if o else t_('—',13)]
li=[x for x in IV if x[6]];tt_=sum(x[4] for x in IV if x[8]!='void');tb=sum(x[6] for x in li);tl=sum(x[4]-x[6] for x in li)
ivt=T('Sales and their supplier bills',[('Sale',6.5,0),('Date',8.5,0),('Customer',15,0),('Status',8.5,0),('Total',10,1),('Bought from',17,0),('Supplier bill',10,1),('Left',9,1),('Kept',6.5,1),('Still open',9,1)],[ivr(x) for x in IV],['11 of 31','','','',Kn(tt_),'',Kn(tb,SOFT,13,500),Kn(tl),m(pc(tl,sum(x[4] for x in li)),13,SOFT,500),Kn(op)],44,end=f'<div style="display: flex; align-items: center; height: 42px; padding: 0 16px; border-top: 1px solid #EFECE6">{t_("Ggaba Stores also owes an opening balance of ")}&nbsp;{m("290,000",12)}<span style="margin-left: auto; display: flex; gap: 8px"><button type="button" class="b" style="height: 28px">Back</button><button type="button" class="b" style="height: 28px">Next</button></span></div>')
ivc=f'<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; align-items: stretch">'+P2('Sold, no supplier bill yet',m('980,000'),LR(G('OrderOpen.dc.html','#0541')+' Nansana Hardware','Timber 2×4 · 3 days ago',t_('ask Ndeeba Timber'),'',True))+P2('Cost went up, our price did not',t_('since the last bill'),LR(G('Item.dc.html','Y12 rebar 12 m'),'Kiseka Steel · 42,000 to 43,500',m('17.1%',13,warn),t_('kept, was 20%'),True))+P2('Supplier money',t_('in and out'),LR('Held for suppliers','The customer has paid, we have not',m('488,000'),t_('1 sale'))+LR('Paid for customers','We have paid, the customer has not',m('1,373,000'),t_('2 sales'),True))+'</div>'
page5('Invoices','Orders',905,bar2(ORD,1,pbtn('All','31',True)+pbtn('Open','12',dot='#C77718')+pbtn('Late','1',dot=bad)+pbtn('No bill yet','1',dot=bad)+pbtn('Under 10% kept','1',dot='#C77718')+pbtn('Voided','1',dot='#767F91')+sb('October','calendar'))+ivt+ivc,'Invoices')

# ============ STATEMENTS: three papers side by side, no switching
S0=(61563750,56900000);G0=(49805750,46200000)
CO=[('Wages, 17 days',4990000,4990000),('Rent, 17 days',658000,658000),('Transport and fuel',1420000,1180000),('Agents’ bonus',486000,310000),('Power, water, airtime',342000,318000),('Stock written off',102000,0),('Loan interest',93750,102000),('Other',246250,162000)]
gp=[a-b for a,b in zip(S0,G0)];ct=[sum(c[i] for c in CO) for i in (1,2)];net=[a-b for a,b in zip(gp,ct)];assert net==[3420000,2980000]
def chg(a,b,cost=False):
    if not b: return t_('new')
    p_=(a-b)/b*100;c=SOFT if abs(p_)<.5 else (good if (p_>0)!=cost else warn)
    return m(('+' if p_>0 else '−' if p_<-.05 else '')+f'{abs(p_):.0f}%',12,c)
plr=lambda n,a,b,cost=False,bold=False:([B(n) if bold else t_(n,13,INK),Kn(a,INK,14 if bold else 13,600 if bold else 500),Kn(b,SOFT,13,500),chg(a,b,cost)],'background: #FCFBF9' if bold else '')
pl=T('Profit and loss',[('Profit and loss',40,0),('1–17 October',22,1),('1–17 September',22,1),('Change',16,1)],[plr('Sales',*S0,bold=True),plr('What the goods cost',*G0,cost=True),plr('Gross profit',*gp,bold=True)]+[plr(*c,cost=True) for c in CO]+[plr('Running costs',*ct,cost=True,bold=True)],[B('Net profit'),Kn(net[0],good,16),Kn(net[1],SOFT,13,500),chg(*net)],36)
AS=[('Cash in hand',12249000),('Customers owe us',5196750),('Stock, at cost',23222000),('Things we own',31400000)];LI=[('Suppliers',3788000),('Katwe, goods we sold for them',380000),('Wages, 17 days',4990000),('Rent, 17 days',658000),('Centenary Bank loan',7500000),('Customer deposits',210000)]
ta=sum(x[1] for x in AS);tl2=sum(x[1] for x in LI);nw=ta-tl2;assert nw==54541750
r2=lambda n,v_,b=False,c=INK:([B(n) if b else t_(n,13,INK),Kn(v_,c,14 if b else 13,600 if b else 500)],'background: #FCFBF9' if b else '')
bs=T('Balance sheet',[('Balance sheet',62,0),('17 October',38,1)],[r2(*x) for x in AS]+[r2('What we have',ta,True)]+[r2(*x) for x in LI]+[r2('What we owe',tl2,True)],[B('Net worth'),Kn(nw,good,16)],36)
CF=[('Customers paid',60140000),('Suppliers paid',-51420000),('Running costs paid',-2190000)];tr_=sum(x[1] for x in CF);inv=-1250000;assert 6969000+tr_+inv==12249000
cf=T('Cash flow',[('Cash flow',62,0),('1–17 October',38,1)],[r2(*x) for x in CF]+[r2('From trading',tr_,True),r2('Bought: cutting machine, part',inv),r2('In hand on 1 October',6969000)],[B('In hand now'),Kn(12249000,good,16)],36)
MS=[('N',71),('D',88),('J',62),('F',69),('M',78),('A',74),('M',83),('J',86),('J',90),('A',97),('S',99),('O',61.6)]
mb=f'<svg role="img" aria-label="Sales each month, November to October, in millions" viewBox="0 0 520 132" style="display: block; width: 100%" font-family="IBM Plex Mono, monospace" font-size="11" text-anchor="middle">'+''.join(f'<rect x="{6+i*43}" y="{112-v_*.9:.0f}" width="34" height="{v_*.9:.0f}" rx="3" fill="{NAVY if i==11 else "#C9D0E0"}"/><text x="{23+i*43}" y="{107-v_*.9:.0f}" fill="{SOFT}">{v_:.0f}</text><text x="{23+i*43}" y="127" font-family="Figtree, sans-serif" fill="{SOFT}">{n}</text>' for i,(n,v_) in enumerate(MS))+'</svg>'
be=ct[0]/(gp[0]/S0[0])
mcard=P2('Sales by month',t_('millions · October is not finished'),f'<div style="padding: 12px 16px 10px">{mb}</div>')
becard=P2('Break-even',chip('Passed Tue 13 Oct','good',20),f'<div style="padding: 12px 16px 14px"><div style="display: flex; align-items: baseline; gap: 8px">{Kn(round(be/1000)*1000,INK,19)}{t_("of sales pays October’s costs so far")}</div><div style="position: relative; height: 8px; margin: 14px 0 8px; border-radius: 999px; background: #0F6B43"><span style="position: absolute; left: 0; top: 0; width: {be/S0[0]*100:.0f}%; height: 8px; border-radius: 999px 0 0 999px; background: #C9D0E0"></span></div><div style="display: flex; justify-content: space-between">{t_("covers the costs")}<span>{Kn(round((S0[0]-be)/1000)*1000,good,12)} {t_("sold since, this is what earns")}</span></div></div>')
cur=(12249000+5196750+23222000)/tl2
RA=[('Gross margin',pc(gp[0],S0[0]),'18.8%','good'),('Net margin',pc(net[0],S0[0]),'5.2%','good'),('Running costs, of sales',pc(ct[0],S0[0]),'13.6%','good'),('Can pay what is due',f'{cur:.1f}×','2.1×','good'),('Without selling stock',f'{(12249000+5196750)/tl2:.1f}×','0.9×','warn'),('Owed, of our worth',f'{tl2/nw:.2f}','0.36','good'),('Profit covers the loan',f'{(net[0]+93750)/687500:.1f}×','4.5×','good'),('Stock is sold in',f'{23222000/(G0[0]/17):.0f} days','9 days','good'),('Return on our worth',pc(net[0],nw),'5.8%','good')]
rt=lambda l,t,X_:T(l,[(t,45,0),('Now',17,1),('Sept',19,1),('',19,1)],[[t_(a,13,INK),m(b),m(c,13,SOFT,500),chip('Good' if d=='good' else 'Tight',d,20)] for a,b,c,d in X_],None,36)
ra=rt('Ratios, earning','What the bank looks at',RA[:5]);ra2=rt('Ratios, safety','And how safe we are',RA[5:])
page5('Statements','Money',905,bar2(MON,0,pbtn('Month','Oct',True)+pbtn('Quarter','')+pbtn('Year','')+pbtn('12 months','')+sb('Against September','down')+sb('Papers for the bank','bill'))+GR('minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1fr)',pl,bs,COL(cf,becard))+GR('minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1fr)',mcard,ra,ra2),'Statements')

# ============ TO PAY
PY=[('Mon 19 Oct','in 2 days','Katwe Fabricators','4 wheelbarrows sold for them','Goods we hold',380000),('Tue 20 Oct','in 3 days','Mr Kasozi','Rent, October','Rent',1200000),('Tue 20 Oct','in 3 days','Owino Plumbing','PVC pipe, 16 · bill 118','Supplier',448000),('Sat 24 Oct','in 7 days','Namanve Sheets','Iron sheet G28, 70 · bill 2207','Supplier',2660000),('Wed 28 Oct','in 11 days','Centenary Bank','Loan, payment 13 of 24','Loan',687500),('Sat 31 Oct','in 14 days','Nakawa Cement Depot','Cement, 20 bags · bill 0951','Supplier',680000),('Sat 31 Oct','in 14 days','Wages','11 people, October','Wages',9100000)]
c_=12249000;pr_=[]
KT={'Supplier':'info','Rent':'plain','Loan':'plain','Wages':'plain','Goods we hold':'plain'}
for d,w_,n,wh,k,a in PY:
    c_-=a;nm=G('Supplier.dc.html',n) if k in('Supplier','Goods we hold') else G('Assets.dc.html',n) if k=='Loan' else B(n)
    pr_.append([D(B(d),w_),D(nm,wh),chip(k,KT[k],20),Kn(a),Kn(c_,bad if c_<0 else SOFT,13,600 if c_<0 else 500),chip('Covered','good',20) if c_>=0 else chip('Short','bad',20)])
TP=sum(x[5] for x in PY);assert TP==15155500 and c_==-2906500
pt_=T('To pay, by day',[('Due',15,0),('To',31,0),('What it is',15,0),('Amount',13,1),('Leaves you',13,1),('',13,1)],pr_,[B('By 31 October'),'','',Kn(TP),'',''],48)
W=[('RN','Ruth Nakato','Manager',1400000,''),('EA','Esther Auma','Accounts',1000000,''),('GA','Grace Akello','Sales',900000,''),('DO','Denis Okello','Buyer',850000,''),('ML','Moses Lubega','Sourcing',850000,''),('BO','Brian Ouma','Sales',800000,''),('FN','Faith Nambi','Sales',800000,'1 day, paid leave'),('MK','Musa Kiggundu','Store',800000,''),('JN','Joy Namata','Store',600000,''),('SS','Ssali','Driver',550000,''),('HS','Hassan','Driver',550000,'2 days, still paid')]
assert sum(x[3] for x in W)==9100000
def av(k,s=26):
    try: return face(k,s)
    except KeyError: return f'<span aria-hidden="true" style="width: {s}px; height: {s}px; flex: none; border-radius: 999px; background: #E8EBF0; color: #3D4A5C; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700">{k}</span>'
who=lambda k,n,u='Person.dc.html':f'<span style="display: flex; align-items: center; gap: 10px">{av(k)}{G(u,n)}</span>'
wg=T('Wages for October',[('Wages for October',42,0),('Missed',33,0),('To pay',25,1)],[[who(k,n),t_(ms or '—'),Kn(a)] for k,n,r_,a,ms in W],[B('11 people'),t_('due Sat 31'),Kn(9100000)],38)
rent=P2('Rent agreement',sb('Change'),LR('Mr Kasozi, landlord','Shop and yard, Kampala',m('1,200,000'),t_('every month, on the 20th'))+LR('Agreement','1 January 2026 to 31 December 2026',chip('Ends in 75 days','warn',20))+LR('Paid so far this year','9 months, none late',m('10,800,000'),'',True))
rec=P2('Paid in the last days',t_('from the books'),LR(G('Supplier.dc.html','Kiseka Steel'),'bill 4471 · was 3 days late',m('1,240,000'),t_('today, bank'))+LR(G('Supplier.dc.html','Nakawa Cement Depot'),'bill 0932',m('1,020,000'),t_('today, bank'))+LR(G('Agent.dc.html','Peter Sserwadda'),'September bonus',m('84,000'),t_('today, cash'),True))
page5('ToPay','Money',862,bar2(MON,1,pbtn('All','7',True)+pbtn('Suppliers','4')+pbtn('Rent','1')+pbtn('Loan','1')+pbtn('Wages','1')+pbtn('Late','0',dot=bad)+sb('Export','down'))+ST([('To pay by 31 October',f(TP),INK,'7 payments, none late'),('Next 7 days','4,688,000',INK,'4 payments, all covered'),('In hand','12,249,000',INK,'cash, mobile and bank'),('Still to find','2,906,500',bad,'before wages on Sat 31'),('Suppliers paid today','5,578,000',INK,'2 bills and Denis’s trip')])+GR('minmax(0, 1fr) 440px',COL(pt_,GR('minmax(0, 1fr) minmax(0, 1fr)',rent,rec)),wg),'To pay')

# ============ ASSETS AND LOANS
AX=[('Isuzu delivery truck','Ssali drives it · bought Mar 2024',32000000,24500000,'5 years','On a loan'),('Motorcycle, Bajaj','Denis rides it · bought Jan 2025',4800000,3100000,'4 years','Ours'),('Cutting machine','In the yard · bought Oct 2026',2400000,1900000,'5 years','Ours'),('Shelves and racks','Store · bought Jun 2024',1600000,1150000,'8 years','Ours'),('Computer and printer','Counter · bought Feb 2025',1250000,750000,'4 years','Ours')]
pa=sum(x[2] for x in AX);wo=sum(x[3] for x in AX);assert wo==31400000
at=T('What the shop owns',[('What the shop owns',33,0),('Paid',14,1),('Worth now',14,1),('Lasts',10,1),('Whose',16,0),('',13,1)],[[D(B(a),b),Kn(c,SOFT,13,500),Kn(d),t_(e,13,INK),chip(g,'info' if 'loan' in g else 'good',20),sb('Gone')] for a,b,c,d,e,g in AX],[B('5 things'),Kn(pa,SOFT,13,500),Kn(wo),'','',''],50)
def sched(left,pay_,extra=0):
    o=[];left-=extra
    while left>0:
        i_=round(left*.0125);p_=min(left,pay_-i_);left-=p_;o.append((p_+i_,i_,p_,left))
    return o
SC1=sched(7500000,687500);SC2=sched(7500000,687500,1000000);DD=['Wed 28 Oct','Sat 28 Nov','Mon 28 Dec','Thu 28 Jan','Sun 28 Feb','Sun 28 Mar']
lt=T('Payments left',[('Due',28,0),('To pay',18,1),('Interest',16,1),('Off the loan',18,1),('Still owed',20,1)],[[B(d)+(' &nbsp;'+chip('Next','info',20) if i==0 else ''),Kn(x[0]),Kn(x[1],SOFT,13,500),Kn(x[2],SOFT,13,500),Kn(x[3])] for i,(d,x) in enumerate(zip(DD,SC1))],None,38,end=f'<div style="padding: 10px 16px; border-top: 1px solid #EFECE6">{t_(f"{len(SC1)-6} more payments, the last one in {["","","","","","","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov"][len(SC1)-1]} 2027")}</div>')
sv_=sum(x[1] for x in SC1)-sum(x[1] for x in SC2)
ln_=P2('Centenary Bank',chip('None late','good',20),f'<div style="padding: 14px 16px 12px"><div style="display: flex; align-items: baseline; gap: 8px">{m("7,500,000",22)}{t_("left of 15,000,000")}</div><div role="img" aria-label="Half the loan is paid" style="height: 8px; margin: 12px 0; border-radius: 999px; background: #C9D0E0"><span style="display: block; width: 50%; height: 8px; border-radius: 999px; background: #0F6B43"></span></div></div>'+LR('Interest','On what is left, so it falls each month',m('15% a year'))+LR('For','Isuzu delivery truck',sb('Agreement','bill'))+LR('Pay 1,000,000 extra now',f'Ends {len(SC1)-len(SC2)} {"months" if len(SC1)-len(SC2)>1 else "month"} sooner',m('saves '+f(sv_),13,good),t_('of interest'),True))
page5('Assets','Money',896,bar2(MON,2,sb('Print the list','print'))+ST([('Worth now',f(wo),INK,f'of {f(pa)} paid'),('Ours, free of debt',f(wo-7500000),good,'after the loan'),('Owed to lenders','7,500,000',INK,'1 loan'),('Due in 30 days','687,500',INK,'Wed 28 October'),('Lost value in October','412,000',INK,'wear, by the months each one lasts')])+GR('minmax(0, 1fr) 520px',COL(at),COL(ln_))+lt,'Assets and loans')
