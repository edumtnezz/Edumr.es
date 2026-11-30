import re,json,sys,time,html,urllib.request,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bal
UA="edumr.es/palas (comparador personal; https://edumr.es)"
def get(u):
    r=urllib.request.Request(u,headers={"user-agent":UA,"accept-language":"es"})
    return urllib.request.urlopen(r,timeout=30).read().decode('utf-8','replace')
def txt(s): return html.unescape(re.sub(r'\s+',' ',re.sub(r'<[^>]+>',' ',s))).strip()
def parse(slug,s):
    o={"id":slug,"url":"https://www.padelful.com/es/palas/"+slug}
    m=re.search(r'<h1[^>]*>(.*?)</h1>',s,re.S); o["nombre"]=txt(m.group(1)) if m else None
    m=re.search(r'"@type":"Product".*?"brand":\{"@type":"Brand","name":"([^"]+)"',s); o["marca"]=m.group(1) if m else None
    specs={}
    for m in re.finditer(r'data-racket-field="specification"[^>]*>(.*?)</div>',s,re.S):
        ps=re.findall(r'<p[^>]*>(.*?)</p>',m.group(1),re.S)
        if len(ps)>=2: specs[txt(ps[0])]=txt(ps[1])
    o["specs"]=specs
    sub={}
    for m in re.finditer(r'data-racket-field="sub-rating"><div[^>]*><span[^>]*>([^<]+)</span><span[^>]*>([\d.,]+)</span>',s):
        sub.setdefault(html.unescape(m.group(1)).strip(),float(m.group(2).replace(',','.')))
    o["sub"]=sub
    m=re.search(r'aria-label="Nuestra Nota: ([\d.,]+) de (\d+)"',s); o["nota"]=float(m.group(1).replace(',','.'))*(100/float(m.group(2))) if m else None
    m=re.search(r'aria-label="La Pista: ([\d.,]+) de (\d+)"',s); o["pista"]=float(m.group(1).replace(',','.'))*(100/float(m.group(2))) if m else None
    m=re.search(r'data-racket-field="price-summary"[^>]*>(.*?)<a ',s,re.S)
    if m:
        t=txt(m.group(1)); o["precio_txt"]=t
        pv=re.search(r'recomendado\s*€\s*([\d.,]+)',t); o["pvp"]=float(pv.group(1).replace('.','').replace(',','.')) if pv else None
        hy=re.search(r'€\s*([\d.,]+)\s+en\s+([^A]+?)\s+Actualizado el\s+(.+)$',t)
        if hy: o["hoy"]=float(hy.group(1).replace('.','').replace(',','.')); o["tienda"]=hy.group(2).strip(); o["hoy_fecha"]=hy.group(3).strip()
    m=re.search(r'data-racket-field="verdict"[^>]*>([^<]+)<',s); o["veredicto"]=html.unescape(m.group(1)).strip() if m else None
    m=re.search(r'data-racket-field="updated" dateTime="([^"]+)"',s); o["actualizado"]=m.group(1) if m else None
    o["img"]=("https://www.padelful.com/images/rackets/variants/"+slug+"-512.webp") if ("/images/rackets/variants/"+slug+"-512.webp") in s else None
    if not o["img"]:
        m=re.search(r'"image":\["(/images/rackets/[^"]+)"',s); o["img"]=("https://www.padelful.com"+m.group(1)) if m else None
    tiendas=[]
    for m in re.finditer(r'data-racket-field="price"[^>]*>\s*<div[^>]*><img alt="([^"]+)"(.*?)</a>',s,re.S):
        pm=re.findall(r'€\s*([\d.,]+)',re.sub(r'<[^>]+>',' ',m.group(2)))
        if pm: tiendas.append([html.unescape(m.group(1)),float(pm[-1].replace('.','').replace(',','.'))])
    o["tiendas"]=tiendas
    bn,bt=bal.balance(s)
    if bn: o["bal"]=bn; o["bal_txt"]=bt["t"]; o["bal_frase"]=bt["frase"]
    return o
if __name__=="__main__":
    slugs=[l.strip() for l in open(sys.argv[1]) if l.strip()]
    out=sys.argv[2]; done=set()
    if os.path.exists(out): done={json.loads(l)["id"] for l in open(out)}
    with open(out,'a') as f:
        for sl in slugs:
            if sl in done: continue
            try:
                o=parse(sl,get("https://www.padelful.com/es/palas/"+sl)); f.write(json.dumps(o,ensure_ascii=False)+"\n"); f.flush()
            except Exception as e:
                print("ERR",sl,e,flush=True)
            time.sleep(1.0)
