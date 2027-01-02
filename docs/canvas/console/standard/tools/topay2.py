"""Money > To pay, from its own question: will the cash last, and what closes the gap?"""
from sums import *
import sums
D=[('Mon 19 Oct',face('KF'),'Katwe Fabricators','4 wheelbarrows sold for them',380000),('Tue 20 Oct',TI('home'),'Rent','Mr Kasozi, October',1200000),('',face('OP'),'Owino Plumbing','PVC pipe, bill 118',448000),('Sat 24 Oct',face('NS'),'Namanve Sheets','Iron sheets, bill 2207',2660000),('Wed 28 Oct',TI('bank'),'Centenary Bank','loan, 13 of 24',687500),('Sat 31 Oct',face('NC'),'Nakawa Cement Depot','cement, bill 0951',680000),('',TI('people'),'Wages','11 people, October',9100000)]
assert sum(d[4] for d in D)==15155500
def lst_(sel):
    left=12249000;o=''
    for i,(d,a,n,b,v) in enumerate(D):
        if v>left: o+=f'<div style="display: flex; align-items: center; height: 40px; padding: 0 16px; background: {NAVY}; color: #fff"><span style="font-size: 13px; font-weight: 700">Cash ends here</span><span style="margin-left: auto; font-size: 13px; font-weight: 500; color: #DDE3F0">{f(left)} left for {f(v)}</span></div>'
        left-=v;s=left<0
        o+=f'<button type="button" class="r{" sl" if i==sel else ""}" aria-pressed="{"true" if i==sel else "false"}" style="height: 56px"><span style="width: 76px; flex: none">{x_(d,SOFT)}</span>{a}{two(n,b)}<span style="margin-left: auto">{M(v,INK,600,14)}</span><span style="width: 104px; {R}">{M(("−" if s else "")+f(abs(left)),BAD if s else SOFT,600 if s else 500)}</span></button>'
    assert left==-2906500
    return block('To pay',H('To pay',f'<button type="button" class="f" aria-pressed="true">To pay <span class="m" style="margin-left: 4px">7</span></button><button type="button" class="f" aria-pressed="false">Paid <span class="m" style="margin-left: 4px; color: {SOFT}">31</span></button>')+f'<div class="r" style="height: 32px">{t_("Day")}<span style="margin-left: auto">{t_("Amount")}</span><span style="width: 104px; {R}">{t_("Cash left")}</span></div><div class="ln">{o}</div>')
def head(a,short): return hero(first(MT,1),nbt('To 31 October','calendar')+nbt('Export','out'),focal('Short by 31 October','2,906,500',o_('cash ends Sat 31 October'),ROSE),[('Cash in hand','12,249,000',dict(sub='bank, mobile, drawer')),('To pay','15,155,500',dict(sub='7 payments')),('Next 7 days','4,688,000',dict(sub='4 payments'))])
def bridge(W):
    import fs2
    return fs2.box('Cash after each payment','to 31 October, then if the four customers pay',fs2.fall([('Now',12249000,'s'),('Katwe',-380000,'d'),('Rent',-1200000,'d'),('Owino',-448000,'d'),('Namanve',-2660000,'d'),('Loan',-687500,'d'),('Nakawa',-680000,'d'),('Wages',-9100000,'d'),('31 Oct',-2906500,'s'),('Customers|pay',3608750,'d'),('Left',702250,'s')],1284 if W==1440 else 1124,h=170))
def page_(fn,name,W,a,short,sel,right): P(fn,'Money',name,W,860,CSS+head(a,short),g('minmax(0, 1.25fr) minmax(0, 1fr)',lst_(sel),right)+(bridge(W) if short else ''))
def gap(W):
    C=[('KS','Kyaligonza &amp; Sons','Grace asked Sun 11 October',1450000,chip('17 days late','bad')),('GS','Ggaba Stores','Thu 22 October',1615000,''),('MR','Mukono Roofing','Mon 26 October',214000,''),('LB','Lubowa Builders','Tue 27 October',329750,'')]
    assert sum(c[3] for c in C)==3608750 and 3608750-2906500==702250
    c=block('Who can close it',big('Who can close it','3,608,750','','due before 31 October',bt('Customers'))+'<div class="ln">'+''.join(li(face(k),n,s,f'<span style="display: inline-flex; align-items: center; gap: 12px">{x}{M(v,INK,600,14)}</span>',h=56) for k,n,s,v,x in C)+f'</div><div class="r" style="height: 56px; box-shadow: inset 0 2px 0 {INK}"><span style="font-weight: 700">If all four pay</span><span style="margin-left: auto">{M("702,250 left",GOOD,600,16)}</span></div>')
    page_('Pay','To pay',W,0,True,None,c)
def wages(W):
    Y=[('RN','Ruth Nakato','Manager',1400000),('EA','Esther Auma','Accounts',1000000),('GA','Grace Akello','Sales',900000),('DO','Denis Okello','Buyer',850000),('ML','Moses Lubega','Sourcing',850000),('BO','Brian Ouma','Sales',800000),('FN','Faith Nambi','Sales, 1 day leave',800000),('MK','Musa Kiggundu','Store',800000),('JN','Joy Namata','Store',600000),('SS','Ssali','Driver',550000),('HA','Hassan','Driver, 2 days sick',550000)]
    assert sum(y[3] for y in Y)==9100000
    page_('PayWages','To pay: wages open',W,1,False,6,block('Wages',big('Wages','9,100,000',chip('2,906,500 short','bad'),'Sat 31 October')+'<div class="ln end">'+''.join(f'<a class="r" href="Person.dc.html" style="height: 40px">{face(k,24)}<span style="font-weight: 600">{n}</span>{t_(b)}<span style="margin-left: auto">{M(v)}</span></a>' for k,n,b,v in Y)+'</div>'))
def rent(W):
    page_('PayRent','To pay: rent open',W,1,False,1,block('Rent',big('Rent','1,200,000',chip('enough cash','good'),'Tue 20 October',bt('Change'))+'<div class="ln end">'+li('','Mr Kasozi','shop and yard, Kampala',x_('the 20th, each month',SOFT))+li('','Agreement ends','31 December 2026',chip('75 days left','warn'))+li('','Deposit he holds','',M(1200000,INK,600,14))+li('','Paid this year','9 months, none late',M(10800000,INK,600,14))+'</div>'))
if __name__=='__main__':
    for W in (1440,1280):
        for p in (gap,wages,rent): p(W)
