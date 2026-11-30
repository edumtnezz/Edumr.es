"""Construye palas/datos.js a partir de lo leído de Padelful (padelful.py) + extra.json.
Uso:
  python3 scripts/palas/padelful.py slugs.txt cat.jsonl     # lee fichas (1 por segundo, se identifica como edumr.es)
  python3 scripts/palas/construir.py cat.jsonl [más.jsonl…]  # escribe padel/datos.js
Regla: nada inventado. Si Padelful no da un dato, no se pone (la web enseña «sin dato»)."""
import json, re, sys, os, datetime

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TACTOS = ["Blando", "Medio-Blando", "Medio", "Medio-Duro", "Duro"]
FORMAS = {"redonda": "Redonda", "lagrima": "Lágrima", "lágrima": "Lágrima", "diamante": "Diamante"}

def num(x):
    return None if x is None else (int(x) if float(x).is_integer() else round(float(x), 2))

def main(fs):
    extra = json.load(open(os.path.join(RAIZ, "scripts/palas/extra.json")))
    vistos = {}
    for f in fs:
        for l in open(f):
            o = json.loads(l.replace("\u00ad", ""))
            vistos[o["id"]] = o  # el último leído manda
    out = []
    for sl, o in vistos.items():
        if not o.get("nombre") or not o.get("marca"):
            continue
        sp = o.get("specs") or {}
        p = {"i": sl, "n": o["nombre"], "m": o["marca"]}
        mo = o["nombre"]
        if mo.lower().startswith(o["marca"].lower() + " "):
            mo = mo[len(o["marca"]) + 1:]
        if mo != o["nombre"]:
            p["mo"] = mo
        y = re.findall(r"(20[12]\d)", sl)
        if y: p["y"] = int(y[-1])
        fo = FORMAS.get((sp.get("Forma") or "").strip().lower())
        if fo: p["f"] = fo
        t = (sp.get("Tacto") or "").strip()
        tt = next((x for x in TACTOS if x.lower() == t.lower()), None)
        if tt: p["t"] = tt
        for k, c in (("Peso", "w"), ("Núcleo", "nu"), ("Caras", "ca"), ("Marco", "ma")):
            v = (sp.get(k) or "").strip()
            if v: p[c] = v
        if o.get("nota") is not None: p["s"] = num(o["nota"])
        sub = o.get("sub") or {}
        keys = ["Potencia", "Control", "Rebote", "Maniobrabilidad", "Punto dulce"]
        if any(k in sub for k in keys):
            vals = [sub.get(k) for k in keys]
            esc = 10 if all(v is None or v <= 10 for v in vals) else 1
            p["r"] = [None if v is None else num(v * esc) for v in vals]
        if o.get("pvp"): p["p"] = num(o["pvp"])
        if o.get("hoy"):
            p["h"] = num(o["hoy"]); p["ht"] = o.get("tienda"); p["hf"] = o.get("hoy_fecha")
        v = (o.get("veredicto") or "").strip()
        if v and len(v) <= 220 and not v.lower().startswith("analizamos"): p["v"] = v
        im = o.get("img")
        if im:
            p["img"] = 1 if im == "https://www.padelful.com/images/rackets/variants/" + sl + "-512.webp" else im
        for k, val in (extra.get(sl) or {}).items():
            p[k] = val
        out.append(p)
    out.sort(key=lambda p: (-(p.get("y") or 0), p["n"]))
    hoy = datetime.date.today().isoformat()
    js = "/* Catálogo de palas: datos, notas, imágenes y precios de Padelful (padelful.com), leídos el " + hoy + ".\n   Generado con scripts/palas/construir.py. No editar a mano. */\nwindow.PALAS=" + json.dumps({"act": hoy, "list": out}, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(os.path.join(RAIZ, "padel/datos.js"), "w").write(js)
    print(len(out), "palas ·", round(len(js) / 1024), "KB")

if __name__ == "__main__":
    main(sys.argv[1:])
