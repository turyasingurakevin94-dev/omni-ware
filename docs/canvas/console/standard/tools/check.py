import sys,glob,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from render import flat
from playwright.sync_api import sync_playwright
JS='''()=>{const o=[];const vis=e=>e.getClientRects().length;
document.querySelectorAll('.m').forEach(e=>{let p=e.parentElement;while(p&&p!==document.body){const s=getComputedStyle(p);if(s.overflowX!='visible'){const a=e.getBoundingClientRect(),b=p.getBoundingClientRect();if(a.right>b.right+1||a.left<b.left-1)o.push('CUT FIGURE '+e.textContent);break}p=p.parentElement}});
document.querySelectorAll('td .m').forEach(e=>{const t=e.closest('td');const q=getComputedStyle(t);if(e.getBoundingClientRect().width>t.clientWidth-parseFloat(q.paddingLeft)-parseFloat(q.paddingRight)+1)o.push('CUT CELL '+t.textContent)});
const sizes=new Set(),L=c=>{c=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const P=s=>{const n=(s.match(/[\\d.]+/g)||[]).map(Number);return n.length<4?[...n,1]:n};
const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const e=n.parentElement;if(!vis(e)||e.closest('svg,style,.v,[aria-hidden]')&&!e.closest('button,a,th'))continue;const s=getComputedStyle(e);sizes.add(+s.fontSize.replace('px',''));
let bg=null,st=[],q=e;while(q){const t=getComputedStyle(q);let c=P(t.backgroundColor);if(t.backgroundImage.includes('gradient'))c=[36,58,107,1];if(c[3]>0)st.push(c);if(c[3]==1)break;q=q.parentElement}let b=st.length&&st[st.length-1][3]==1?st.pop().slice(0,3):[255,255,255];while(st.length){const c=st.pop();b=b.map((v,i)=>v*(1-c[3])+c[i]*c[3])}
const f=P(s.color),a=L(f.slice(0,3)),d=L(b),r=(Math.max(a,d)+.05)/(Math.min(a,d)+.05);if(r<4.5&&!e.closest(':disabled'))o.push('CONTRAST '+r.toFixed(2)+' '+n.textContent.trim().slice(0,30))}
const over=document.documentElement.scrollWidth-innerWidth;if(over>0)o.push('WIDE '+over);
return [[...new Set(o)],[...sizes].sort((a,b)=>a-b)]}'''
with sync_playwright() as p:
    b=p.chromium.launch()
    for W in (1280,1440,1920):
        pg=b.new_page(viewport={'width':W,'height':800})
        for f in sorted(glob.glob(sys.argv[1]+'/*.dc.html')):
            if ('1280' in f or 'Long' in f) and W==1440: continue
            pg.set_content(flat(f));pg.wait_for_timeout(60);o,s=pg.evaluate(JS)
            if o or set(s)-{0,12,13,14,16,20,32}: print(W,os.path.basename(f),o[:8],s)
print('checked')
