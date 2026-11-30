import re,html
PAT=re.compile(r'balance\s+(?:es\s+|más\s+|muy\s+|claramente\s+|algo\s+|bastante\s+|ligeramente\s+|un\s+poco\s+|declarado\s+||)?(tirando\s+a\s+(?:alto|bajo)|medio[- ]alto|medio[- ]bajo|alto|medio|bajo|equilibrado|neutro|contenido|cargado\s+(?:hacia\s+arriba|en\s+la\s+cabeza|hacia\s+la\s+cabeza)|hacia\s+(?:la\s+cabeza|el\s+mango|arriba|abajo)|elevado|intermedio|centrado)',re.I)
def texto_review(s):
    i=s.find('Análisis técnico')
    if i<0: i=s.find('<article')
    seg=s[i:i+60000] if i>=0 else s
    t=html.unescape(re.sub(r'<[^>]+>',' ',seg)); return re.sub(r'\s+',' ',t)
def balance(s):
    t=texto_review(s)
    m=PAT.search(t)
    if not m: return None,None
    v=re.sub(r'\s+',' ',m.group(1).lower())
    if re.search(r'alto|arriba|cabeza|elevado',v): n='Alto'
    elif re.search(r'bajo|contenido|mango|abajo',v): n='Bajo'
    else: n='Medio'
    a=max(0,m.start()-60); frase=t[a:m.end()+40]
    return n,{'t':v,'frase':frase}
