"""Money > Statements, thought out again. Every statement is one sum; press a part and it opens below."""
from more import *
VW=('Profit','Worth','Cash','For the bank')
def views(on): return pills(*[f'<button type="button" class="nb" aria-pressed="{"true" if v==on else "false"}"{" style=\"background: #fff; color: #16203C\"" if v==on else ""}>{v}</button>' for v in VW])
def sumhead(on,terms,ans,right,end='',asel=False):
    """terms: (sign, label, figure, small line, selected). ans: (label, figure, chip, small line)"""
    s=''
    for sg,l,v,b,sel in terms:
        if sg: s+=f'<span aria-hidden="true" style="align-self: center; font-size: 20px; font-weight: 500; color: {ON}">{sg}</span>'
        s+=f'<button type="button" class="term" aria-pressed="{"true" if sel else "false"}"><span style="display: block; font-size: 13px; font-weight: 600; color: {"#DDE3F0" if sel else ON}">{l}<span style="display: inline-block; vertical-align: -3px; margin-left: 4px">{ic("down",14)}</span></span><span class="m" style="display: block; margin-top: 4px; font-size: 20px; line-height: 28px; font-weight: 600; color: #fff">{unit(v)}</span><span style="display: block; margin-top: 4px; font-size: 12px; font-weight: 500; color: {"#DDE3F0" if sel else ON}">{b}</span></button>'
    l,v,c,b=ans;at,ae=(('button type="button" class="term ans" aria-pressed="true"','button') if asel else ('div','div'))
    s+=f'<span aria-hidden="true" style="align-self: center; font-size: 20px; font-weight: 500; color: {ON}">=</span><{at} style="padding: 8px 12px"><span style="display: block; font-size: 14px; font-weight: 600; color: #fff">{l}</span><span class="m" style="display: block; font-size: 32px; line-height: 40px; letter-spacing: -.03em; font-weight: 600; color: {MINT}">{unit(v)}</span><span style="display: flex; align-items: center; gap: 8px; margin-top: 4px; min-height: 24px">{c}{t_(b,13,'#DDE3F0' if asel else ON)}</span></{ae}>'
    s+=f'<div style="margin-left: auto; padding: 12px 0; {R}">{end}</div>' if end else ''
    return title(first(MT,0),right)+f'<div style="margin-top: 4px">{views(on)}</div><div style="display: flex; align-items: center; gap: 12px; margin: 0 0 -8px -12px">{s}</div>'
CSS='<style>.term{border:0;background:none;text-align:left;padding:12px;border-radius:9px;cursor:pointer;font-family:inherit;flex:none;transition:background .12s}.term:hover{background:rgba(255,255,255,.06)}.term[aria-pressed=true]{background:rgba(255,255,255,.1)}.term.ans[aria-pressed=true]{background:rgba(255,255,255,.05)}.term:focus-visible{outline:2px solid #fff;outline-offset:2px}.sl{background:#EEF1F7}</style>'
def rows(L,sel=None):
    """(icon, name, small, figure, change, tone)"""
    o=''
    for i,(ic_,n,b,v,c,t) in enumerate(L):
        o+=f'<button type="button" class="r{" sl" if i==sel else ""}" aria-pressed="{"true" if i==sel else "false"}" style="height: 48px">{ic_}{two(n,b) if b else f"<span class=\"cut\" style=\"font-weight: 600\">{n}</span>"}<span style="margin-left: auto">{M(v,INK,600,14)}</span><span style="width: 64px; {R}">{M(c,t,600 if t!=SOFT else 500) if c else ""}</span></button>'
    return f'<div class="ln end">{o}</div>'
def big(l,v,c,b,right=''): return f'<div style="display: flex; align-items: flex-start; padding: 16px 16px 12px"><div><h2 style="font-size: 14px; font-weight: 700">{l}</h2><span class="m" style="display: block; margin-top: 4px; font-size: 20px; line-height: 28px; font-weight: 600">{unit(v)}</span><span style="display: flex; align-items: center; gap: 8px; margin-top: 4px">{c}{t_(b,13)}</span></div><span style="margin-left: auto">{right}</span></div>'
PR=nbt('October so far','calendar')+nbt('Against September','down')
TI=lambda i:tile(i)
def profit(W):
    L=[(TI('people'),'Wages','11 people, 17 days',4990000,'same',SOFT),(TI('truck'),'Transport and fuel','',1420000,'+37%',WARN),(TI('home'),'Rent','17 days',658000,'same',SOFT),(TI('spin') if 0 else TI('swap'),'Wear and tear','truck, motorcycle, tools',412000,'+5%',SOFT),(TI('bolt'),'Power, water, airtime','',342000,'+8%',SOFT),(TI('box'),'Other','',196650,'+80%',WARN),(TI('agent') if 0 else face('PS'),'Agents’ bonus','Peter, Aisha',123600,'+10%',SOFT),(TI('del'),'Stock written off','wet cement, cut sheet',102000,'new',WARN),(TI('bank'),'Loan interest','Centenary Bank',93750,'−8%',SOFT)]
    assert sum(l[3] for l in L)==8338000 and 61563750-49805750-8338000==3420000
    a=block('Running costs',H('Running costs',t_('against September'))+rows(L,1))
    rec=[(face('SS'),'Fuel, Isuzu truck','Ssali, 9 times',640000,'+40,000',SOFT),(face('DO'),'Fuel, motorcycle','Denis, 14 trips',310000,'+20,000',SOFT),(TI('truck'),'Hired truck','2 trips, 6 and 9 October',300000,'new',WARN),(TI('gear'),'Truck service','Thu 8 October',170000,'+20,000',SOFT)]
    assert sum(r[3] for r in rec)==1420000 and 640+310+300+170-(600+290+150)==380
    b=block('Transport and fuel',big('Transport and fuel','1,420,000',chip('380,000 more','warn'),'than by 17 September',bt('All 26'))+f'<div class="ln end">'+''.join(li(i,n,s,M(v,INK,600,14),f'<span style="font-size: 12px; font-weight: {600 if t!=SOFT else 500}; color: {t}">{c}</span>') for i,n,s,v,c,t in rec)+'</div>')
    c=months('Is profit growing?',[('May',2.1),('Jun',2.3),('Jul',2.5),('Aug',2.7),('Sep',3.0),('Oct',3.4)],'Profit from the 1st to the 17th of each month, rising from 2.1 million in May to 3.4 in October',t_('1st to 17th'),h=88,w=586 if W==1440 else 510)
    P('Sum','Money','Statements: profit',W,860,CSS+sumhead('Profit',[('','Sold','61,563,750','+8%',0),('−','Cost of goods','49,805,750','80.9 of every 100 sold',0),('−','Running costs','8,338,000','13.5 of every 100 sold',1)],('Profit','3,420,000',nchip('+15%'),'5.6 of every 100 sold'),PR,stat('In profit since','<span class="uw">Tue 13 October</span>',sub='at 43,657,000 sold')),g('minmax(0, 1fr) minmax(0, 1fr)' if 0 else 'minmax(0, 1.1fr) minmax(0, 1fr)',a,col(b,c)))
def worth(W):
    L=[(TI('truck'),'Things we own','truck, motorcycle, tools',31400000,'',SOFT),(TI('box'),'Stock','46 items, at cost',23222000,'',SOFT),(TI('cash'),'Cash in hand','drawer, mobile, bank',12249000,'',SOFT),(TI('people'),'Customers owe us','5 customers',5196750,'',SOFT)]
    assert sum(l[3] for l in L)==72067750
    def rw(L,sel=None): return '<div class="ln end">'+''.join(f'<button type="button" class="r{" sl" if i==sel else ""}" aria-pressed="{"true" if i==sel else "false"}" style="height: 48px">{a}{two(n,b)}<span style="margin-left: auto; {R}">{M(v,INK,600,14)}</span></button>' for i,(a,n,b,v,_,_2) in enumerate(L))+'</div>'
    a=block('What we have',H('What we have')+rw(L,3))
    O=[(face('KF'),'Katwe Fabricators','goods sold for them, Mon 19 October',380000,'',0),(TI('home'),'Rent, 17 days','Mr Kasozi, Tue 20 October',658000,'',0),(TI('truck'),'3 suppliers','first on Tue 20 October',3788000,'',0),(TI('people'),'Wages, 17 days','Sat 31 October',4990000,'',0),(TI('bank'),'Centenary Bank','to September 2027',7500000,'',0),(TI('wallet'),'Customer deposits','until they buy',210000,'',0)]
    assert sum(o[3] for o in O)==17526000
    b=block('What we owe',H('What we owe',t_('soonest first'))+rw(O))
    C=[('GS','Ggaba Stores','due Thu 22 October',1615000,''),('KS','Kyaligonza &amp; Sons','',1450000,chip("17 days late","bad")),('KC','Kato Construction','3 bills',1188000,''),('MR','Mukono Roofing','2 bills',614000,''),('LB','Lubowa Builders','1 bill',329750,'')]
    assert sum(c[3] for c in C)==5196750
    c=block('Customers owe us',big('Customers owe us','5,196,750',chip('1 late','bad'),'the rest on time',bt('Customers'))+'<div class="ln end">'+''.join(li(face(k),n,s,f'<span style="display: inline-flex; align-items: center; gap: 12px">{x}{M(v,INK,600,14)}</span>') for k,n,s,v,x in C)+'</div>')
    gr=months('Is our worth growing?',[('May',39.6),('Jun',42.3),('Jul',45.0),('Aug',47.9),('Sep',51.1),('17 Oct',54.5)],'What is ours at each month end, rising from 39.6 million in May to 54.5 on 17 October',h=88,w=680 if W==1440 else 590)
    SU=[('NS','Namanve Sheets','bill 2207, Sat 24 October',2660000),('NC','Nakawa Cement Depot','bill 0951, Sat 31 October',680000),('OP','Owino Plumbing','bill 118, Tue 20 October',448000)]
    assert sum(x[3] for x in SU)==3788000
    sp_=block('3 suppliers',big('3 suppliers','3,788,000',chip('none late','good'),'first on Tue 20 October',bt('To pay'))+'<div class="ln end">'+''.join(li(face(k),n,b_,M(v,INK,600,14)) for k,n,b_,v in SU)+'</div>')
    hd=lambda a_:sumhead('Worth',[('','What we have','72,067,750','on Sat 17 October',a_),('−','What we owe','17,526,000','24 of every 100 we have',not a_)],('Our worth','54,541,750',nchip('+3,420,000'),'since 1 October'),nbt('Against 1 October','down'))
    P('SumWorth','Money','Statements: worth',W,860,CSS+hd(1),g('minmax(0, 1.1fr) minmax(0, 1fr)',col(a,gr),c))
    P('SumOwe','Money','Statements: what we owe',W,860,CSS+hd(0),g('minmax(0, 1.1fr) minmax(0, 1fr)',b.replace('"r" aria-pressed="false" style="height: 48px">'+O[2][0],'"r sl" aria-pressed="true" style="height: 48px">'+O[2][0]),sp_))
def cash(W):
    A=[(TI('people'),'Customers paid','',60140000,'',SOFT)]
    L=[(TI('truck'),'Suppliers','30 bills and trips',51420000,'94%',SOFT),(TI('gear'),'Running costs','fuel, power, airtime',2190000,'4%',SOFT),(TI('gear'),'Cutting machine','Tue 6 October',1250000,'2%',SOFT)]
    assert 51420000+2190000+1250000==54860000 and 6969000+60140000-54860000==12249000
    a=block('Went out',H('Went out',t_('1 to 17 October'))+rows(L,0))
    B=[('Profit','',3420000),('Wages and rent not paid yet','due 20 and 31 October',5648000),('Bought more stock than we sold','',-1614250),('Customers not paid yet','',-1423750),('Cutting machine','',-1250000),('Wear and tear, small things','no cash went out',500000)]
    assert sum(b[2] for b in B)==5280000==12249000-6969000
    sg=lambda v:('+' if v>0 else '−')+f(abs(v))
    b=block('Why cash grew',H('Why cash grew')+'<div class="ln">'+''.join(f'<div class="r" style="height: 48px">{two(n,s) if s else f"<span style=\"font-weight: 600\">{n}</span>"}<span style="margin-left: auto">{M(sg(v),INK if v>0 else SOFT,600,14)}</span></div>' for n,s,v in B)+'</div><div style="height: 8px"></div>')
    w=lst('Where it is',[li(TI('bank'),'Centenary Bank','',M(8000000,INK,600,14)),li(TI('phone'),'MTN MoMo','',M(2400000,INK,600,14)),li(TI('cash'),'Drawer','counted 18:12, agrees',M(1849000,INK,600,14))])
    assert 8000000+2400000+1849000==12249000
    SU=[('NS','Namanve Sheets','11 bills and trips',20940000),('NC','Nakawa Cement Depot','6 bills',11560000),('KS','Kiseka Steel','4 bills',9240000),('OP','Owino Plumbing','5 bills',3528000)]
    d=block('Suppliers',big('Suppliers','51,420,000',t_('94% of what went out',13),'',bt('Purchases'))+'<div class="ln end">'+''.join(li(face(k),n,b_,M(v,INK,600,14)) for k,n,b_,v in SU)+li(TI('people'),'Others','timber, small things',M(51420000-sum(x[3] for x in SU),INK,600,14))+'</div>')
    hd=lambda o,sel:sumhead('Cash',[('','On 1 October','6,969,000','counted',0),('+','Came in','60,140,000','customers paid',0),('−','Went out','54,860,000','suppliers, 94 of every 100',o)],('In hand','12,249,000',nchip('+5,280,000','#fff' if sel else MINT),'since 1 October'),PR,asel=sel)
    P('SumCash','Money','Statements: cash',W,860,CSS+hd(0,True),g('minmax(0, 1fr) minmax(0, 1.1fr)',w,b))
    P('SumOut','Money','Statements: what went out',W,860,CSS+hd(1,False),g('minmax(0, 1.1fr) minmax(0, 1fr)',a,d))
def bank(W):
    low=block('Low',H('Too low')+'<div class="ln end">'+''.join(f'<div class="r" style="height: 64px">{two(n,w)}<span style="margin-left: auto; {R}">{M(v,WARN,600,16)}<br>{t_(x)}</span></div>' for n,v,w,x in (('Gross profit, of sales','19.1%','554,750 more profit fixes it','good is 20%'),('Pay all we owe, no stock sold','99%','80,250 more cash fixes it','good is 100%')))+'</div>')
    assert round(.2*61563750)-11758000==554750 and 17526000-12249000-5196750==80250
    BK=[('Pay all we owe, stock sold','2.3×','1.5×'),('Cash alone, of what we owe','70%','50%'),('Profit, of sales','5.6%','over 0'),('Profit covers the interest','37×','3×'),('Owe, of what is ours','32%','under 100%'),('Owe, of what we have','24%','under 50%'),('Shelf sells out in','8 days','under 90'),('Shelf sells out, a year','46×','4×'),('Customers pay in','1 day','under 30'),('A year earns, of our worth','135%','over 0'),('A year earns, of what we have','102%','over 0')]
    a=col(low,block('Good',H('Good')+tbl([('Figure',54,'l'),('Ours',20,'r'),('Good is',26,'r')],[[x_(n),M(v),x_(w,SOFT)] for n,v,w in BK],'s')))
    PL=[('Sales',61563750,1),('What the goods cost',-49805750,0),('Gross profit',11758000,1),('Wages',-4990000,0),('Transport and fuel',-1420000,0),('Rent',-658000,0),('Depreciation',-412000,0),('Power, water, airtime',-342000,0),('Other',-196650,0),('Commission',-123600,0),('Stock written off',-102000,0)]
    op=sum(p[1] for p in PL[2:]);assert op==3513750 and op-93750==3420000
    PL+=[('Operating profit',op,1),('Loan interest',-93750,0)]
    pr=''.join(f'<div style="display: flex; align-items: center; height: 32px{"; box-shadow: inset 0 1px 0 #D9D4CA" if b else ""}">{x_(n,INK,700 if b else 500)}<span style="margin-left: auto">{M(f(v) if v>0 else f"({f(-v)})",INK,600 if b else 500)}</span></div>' for n,v,b in PL)
    pp=f'<section class="c" aria-label="The paper"><div style="display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 16px">'+''.join(f'<button type="button" class="f" aria-pressed="{"true" if i==0 else "false"}">{n}</button>' for i,n in enumerate(('Profit and loss','Balance sheet','Cash flow','Key figures','Loan')))+f'</div><div style="padding: 24px; background: #F1EEE8"><div style="background: #fff; padding: 32px 24px; box-shadow: 0 1px 2px rgba(22,32,60,.05), 0 6px 16px rgba(22,32,60,.06)"><div style="display: flex; margin-bottom: 16px"><span>{t_("Mukasa Hardware",16,INK,700)}<br>{t_("Kampala Road, Kampala")}</span><span style="margin-left: auto; {R}">{t_("Profit and loss account",14,INK,700)}<br>{t_("1 to 17 October 2026, shillings")}</span></div>{pr}<div style="display: flex; align-items: center; height: 40px; box-shadow: inset 0 2px 0 {INK}">{x_("Net profit",INK,700)}<span style="margin-left: auto">{M(3420000,INK,600,16)}</span></div></div></div></section>'
    hd=title(first(MT,0),nbt('October so far','calendar')+f'<button type="button" class="b go">{ic("clip")}Make the papers</button>')+f'<div style="margin-top: 4px">{views("For the bank")}</div><div class="hd" style="margin-top: 16px">{focal("Before the bank","2<span style=\"margin-left: 8px; font-family: Figtree, sans-serif; font-size: 20px; letter-spacing: -.01em\">figures to lift, of 13</span>","",AMB)}<div style="margin-left: 32px">{stat("Papers","5 pages",s=20)}</div><div style="margin-left: 32px">{stat("The loan","never late",s=20)}</div></div>'
    P('SumBank','Money','Statements: for the bank',W,860,hd,g('minmax(0, 1.3fr) minmax(0, 1fr)',pp,a))
if __name__=='__main__':
    for W in (1440,1280):
        for p in (profit,worth,cash,bank): p(W)
