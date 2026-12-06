"""Construye padel/datos.js juntando varias fuentes reales:
  - Padelful (padelful.py): ficha técnica, valoraciones, balance del análisis, precios por tienda.
  - Padel Market y PadelPROShop (products.json de sus tiendas): precio, fotos de varios ángulos, balance de su descripción, «más vendidas».
  - scripts/palas/extra.json: datos sueltos con su fuente.  scripts/palas/listas.json: listas de la web con su fuente.
Uso: python3 scripts/palas/construir.py --pf r2/*.jsonl --pm pm/*.json --pps pps/*.json
Regla: nada inventado. Lo que se deduce con una regla se marca como tal (p. ej. balance «habitual en su forma»)."""
import json, re, sys, os, glob, datetime, html, unicodedata, argparse

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bal  # noqa: E402

TACTOS = ["Blando", "Medio-Blando", "Medio", "Medio-Duro", "Duro"]
FORMAS = {"redonda": "Redonda", "lagrima": "Lágrima", "lágrima": "Lágrima", "diamante": "Diamante", "hibrida": "Híbrida", "híbrida": "Híbrida"}
# Padel Market, «Cómo elegir pala según tu nivel»: balance habitual de cada forma
BAL_FORMA = {"Redonda": "Bajo", "Lágrima": "Medio", "Híbrida": "Alto", "Diamante": "Alto"}
BAL_FORMA_SRC = "https://padelmarket.com/es-eu/blogs/blog/como-elegir-pala-padel-segun-tu-nivel"
STOP = {"plus", "pro", "edition", "ltd", "limited", "comfort", "hybrid", "light", "lite", "black", "white", "woman", "w", "attack", "control",
        "power", "soft", "series", "edt", "x", "geo", "edge", "xtrem", "junior", "jr", "air", "carbon", "tour", "team", "elite", "master"}

def norm(s):
    s = unicodedata.normalize("NFD", str(s or "").lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", s).strip()

def num(x):
    return None if x is None else (int(x) if float(x).is_integer() else round(float(x), 2))

def texto(h):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", h or ""))).strip()

RUIDO = {"pala", "padel", "de", "by", "the", "racket", "exclusiva", "exclusive", "padelproshop", "edicion", "la", "el", "y", "and", "luxury", "alum", "nfa"}
def tokens(s):
    return [t for t in norm(s).split() if t not in RUIDO]

def carga_tienda(pats, nombre, base):
    out = []
    for f in sorted(set(sum([glob.glob(p) for p in pats], []))):
        try:
            ps = json.load(open(f)).get("products", [])
        except Exception:
            continue
        for p in ps:
            v = p.get("variants") or [{}]
            precios = [float(x["price"]) for x in v if x.get("price") and x.get("available", True)]
            todos = [float(x["price"]) for x in v if x.get("price")]
            cmp_ = [float(x["compare_at_price"]) for x in v if x.get("compare_at_price")]
            out.append({
                "tienda": nombre, "titulo": p["title"], "url": base + "/products/" + p["handle"],
                "precio": min(precios) if precios else (min(todos) if todos else None), "hay": bool(precios),
                "pvp": max(cmp_) if cmp_ else None, "tags": p.get("tags") or [],
                "imgs": [i["src"] for i in (p.get("images") or []) if not re.search(r"test|none_|placeholder", i["src"], re.I)][:6], "texto": texto(p.get("body_html")),
                "tk": set(tokens(re.sub(r"\(pala\)", "", p["title"], flags=re.I))),
            })
    return out

VARIANTE = {"jr", "junior", "boy", "girl", "kids", "attack", "atk", "lite", "light", "hybrid", "comfort", "limited", "edition", "ltd", "edt",
            "buenos", "aires", "riyadh", "london", "paris", "negro", "oro", "black", "white", "gold", "w", "woman", "geo", "edge", "x", "ctrl",
            "ctr", "control", "pwr", "power", "soft", "team", "carbon", "pro", "plus", "superlight", "fip", "wc", "espana", "mexico", "premier",
            "reserve", "classics", "series", "xtrem", "xtreme", "12k", "18k", "3k", "24k", "16k", "hrd", "air", "evo", "master", "tour", "smash"}
JUG_TK = set()

def empareja(pal, prods):
    """Producto de tienda que es ESTA pala: misma marca, mismo año y las mismas palabras salvo el nombre del jugador.
    Si una de las dos dice «Junior», «Attack», «Light», una edición… y la otra no, NO es la misma pala."""
    tk = set(tokens(pal["n"]))
    marca = norm(pal["m"]).split()[0] if pal.get("m") else ""
    anio = str(pal.get("y") or "")
    for q in prods:
        if marca and marca not in q["tk"]:
            continue
        qa = [t for t in q["tk"] if re.fullmatch(r"20[12]\d", t)]
        if not anio or anio not in qa:
            continue
        dif = tk ^ q["tk"]
        if all((t in JUG_TK and t not in VARIANTE) for t in dif):
            return q
    return None

def jugador(nombre, conocidos):
    m = re.search(r"\b20[12]\d\b\s*-?\s*(.+)$", nombre)
    if not m:
        return None
    cola = m.group(1).strip()
    pal = cola.split()
    if not (2 <= len(pal) <= 3) or any(norm(w) in STOP for w in pal) or not all(w[:1].isupper() for w in pal):
        return None
    return cola if norm(cola) in conocidos else None

def gama(p):
    ca = norm(p.get("ca")); ma = norm(p.get("ma"))
    ks = [int(k) for k in re.findall(r"(\d+)\s*k\b", ca)]
    carbono = "carbon" in ca or "carbono" in ca or bool(ks)
    vidrio = "vidrio" in ca or "glass" in ca or "fibrix" in ca
    por = []
    if p.get("ca"): por.append("caras de " + p["ca"])
    if p.get("ma") and ("carbon" in ma): por.append("marco de carbono")
    if p.get("j"): por.append("pala de " + p["j"])
    if p.get("p"): por.append("salió a " + str(num(p["p"])) + " €")
    if (ks and max(ks) >= 12) or (carbono and p.get("j") and (p.get("p") or 0) >= 250):
        g = "Alta"
    elif carbono:
        g = "Media"
    elif vidrio:
        g = "De iniciación"
    else:
        return None, None
    return g, " · ".join(por)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pf", nargs="+", required=True)
    ap.add_argument("--pm", nargs="*", default=[])
    ap.add_argument("--pps", nargs="*", default=[])
    ap.add_argument("--of", default=None, help="ofertas de Padelful ya filtradas (scripts/palas/ofertas-filtra.mjs)")
    a = ap.parse_args()
    global OF, HOY_TXT
    OF = json.load(open(a.of)) if a.of else {}
    HOY_TXT = str(datetime.date.today().day) + " " + ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][datetime.date.today().month - 1]
    extra = json.load(open(os.path.join(RAIZ, "scripts/palas/extra.json")))
    listas = json.load(open(os.path.join(RAIZ, "scripts/palas/listas.json")))["listas"]
    pm = carga_tienda(a.pm, "Padel Market", "https://padelmarket.com")
    pps = carga_tienda(a.pps, "PadelPROShop", "https://padelproshop.com")

    vistos = {}
    for f in sorted(set(sum([glob.glob(p) for p in a.pf], []))):
        for l in open(f):
            o = json.loads(l.replace("­", ""))
            vistos[o["id"]] = o

    # Jugadores conocidos: etiquetas de Padel Market o nombre que se repite en dos o más palas de Padelful
    conocidos = {norm(t) for q in pm for t in q["tags"] if len(t.split()) in (2, 3) and t[:1].isupper()}
    colas = {}
    for o in vistos.values():
        m = re.search(r"\b20[12]\d\b\s*-?\s*(.+)$", o.get("nombre") or "")
        if m: colas[norm(m.group(1))] = colas.get(norm(m.group(1)), 0) + 1
    conocidos |= {k for k, v in colas.items() if v >= 2 and len(k.split()) in (2, 3) and not (set(k.split()) & STOP)}

    for k in conocidos: JUG_TK.update(k.split())
    # Forma bonita del nombre (con tildes) de cada jugador
    bonito = {}
    for o in vistos.values():
        m = re.search(r"\b20[12]\d\b\s*-?\s*(.+)$", o.get("nombre") or "")
        if m and norm(m.group(1)) in conocidos:
            c = m.group(1).strip()
            if sum(ch in "áéíóúñÁÉÍÓÚÑ" for ch in c) >= sum(ch in "áéíóúñÁÉÍÓÚÑ" for ch in bonito.get(norm(c), "")):
                bonito[norm(c)] = c
    vendidas = {}
    for it in next(l for l in listas if l["id"] == "mas-vendidas")["items"]:
        if it.get("i"): vendidas[it["i"]] = it["nota"]

    out = []
    mapa = {}  # producto de tienda -> id de la pala (para el historial diario de precios del servidor)
    for sl, o in vistos.items():
        if not o.get("nombre") or not o.get("marca"):
            continue
        sp = o.get("specs") or {}
        p = {"i": sl, "n": o["nombre"], "m": o["marca"]}
        mo = o["nombre"]
        if mo.lower().startswith(o["marca"].lower() + " "):
            mo = mo[len(o["marca"]) + 1:]
        if mo != o["nombre"]: p["mo"] = mo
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
        v = (o.get("veredicto") or "").strip()
        if v and len(v) <= 220 and not v.lower().startswith("analizamos"): p["v"] = v
        im = o.get("img")
        if im: p["img"] = 1 if im == "https://www.padelful.com/images/rackets/variants/" + sl + "-512.webp" else im
        if o.get("pvp"): p["p"] = num(o["pvp"])
        j = jugador(o["nombre"], conocidos)
        if j: p["j"] = bonito.get(norm(j), j); p["js"] = "https://www.padelful.com/es/palas/" + sl

        # Tiendas de España con enlace directo: ofertas de Padelful comprobadas + Padel Market + PadelPROShop.
        # (Las tiendas de otros países y las ofertas de otra pala se descartan en ofertas-filtra.mjs.)
        precios = {}  # clave: nombre de tienda en minúsculas (Padelful escribe «PadelProShop», la tienda «PadelPROShop»)
        for x in OF.get(sl, []):
            k = x["t"].lower()
            if k not in precios or x["p"] < precios[k]["p"]:
                precios[k] = {"t": x["t"], "p": num(x["p"]), "u": x["u"]}
        prods = [q for q in (empareja(p, pps), empareja(p, pm)) if q]
        for q in prods:
            mapa[("pps:" if q["tienda"] == "PadelPROShop" else "pm:") + q["url"].rsplit("/", 1)[-1]] = sl
        for q in prods:
            k = q["tienda"].lower()
            ya = precios.get(k)
            if q["precio"] and q["hay"]:
                if ya and ya.get("p") and ya["p"] < num(q["precio"]):
                    pass  # la oferta de Padelful (con su enlace) es más barata
                else:
                    precios[k] = {"t": q["tienda"], "p": num(q["precio"]), "u": q["url"]}
            elif ya:
                ya["u"] = q["url"]
            else:
                precios[k] = {"t": q["tienda"], "u": q["url"]}
            if not p.get("p") and q["pvp"]:
                p["p"] = num(q["pvp"]); p["ps"] = q["url"]
        if precios:
            p["ti"] = sorted([x for x in precios.values() if x.get("u")], key=lambda x: x.get("p") or 1e9)
            conp = [x for x in p["ti"] if x.get("p")]
            if conp:
                p["h"] = conp[0]["p"]; p["ht"] = conp[0]["t"]; p["hn"] = len(conp); p["hf"] = HOY_TXT
        # Fotos de varios ángulos de la tienda
        for q in prods:
            if len(q["imgs"]) > 1:
                p["g"] = [u + ("&" if "?" in u else "?") + "width=700" for u in q["imgs"][:6]]
                p["gs"] = q["url"]
                break
        # Balance: análisis de Padelful > descripción de la tienda > habitual de su forma (Padel Market)
        if o.get("bal"):
            p["bn"] = o["bal"]; p["b"] = o["bal_txt"].capitalize(); p["bs"] = "https://www.padelful.com/es/palas/" + sl
        else:
            for q in prods:
                bn, bt = bal.balance("Análisis técnico " + q["texto"])
                if bn:
                    p["bn"] = bn; p["b"] = bt["t"].capitalize(); p["bs"] = q["url"]; break
        if not p.get("bn") and p.get("f") in BAL_FORMA:
            p["bn"] = BAL_FORMA[p["f"]]; p["bh"] = 1; p["bs"] = BAL_FORMA_SRC
        # Ventas
        if sl in vendidas:
            p["ve"] = vendidas[sl]; p["vs"] = "https://www.padeladdict.com/palas-padel-mas-vendidas-2026/"
        # (La etiqueta «Bestsellers» de Padel Market la llevan casi 100 palas: no distingue nada, no se usa.)
        for k, val in (extra.get(sl) or {}).items():
            p[k] = val
        if p.get("bn") and not p.get("bh") and p.get("b") is None:
            p["b"] = p["bn"]
        g, gp = gama(p)
        if g: p["ga"] = g; p["gp"] = gp
        out.append(p)

    out.sort(key=lambda p: (-(p.get("y") or 0), p["n"]))
    ids = {p["i"] for p in out}
    # Listas: comprobar ids; las que no están en el catálogo se buscan por nombre en las tiendas
    for l in listas:
        for it in l["items"]:
            if it.get("i") and it["i"] not in ids:
                raise SystemExit("Lista " + l["id"] + ": id que no está en el catálogo: " + it["i"])
            if it.get("n"):
                tk = set(tokens(it["n"]))
                q = None
                for prods in (pps, pm):
                    cands = [(len(tk & x["tk"]) / len(tk | x["tk"]), x) for x in prods if tk and tk <= (x["tk"] | {"limited", "edition"})]
                    if cands:
                        q = max(cands, key=lambda c: c[0])[1]; break
                if q:
                    if q["imgs"]: it["img"] = q["imgs"][0] + ("&" if "?" in q["imgs"][0] else "?") + "width=400"
                    it["u"] = q["url"]; it["t"] = q["tienda"]
                    if q["precio"] and q["hay"]: it["p"] = num(q["precio"])
    # Calidad-precio: entre las mejor valoradas (el 25 % con más nota), las más baratas hoy
    notas = sorted([p["s"] for p in out if p.get("s") is not None])
    corte = notas[int(len(notas) * 0.75)] if notas else 100
    cp = sorted([p for p in out if p.get("s") is not None and p["s"] >= corte and p.get("h") and p.get("y", 0) >= 2024], key=lambda p: p["h"])[:10]
    listas.append({"id": "calidad-precio", "t": "Calidad-precio", "c": "Entre las mejor valoradas (el 25 % con más nota), las más baratas hoy en tienda.",
                   "src": [{"n": "Notas de Padelful y precios de tiendas del " + datetime.date.today().strftime("%d/%m/%Y"), "u": "https://www.padelful.com/es/palas"}],
                   "items": [{"i": p["i"]} for p in cp]})
    hoy = datetime.date.today().isoformat()
    datos = {"act": hoy, "list": out, "listas": listas}
    js = ("/* Catálogo de palas: Padelful, Padel Market y PadelPROShop (fichas, notas, balance, precios y fotos), leídos el " + hoy +
          ".\n   Generado con scripts/palas/construir.py. No editar a mano. */\nwindow.PALAS=" + json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + ";\n")
    open(os.path.join(RAIZ, "padel/datos.js"), "w").write(js)
    # También las tiendas que salen de las ofertas ya comprobadas (ofertas.py): así /api/palas/hoy las actualiza cada día
    for p in out:
        for o in p.get("ti") or []:
            m = re.match(r"https://(padelmarket|padelproshop)\.com/products/([^/?#]+)", o.get("u") or "")
            if m: mapa.setdefault(("pm" if m.group(1) == "padelmarket" else "pps") + ":" + m.group(2), p["i"])
    open(os.path.join(RAIZ, "functions/_lib/palas-tiendas.mjs"), "w").write(
        "// Generado con scripts/palas/construir.py: producto de tienda (pm = Padel Market, pps = PadelPROShop) -> id de la pala.\n"
        "// Lo usa /api/palas/historial para guardar cada día el precio de cada pala. No editar a mano.\n"
        "export const TIENDAS = " + json.dumps(dict(sorted(mapa.items())), ensure_ascii=False, indent=0) + ";\n")
    c = lambda k: sum(1 for p in out if p.get(k))
    print(len(out), "palas ·", round(len(js) / 1024), "KB · balance", c("bn"), "(habitual", c("bh"), ") · jugador", c("j"), "· tiendas", c("ti"), "· fotos", c("g"), "· gama", c("ga"), "· ventas", c("ve"))

if __name__ == "__main__":
    main()
