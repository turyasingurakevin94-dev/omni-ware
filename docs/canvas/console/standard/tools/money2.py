"""Money > Assets and loans, and Day check, each from its own question."""
from topay2 import *
def loan(b,p=687500):
    L=[];I=0
    while b>.5:
        i=round(b*.0125);q=min(p,b+i);b=b+i-q;I+=i;L.append((q,i,b))
    return L,I
FULL,INT=loan(7500000);EARLY,INT2=loan(6500000)
def hd2(tab,terms,ans,right,sel=False,bad=None):
    s=sumhead('',terms,ans,right,asel=sel);i=s.index('<div style="margin-top: 4px">');j=s.index('</div></div>',i)+12
    s=(s[:i]+s[j:]).replace(title(first(MT,0),right),title(first(MT,tab),right))
    return s.replace(f'color: {MINT}">{unit(ans[1])}',f'color: {bad}">{unit(ans[1])}') if bad else s
T=[(TI('truck'),'Isuzu truck','Ssali drives it',24500000,7500000),(TI('fuel'),'Motorcycle, Bajaj','Denis rides it',3100000,0),(TI('box'),'Shelves and racks','in the store',1500000,0),(TI('gear'),'Cutting machine','in the yard',1250000,0),(TI('print'),'Computer and printer','at the counter',1050000,0)]
assert sum(t[3] for t in T)==31400000
def things(sel):
    r=lambda i,t:f'<button type="button" class="r{" sl" if i==sel else ""}" aria-pressed="{"true" if i==sel else "false"}" style="height: 56px">{t[0]}{two(t[1],t[2])}<span style="margin-left: auto; width: 112px; {R}">{M(t[3],INK,600,14)}</span><span style="width: 112px; {R}">{M(t[4],INK,600,14) if t[4] else DASH}</span><span style="width: 112px; {R}">{M(t[3]-t[4],GOOD if t[4] else INK,600,14)}</span></button>'
    h=f'<div class="r" style="height: 32px">{t_("Thing")}'+''.join(f'<span style="{"margin-left: auto; " if i==0 else ""}width: 112px; {R}">{t_(x)}</span>' for i,x in enumerate(('Worth','Owed','Ours')))+'</div>'
    return block('What we own',H('What we own')+h+'<div class="ln end">'+''.join(r(i,t) for i,t in enumerate(T))+'</div>')
AH=lambda:hero(first(MT,2),nbt('Add a thing','plus')+nbt('Add a loan','plus'),focal('Ours','23,900,000',o_('after the loan')),[('Worth today','31,400,000',dict(sub='42,050,000 paid')),('Owed on them','7,500,000',dict(sub='Centenary Bank')),('Next payment','687,500',dict(sub='Wed 28 October')),('Lost value','412,000',dict(sub='in October'))])
def truck(W):
    d=['Wed 28 October','Sat 28 November','Mon 28 December']
    b=block('Isuzu truck',big('Isuzu truck','7,500,000 owed',chip('never late','good'),f'clear in {("September 2027" if len(FULL)==12 else "?")}',bt('Agreement','clip'))+f'<div style="display: flex; align-items: center; gap: 12px; padding: 12px 16px; background: #FBFAF7; box-shadow: inset 0 1px 0 #EFECE6, inset 0 -1px 0 #EFECE6">'+f'<span style="color: {SOFT}">−</span>'.join([f'<span>{t_("Borrowed")}<br>{M(15000000,INK,600,14)}</span>',f'<span>{t_("Paid off, 12 of 24")}<br>{M(7500000,INK,600,14)}</span>'])+f'<span style="color: {SOFT}">=</span><span>{t_("Still owed")}<br>{M(7500000,INK,600,14)}</span></div><div class="ln">'+''.join(f'<div class="r" style="height: 48px">{two(x,f"{f(FULL[i][1])} of it is interest")}<span style="margin-left: auto">{M(FULL[i][0],INK,600,14)}</span></div>' for i,x in enumerate(d))+f'<div class="r" style="height: 48px">{x_("9 more")}<span style="margin-left: auto">{bt("All 12")}</span></div></div>')
    e=lst('If you pay early',[li('','1,000,000 now','one payment less' if len(FULL)-len(EARLY)==1 else f'{len(FULL)-len(EARLY)} payments less',M(f(INT-INT2)+' saved',GOOD,600,14)),li('','Interest still to come','if nothing changes',M(INT,INK,600,14))])
    P('Own','Money','Assets and loans',W,860,CSS+AH(),g('minmax(0, 1.25fr) minmax(0, 1fr)',things(0),col(b,e)))
def bike(W):
    b=block('Motorcycle',big('Motorcycle, Bajaj','3,100,000',chip('ours','good'),'nothing owed',bt('It is gone'))+'<div class="ln end">'+li('','Paid','January 2025',M(4800000,INK,600,14))+li('','Loses each month','',M(81000,INK,600,14))+li('','Lasts to','4 years',x_('January 2029',INK,600))+li(face('DO'),'Denis Okello','rides it','')+'</div>')
    P('OwnBike','Money','Assets: one thing pressed',W,860,CSS+AH(),g('minmax(0, 1.25fr) minmax(0, 1fr)',things(1),b))
def day(W):
    B=[(face('LB'),'Lubowa Builders','mobile, 09:31',276000,'267,000',BAD),(face('MR'),'Mukono Roofing','<span class="m">#0560</span>, from Peter, 11:25',510000,'nothing',WARN),(face('PS'),'Peter Sserwadda','cash for <span class="m">#0560</span>, 16:20',210000,'nothing',WARN)]
    h=f'<div class="r" style="height: 32px">{t_("Who")}<span style="margin-left: auto; width: 120px; {R}">{t_("Books say")}</span><span style="width: 120px; {R}">{t_("Group says")}</span></div>'
    a=block('Not the same',H('Not the same')+h+'<div class="ln end">'+''.join(f'<button type="button" class="r{" sl" if i==0 else ""}" aria-pressed="{"true" if i==0 else "false"}" style="height: 56px">{fc}{two(n,s)}<span style="margin-left: auto; width: 120px; {R}">{M(v,INK,600,14)}</span><span style="width: 120px; {R}">{M(gs,t,600,14)}</span></button>' for i,(fc,n,s,v,gs,t) in enumerate(B))+'</div>')
    ok=block('The same',f'<button type="button" class="r" style="height: 56px"><span style="color: {GOOD}; display: flex">{ic("check",20)}</span>{two("The same","4 orders, 7 payments")}<span style="margin-left: auto; display: flex; align-items: center; gap: 12px">{M("11 lines",INK,600,14)}<span style="color: {SOFT}; display: flex">{ic("down")}</span></span></button>')
    wk=lst('This week',[li('',d,'',x_(r,c,600 if c!=SOFT else 500),h=40) for d,r,c in (('Mon 12 October','all the same',SOFT),('Tue 13 October','all the same',SOFT),('Wed 14 October','1 not the same',WARN),('Thu 15 October','all the same',SOFT),('Fri 16 October','all the same',SOFT))])
    bub=lambda who_,x,w,on=0:f'<div style="align-self: flex-start; max-width: 86%; padding: 12px; border-radius: 12px; background: #fff; {"box-shadow: inset 0 0 0 2px "+BAD if on else ""}"><span style="display: block; font-size: 12px; font-weight: 700; color: {SOFT}">{who_}</span><span style="display: block; margin-top: 4px; font-size: 13px; font-weight: 500; line-height: 20px">{x}</span><span style="display: block; margin-top: 4px; {R}; font-size: 12px; color: {SOFT}">{w}</span></div>'
    c=block('Lubowa Builders',big('Lubowa Builders','9,000 apart','','payment for the bill of 22 September')+f'<div style="background: #EDE7DD; padding: 16px; display: flex; flex-direction: column; gap: 12px">{bub("Brian, in the group","Lubowa Builders paid 267,000 mobile money",  "09:33",1)}</div>'+'<div class="ln end">'+li(tile('phone'),'MTN MoMo got','09:31',M(276000,GOOD,600,14))+li(face('EA'),'Books','Esther, 09:31',M(276000,INK,600,14))+f'<div class="r" style="height: 48px"><span style="font-weight: 700">The books are right</span><span style="margin-left: auto">{t_("two numbers swapped",13)}</span></div></div>')
    P('Day','Money','Day check',W,860,CSS+hero(first(MT,3),nbt('Read the group again','retry'),focal('Not the same','3<span class="uw" style="margin-left: 8px; font-size: 20px; letter-spacing: -.01em">of 14 lines</span>',o_('Sat 17 October'),AMB),[('Orders in the books','4,377,500',dict(sub='5 orders')),('Money in the books','4,906,000',dict(sub='9 payments')),('Slowest to post','6 min',dict(sub='the 11 that agree'))]),g('minmax(0, 1.25fr) minmax(0, 1fr)',col(a,ok,wk),c))
if __name__=='__main__':
    print(len(FULL),INT,len(EARLY),INT-INT2)
    for W in (1440,1280):
        for p in (truck,bike,day): p(W)
