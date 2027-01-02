"""The list tools in use: a search, rows picked, and printing a range."""
from first3 import *
import stock3,windows as wn
def parts(W):
    got={};old=stock3.P
    def cap(fn,h_,n_,W_,hh_,head,body,**k): got.setdefault(fn,(head,body))
    stock3.P=cap;stock3.items3(W);stock3.P=old
    return got['Stk']
hl=lambda n,q:re.sub(f'(?i)({q})',r'<mark style="background: #FFF0CC; color: inherit; border-radius: 4px">\1</mark>',n)
def search(W):
    import stock2
    old=stock3.G_
    D={x[1]:x for g_,L,_ in old for x in L}
    R_=[('Iron sheet G28','sheets','Iron sheets, Namanve','0 sheets',chip('Out','bad'),520,38000,47500,0),('Ridge cap 3 m','sheets','Iron sheets, Namanve','4 pieces',M('2 days',WARN),60,27000,33750,108000),('Y12 iron bar','','also Y12 rebar, Kiseka','164 bars',Q('22 days'),220,43500,52500,7134000),('Flat iron 40 mm','','Steel, Kiseka','38 pieces',Q('31 days'),36,21000,26250,798000)]
    cols=[('Item','minmax(0, 1fr)','l'),('On shelf','76px','r'),('Lasts','56px','r'),('Sold, 30 d','64px','r'),('Cost','60px','r'),('Price','64px','r'),('Value','84px','r')]
    rows_=[('l',[f'<span style="display: flex; align-items: center; gap: 12px; margin-left: -16px">{art(a) if a else tile("box")}<span class="cut" style="display: flex; flex-direction: column"><span style="font-weight: 600">{hl(n,"iron")}</span><span class="cut" style="font-size: 12px; font-weight: 500; color: {SOFT}">{hl(s,"iron")}</span></span></span>',M(sh,BAD if sh[:2]=='0 ' else INK),la,Q(str(so)),Q(c),M(p),M(v) if v else M('0',SOFT,500)]) for n,a,s,sh,la,so,c,p,v in R_]
    tot=sum(r[-1] for r in R_);assert tot==8040000
    rows_.append(('T',['<span style="font-weight: 700">4 found</span>','','','','','',M(tot,'#fff',600,14)]))
    pick=f'<div style="display: flex; align-items: center; gap: 12px; height: 48px; padding: 0 16px; background: #EEF1F7"><span style="font-size: 13px; font-weight: 700">2 picked</span>{M(7242000)}<span style="margin-left: auto; display: flex; gap: 8px">{bt("Print these","print")}{bt("Labels")}{bt("Ask for prices")}{bt("Export","out")}<button type="button" class="b" aria-label="Clear" style="width: 36px; padding: 0; justify-content: center">{ic("x")}</button></span></div>'
    t=block('Stock register',head3('Stock register','4 of 46 items',t_('Uganda shillings'))+tools('Find an item','18 Sep to 17 Oct','Value','4 found','iron',W)+pick+table(cols,rows_,56,pick=(1,2),srt='Value'))
    hd,_b=parts(W)
    f_=lambda l,o,on:f'<fieldset style="margin: 0; padding: 0; border: 0"><legend style="padding: 0; margin-bottom: 8px; font-size: 12px; font-weight: 600; color: {SOFT}">{l}</legend><div style="display: flex; flex-wrap: wrap; gap: 8px">'+''.join(f'<button type="button" class="f" aria-pressed="{"true" if x in on else "false"}">{x}</button>' for x in o)+'</div></fieldset>'
    fl=wn.win('Filter',wn.pad(f_('State',('Running out','Selling','Not selling'),()),f_('Supplier',('Namanve','Kiseka','Nakawa','Owino','2 more'),('Namanve','Kiseka')),f_('Category',('Iron sheets','Steel','Cement','Plumbing'),()),wn.two_(wn.fld('Value from','100,000'),wn.fld('To',''))),bt('Clear')+wn.go('Show 4'))
    so=wn.win('Sort by',wn.ln(*[f'<button type="button" class="r" style="height: 40px"><span style="font-weight: {700 if i==0 else 500}">{n}</span><span style="margin-left: auto">{wn.yes if i==0 else ""}</span></button>' for i,n in enumerate(('Value, highest first','Runs out first','Sells most','Profit, lowest first','Name, A to Z'))]))
    P('UseSearch','Stock','Items: searching and picking',W,860,CSS2+hd,ip('All')+g('minmax(0, 1fr) 368px',t,col(fl,so)))
def printer(W):
    hd,body=parts(W)
    L=[('Iron sheet G28',520,'0 sheets',0),('Timber 2×4',240,'0 pieces',0),('Cement 50 kg',360,'23 bags',782000),('Ridge cap 3 m',60,'4 pieces',108000)]
    sheet_=f'<div style="background: #F1EEE8; padding: 24px"><div style="background: #fff; padding: 24px; box-shadow: 0 1px 2px rgba(22,32,60,.05), 0 6px 16px rgba(22,32,60,.06)"><div style="display: flex"><span>{t_("Mukasa Hardware",14,INK,700)}<br>{t_("Stock register, running out")}</span><span style="margin-left: auto; {R}">{t_("18 September to 17 October 2026")}<br>{t_("page 1 of 1")}</span></div><div style="margin-top: 16px; box-shadow: inset 0 2px 0 {INK}"><div style="display: flex; align-items: center; height: 32px">{t_("Item",12,SOFT,600)}<span style="margin-left: auto">{t_("Sold",12,SOFT,600)}</span><span style="width: 88px; {R}">{t_("On shelf",12,SOFT,600)}</span><span style="width: 88px; {R}">{t_("Value",12,SOFT,600)}</span></div>'+''.join(f'<div style="display: flex; align-items: center; height: 32px; box-shadow: inset 0 1px 0 {INK if i==0 else "#EFECE6"}"><span style="font-size: 13px; font-weight: 500">{n}</span><span style="margin-left: auto">{Q(str(q))}</span><span style="width: 88px; {R}">{M(s)}</span><span style="width: 88px; {R}">{M(v) if v else M("0",SOFT,500)}</span></div>' for i,(n,q,s,v) in enumerate(L))+f'<div style="display: flex; align-items: center; height: 36px; box-shadow: inset 0 1px 0 {INK}"><span style="font-size: 13px; font-weight: 700">Value</span><span style="margin-left: auto">{M(890000)}</span></div></div></div></div>'
    f_=lambda l,o,on:wn.ch(l,o,on)
    left=wn.pad(f_('Which items',('2 picked','Running out, 4','All 46'),'Running out, 4'),f_('Dates',('Today','This week','This month','30 days','Choose'),'30 days'),wn.two_(wn.fld('From','18 September 2026'),wn.fld('To','17 October 2026')),f'<div><span style="display: block; margin-bottom: 8px; font-size: 12px; font-weight: 600; color: {SOFT}">Columns</span><div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">'+''.join(f'<span style="display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 500">{tick(on)}{n}</span>' for n,on in (('On shelf',1),('Value',1),('Sold',1),('Lasts',0),('Cost',0),('Price',0)))+'</div></div>',f_('Paper',('A4','80 mm roll','PDF'),'A4'))
    w=f'<div aria-hidden="true" style="position: absolute; inset: 56px 0 0 76px; background: rgba(12,19,38,.4)"></div><div style="position: absolute; top: 120px; left: 50%; transform: translateX(-50%); width: 880px">{wn.win("Print the stock register","<div style=\"display: grid; grid-template-columns: 400px minmax(0, 1fr)\">"+left+sheet_+"</div>",CA_+wn.go("Print 1 page"),"cost and profit are left off")}</div>'
    P('UsePrint','Stock','Items: print a range',W,860,CSS2+hd,body,over=w)
CA_=bt('Cancel')
if __name__=='__main__':
    for W in (1440,1280): search(W);printer(W)
