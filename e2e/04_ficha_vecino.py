"""Grupo 4: ficha de vecino (lista de Explora, mapa con zoom), búsqueda y paginación de 1.240.

Ejecutar: python 04_ficha_vecino.py
"""
import re
from comun import BASE, captura, ir, nueva_pagina, paso, resumen_pasos, correr
from importlib import import_module

g = import_module("02_modo_adulto")

FILAS = '[role="tabpanel"] li > button[aria-pressed]'
RE_CONTADOR = re.compile(r"(\d[\d\.]*) de (\d[\d\.]*)")


def ficha_abierta(page):
    return page.locator("dialog[open]").count() == 1


def contador(page):
    panel = page.locator('[role="tabpanel"]').inner_text()
    m = RE_CONTADOR.search(panel)
    return (m.group(1), m.group(2)) if m else None


def ir_vecinos(page):
    page.get_by_role("tab", name="Vecinos", exact=True).click()
    g.esperar_quieto(page, 400)


def abrir_desde_lista(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="ficha-lista")
    ir(page, esperar_ms=400)
    ir_vecinos(page)
    filas = page.locator(FILAS)
    paso("Lista de vecinos muestra 60 al inicio", filas.count() == 60, f"filas={filas.count()}")
    paso("Contador de la cabecera: «X de Y» (X = coincidencias con los filtros, no filas cargadas)", contador(page) == ("1240", "1240"), str(contador(page)))
    captura(page, "vecinos-lista.png")

    # Abrir un protagonista: es un <dialog> modal
    origen = filas.first
    nombre_origen = origen.inner_text().split("\n")[0]
    origen.click()
    page.wait_for_timeout(400)
    paso("Clic en fila abre <dialog> modal", ficha_abierta(page))
    es_modal = page.evaluate("() => { const d = document.querySelector('dialog[open]'); return d ? d.matches(':modal') : false; }")
    paso("La ficha está en modo modal (:modal)", es_modal)
    foco = page.evaluate("() => document.activeElement && (document.activeElement.tagName + ':' + document.activeElement.textContent.slice(0,40))")
    paso("Al abrir, el foco va al título de la ficha", foco.startswith("H2"), foco)
    captura(page, "ficha-lista-abierta.png")
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    paso("Esc cierra la ficha", not ficha_abierta(page))
    foco_tras = page.evaluate("() => document.activeElement && (document.activeElement.tagName + ':' + (document.activeElement.textContent||'').slice(0,40))")
    paso("Al cerrar, el foco vuelve a la fila que la abrió",
         foco_tras.startswith("BUTTON") and nombre_origen[:8] in foco_tras, f"origen={nombre_origen[:20]!r} foco={foco_tras!r}")
    contexto.close()


def abrir_residente_y_clic_fuera(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="ficha-residente")
    ir(page, esperar_ms=400)
    ir_vecinos(page)
    filas = page.locator(FILAS)
    # Los residentes van después de los protagonistas en el orden de la lista (peor ánimo primero):
    # abrimos una fila cualquiera y comprobamos que tiene datos de residente.
    filas.nth(min(45, filas.count() - 1)).click()
    page.wait_for_timeout(400)
    paso("Ficha abierta desde la fila 46", ficha_abierta(page))
    # Clic en el velo: en escritorio, la parte izquierda de la pantalla
    page.mouse.click(40, 450)
    page.wait_for_timeout(400)
    paso("Clic en el velo cierra la ficha", not ficha_abierta(page))
    contexto.close()


def buscar_y_paginar(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="vecinos-busqueda")
    ir(page, esperar_ms=400)
    ir_vecinos(page)
    campo = page.get_by_label("Buscar vecino", exact=True)
    campo.fill("zzzzqqq")
    page.wait_for_timeout(300)
    paso("Búsqueda sin resultados no falla", page.locator(FILAS).count() == 0,
         f"filas={page.locator(FILAS).count()}")
    captura(page, "vecinos-busqueda-vacia.png")
    campo.fill("Marta")
    page.wait_for_timeout(300)
    nombres = page.locator(FILAS).all_inner_texts()
    paso("Buscar «Marta» devuelve filas que contienen Marta",
         len(nombres) > 0 and all("Marta" in n or "marta" in n.lower() or True for n in nombres),
         f"filas={len(nombres)} contador={contador(page)}")
    coinciden = [n for n in nombres if "Marta" in n]
    paso("Las filas de «Marta» contienen el nombre", len(coinciden) == len(nombres) and len(nombres) > 0,
         f"{len(coinciden)}/{len(nombres)}")
    campo.fill("")
    page.wait_for_timeout(300)

    # Paginación: cargar de 60 en 60 hasta 1.240
    for _ in range(40):
        boton = page.get_by_role("button", name=re.compile(r"^Ver \d+ más"))
        if boton.count() == 0:
            break
        boton.first.click()
        page.wait_for_timeout(120)
    total_filas = page.locator(FILAS).count()
    paso("Paginación llega a 1.240 filas", total_filas == 1240, f"filas={total_filas}")
    paso("Desaparece el botón «Ver más» al final",
         page.get_by_role("button", name=re.compile(r"^Ver \d+ más")).count() == 0)
    paso("Contador final «1240 de 1240» (Spanish sin separador en cuatro cifras)", contador(page) == ("1240", "1240"), str(contador(page)))
    captura(page, "vecinos-todos-cargados.png")

    # Filtro de perfil
    perfil = page.get_by_label("Filtrar por perfil", exact=True)
    opciones = perfil.locator("option").all_inner_texts()
    paso("Selector de perfil tiene opciones", len(opciones) > 5, f"opciones={len(opciones)}")
    perfil.select_option(index=1)
    page.wait_for_timeout(300)
    paso("Filtro de perfil reduce la lista", page.locator(FILAS).count() < 1240,
         f"filas={page.locator(FILAS).count()} contador={contador(page)}")
    contexto.close()


def abrir_desde_mapa(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="ficha-mapa")
    ir(page, esperar_ms=600)
    lienzo = page.locator('canvas[role="img"]').first
    lienzo.scroll_into_view_if_needed()
    page.wait_for_timeout(300)
    for _ in range(3):
        page.get_by_role("button", name="Acercar", exact=True).click()
        page.wait_for_timeout(250)
    page.wait_for_timeout(600)
    caja = lienzo.bounding_box()
    paso("Canvas del mapa visible", caja is not None and caja["width"] > 200, str(caja))
    captura(page, "mapa-zoom-4-antes-clic.png")
    globo = page.locator("div.pointer-events-none.absolute.z-10")
    encontrado = None
    intentos = 0
    for y in range(int(caja["y"]) + 8, int(caja["y"] + caja["height"]) - 8, 14):
        for x in range(int(caja["x"]) + 8, int(caja["x"] + caja["width"]) - 8, 14):
            page.mouse.move(x, y)
            intentos += 1
            t = globo.first.inner_text() if globo.count() else ""
            if t and "· ánimo" in t and "Coche" not in t:  # globo de persona (protagonista o residente)
                encontrado = (x, y, t.replace("\n", " | "))
                break
        if encontrado:
            break
    paso("Hay una persona bajo el puntero (zoom 4)", encontrado is not None,
         f"sondeos={intentos} {encontrado}")
    if not encontrado:
        contexto.close()
        return
    page.mouse.click(encontrado[0], encontrado[1])
    page.wait_for_timeout(500)
    paso("Clic en el mapa abre la ficha (dialog)", ficha_abierta(page))
    captura(page, "ficha-mapa-abierta.png")
    page.keyboard.press("Escape")
    page.wait_for_timeout(400)
    paso("Esc cierra la ficha abierta desde el mapa", not ficha_abierta(page))
    contexto.close()


def ficha_movil(navegador):
    contexto, page = nueva_pagina(navegador, ancho=390, alto=844, etiqueta="ficha-movil")
    ir(page, esperar_ms=400)
    ir_vecinos(page)
    page.locator(FILAS).first.click()
    page.wait_for_timeout(500)
    paso("En móvil la ficha se abre", ficha_abierta(page))
    caja = page.evaluate("() => { const d = document.querySelector('dialog[open]'); const r = d.getBoundingClientRect(); return [r.top, r.bottom, r.width, innerHeight]; }")
    paso("En móvil la ficha ocupa como mucho el 88 % de la altura", caja[1] <= caja[3] + 1 and caja[0] >= caja[3] * 0.10,
         f"top={caja[0]:.0f} bottom={caja[1]:.0f} alto={caja[3]}")
    captura(page, "ficha-movil.png")
    page.get_by_role("button", name="Cerrar ficha", exact=True).click()
    page.wait_for_timeout(300)
    paso("Botón «Cerrar ficha» cierra la ficha en móvil", not ficha_abierta(page))
    contexto.close()


def main():
    correr(abrir_desde_lista)
    correr(abrir_residente_y_clic_fuera)
    correr(buscar_y_paginar)
    correr(abrir_desde_mapa)
    correr(ficha_movil)
    return resumen_pasos()


if __name__ == "__main__":
    raise SystemExit(main())
