"""Grupo 1: visita guiada completa, Atrás, Esc y ?demo=1. Ejecutar: python 01_visita_guiada.py"""
from comun import BASE, captura, ir, nueva_pagina, paso, resumen_pasos, correr

PROGRESO = '[aria-label="Progreso de la visita"]'


def valor_paso(page):
    loc = page.locator(PROGRESO)
    if loc.count() == 0:
        return None
    return int(loc.first.get_attribute("aria-valuenow"))


def esperar_cambio(page, anterior, ms=6000):
    try:
        page.wait_for_function(
            "(a) => { const p = document.querySelector('[aria-label=\"Progreso de la visita\"]');"
            " return !p || Number(p.getAttribute('aria-valuenow')) !== a; }",
            arg=anterior, timeout=ms)
        return True
    except Exception:
        return False


def recorrido_completo(navegador, ancho, etiqueta):
    contexto, page = nueva_pagina(navegador, ancho=ancho, alto=900, etiqueta=etiqueta)
    ir(page, esperar_ms=500)
    page.get_by_role("button", name="Visita guiada", exact=True).click()
    page.wait_for_timeout(700)
    pasos_recorridos = []
    cerrada = False
    for _ in range(30):
        n = valor_paso(page)
        if n is None:
            cerrada = True
            break
        pasos_recorridos.append(n)
        page.wait_for_timeout(450)  # el viaje de 320 ms entre pasos
        captura(page, f"visita-{ancho}-paso-{n:02d}.png")
        hazlo = page.get_by_role("button", name="Hazlo por mí", exact=True)
        final = page.get_by_role("button", name="Jugar libremente", exact=True)
        if final.count() and final.first.is_visible() and n == 13:
            final.first.click()
            page.wait_for_timeout(500)
            cerrada = valor_paso(page) is None
            break
        if hazlo.count() and hazlo.first.is_visible():
            hazlo.first.click()
            page.wait_for_timeout(1200)
            # Tras «Hazlo por mí» el paso se queda en su sitio hasta que la visita avance sola (900 ms)
            esperar_cambio(page, n, ms=4000)
            continue
        sig = page.get_by_role("button", name="Siguiente", exact=True)
        if sig.count() and sig.first.is_enabled():
            sig.first.click()
            if not esperar_cambio(page, n):
                paso(f"{etiqueta}: avanza desde el paso {n}", False, "Siguiente no cambia el progreso")
                break
        else:
            paso(f"{etiqueta}: paso {n} sin Siguiente habilitado ni Hazlo por mí", False)
            break
    paso(f"{etiqueta}: recorre los 13 pasos", pasos_recorridos[-1:] == [13] and len(set(pasos_recorridos)) >= 13,
         f"pasos vistos={pasos_recorridos}")
    paso(f"{etiqueta}: la visita se cierra al final", cerrada)
    captura(page, f"visita-{ancho}-tras-cerrar.png")
    contexto.close()


def atras_y_esc(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="atras-esc")
    ir(page, esperar_ms=400)
    page.get_by_role("button", name="Visita guiada", exact=True).click()
    page.wait_for_timeout(600)
    page.get_by_role("button", name="Siguiente", exact=True).click()
    esperar_cambio(page, 1)
    antes = valor_paso(page)
    page.get_by_role("button", name="Atrás", exact=False).first.click()
    esperar_cambio(page, antes)
    paso("Atrás vuelve un paso", valor_paso(page) == antes - 1, f"de {antes} a {valor_paso(page)}")
    page.keyboard.press("Escape")
    page.wait_for_timeout(500)
    paso("Esc cierra la visita", valor_paso(page) is None)
    paso("Tras Esc vuelve el botón Visita guiada",
         page.get_by_role("button", name="Visita guiada", exact=True).count() == 1)
    captura(page, "visita-esc-cerrada.png")
    contexto.close()


def teclas_en_visita(navegador):
    """→ avanza, ← retrocede (teclado, sin tocar botones)."""
    contexto, page = nueva_pagina(navegador, etiqueta="teclas-visita")
    ir(page, esperar_ms=400)
    page.get_by_role("button", name="Visita guiada", exact=True).click()
    page.wait_for_timeout(600)
    page.keyboard.press("ArrowRight")
    esperar_cambio(page, 1)
    paso("Flecha derecha avanza en la visita", valor_paso(page) == 2, f"paso={valor_paso(page)}")
    page.keyboard.press("ArrowLeft")
    esperar_cambio(page, 2)
    paso("Flecha izquierda retrocede en la visita", valor_paso(page) == 1, f"paso={valor_paso(page)}")
    contexto.close()


def arranque_demo(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="demo-param")
    ir(page, url=f"{BASE}/?demo=1", esperar_ms=800)
    paso("?demo=1 abre la visita al cargar", valor_paso(page) == 1, f"paso={valor_paso(page)}")
    captura(page, "visita-demo-param.png")
    contexto.close()


def main():
    correr(lambda nav: recorrido_completo(nav, 1440, "visita-escritorio"))
    correr(lambda nav: recorrido_completo(nav, 390, "visita-movil"))
    correr(atras_y_esc)
    correr(teclas_en_visita)
    correr(arranque_demo)
    return resumen_pasos()


if __name__ == "__main__":
    raise SystemExit(main())
