"""Ofertas de tiendas de cada ficha de Padelful (tienda, país, precio, enlace, si está agotada).
Uso: python3 ofertas.py slugs.txt salida.jsonl [hilos]
Solo lee /es/palas/<id> (lo permite robots.txt), 1 petición por segundo por hilo, identificándose como edumr.es."""
import re, json, sys, time, urllib.request, threading
UA = "edumr.es/palas (comparador personal; https://edumr.es)"

def get(u):
    r = urllib.request.Request(u, headers={"user-agent": UA, "accept-language": "es"})
    return urllib.request.urlopen(r, timeout=30).read().decode("utf-8", "replace")

def ofertas(s):
    i = s.find('\\"offers\\":[')
    if i < 0:
        return []
    j = s.index("[", i); d = 0
    for k in range(j, min(len(s), j + 200000)):
        if s[k] == "[": d += 1
        elif s[k] == "]":
            d -= 1
            if d == 0:
                raw = s[j:k + 1]; break
    else:
        return []
    return json.loads(json.loads('"' + raw + '"'))

if __name__ == "__main__":
    slugs = [l.strip() for l in open(sys.argv[1]) if l.strip()]
    out = sys.argv[2]; n = int(sys.argv[3]) if len(sys.argv) > 3 else 6
    lock = threading.Lock(); f = open(out, "a")
    def trabajo(lote):
        for sl in lote:
            try:
                o = {"id": sl, "of": ofertas(get("https://www.padelful.com/es/palas/" + sl))}
            except Exception as e:
                o = {"id": sl, "error": str(e)[:100]}
            with lock:
                f.write(json.dumps(o, ensure_ascii=False) + "\n"); f.flush()
            time.sleep(1.0)
    hs = [threading.Thread(target=trabajo, args=(slugs[k::n],)) for k in range(n)]
    [h.start() for h in hs]; [h.join() for h in hs]
