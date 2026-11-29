"""Valida los JSON de docs/datos. Uso: python docs/datos/validar.py"""
import json
import pathlib
import re
import os
import sys
import unicodedata

D = pathlib.Path(__file__).parent
cargar = lambda n: json.loads((D / n).read_text(encoding="utf-8"))

perfiles = {p["id"] for p in cargar("perfiles.json")["perfiles"]}
indicadores = {i["id"] for i in cargar("indicadores.json")["indicadores"]} - {"coste", "satisfaccion"}
claves = perfiles | indicadores
zonas = {z["id"] for z in cargar("zonas.json")["zonas"]}
COSTES = {"cero", "bajo", "medio", "medio-alto", "alto", "ahorro"}
# Franjas de las situaciones. El motor no filtra por franja (dia y todo el dia son sólo texto).
FRANJAS = {"manana", "tarde", "noche", "madrugada", "dia", "todo el dia"}
PERFIL_INFANTIL = "P10"  # todas las situaciones del modo infantil lo incluyen
errores = []


def efectos(donde, ef):
    for k, v in (ef or {}).items():
        if k not in claves:
            errores.append(f"{donde}: clave desconocida '{k}'")
        elif not isinstance(v, int) or not -3 <= v <= 3:
            errores.append(f"{donde}: delta fuera de rango {k}={v}")


def unicos(nombre, items):
    ids = [x["id"] for x in items]
    for i in {i for i in ids if ids.count(i) > 1}:
        errores.append(f"{nombre}: id repetido {i}")
    return set(ids)


def retardos(donde, obj):
    """Un retardo son semanas (entero de 1 o más) y tiene que tener su efecto (clave en efectos)."""
    for k, v in (obj.get("retardo") or {}).items():
        if not isinstance(v, int) or isinstance(v, bool) or v < 1:
            errores.append(f"{donde}: retardo de '{k}' = {v}; son semanas (entero de 1 o más)")
        if k not in (obj.get("efectos") or {}):
            errores.append(f"{donde}: retardo de '{k}' sin efecto")


def revisar_situaciones(nombre, sits, ids_propios):
    """Reglas comunes a situaciones.json y situaciones-infantiles.json."""
    for s in sits:
        if s.get("zona") and s["zona"] not in zonas:
            errores.append(f"{s['id']}: zona desconocida {s['zona']}")
        if s.get("franja") not in FRANJAS:
            errores.append(f"{s['id']}: franja '{s.get('franja')}' no válida (usa {', '.join(sorted(FRANJAS))})")
        for p in s.get("perfiles", []):
            if p not in perfiles:
                errores.append(f"{s['id']}: perfil desconocido {p}")
        for e in s.get("encadena", []):
            if e not in ids_propios:
                errores.append(f"{s['id']}: encadena a {e}, que no existe en {nombre}")
        for o in s["opciones"]:
            donde = f"{s['id']}-{o['id']}"
            efectos(donde, o.get("efectos"))
            if o.get("coste") not in COSTES:
                errores.append(f"{donde}: coste '{o.get('coste')}'")
            retardos(donde, o)


# Situaciones de adultos
sits = cargar("situaciones.json")["situaciones"]
ids_sit = unicos("situaciones", sits)
revisar_situaciones("situaciones.json", sits, ids_sit)

# Situaciones del modo infantil y personajes
infantil = cargar("situaciones-infantiles.json")
sits_inf = infantil["situaciones"]
personajes = infantil["personajes"]
ids_inf = unicos("situaciones-infantiles", sits_inf)
for i in sorted(ids_inf & ids_sit):
    errores.append(f"situaciones-infantiles: id {i} también existe en situaciones.json")
revisar_situaciones("situaciones-infantiles.json", sits_inf, ids_inf)
for s in sits_inf:
    if PERFIL_INFANTIL not in s.get("perfiles", []):
        errores.append(f"{s['id']}: falta {PERFIL_INFANTIL} en perfiles")
    for o in s["opciones"]:
        donde = f"{s['id']}-{o['id']}"
        reacciones = o.get("reacciones") or {}
        for p in s.get("perfiles", []):
            if not reacciones.get(p):
                errores.append(f"{donde}: falta la reacción de {p}")
        for p in reacciones:
            if p not in s.get("perfiles", []):
                errores.append(f"{donde}: reacción para {p}, que no está en perfiles de la situación")
unicos("personajes", personajes)
for p in personajes:
    if p["perfil"] not in perfiles:
        errores.append(f"{p['id']}: perfil desconocido {p['perfil']}")

acciones = cargar("acciones.json")["acciones"]
ids_acc = unicos("acciones", acciones)
for a in acciones:
    efectos(a["id"], a.get("efectos"))
    retardos(a["id"], a)
    for r in a.get("requiere", []) + a.get("incompatible", []):
        if r not in ids_acc:
            errores.append(f"{a['id']}: referencia a {r}, que no existe")

eventos = cargar("eventos.json")["eventos"]
unicos("eventos", eventos)
for e in eventos:
    efectos(e["id"], e.get("efectos"))
    if e.get("zona") not in zonas | {"ciudad"}:
        errores.append(f"{e['id']}: zona '{e.get('zona')}'")

reglas = cargar("reglas.json")["reglas"]
unicos("reglas", reglas)
for r in reglas:
    efectos(r["id"], r.get("efectos"))
    if "desplaza" in r:
        d = r["desplaza"]
        if d.get("a") not in ("vecina_mas_tranquila", "todas_vecinas"):
            errores.append(f"{r['id']}: desplaza.a '{d.get('a')}' no valido")
        if not d.get("efectos"):
            errores.append(f"{r['id']}: desplaza sin efectos")
        efectos(f"{r['id']}.desplaza", d.get("efectos"))

# Condiciones de opciones (docs/datos/condiciones.json): patrones sobre el texto `condicion`
def normalizar(t):
    return "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn").lower()

textos_condicion = [o["condicion"] for s in sits + sits_inf for o in s["opciones"] if o.get("condicion")]
for p in cargar("condiciones.json")["patrones"]:
    c = p.get("contiene", "")
    donde = f"condiciones: '{c}'"
    if not c or c != normalizar(c):
        errores.append(f"{donde}: 'contiene' debe ir en minusculas y sin tildes")
    elif not any(c in normalizar(t) for t in textos_condicion):
        errores.append(f"{donde}: no casa con ninguna condicion de las situaciones")
    if not p.get("descripcion"):
        errores.append(f"{donde}: falta descripcion")
    req = p.get("requiere_accion_alguna") or []
    if not req:
        errores.append(f"{donde}: requiere_accion_alguna vacio")
    for a in req:
        if a not in ids_acc:
            errores.append(f"{donde}: accion {a}, que no existe")

# Guion de la visita guiada (demo.json): cada situación, opción y zona del guion tiene que existir
demo = cargar("demo.json")
por_origen = {"situaciones": {s["id"]: s for s in sits}, "infantil": {s["id"]: s for s in sits_inf}}
for nombre, escena, origen in (
    ("botellon", demo["botellon"], "situaciones"),
    ("segunda", demo["segunda"], "situaciones"),
    ("infantil", demo["infantil"], "infantil"),
):
    donde = f"demo.json {nombre}"
    s = por_origen[origen].get(escena.get("situacion"))
    if s is None:
        errores.append(f"{donde}: la situación {escena.get('situacion')} no existe en {origen}")
        continue
    if "zona" in escena:
        if escena["zona"] not in zonas:
            errores.append(f"{donde}: la zona {escena['zona']} no existe")
        elif s.get("zona") != escena["zona"]:
            errores.append(f"{donde}: {s['id']} está en {s.get('zona')}, no en {escena['zona']}")
    ids_opcion = {o["id"] for o in s["opciones"]}
    for clave, op in escena.items():
        if clave.startswith("opcion") and op not in ids_opcion:
            errores.append(f"{donde}: {clave} {op} no es una opción de {s['id']}")

# Vecindad real entre consells (docs/datos/mapa/vecindad.json)
vecindad = cargar("mapa/vecindad.json")["vecindad"]
for z in sorted(zonas - set(vecindad)):
    errores.append(f"vecindad: falta la zona {z}")
for z, vs in vecindad.items():
    if z not in zonas:
        errores.append(f"vecindad: zona desconocida {z}")
    for v in vs:
        if v == z or v not in zonas:
            errores.append(f"vecindad: {z} -> {v} no es valido")
        elif z not in vecindad.get(v, []):
            errores.append(f"vecindad: {z}-{v} no es simetrica")

# Vecinos
rasgos = {r["id"] for r in cargar("rasgos.json")["rasgos"]}
necesidades = {n["id"] for n in cargar("necesidades.json")["necesidades"]}
vecinos = cargar("vecinos.json")["vecinos"]
ids_vec = unicos("vecinos", vecinos)
rel = {}
for v in vecinos:
    i = v["id"]
    if v["perfil"] not in perfiles:
        errores.append(f"{i}: perfil {v['perfil']}")
    if v["zona_casa"] not in zonas:
        errores.append(f"{i}: zona {v['zona_casa']}")
    if set(v["rasgos"]) != rasgos:
        errores.append(f"{i}: rasgos no coinciden con rasgos.json")
    if set(v["necesidades"]) != necesidades or set(v["pesos_necesidades"]) != necesidades:
        errores.append(f"{i}: necesidades no coinciden con necesidades.json")
    if abs(sum(v["pesos_necesidades"].values()) - 1) > 0.02:
        errores.append(f"{i}: los pesos no suman 1")
    for x in list(v["rasgos"].values()) + list(v["necesidades"].values()) + [v["animo"]]:
        if not 0 <= x <= 100:
            errores.append(f"{i}: valor fuera de 0-100")
    for r in v["rutina"]:
        if r["zona"] not in zonas:
            errores.append(f"{i}: rutina en zona {r['zona']}")
    for r in v["relaciones"]:
        rel[(i, r["con"])] = r["tipo"]
for (a, b), t in rel.items():
    if b not in ids_vec:
        errores.append(f"{a}: relación con {b}, que no existe")
    elif rel.get((b, a)) != t:
        errores.append(f"{a}-{b}: relación no simétrica")

# Iconos del modo infantil: deben existir en ICONOS_DATOS (src/componentes/iconos.tsx). Sin emojis en los datos.
_iconos_src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "src", "componentes", "iconos.tsx"), encoding="utf-8").read()
_bloque = re.search(r"ICONOS_DATOS[^=]*=\s*\{(.*?)\};", _iconos_src, re.S)
ICONOS_VALIDOS = set(re.findall(r"[A-Z][A-Za-z0-9]+", _bloque.group(1))) if _bloque else set()
for pj in personajes:
    if pj.get("icono") not in ICONOS_VALIDOS:
        errores.append(f"personaje {pj['id']}: icono «{pj.get('icono')}» no está en ICONOS_DATOS")
for s in sits_inf:
    for o in s["opciones"]:
        if "icono" in o and o["icono"] not in ICONOS_VALIDOS:
            errores.append(f"{s['id']}-{o['id']}: icono «{o['icono']}» no está en ICONOS_DATOS")
_emoji = re.compile("[🀀-🫿☀-➿]")
for nombre in ("situaciones.json", "situaciones-infantiles.json", "acciones.json", "eventos.json", "perfiles.json", "zonas.json", "vecinos.json"):
    try:
        if _emoji.search(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), nombre), encoding="utf-8").read()):
            errores.append(f"{nombre}: contiene emojis (usa iconos SVG)")
    except FileNotFoundError:
        pass

# Traducciones (docs/datos/i18n/): la referencia es/ tiene que estar al día con los datos y ca/ y en/ tener
# exactamente su forma (mismas claves, listas del mismo largo, textos no vacíos). Los textos iguales al
# castellano no son error (nombres propios), pero si son muchos se avisa: probablemente falta traducir.
avisos = []
_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(_dir, "..", "..", "scripts", "i18n"))
from extraer import extraer as _extraer  # noqa: E402
_campos = json.load(open(os.path.join(_dir, "i18n", "campos.json"), encoding="utf-8"))

def _forma(ref, otro, donde, idioma, iguales):
    if isinstance(ref, dict):
        if not isinstance(otro, dict):
            errores.append(f"i18n/{idioma}/{donde}: debería ser un objeto"); return
        for k in ref:
            if k not in otro: errores.append(f"i18n/{idioma}/{donde}.{k}: falta")
            else: _forma(ref[k], otro[k], f"{donde}.{k}", idioma, iguales)
        for k in otro:
            if k not in ref: errores.append(f"i18n/{idioma}/{donde}.{k}: sobra (no está en es)")
    elif isinstance(ref, list):
        if not isinstance(otro, list) or len(otro) != len(ref):
            errores.append(f"i18n/{idioma}/{donde}: debería ser una lista de {len(ref)}"); return
        for i, (a, b) in enumerate(zip(ref, otro)): _forma(a, b, f"{donde}[{i}]", idioma, iguales)
    elif isinstance(ref, str):
        if not isinstance(otro, str) or not otro.strip():
            errores.append(f"i18n/{idioma}/{donde}: texto vacío o no es texto"); return
        iguales[0] += 1; iguales[1] += otro == ref and len(ref) > 12

for _archivo, _spec in _campos.items():
    if _archivo.startswith("_"): continue
    _ref = _extraer(json.load(open(os.path.join(_dir, f"{_archivo}.json"), encoding="utf-8")), _spec)
    try:
        _es = json.load(open(os.path.join(_dir, "i18n", "es", f"{_archivo}.json"), encoding="utf-8"))
    except FileNotFoundError:
        _es = None
    if _es != _ref:
        errores.append(f"i18n/es/{_archivo}.json: no está al día con {_archivo}.json (ejecuta python scripts/i18n/extraer.py)")
    for _idioma in ("ca", "en"):
        try:
            _tr = json.load(open(os.path.join(_dir, "i18n", _idioma, f"{_archivo}.json"), encoding="utf-8"))
        except FileNotFoundError:
            errores.append(f"i18n/{_idioma}/{_archivo}.json: falta"); continue
        _iguales = [0, 0]
        _forma(_ref, _tr, _archivo, _idioma, _iguales)
        if _iguales[0] and _iguales[1] / _iguales[0] > 0.2:
            avisos.append(f"aviso: i18n/{_idioma}/{_archivo}.json tiene {_iguales[1]} de {_iguales[0]} textos iguales al castellano (¿sin traducir?)")
        if _emoji.search(json.dumps(_tr, ensure_ascii=False)):
            errores.append(f"i18n/{_idioma}/{_archivo}.json: contiene emojis")

if avisos:
    print(chr(10).join(avisos))
print(f"{len(sits)} situaciones, {len(acciones)} acciones, {len(eventos)} eventos, "
      f"{len(reglas)} reglas, {len(perfiles)} perfiles, {len(zonas)} zonas, {len(vecinos)} vecinos, "
      f"{len(sits_inf)} situaciones infantiles, {len(personajes)} personajes")
print("\n".join(errores) or "Sin errores")
sys.exit(1 if errores else 0)
