"""Stock at the level of the Money pages he had redrawn on the canvas: bands, a chart that answers the page, navy totals."""
from fs2 import *
def bar(v,mx,c='#8FA2CC',w=88): return f'<span style="display: inline-block; vertical-align: middle; width: {w}px; height: 6px; border-radius: 999px; background: #F1EEE8; overflow: hidden"><span style="display: block; width: {max(v/mx*100,1.5):.1f}%; height: 6px; background: {c}"></span></span>'
def seg(parts,h=36):
    t=sum(p[1] for p in parts)
    return f'<div style="display: flex; gap: 2px; height: {h}px; padding: 0 16px">'+''.join(f'<div style="width: {v/t*100:.2f}%; background: {c}; border-radius: 4px; display: flex; align-items: center; padding: 0 8px; box-sizing: border-box; overflow: hidden; color: {fc}; font-size: 12px; font-weight: 600; white-space: nowrap">{n if v/t>.1 else ""}</div>' for n,v,c,fc in parts)+'</div>'
def head3(t,s,r=''): return f'<div style="display: flex; align-items: flex-start; padding: 16px 16px 12px"><div><h2 style="font-size: 14px; font-weight: 700">{t}</h2><span style="display: block; margin-top: 4px">{t_(s)}</span></div><span style="margin-left: auto">{r}</span></div>'
SEL,OUT,DEAD='#47649F','#B8453A','#D99B66'
def strip(W):
    a=block('Where the stock money sits',head3('Where the stock money sits','23,222,000 at cost')+seg([('Selling',18152000,NAVY,'#fff'),('Not selling',4180000,DEAD,INK),('Running out',890000,OUT,'#fff')])+'<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 16px; gap: 16px">'+''.join(f'<div style="display: flex; gap: 8px"><span style="width: 8px; height: 8px; margin-top: 4px; border-radius: 2px; background: {c}; flex: none"></span><span>{t_(n)}<br>{M(v,INK,600,16)}<br>{t_(s)}</span></div>' for n,v,c,s in (('Selling, 40 items',18152000,NAVY,'78% of the money'),('Not selling, 2 items',4180000,DEAD,'60 days on the shelf'),('Running out, 4 items',890000,OUT,'76% of what we sell' if 0 else 'buy these first')))+'</div>')
    B=[('sheets','Iron sheet G28','243 sheets',9234000),('bag','Cement 50 kg','145 bags',4930000),('timber','Timber 2×4','112 pieces',1008000),('sheets','Ridge cap 3 m','24 pieces',648000)]
    assert sum(b[3] for b in B)==15820000
    b=block('To fill two weeks',head3('To fill two weeks','at the speed each one sells',M('15,820,000',INK,600,16))+'<div class="ln">'+''.join(f'<div class="r" style="height: 36px">{x_(n,INK,600)}{t_(q)}<span style="margin-left: auto">{bar(v,9234000,w=96)}</span><span style="width: 88px; {R}">{M(v)}</span></div>' for _,n,q,v in B)+'</div><div style="height: 8px"></div>')
    return g('minmax(0, 1.3fr) minmax(0, 1fr)',a,b).replace('align-items: start','align-items: stretch',1)
def reg3(W,sel,picked=(),q=''):
    sm=W==1280
    cols=[('Item','minmax(0, 1fr)','l'),('On shelf','76px','r'),('Lasts','56px','r'),('Sold, 30 d','64px','r'),('Cost','60px','r'),('Price','64px','r'),('Profit','52px','r'),('Value','132px' if not sm else '84px','r')]
    mx=8024302;R_=[]
    for g_,L,mo in G_:
        s=sum(x[7] or 0 for x in L)+(mo[1] if mo else 0);cnt={'Running out':4,'Selling':40,'Not selling':2}[g_]
        R_.append(('t',[f'<span style="font-weight: 700">{g_}</span> {t_(f"{cnt} items")}','','','','','','',M(s)]))
        for a,n,sh,la,so,co,pr,v in L:
            p=(pr-co)/pr*100;w=la=='2 days'
            val=M(v) if v else (M('0',SOFT,500) if v==0 else x_('not ours',SOFT))
            R_.append(('l',[f'<span style="display: flex; align-items: center; gap: 12px; margin-left: -16px">{art(a) if a else tile("box")}<span class="cut" style="font-weight: 600">{n}</span></span>',M(sh,BAD if sh[:2]=='0 ' else INK),chip('Out','bad') if la=='out' else M(la,WARN if w else SOFT,600 if w else 500),Q(str(so)) if so else DASH,Q(co),M(pr),M(f'{p:.1f}%',BAD if p<15 else SOFT,600 if p<15 else 500),'<span style="display: flex; align-items: center; justify-content: space-between">'+(bar(v,mx,DEAD if g_=='Not selling' else (OUT if g_=='Running out' else '#8FA2CC'),48) if v and not sm else '<span></span>')+val+'</span>'],n==sel))
        if mo: R_.append(('l',[x_(mo[0],SOFT)]+['']*6+[Q(mo[1])]))
    R_.append(('T',['<span style="font-weight: 700">Stock at cost</span>','','','','','','',M(23222000,'#fff',600,14 if sm else 16)]))
    return block('Stock register',head3('Stock register','46 items, 17 October 2026',t_('Uganda shillings'))+tools('Find an item, code or supplier','18 Sep to 17 Oct','Value',W=W)+table(cols,R_,48,pick=picked,srt='Value'))
def soldchart(W): return months('Cement sold each month',[('May',9.8),('Jun',11.2),('Jul',12.9),('Aug',13.4),('Sep',14.1),('17 Oct',11.5)],'Cement sold each month in millions, rising from 9.8 in May to 14.1 in September',h=96,w=336)
import stock2
def items3(W):
    for fn,name,mk in (('Stk','Items',stock2.items2),('StkPrice','Items: prices',stock2.prices2),('StkBuyers','Items: buyers',stock2.buyers2)):
        got={};old=stock2.P
        def cap(f_,h_,n_,W_,hh_,head,body,**k): got.update(head=head,body=body)
        stock2.P=cap;stock2.register=lambda s:'@@';mk(W);stock2.P=old
        pane=got['body'].split('@@',1)[1];pane=pane[:pane.rindex('</div>')]
        P(fn,'Stock',name,W,860,CSS2+got['head'],ip('All')+strip(W)+g('minmax(0, 1fr) 368px',reg3(W,'Cement 50 kg'),col(pane,soldchart(W))))
def buy3(W):
    w=box('Why spending rose','30 days before, against the last 30',fall([('Before',47100000,'s'),('Bought|more',3254000,'d'),('Iron|sheets up',520000,'d'),('PVC|pipe up',142000,'d'),('Ridge|cap up',60000,'d'),('Cement|down',-180000,'d'),('Last|30 days',50896000,'s')],700 if W==1440 else 600,h=130).replace('',''))
    return w
def zoomfall(W):
    st=[('Before',47100000,'s'),('Bought|more',3254000,'d'),('Iron|sheets',520000,'d'),('PVC|pipe',142000,'d'),('Ridge|cap',60000,'d'),('Cement',-180000,'d'),('Now',50896000,'s')]
    W_=560 if W==1440 else 480;h=140;lo=46e6;hi=51.2e6;sc=h/(hi-lo);y=lambda v:24+(hi-v)*sc;n=len(st);bw=52;gp=(W_-n*bw)/(n-1);run=0;o=''
    for i,(l,v,k) in enumerate(st):
        a,b=(lo,v) if k=='s' else (run,run+v);run=v if k=='s' else run+v;x=i*(bw+gp);t=min(y(a),y(b));hh=max(abs(y(a)-y(b)),2)
        if i<n-1: o+=f'<path d="M{x+bw:.1f} {y(run):.1f}h{gp:.1f}" stroke="#9AA3B5" stroke-dasharray="3 3"/>'
        tx=f'{v/1e6:.1f}M' if k=='s' else (f'{v/1e6:+.1f}M' if abs(v)>=1e6 else f'{v/1e3:+.0f}K').replace('-','−')
        o+=f'<rect x="{x:.1f}" y="{t:.1f}" width="{bw}" height="{hh:.1f}" rx="3" fill="{NAVY if k=="s" else ("#C9776C" if v>0 and i>1 else ("#8FA2CC" if i==1 else "#2E8B63"))}"/>'+(f'<path d="M{x-2:.1f} {24+h-14}l{bw/2+2} -6l{bw/2+2} 6" stroke="#fff" stroke-width="3" fill="none"/>' if k=='s' else '')+f'<text x="{x+bw/2:.1f}" y="{t-8:.1f}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="600" fill="{INK}">{tx}</text>'
        for j,w in enumerate(l.split('|')): o+=f'<text x="{x+bw/2:.1f}" y="{h+44+j*16}" text-anchor="middle" fill="{SOFT}">{w}</text>'
    return box('Why spending rose','30 days before, and the last 30',f'<div style="padding: 0 16px 16px"><svg role="img" aria-label="Spending rose from 47.1 to 50.9 million: 3.3 million from buying more, 0.7 from higher prices, less 0.2 from cheaper cement" viewBox="0 0 {W_} {h+64}" style="display: block; width: 100%" font-family="Figtree, sans-serif" font-size="12" font-weight="500">{o}</svg></div>',t_('bars cut at 46M'))
PC=(NAVY,'#47649F','#8FA2CC','#2E8B63','#D99B66','#C9C4BA')
def who3(W):
    S=more.SUP
    return block('Who we buy from',head3('Who we buy from','6 suppliers, 50,896,000')+seg([(n.split()[0],v,PC[i],'#fff' if i in (0,1) else INK) for i,(_,n,v,*_r) in enumerate(S)])+'<div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 24px; padding: 16px">'+''.join(f'<div style="display: flex; align-items: center; gap: 8px"><span style="width: 8px; height: 8px; border-radius: 2px; background: {PC[i]}; flex: none"></span><span class="cut" style="font-size: 13px; font-weight: 500">{n}</span><span style="margin-left: auto">{M(f"{v/50896000*100:.0f}%")}</span></div>' for i,(_,n,v,*_r) in enumerate(S))+f'</div><div class="r" style="margin-top: auto; height: 48px; box-shadow: inset 0 1px 0 #EFECE6">{two("One supplier only","nobody else sells it to us")}<span style="margin-left: auto">{M("7 items",WARN,600,14)}</span></div>','display: flex; flex-direction: column')
def topb(W): return g('minmax(0, 1fr) minmax(0, 1fr)',zoomfall(W),who3(W)).replace('align-items: start','align-items: stretch',1)
def byitem(W):
    cols=[('Item','minmax(0, 1fr)','l'),('Bought','88px','r'),('Was','60px','r'),('Now','60px','r'),('%','56px','r'),('Cost us','80px','r'),('Spent','160px' if W==1440 else '96px','r')]
    R_=[]
    for n,s,q,a,b,c,v in BU:
        R_.append(('l',[f'<span style="display: block; margin-left: -16px">{two(n,s)}</span>',M(q,INK,500),Q(a),M(b),M(pct(b,a),WARN if c>0 else (GOOD if c else SOFT),600 if c else 500),M(par(c),WARN if c>0 else (GOOD if c else SOFT)),'<span style="display: flex; align-items: center; justify-content: space-between">'+(bar(v,19760000,w=56) if W==1440 else '<span></span>')+M(v)+'</span>']))
    R_.append(('T',['<span style="font-weight: 700">Total</span>','','','','',M(542000,'#FFC58A'),M(50896000,'#fff',600,14 if W==1280 else 16)]))
    t=block('Purchases by item',head3('Purchases by item','18 September to 17 October 2026',t_('Uganda shillings'))+tools('Find an item or supplier','18 Sep to 17 Oct','Spent',W=W)+table(cols,R_,48,pick=(),srt='Spent'))
    n=lst('New price today',[li(tile('box'),'Y12 rebar 12 m','Kiseka, Moses 10:06',M(43500,INK,600,14),t_('was 42,000')),li('','If we buy the same','220 bars',M('+330,000',WARN,600,14),t_('a month'))])
    b=lst('Supplier book',[li('',a,'',M(c,d),h=40) for a,c,d in (('Cheapest on something','5',INK),('Gave a price, never cheapest','3',INK),('No price yet','51',INK),('Prices older than 30 days','3',WARN))],t_('59'))
    P('Buy','Stock','Purchases by item',W,860,CSS2+phead(),pp('By item')+topb(W)+g('minmax(0, 1fr) 368px',t,col(n,b)))
def bysup(W):
    got={};old=stock2.P
    def cap(f_,h_,n_,W_,hh_,head,body,**k): got.update(body=body)
    stock2.P=cap;stock2.sup(W);stock2.P=old
    i=got['body'].index('aria-label="Namanve Sheets"');pane=got['body'][got['body'].rindex('<section',0,i):];pane=pane[:pane.rindex('</div>')]
    cols=[('Supplier','minmax(0, 1fr)','l'),('Bills','40px','r'),('Brings it','72px','r'),('Gives back','72px','r'),('Spent','160px' if W==1440 else '96px','r'),('We owe','88px','r')]
    R_=[('l',[f'<span style="display: flex; align-items: center; gap: 12px; margin-left: -16px">{face(k)}{two(n,w_)}</span>',Q(str(b)),x_(d,SOFT),Q(gb) if gb else DASH,'<span style="display: flex; align-items: center; justify-content: space-between">'+(bar(v,21380000,w=56) if W==1440 else '<span></span>')+M(v)+'</span>',M(o) if o else DASH],k=='NS') for k,n,v,w_,d,b,gb,o in more.SUP]
    R_.append(('T',['<span style="font-weight: 700">Total</span>',M('30','#fff'),'','',M(50896000,'#fff',600,14 if W==1280 else 16),M(4168000,'#fff')]))
    t=block('Purchases by supplier',head3('Purchases by supplier','18 September to 17 October 2026',t_('Uganda shillings'))+tools('Find a supplier','18 Sep to 17 Oct','Spent',W=W)+table(cols,R_,48,pick=(),srt='Spent'))
    m_=months('Spent with Namanve each month',[('May',15.1),('Jun',16.4),('Jul',17.8),('Aug',18.2),('Sep',19.9),('17 Oct',13.7)],'Spent with Namanve each month in millions, rising from 15.1 in May to 19.9 in September',h=120,w=890 if W==1440 else 740)
    P('BuySup','Stock','Purchases by supplier',W,860,CSS2+phead(),pp('By supplier')+g('minmax(0, 1fr) 368px',col(t,m_),pane))
if __name__=='__main__':
    for W in (1440,1280):
        for p in (items3,byitem,bysup): p(W)
