"""Exporta la marca de Lleida Viva a los archivos que usa la web.

Fuentes: docs/marca/simbolo.svg y los datos del mapa (docs/datos/mapa/).
Genera:
  src/app/icon.svg               favicon vectorial
  src/app/apple-icon.png         180 x 180, a sangre (iOS redondea las esquinas)
  public/icono-192.png, public/icono-512.png, public/icono-maskable-512.png  (manifest)
  src/app/opengraph-image.png    1200 x 630, imagen al compartir el enlace
  docs/marca/vista-previa.png    hoja con el símbolo a varios tamaños, en claro y oscuro

Necesita Playwright para Python (pip install playwright && python -m playwright install chromium).
Uso, desde la raíz del repositorio:  python scripts/marca/exportar.py
"""
import json
import math
import random
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[2]
MAPA = RAIZ / "docs/datos/mapa"
SIMBOLO = (RAIZ / "docs/marca/simbolo.svg").read_text(encoding="utf-8")

TINTA, SUAVE, FONDO, PAPEL = "#26211d", "#6b6158", "#f4efe6", "#fffdf9"
ACENTO, BIEN, REGULAR, MAL, RIO = "#b3261e", "#4f9a3a", "#d29a22", "#c8463d", "#5b8fc9"


def simbolo(tam, sangre=False):
    s = SIMBOLO.replace('rx="15"', 'rx="0"') if sangre else SIMBOLO
    return s.replace("<svg ", f'<svg width="{tam}" height="{tam}" ', 1)


def mapa_svg(ancho, alto):
    """Lleida de verdad: calles, límites aproximados de los consells, el Segre y gente con su ánimo."""
    calles = json.loads((MAPA / "calles.json").read_text(encoding="utf-8"))
    consells = json.loads((MAPA / "consells.geojson").read_text(encoding="utf-8"))
    segre = json.loads((MAPA / "segre.geojson").read_text(encoding="utf-8"))
    x0, y0, x1, y1 = 0.596, 41.598, 0.668, 41.648
    k = math.cos(math.radians(41.62))
    esc = min(ancho / ((x1 - x0) * k), alto / (y1 - y0)) * 1.05
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2

    def p(lon, lat):
        return ((lon - cx) * k * esc + ancho / 2, (cy - lat) * esc + alto / 2)

    def linea(coords):
        return "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in (p(*c) for c in coords))

    partes = []
    grosor = {"primary": 2.6, "secondary": 2.2, "tertiary": 1.8, "residential": 1.1, "living_street": 1.1}
    vivienda = []
    for c in calles["calles"]:
        g = grosor.get(c["t"], 0.8)
        partes.append(f'<path d="{linea(c["c"])}" stroke="#d8ccba" stroke-width="{g}" fill="none" stroke-linecap="round"/>')
        if c["t"] in ("residential", "living_street", "tertiary"):
            vivienda.append(c["c"])
    for f in consells["features"]:
        geo = f["geometry"]
        anillos = geo["coordinates"] if geo["type"] == "Polygon" else [r for poly in geo["coordinates"] for r in poly]
        for r in anillos:
            partes.append(f'<path d="{linea(r)}Z" fill="none" stroke="#c4a98a" stroke-width="1.4" stroke-dasharray="5 5" opacity=".7"/>')
    for f in segre["features"]:
        geo = f["geometry"]
        lineas = geo["coordinates"] if geo["type"] == "MultiLineString" else [geo["coordinates"]]
        for tramo in lineas:
            partes.append(f'<path d="{linea(tramo)}" stroke="{RIO}" stroke-width="11" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>')
    azar = random.Random(2026)
    for _ in range(520):
        tramo = azar.choice(vivienda)
        x, y = p(*tramo[azar.randrange(len(tramo))])
        x += azar.uniform(-3, 3)
        y += azar.uniform(-3, 3)
        r = azar.random()
        color = BIEN if r < 0.58 else REGULAR if r < 0.86 else MAL
        partes.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.4" fill="{color}" stroke="{PAPEL}" stroke-width="1"/>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{ancho}" height="{alto}" viewBox="0 0 {ancho} {alto}">{"".join(partes)}</svg>'


def html_og():
    return f"""<!doctype html><meta charset="utf-8"><style>
*{{box-sizing:border-box;margin:0}}
body{{width:1200px;height:630px;background:{FONDO};font-family:"Segoe UI Variable Display","Segoe UI",system-ui,sans-serif;color:{TINTA};overflow:hidden;position:relative}}
.mapa{{position:absolute;left:430px;top:-40px}}
.velo{{position:absolute;inset:0;background:linear-gradient(90deg,{FONDO} 0,{FONDO} 40%,rgba(244,239,230,.85) 52%,rgba(244,239,230,0) 72%)}}
.texto{{position:absolute;left:84px;top:96px;width:560px}}
h1{{font-size:92px;line-height:1;font-weight:800;letter-spacing:-2.5px;margin-top:34px}}
p{{font-size:31px;line-height:1.35;color:{SUAVE};margin-top:22px}}
.pie{{position:absolute;left:84px;bottom:62px;display:flex;gap:12px;font-size:21px;font-weight:600}}
.pie span{{padding:8px 16px;border-radius:999px;background:{PAPEL};border:1.5px solid #d9cdbd}}
.franja{{position:absolute;left:0;top:0;height:10px;width:100%;background:{ACENTO}}}
</style>
<div class="mapa">{mapa_svg(820, 710)}</div><div class="velo"></div><div class="franja"></div>
<div class="texto">{simbolo(112)}<h1>Lleida Viva</h1>
<p>Un año de convivencia en las calles de Lleida. Tú decides; el barrio responde.</p></div>
<div class="pie"><span>HackEPS 2026</span><span>Convivència en joc</span></div>"""


def html_hoja():
    tams = (16, 24, 32, 48, 64, 128, 256)
    fila = "".join(f"<figure>{simbolo(t)}<figcaption>{t}</figcaption></figure>" for t in tams)
    return f"""<!doctype html><meta charset="utf-8"><style>
body{{margin:0;font-family:"Segoe UI",system-ui,sans-serif}}
section{{display:flex;gap:28px;align-items:flex-end;padding:32px 40px}}
figure{{margin:0;text-align:center;font-size:13px}} figcaption{{margin-top:6px;opacity:.7}}
.claro{{background:{FONDO};color:{TINTA}}} .oscuro{{background:#171513;color:#f1ebe3}}
.firma{{display:flex;align-items:center;gap:14px;font-weight:800;font-size:34px;letter-spacing:-.5px}}
</style>
<section class="claro">{fila}</section><section class="oscuro">{fila}</section>
<section class="claro"><div class="firma">{simbolo(56)}Lleida Viva</div></section>
<section class="oscuro"><div class="firma">{simbolo(56)}Lleida Viva</div></section>"""


def main():
    shutil.copyfile(RAIZ / "docs/marca/simbolo.svg", RAIZ / "src/app/icon.svg")
    (RAIZ / "public").mkdir(exist_ok=True)
    with sync_playwright() as pw:
        nav = pw.chromium.launch()

        def foto(html, ancho, alto, destino, transparente=False, completa=False):
            pag = nav.new_page(viewport={"width": ancho, "height": alto})
            pag.set_content(html)
            pag.screenshot(path=str(destino), omit_background=transparente, full_page=completa)
            pag.close()

        def icono(tam, destino, sangre=False, maskable=False):
            # maskable: el símbolo en el 80 % central, sobre el rojo, para que Android pueda recortarlo
            dentro = simbolo(int(tam * 0.8), sangre=True) if maskable else simbolo(tam, sangre)
            fondo = ACENTO if maskable else "transparent"
            html = f'<body style="margin:0;width:{tam}px;height:{tam}px;display:grid;place-items:center;background:{fondo}">{dentro}</body>'
            foto(html, tam, tam, destino, transparente=not maskable)

        icono(180, RAIZ / "src/app/apple-icon.png", sangre=True)
        icono(192, RAIZ / "public/icono-192.png")
        icono(512, RAIZ / "public/icono-512.png")
        icono(512, RAIZ / "public/icono-maskable-512.png", maskable=True)
        foto(html_og(), 1200, 630, RAIZ / "src/app/opengraph-image.png")
        foto(html_hoja(), 900, 300, RAIZ / "docs/marca/vista-previa.png", completa=True)
        nav.close()
    print("Marca exportada.")


if __name__ == "__main__":
    main()
