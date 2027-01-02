import sys,re,asyncio,os,base64
from playwright.sync_api import sync_playwright
W=os.environ.get('WORK','.')   # a folder where: npm i @fontsource/figtree @fontsource/ibm-plex-mono
def b64(p): return base64.b64encode(open(p,'rb').read()).decode()
FF=''
for w in (400,500,600,700): FF+=f"@font-face{{font-family:Figtree;font-weight:{w};src:url(data:font/woff2;base64,{b64(f'{W}/node_modules/@fontsource/figtree/files/figtree-latin-{w}-normal.woff2')})}}"
for w in (400,500,600): FF+=f"@font-face{{font-family:'IBM Plex Mono';font-weight:{w};src:url(data:font/woff2;base64,{b64(f'{W}/node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-{w}-normal.woff2')})}}"
def flat(src):
    s=open(src).read()
    css=''.join(re.findall(r'<style>(.*?)</style>',s,re.S))
    body=re.search(r'<x-dc>(.*)</x-dc>',s,re.S).group(1)
    body=re.sub(r'<helmet>.*?</helmet>','',body,flags=re.S)
    return f'<!doctype html><meta charset=utf-8><style>{FF}{css}</style>{body}'
if __name__=='__main__':
    out=sys.argv[1]; w=int(sys.argv[2]); files=sys.argv[3:]
    with sync_playwright() as p:
        b=p.chromium.launch(); pg=b.new_page(viewport={'width':w,'height':760 if w>600 else 844},device_scale_factor=1)
        for f in files:
            pg.set_content(flat(f)); pg.wait_for_timeout(150)
            n=os.path.basename(f).replace('.dc.html','')
            h=pg.evaluate('document.documentElement.scrollHeight'); sw=pg.evaluate('document.documentElement.scrollWidth')
            pg.screenshot(path=f'{out}/{n}-{w}.png',full_page=True); print(n,w,'h',h,'sw',sw)
        b.close()
