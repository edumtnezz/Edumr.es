"""Lista de palas a leer: las que ya están en padel/datos.js + las nuevas del sitemap de Padelful (/es/palas/<id>).
Uso: python3 scripts/palas/slugs.py slugs.txt"""
import re, json, sys, os, urllib.request, gzip
UA = "edumr.es/palas (comparador personal; https://edumr.es)"
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

def get(u):
    r = urllib.request.urlopen(urllib.request.Request(u, headers={"user-agent": UA}), timeout=30).read()
    if r[:2] == b"\x1f\x8b": r = gzip.decompress(r)
    return r.decode("utf-8", "replace")

t = open(os.path.join(RAIZ, "padel/datos.js"), encoding="utf-8").read()
viejos = [p["i"] for p in json.loads(t[t.index("{"):t.rindex("}") + 1])["list"]]
robots = get("https://www.padelful.com/robots.txt")
cola = re.findall(r"(?im)^\s*sitemap:\s*(\S+)", robots) or ["https://www.padelful.com/sitemap.xml"]
vistos, nuevos = set(), []
while cola:
    u = cola.pop(0)
    if u in vistos or len(vistos) > 200: continue
    vistos.add(u)
    try: x = get(u)
    except Exception as e:
        print("ERR", u, e); continue
    for loc in re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", x):
        if re.search(r"\.xml(\.gz)?$", loc): cola.append(loc)
        else:
            m = re.match(r"https://www\.padelful\.com/es/palas/([a-z0-9-]+)/?$", loc)
            if m: nuevos.append(m.group(1))
todos = list(dict.fromkeys(viejos + nuevos))
open(sys.argv[1], "w").write("\n".join(todos) + "\n")
print(len(viejos), "en el catálogo ·", len(set(nuevos)), "en el sitemap ·", len(todos) - len(viejos), "nuevas · sitemaps leídos:", len(vistos))
