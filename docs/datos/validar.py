"""Valida los JSON de docs/datos. Uso: python docs/datos/validar.py"""
import json
import pathlib
import sys

D = pathlib.Path(__file__).parent
cargar = lambda n: json.loads((D / n).read_text(encoding="utf-8"))

perfiles = {p["id"] for p in cargar("perfiles.json")["perfiles"]}
indicadores = {i["id"] for i in cargar("indicadores.json")["indicadores"]} - {"coste", "satisfaccion"}
claves = perfiles | indicadores
zonas = {z["id"] for z in cargar("zonas.json")["zonas"]}
COSTES = {"cero", "bajo", "medio", "medio-alto", "alto", "ahorro"}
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


sits = cargar("situaciones.json")["situaciones"]
ids_sit = unicos("situaciones", sits)
for s in sits:
    if s.get("zona") and s["zona"] not in zonas:
        errores.append(f"{s['id']}: zona desconocida {s['zona']}")
    for p in s.get("perfiles", []):
        if p not in perfiles:
            errores.append(f"{s['id']}: perfil desconocido {p}")
    for e in s.get("encadena", []):
        if e not in ids_sit:
            errores.append(f"{s['id']}: encadena a {e}, que no existe")
    for o in s["opciones"]:
        donde = f"{s['id']}-{o['id']}"
        efectos(donde, o.get("efectos"))
        if o.get("coste") not in COSTES:
            errores.append(f"{donde}: coste '{o.get('coste')}'")

acciones = cargar("acciones.json")["acciones"]
ids_acc = unicos("acciones", acciones)
for a in acciones:
    efectos(a["id"], a.get("efectos"))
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

for s in sits:
    for o in s["opciones"]:
        for k in (o.get("retardo") or {}):
            if k not in o["efectos"]:
                errores.append(f"{s['id']}-{o['id']}: retardo de '{k}' sin efecto")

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

print(f"{len(sits)} situaciones, {len(acciones)} acciones, {len(eventos)} eventos, "
      f"{len(reglas)} reglas, {len(perfiles)} perfiles, {len(zonas)} zonas, {len(vecinos)} vecinos")
print("\n".join(errores) or "Sin errores")
sys.exit(1 if errores else 0)
