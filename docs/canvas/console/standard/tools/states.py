import re,desk
from pages import *
W=1440
sk=lambda w,h,x='':f'<span class="sk" style="width: {w if isinstance(w,str) else str(w)+"px"}; height: {h}px{"; "+x if x else ""}"></span>'
def calm(i,a,b,btn='',go=False): return f'<section class="c" style="flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; min-height: 400px">{face(i,64) if len(i)==2 and i.isupper() else tile(i,s=64).replace("width=\"16\" height=\"16\"","width=\"28\" height=\"28\"").replace("border-radius: 9px","border-radius: 999px")}<h2 style="font-size: 16px; font-weight: 700; margin-top: 8px">{a}</h2><p style="font-size: 13px; font-weight: 500; color: {SOFT}">{b}</p>{f"<button type=\"button\" class=\"b\" style=\"margin-top: 8px\">{btn}</button>" if btn else ""}</section>'
row=lambda: f'<div class="r">{sk(32,32,"border-radius: 999px")}{sk("40%",12)}<span style="margin-left: auto">{sk(80,12)}</span></div>'
blk=lambda n,x='':f'<section class="c" style="{x}"><div class="h">{sk(112,12)}</div><div class="ln">{"".join(row() for _ in range(n))}</div></section>'
fh=lambda l,n:f'<div style="display: flex; align-items: flex-end; gap: 32px"><div style="width: 232px; flex: none"><span style="display: block; font-size: 13px; font-weight: 600; color: {ON}">{l}</span>{sk(184,32,"margin-top: 8px")}</div><div style="display: flex; gap: 48px">'+''.join(f'<div>{sk(64,12)}{sk(104,20,"margin-top: 8px")}</div>' for _ in range(n))+'</div></div>'
T1=title([('Today','')])
# loading: the page's own shape, in place
page('TodayLoading','Today','Today, loading',W,800,f'<div style="display: flex; align-items: flex-end; gap: 32px"><div style="width: 328px; flex: none; display: flex; flex-direction: column; gap: 32px"><h1 style="font-size: 20px; font-weight: 700; line-height: 36px">Today</h1><div><span style="font-size: 13px; font-weight: 600; color: {ON}">Sold in October</span>{sk(200,32,"margin: 8px 0")}{sk(160,24)}</div></div>{sk("100%",168)}</div><div style="display: flex; gap: 32px; padding-top: 16px"><div style="width: 328px; flex: none">{sk(80,12)}{sk(128,20,"margin: 8px 0")}{sk(112,12)}</div>'+''.join(f'<div style="flex: 1">{sk(80,12)}{sk(112,20,"margin: 8px 0")}{sk(96,12)}</div>' for _ in range(4))+'</div>',f'<div style="display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 16px">{blk(5)}{blk(5)}</div>{blk(1)}')
ld=lambda n:f'<div class="k">'+f'<span style="display: flex; gap: 12px; align-items: center">{sk(32,32,"border-radius: 999px")}{sk("60%",12)}</span>{sk("80%",12)}{sk(88,24,"border-radius: 999px")}</div>'
page('OrdersLoading','Orders','Order tracking, loading',W,800,title(OT)+fh('Waiting',2),'<div style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px">'+''.join(f'<section class="lane" style="height: 412px; box-sizing: border-box"><div style="display: flex; align-items: center; gap: 8px; height: 24px; padding: 0 8px"><h2 style="font-size: 14px; font-weight: 700">{s}</h2></div>{ld(0)*n}</section>' for s,n in zip(STAGE,(1,1,3,1,3)))+f'</div><div style="display: grid; grid-template-columns: 42fr 33fr 25fr; gap: 16px; margin-top: 8px">{blk(3)}{blk(3)}{blk(3)}</div>')
page('CustomersLoading','People','Customers, loading',W,760,title(PT)+fh('Owed to us',4),f'<div style="display: flex; gap: 8px">{"".join(sk(w,32,"border-radius: 999px") for w in (64,72,88,104,64,112))}</div><section class="c"><div style="height: 36px"></div><div class="ln">{"".join(row() for _ in range(9))}</div></section>')
# empty: a new shop
page('TodayEmpty','Today','Today, new shop',W,800,f'<div style="display: flex; align-items: flex-end; gap: 32px"><div style="width: 328px; flex: none; display: flex; flex-direction: column; gap: 32px"><h1 style="font-size: 20px; font-weight: 700; line-height: 36px">Today</h1>{focal("Sold in October","0",t_("no goal set",13,ON))}</div></div>',calm('sun','No sales yet','The first order shows here.'))
page('OrdersEmpty','Orders','Order tracking, no orders',W,800,title(OT)+f'<div class="hd">{focal("Waiting","0 orders".replace(" orders","<span style=\"margin-left: 8px; font-family: Figtree, sans-serif; font-size: 20px\">orders</span>"))}</div>',calm('bill','No orders yet','Sales takes them on the phone.'))
page('CustomersEmpty','People','Customers, none',W,760,title(PT)+f'<div class="hd">{focal("Owed to us","0")}</div>',calm('people','No customers yet','Sales adds them on the phone.'))
# a filter that finds nobody
# error: it names itself, one thing to do
page('TodayError','Today','Today, error',W,800,T1,calm('alert','Today did not load','The shop’s books are safe.','Try again'))
page('OrdersError','Orders','Order tracking, error',W,800,title(OT),calm('alert','Orders did not load','Nothing was lost.','Try again'))
page('CustomersError','People','Customers, error',W,760,title(PT),calm('alert','Customers did not load','Nothing was lost.','Try again'))
# no signal: last figures stay, marked; what needs the network rests
import shutil,os
def again(src,dst,fn):
    s=open(f'project/{src}.dc.html').read();s=fn(s);open(f'project/{dst}.dc.html','w').write(s)
desk.OFF=True
for a in ('Main','Orders','Customers'): shutil.copy(f'project/{a}.dc.html',f'/tmp/{a}')
todayA(W);orders(W);customers(W)
for a,b in (('Main','TodayOffline'),('Orders','OrdersOffline'),('Customers','CustomersOffline')):
    shutil.move(f'project/{a}.dc.html',f'project/{b}.dc.html');shutil.move(f'/tmp/{a}',f'project/{a}.dc.html')
desk.OFF=False
# very long names, very large figures
LONG={'Kyaligonza &amp; Sons':'Kyaligonza, Sons and Daughters General Hardware Ltd','Mukono Roofing':'Mukono Roofing and Building Materials Supply Company','Kato Construction':'Kato Construction, Engineering and Plant Hire (U) Ltd','Grace<':'Grace Nakimuli Akello<','Kireka':'Kireka, opposite the old market','Musa<':'Musa Kiggundu Ssemakula<'}
def big(s):
    a,b=s.split('</helmet>',1);b,c=b.split('</x-dc>',1)
    for k,v in LONG.items(): b=b.replace(k,v)
    b=re.sub(r'(?<![\d,.])\d{1,3}(?:,\d{3})+(?![\d,])',lambda x:f"{int(x[0].replace(',',''))*100:,}",b)
    return a+'</helmet>'+b+'</x-dc>'+c
for a,b in (('Today1280','TodayLong'),('Orders1280','OrdersLong'),('Customers1280','CustomersLong')): again(a,b,big)
# the pieces, in every state
lab=lambda x:f'<span style="display: block; font-size: 12px; font-weight: 600; color: {SOFT}; margin-bottom: 8px">{x}</span>'
FO='outline: 2px solid #1A5A8A; outline-offset: 2px'
def fo(h): return h.replace('style="',f'style="{FO}; ',1) if 'style="' in h.split('>')[0] else h.replace('>',f' style="{FO}">',1)
cd=lambda cls='':card('Packing','#0553','GS','Ggaba Stores','Ggaba','775,000','1h 10','2h','Joy packing','plain',t_('0 of 1'),cls=cls)
btn=lambda cls,x:f'<button type="button" class="b {cls}">{x}</button>'
four=lambda a,b,c,d:f'<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px">'+''.join(f'<div>{x}</div>' for x in (a,b,c,d))+'</div>'
hd=four(*[f'<span style="font-size: 14px; font-weight: 700">{x}</span>' for x in ('At rest','Hover','Focus','Selected or off')])
rr=f'<table class="t"><thead><tr>'+''.join(f'<th scope="col" style="width: {w}%">{n}</th>' for n,w in [('Row',25),('Standing',13),('Owes',11),('Oldest bill',11),('Last order',12),('Bought',12),('Change',8),('Profit',8)])+'</tr></thead><tbody>'+cust_row(CU[1])+cust_row(CU[2],'hov')+cust_row(CU[3]).replace('<a href="Customer.dc.html" style="','<a href="Customer.dc.html" style="outline: 2px solid #1A5A8A; outline-offset: -1px; border-radius: 9px; ')+cust_row(CU[4],'sel')+'</tbody></table>'
body=hd+four(cd(),cd('hov'),fo(cd()),cd('on'))+four(btn('go','Morning meeting'),btn('go hov','Morning meeting'),fo(btn('go','Morning meeting')),'<button type="button" class="b go" disabled>Morning meeting</button>')+four(btn('','Cash plan'),btn('hov','Cash plan'),fo(btn('','Cash plan')),'<button type="button" class="b" disabled>Cash plan</button>')+four(pill('Owing','5'),pill('Owing','5',cls='hov'),fo(pill('Owing','5')),pill('Owing','5',True))+f'<section class="c">{rr}</section>'
page('Pieces','','Pieces in every state',W,760,title([('Pieces','')])+f'<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 24px; align-items: center">{"".join(f"<div>{x}</div>" for x in (stat("Not posted","1",s=20,btn=False),stat("Not posted","1",s=20,btn=False,cls="hov"),stat("Not posted","1",s=20,btn=False).replace("class=\"st \"","class=\"st \" style=\"outline: 2px solid #fff; outline-offset: 2px\""),stat("Not posted","1",s=20,btn=True)))}</div>',body)
