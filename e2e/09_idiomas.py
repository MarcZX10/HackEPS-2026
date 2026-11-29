"""Grupo 9: idiomas (catalán por defecto, castellano e inglés).

- Sin nada guardado, la web sale en catalán (lang, cabecera, pestañas, situación, mapa y botones).
- Al elegir otro idioma en Configuració, toda la página cambia al momento: cabecera, situación, pestañas, mapa
  (leyenda y franjas), ficha de vecino y visita guiada.
- Al recargar, el idioma elegido se mantiene y ningún fotograma visible muestra otro idioma (sin parpadeo).
- Busca restos de castellano en el texto visible en catalán e inglés.

Los restos que ya se conocen están en RESTOS_CONOCIDOS: son textos sin traducir pendientes de arreglar en el código
o en los datos (no se tocan en las pruebas). Un resto nuevo hace fallar la prueba.

Ejecutar: python 09_idiomas.py   (necesita la web en LLEIDA_URL, por defecto http://localhost:3127)
"""
import re
import sys

from comun import captura, ir, nueva_pagina, paso, resumen_pasos, correr

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(errors="replace")

IDIOMAS = ("ca", "es", "en")
ETIQUETA = {"ca": "catalán", "es": "castellano", "en": "inglés"}
LANG = {"ca": "ca-ES", "es": "es-ES", "en": "en-GB"}
BOTON_AJUSTES = {"ca": "Configuració", "es": "Ajustes", "en": "Settings"}
OPCION_IDIOMA = {"ca": "Català", "es": "Castellano", "en": "English"}
BOTON_LISTO = {"ca": "Fet", "es": "Listo", "en": "Done"}
PESTANAS = {
    "ca": ["El barri", "Veïns", "Polítiques", "Evolució", "Crònica"],
    "es": ["El barrio", "Vecinos", "Políticas", "Evolución", "Crónica"],
    "en": ["Neighbourhood", "Residents", "Policies", "Over time", "Chronicle"],
}
BOTON_VISITA = {"ca": "Visita guiada", "es": "Visita guiada", "en": "Guided tour"}
BOTONES_MODO = {"ca": ("Adult", "Infantil"), "es": ("Adulto", "Infantil"), "en": ("Adult", "Kids")}
PROGRESO_VISITA = {"ca": "Progrés de la visita", "es": "Progreso de la visita", "en": "Tour progress"}
FICHA_ANIMO = {"ca": "Estat d'ànim", "es": "Estado de ánimo", "en": "Mood"}
MAPA_COLOREADO = {"ca": "pintats", "es": "coloreados", "en": "coloured"}

# Textos que salen solo en ese idioma (cabecera, situación, mapa). Con límite de palabra.
# En un idioma no pueden aparecer los de los otros dos.
UNICOS = {
    "ca": ["Setmana 1:", "Setmana 1 de 52", "Pressupost:", "Hi guanyen", "Hi perden", "Lleida, en directe",
           "Matí", "Tarda", "Nit", "Matinada"],
    "es": ["Semana 1:", "Semana 1 de 52", "Presupuesto:", "Ganan", "Pierden", "Lleida, en vivo",
           "Mañana", "Tarde", "Noche", "Madrugada"],
    "en": ["Week 1:", "Week 1 of 52", "Budget:", "Better off", "Worse off", "Lleida, live",
           "Morning", "Afternoon", "Night", "Small hours"],
}

# Palabras castellanas que no son catalanas (en la versión catalana) ni inglesas (en la inglesa).
# Se buscan completas, sin distinguir mayúsculas. Lo que es igual en catalán (p. ej. «anterior», «partida») no está.
CASTELLANO_NO_CA = [
    "vecino", "vecina", "vecinos", "vecinas", "situación", "situaciones", "opción", "opciones", "semana", "semanas",
    "presupuesto", "ánimo", "barrio", "barrios", "ciudad", "calle", "calles", "mañana", "noche", "tarde", "ayuda",
    "cerrar", "siguiente", "siguientes", "ajustes", "atrás", "tamaño", "consejo", "consejos", "necesidades", "rasgos",
    "convivencia", "seguridad", "limpieza", "ruido", "inclusión", "actividad", "coste", "estado", "también", "pero",
    "cuando", "cómo", "dónde", "porque", "muy", "mucho", "bien", "todos", "todas", "hay", "para", "con", "sin", "los",
    "las", "esta", "este", "estos", "estas", "está", "están", "desde", "hasta", "gente", "ahora", "volver", "empezar",
    "elegir", "hacer",
]
CASTELLANO_NO_EN = [
    "vecino", "vecina", "vecinos", "vecinas", "situación", "situaciones", "opción", "opciones", "semana", "semanas",
    "presupuesto", "ánimo", "barrio", "barrios", "ciudad", "calle", "calles", "mañana", "noche", "tarde", "ayuda",
    "cerrar", "siguiente", "siguientes", "ajustes", "atrás", "tamaño", "consejo", "consejos", "necesidades", "rasgos",
    "convivencia", "seguridad", "limpieza", "ruido", "inclusión", "actividad", "coste", "estado", "también", "pero",
    "cuando", "cómo", "dónde", "porque", "muy", "mucho", "bien", "todos", "todas", "hay", "para", "con", "sin", "los",
    "las", "esta", "este", "estos", "estas", "está", "están", "desde", "hasta", "gente", "ahora", "volver", "empezar",
    "elegir", "hacer", "partida", "jugar", "pulsa", "guardar", "anterior", "mal", "del", "enviar", "pausar", "saltar",
    "salir", "mapa",
]
# Nombres propios que contienen palabras de las listas (se quitan antes de buscar).
NOMBRES_PROPIOS = ["La Veu del Barri", "El Diari dels Petits", "Plenari dels Infants i Joves", "Joc de la Bola"]

# Restos ya conocidos (idioma, fragmento de la línea donde aparecen). Pendientes en el código o en los datos.
RESTOS_CONOCIDOS = {
    "ca": [],
    "en": [],
}

# Texto visible recogido en cada idioma (para buscar restos al final)
TEXTOS = {"ca": [], "es": [], "en": []}

# Contador de fotogramas: qué idioma se ve en cada fotograma visible de la página (#principal).
REGISTRO_FOTOGRAMAS = """
(() => {
  window.__fotogramas = [];
  const marcas = {
    ca: ['Setmana 1:', 'Pressupost:', 'Hi guanyen'],
    es: ['Semana 1:', 'Presupuesto:', 'Ganan'],
    en: ['Week 1:', 'Budget:', 'Better off'],
  };
  const hay = (texto, lista) => lista.some((s) => texto.includes(s));
  const fotograma = () => {
    const p = document.getElementById('principal');
    const visible = !!p && getComputedStyle(p).visibility !== 'hidden';
    const texto = visible && document.body ? document.body.innerText : '';
    window.__fotogramas.push({
      v: visible,
      lang: document.documentElement.lang,
      ca: hay(texto, marcas.ca), es: hay(texto, marcas.es), en: hay(texto, marcas.en),
    });
    if (window.__fotogramas.length < 1200) requestAnimationFrame(fotograma);
  };
  requestAnimationFrame(fotograma);
})();
"""


def contiene(texto, cadena):
    return re.search(r"(?<!\w)" + re.escape(cadena) + r"(?!\w)", texto) is not None


def textos_visibles(page):
    """Texto visible de la página y de lo que esté abierto encima (ficha, ajustes, visita)."""
    partes = [page.evaluate("() => document.body.innerText")] + page.locator("dialog[open]").all_inner_texts()
    return "\n".join(partes)


def restos(texto, palabras):
    """Líneas del texto donde aparece alguna de las palabras como palabra completa (sin nombres propios)."""
    for nombre in NOMBRES_PROPIOS:
        texto = texto.replace(nombre, " ")
    # Sin guion delante ni detrás: «prohibir-los» (catalán, pronombre enclítico) no es castellano.
    patron = re.compile(r"(?<![\w-])(" + "|".join(re.escape(p) for p in palabras) + r")(?![\w-])", re.IGNORECASE)
    hallazgos = []
    for linea in texto.splitlines():
        for m in patron.finditer(linea):
            hallazgos.append((m.group(1).lower(), linea.strip()[:140]))
    return hallazgos


def comprobar_idioma(page, idioma, etiqueta):
    """Lo que se ve con la página en reposo: lang, textos únicos del idioma, ninguno de los otros y pestañas."""
    lang = page.evaluate("() => document.documentElement.lang")
    paso(f"{etiqueta}: lang = {LANG[idioma]}", lang == LANG[idioma], f"lang={lang!r}")
    texto = textos_visibles(page)
    faltan = [m for m in UNICOS[idioma] if not contiene(texto, m)]
    paso(f"{etiqueta}: cabecera, situación y mapa salen en {ETIQUETA[idioma]}", not faltan,
         f"no aparecen: {faltan}" if faltan else "")
    sobran = [(o, m) for o in IDIOMAS if o != idioma for m in UNICOS[o] if contiene(texto, m)]
    paso(f"{etiqueta}: no sale texto de otro idioma (cabecera, situación, mapa)", not sobran,
         f"aparecen: {sobran[:8]}" if sobran else "")
    pestanas = page.locator('[role="tab"]').all_inner_texts()
    paso(f"{etiqueta}: pestañas de Explora en {ETIQUETA[idioma]}", pestanas == PESTANAS[idioma], str(pestanas))
    rotulos = page.evaluate(
        "() => [...document.querySelectorAll('[aria-label]')].map(e => e.getAttribute('aria-label'))"
        ".filter(s => /Mapa de Lleida|Map of Lleida/.test(s))")
    paso(f"{etiqueta}: el mapa se describe en {ETIQUETA[idioma]}",
         bool(rotulos) and all(MAPA_COLOREADO[idioma] in r for r in rotulos), str(rotulos)[:160])


def elegir_idioma(page, actual, nuevo):
    """Abre Configuració, elige el idioma nuevo y cierra el panel. Devuelve el texto del panel abierto."""
    page.get_by_role("button", name=BOTON_AJUSTES[actual], exact=True).click()
    page.wait_for_selector("dialog[open]", timeout=5000)
    page.locator("dialog label", has_text=OPCION_IDIOMA[nuevo]).click()
    page.wait_for_timeout(350)
    texto_panel = page.locator("dialog[open]").inner_text()
    page.get_by_role("button", name=BOTON_LISTO[nuevo], exact=True).click()
    page.wait_for_timeout(450)
    return texto_panel


def comprobar_radio(page, idioma):
    """Abre Configuració y mira qué idioma está marcado; luego cierra."""
    page.get_by_role("button", name=BOTON_AJUSTES[idioma], exact=True).click()
    page.wait_for_selector("dialog[open]", timeout=5000)
    marcado = page.locator(f'dialog input[name="idioma"][value="{idioma}"]').is_checked()
    page.get_by_role("button", name=BOTON_LISTO[idioma], exact=True).click()
    page.wait_for_timeout(400)
    return marcado


def recorrer_secundarios(page, idioma, etiqueta):
    """Pestañas, ficha de vecino y visita guiada en el idioma dado. Recoge su texto visible para buscar restos."""
    TEXTOS[idioma].append(textos_visibles(page))
    for nombre in PESTANAS[idioma]:
        page.get_by_role("tab", name=nombre, exact=True).click()
        page.wait_for_timeout(300)
        TEXTOS[idioma].append(textos_visibles(page))

    # Ficha de vecino: segunda pestaña (vecinos) y la primera fila
    page.get_by_role("tab", name=PESTANAS[idioma][1], exact=True).click()
    page.wait_for_timeout(350)
    page.locator('[role="tabpanel"] li > button[aria-pressed]').first.click()
    page.wait_for_selector("dialog[open]", timeout=5000)
    page.wait_for_timeout(300)
    ficha = page.locator("dialog[open]").inner_text()
    paso(f"{etiqueta}: la ficha de vecino sale en {ETIQUETA[idioma]}", FICHA_ANIMO[idioma] in ficha,
         f"buscado «{FICHA_ANIMO[idioma]}»")
    TEXTOS[idioma].append(textos_visibles(page))
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)

    # Visita guiada: primer paso y progreso con su etiqueta
    page.get_by_role("button", name=BOTON_VISITA[idioma], exact=True).click()
    page.wait_for_timeout(700)
    progreso = page.locator(f'[aria-label="{PROGRESO_VISITA[idioma]}"]').count()
    paso(f"{etiqueta}: la visita guiada sale en {ETIQUETA[idioma]}", progreso == 1,
         f"progreso con etiqueta «{PROGRESO_VISITA[idioma]}»: {progreso}")
    TEXTOS[idioma].append(textos_visibles(page))
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    paso(f"{etiqueta}: Escape cierra la visita", page.locator(f'[aria-label="{PROGRESO_VISITA[idioma]}"]').count() == 0)

    # Modo infantil: textos propios (situaciones infantiles, tarjeta final). Se recogen y se vuelve al adulto.
    adulto, infantil = BOTONES_MODO[idioma]
    page.get_by_role("button", name=infantil, exact=True).click()
    page.wait_for_timeout(900)
    TEXTOS[idioma].append(textos_visibles(page))
    page.get_by_role("button", name=adulto, exact=True).click()
    page.wait_for_timeout(600)


def idioma_por_defecto(navegador):
    contexto, page = nueva_pagina(navegador, idioma=None, etiqueta="defecto")
    ir(page, esperar_ms=600)
    comprobar_idioma(page, "ca", "Sin nada guardado")
    captura(page, "idiomas-defecto-ca.png")
    recorrer_secundarios(page, "ca", "Sin nada guardado")
    contexto.close()


def cambio_de_idioma(navegador):
    contexto, page = nueva_pagina(navegador, idioma=None, etiqueta="cambio")
    ir(page, esperar_ms=600)
    actual = "ca"
    for nuevo in ("en", "es", "ca"):
        panel = elegir_idioma(page, actual, nuevo)
        paso(f"Configuració: al elegir {ETIQUETA[nuevo]} el panel cambia a {ETIQUETA[nuevo]}",
             contiene(panel, BOTON_LISTO[nuevo]) and contiene(panel, OPCION_IDIOMA[nuevo]),
             f"botón «{BOTON_LISTO[nuevo]}» en el panel")
        TEXTOS[nuevo].append(panel)
        comprobar_idioma(page, nuevo, f"Tras elegir {ETIQUETA[nuevo]}")
        if nuevo != "ca":
            recorrer_secundarios(page, nuevo, f"Tras elegir {ETIQUETA[nuevo]}")
        if nuevo == "en":
            captura(page, "idiomas-en.png")
        actual = nuevo
    contexto.close()


def recarga_mantiene_idioma(navegador):
    contexto, page = nueva_pagina(navegador, idioma=None, etiqueta="recarga")
    ir(page, esperar_ms=400)
    # Se añade una vez al contexto: corre en cada navegación (también en las recargas), antes que la página.
    contexto.add_init_script(REGISTRO_FOTOGRAMAS)
    for origen, destino in (("ca", "en"), ("en", "es")):
        elegir_idioma(page, origen, destino)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_load_state("networkidle")
        page.wait_for_timeout(700)
        comprobar_idioma(page, destino, f"Recargada en {ETIQUETA[destino]}")
        paso(f"Recargada en {ETIQUETA[destino]}: Configuració marca {ETIQUETA[destino]}",
             comprobar_radio(page, destino))
        fotogramas = page.evaluate("() => window.__fotogramas") or []
        visibles = [f for f in fotogramas if f["v"]]
        paso(f"Recargada en {ETIQUETA[destino]}: se pinta en {ETIQUETA[destino]} (hay fotogramas visibles)",
             any(f[destino] for f in visibles), f"fotogramas={len(fotogramas)}, visibles={len(visibles)}")
        otros = [o for o in IDIOMAS if o != destino]
        con_otro = [f for f in visibles if any(f[o] for o in otros)]
        paso(f"Recargada en {ETIQUETA[destino]}: sin parpadeo, ningún fotograma visible en otro idioma",
             not con_otro, f"fotogramas con otro idioma: {len(con_otro)} de {len(visibles)} visibles")
    captura(page, "idiomas-recarga-es.png")
    contexto.close()


def restos_de_castellano():
    """Busca castellano en el texto visible recogido en catalán e inglés; los conocidos no cuentan."""
    for idioma, palabras in (("ca", CASTELLANO_NO_CA), ("en", CASTELLANO_NO_EN)):
        texto = "\n".join(TEXTOS[idioma])
        if not texto.strip():
            paso(f"Restos en {ETIQUETA[idioma]}: hay texto recogido", False, "no se recogió nada")
            continue
        hallazgos = restos(texto, palabras)
        conocidos = [h for h in hallazgos if any(f in h[1] for f in RESTOS_CONOCIDOS[idioma])]
        nuevos = [h for h in hallazgos if h not in conocidos]
        for palabra, linea in nuevos:
            print(f"   resto nuevo ({ETIQUETA[idioma]}): «{palabra}» en «{linea}»")
        for palabra, linea in conocidos:
            print(f"   resto conocido ({ETIQUETA[idioma]}): «{palabra}» en «{linea}»")
        paso(f"Restos de castellano en {ETIQUETA[idioma]}: ninguno nuevo", not nuevos,
             f"{len(nuevos)} nuevos, {len(conocidos)} conocidos, en {len(TEXTOS[idioma])} vistas")


def main():
    excepciones = 0
    for prueba in (idioma_por_defecto, cambio_de_idioma, recarga_mantiene_idioma):
        excepciones += correr(prueba)
    restos_de_castellano()
    fallos = resumen_pasos()
    return 1 if (fallos or excepciones) else 0


if __name__ == "__main__":
    raise SystemExit(main())
