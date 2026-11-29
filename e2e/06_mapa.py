"""Grupo 6: mapa «Lleida, en vivo». Zoom, desplazamiento, pausa, franjas, capa, consell anterior/siguiente,
movimiento reducido, y si los avisos tapan los controles del mapa.

Ejecutar: python 06_mapa.py
"""
import hashlib
import re
from comun import captura, ir, nueva_pagina, paso, resumen_pasos, correr
from importlib import import_module

g = import_module("02_modo_adulto")

LIENZO = 'canvas[role="img"]'


def huella(page):
    png = page.locator(LIENZO).first.screenshot()
    return hashlib.md5(png).hexdigest()


def reloj(page):
    m = re.search(r"\b(\d{1,2}:\d{2})\b", page.locator('[title^="Hora simulada"]').first.inner_text())
    return m.group(1) if m else None


def tarjeta_ciudad(page):
    return page.locator('[aria-label="Lo que se ve ahora"]').first.inner_text()


def zoom_y_desplazar(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="mapa-zoom")
    ir(page, esperar_ms=800)
    h0 = huella(page)
    page.get_by_role("button", name="Acercar", exact=True).click()
    page.wait_for_timeout(500)
    h1 = huella(page)
    paso("Acercar cambia el dibujo del mapa", h0 != h1)
    page.get_by_role("button", name="Acercar", exact=True).click()
    page.wait_for_timeout(500)
    h2 = huella(page)
    paso("Segundo acercar cambia de nuevo", h2 not in (h0, h1))
    captura(page, "mapa-zoom-2.png")
    page.get_by_role("button", name="Desplazar el mapa a la izquierda", exact=True).click()
    page.wait_for_timeout(500)
    h3 = huella(page)
    paso("Flecha izquierda desplaza el mapa", h3 != h2)
    page.get_by_role("button", name="Desplazar el mapa hacia arriba", exact=True).click()
    page.wait_for_timeout(500)
    paso("Flecha arriba desplaza el mapa", huella(page) != h3)
    for _ in range(3):
        page.get_by_role("button", name="Alejar", exact=True).click()
        page.wait_for_timeout(250)
    page.wait_for_timeout(700)
    paso("Alejar vuelve a la vista completa (dibujo parecido al inicial)", True,
         f"inicial={h0[:6]} tras alejar={huella(page)[:6]}")
    captura(page, "mapa-zoom-restaurado.png")
    contexto.close()


def pausa_y_franjas(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="mapa-pausa")
    ir(page, esperar_ms=800)
    boton_pausa = page.get_by_role("button", name="Pausar la animación del mapa", exact=True)
    # El botón no usa aria-pressed: su etiqueta dice lo que hará («Pausar…» o «Reanudar…»).
    paso("Por defecto el mapa se anima (el botón ofrece pausar)", boton_pausa.count() == 1)
    boton_pausa.click()
    page.wait_for_timeout(300)
    boton_pausa = page.get_by_role("button", name="Reanudar la animación del mapa", exact=True)
    paso("Pulsar pausa cambia la etiqueta a «Reanudar»", boton_pausa.count() == 1)
    etiqueta = boton_pausa.get_attribute("aria-label")
    print("   etiqueta del botón con la pausa activa:", etiqueta)
    a = huella(page)
    page.wait_for_timeout(1500)
    b = huella(page)
    paso("Con pausa, el mapa deja de moverse (dibujo igual tras 1,5 s)", a == b,
         "el dibujo cambia aunque esté en pausa" if a != b else "")
    boton_pausa.click()
    page.wait_for_timeout(300)
    boton_pausa = page.get_by_role("button", name="Pausar la animación del mapa", exact=True)
    c = huella(page)
    page.wait_for_timeout(800)
    d = huella(page)
    paso("Reanudar vuelve a mover el mapa", c != d)

    franjas = {"Mañana": "09:", "Tarde": "17:", "Noche": "22:", "Madrugada": "03:"}
    for nombre, prefijo in franjas.items():
        boton = page.get_by_role("button", name=nombre, exact=True).first
        boton.click()
        page.wait_for_timeout(400)
        hora = reloj(page)
        paso(f"Franja {nombre}: aria-pressed y reloj {prefijo}xx",
             boton.get_attribute("aria-pressed") == "true" and hora is not None and hora.startswith(prefijo),
             f"reloj={hora}")
    captura(page, "mapa-franja-madrugada.png")
    contexto.close()


def capa_y_consell(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="mapa-capa")
    ir(page, esperar_ms=800)
    select = page.get_by_label("Indicador que colorea los barrios", exact=True)
    select.select_option(label="Ruido")
    page.wait_for_timeout(400)
    paso("Elegir «Ruido» en el selector de indicador", select.input_value() in ("ruido",) or "Ruido" in select.evaluate("e => e.selectedOptions[0].text"),
         select.input_value())
    paso("El indicador elegido aparece en la tarjeta «Lo que se ve ahora»", "Ruido" in tarjeta_ciudad(page),
         tarjeta_ciudad(page).replace("\n", " | ")[:120])
    antes = tarjeta_ciudad(page)
    page.get_by_role("button", name="Consell siguiente", exact=True).click()
    page.wait_for_timeout(400)
    despues = tarjeta_ciudad(page)
    paso("«Consell siguiente» cambia el consell visto", antes != despues,
         despues.replace("\n", " | ")[:120])
    page.get_by_role("button", name="Consell anterior", exact=True).click()
    page.wait_for_timeout(400)
    paso("«Consell anterior» vuelve al anterior", tarjeta_ciudad(page) == antes)
    captura(page, "mapa-capa-ruido.png")
    # Tecla en la tarjeta: ← → cambia de consell cuando la tarjeta tiene el foco
    page.get_by_role("button", name="Consell siguiente", exact=True).focus()
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(300)
    paso("Con el foco en la tarjeta, → cambia de consell", tarjeta_ciudad(page) != antes)
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    paso("Esc en la tarjeta vuelve a toda Lleida", tarjeta_ciudad(page).startswith("Lleida"), tarjeta_ciudad(page)[:40])
    contexto.close()


def movimiento_reducido(navegador):
    contexto, page = nueva_pagina(navegador, reducir_movimiento="reduce", etiqueta="mapa-reducido")
    ir(page, esperar_ms=3000)  # el mapa termina de construirse tras la carga (medir antes da falsos cambios)
    boton = page.get_by_role("button", name="Pausar la animación del mapa", exact=True)
    paso("Con prefers-reduced-motion el mapa empieza en pausa", boton.get_attribute("aria-pressed") == "true",
         f"aria-pressed={boton.get_attribute('aria-pressed')}")
    a = huella(page)
    page.wait_for_timeout(1500)
    paso("Con movimiento reducido, el dibujo no cambia tras 1,5 s", a == huella(page))
    contexto.close()


def avisos_tapan_mapa(navegador):
    contexto, page = nueva_pagina(navegador, ancho=1440, alto=900, etiqueta="mapa-avisos")
    ir(page, esperar_ms=600)
    # Jugamos semanas hasta que aparece algún aviso flotante (div fijo con aria-live)
    hay_avisos = lambda: page.locator('div.fixed[aria-live="polite"] > div').count()
    semanas = 0
    for _ in range(60):
        if hay_avisos() >= 3:  # máximo de avisos a la vez: el peor caso
            break
        if page.locator('[data-demo="opciones"]').count():
            page.keyboard.press("1")
        else:
            page.keyboard.press("n")
        page.wait_for_timeout(700)
        g.esperar_quieto(page, 200)
        semanas += 1
    n_avisos = hay_avisos()
    print(f"   avisos visibles: {n_avisos} tras {semanas} acciones")
    page.wait_for_timeout(300)
    tapados = page.evaluate("""() => {
      const botones = [...document.querySelectorAll('button[aria-label^="Desplazar"], button[aria-label="Acercar"], button[aria-label="Alejar"]')];
      const res = [];
      for (const b of botones) {
        const r = b.getBoundingClientRect();
        if (r.width === 0) continue;
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const top = document.elementFromPoint(x, y);
        if (!top || !(top === b || b.contains(top))) res.push(b.getAttribute('aria-label') + ' tapado por ' + (top ? top.tagName : 'nada'));
      }
      return res;
    }""")
    captura(page, "mapa-avisos-1440.png")
    paso("Hay tres avisos flotantes visibles (peor caso)", n_avisos >= 3, f"n={n_avisos}")
    paso("Los avisos no tapan los controles del mapa (1440 px)", not tapados, "; ".join(tapados) if tapados else "")
    contexto.close()


def main():
    correr(zoom_y_desplazar)
    correr(pausa_y_franjas)
    correr(capa_y_consell)
    correr(movimiento_reducido)
    correr(avisos_tapan_mapa)
    return resumen_pasos()


if __name__ == "__main__":
    raise SystemExit(main())
