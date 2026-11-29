"""Grupo 5: teclado. Tab por la página, foco visible, pestañas con flechas, interruptor de atajos,
«Saltar al juego», y que los atajos no actúen en campos ni con diálogo abierto.

Ejecutar: python 05_teclado.py
"""
from comun import captura, ir, nueva_pagina, paso, resumen_pasos, correr
from importlib import import_module

g = import_module("02_modo_adulto")

DESCRIBE = """(el) => el ? (el.tagName + (el.id ? '#' + el.id : '') + ' ' +
  ((el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.name || '') + '')
  .replace(/\\s+/g, ' ').trim().slice(0, 50)) : 'nada'"""

FOCO_VISIBLE = """(el) => { if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  const contorno = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
  const sombra = cs.boxShadow && cs.boxShadow !== 'none';
  const borde = cs.borderColor && cs.borderColor !== 'rgba(0, 0, 0, 0)';
  return contorno || sombra || borde; }"""


def recorrido_tab(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="tab")
    ir(page, esperar_ms=400)
    page.evaluate("() => document.activeElement && document.activeElement.blur()")
    page.keyboard.press("Tab")
    page.wait_for_timeout(150)
    primero = page.evaluate(f"() => ({DESCRIBE})(document.activeElement)")
    paso("Primer Tab enfoca «Saltar al juego»", "Saltar al juego" in primero, primero)
    visible = page.evaluate("() => { const r = document.activeElement.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.top >= 0; }")
    paso("«Saltar al juego» se ve al enfocarlo", visible)
    captura(page, "teclado-saltar-enfocado.png")
    page.keyboard.press("Enter")
    page.wait_for_timeout(200)
    destino = page.evaluate("() => document.activeElement && document.activeElement.id")
    paso("Enter en «Saltar al juego» lleva a #principal", destino == "principal" or "#principal" in page.url, f"foco id={destino} url={page.url}")

    # Recorrido completo con Tab
    page.evaluate("() => document.activeElement && document.activeElement.blur()")
    sin_foco_visible = []
    orden = []
    vueltas_al_body = 0
    for i in range(260):
        page.keyboard.press("Tab")
        page.wait_for_timeout(25)
        info = page.evaluate(f"() => ({DESCRIBE})(document.activeElement)")
        es_body = page.evaluate("() => document.activeElement === document.body || document.activeElement === document.documentElement")
        if es_body:
            vueltas_al_body += 1
            break
        vis = page.evaluate(f"() => ({FOCO_VISIBLE})(document.activeElement)")
        orden.append(info)
        if not vis:
            sin_foco_visible.append(info)
    paso("Tab recorre la página y vuelve al navegador (sin trampas)", vueltas_al_body == 1,
         f"elementos enfocables={len(orden)}")
    paso("Cada elemento enfocado tiene indicador de foco visible", not sin_foco_visible,
         "; ".join(sin_foco_visible[:12]) if sin_foco_visible else "todos con contorno, sombra o borde")
    repetidos = [x for x in set(orden) if orden.count(x) > 1]
    paso("Ningún elemento se repite en el recorrido (no hay bucles)", not repetidos[:1],
         f"repetidos={repetidos[:3]}")
    print("Orden Tab (primeros 40):")
    for n, x in enumerate(orden[:40]):
        print(f"   {n + 1:02d}. {x}")
    contexto.close()


def pestanas_con_flechas(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="pestanas")
    ir(page, esperar_ms=400)
    barrio = page.get_by_role("tab", name="El barrio", exact=True)
    barrio.focus()
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(200)
    activa = page.evaluate("() => document.activeElement.textContent.trim()")
    seleccionada = page.get_by_role("tab", name="Vecinos", exact=True).get_attribute("aria-selected")
    paso("Flecha derecha pasa a «Vecinos» (foco y selección)", activa.startswith("Vecinos") and seleccionada == "true",
         f"foco={activa!r} aria-selected={seleccionada}")
    page.keyboard.press("End")
    page.wait_for_timeout(200)
    paso("End va a la última pestaña (Crónica)", page.evaluate("() => document.activeElement.textContent.trim()").startswith("Crónica"))
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(150)
    paso("Flecha derecha desde la última da la vuelta a «El barrio»",
         page.evaluate("() => document.activeElement.textContent.trim()").startswith("El barrio"))
    page.keyboard.press("ArrowLeft")
    page.wait_for_timeout(150)
    paso("Flecha izquierda desde la primera da la vuelta a «Crónica»",
         page.evaluate("() => document.activeElement.textContent.trim()").startswith("Crónica"))
    page.keyboard.press("Home")
    page.wait_for_timeout(150)
    paso("Home va a «El barrio»", page.evaluate("() => document.activeElement.textContent.trim()").startswith("El barrio"))
    tabindex = page.evaluate("() => [...document.querySelectorAll('[role=tab]')].map(t => t.getAttribute('tabindex'))")
    paso("Roving tabindex: solo la pestaña activa tiene tabindex 0", tabindex.count("0") == 1, str(tabindex))
    contexto.close()


def interruptor_atajos(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="atajos")
    ir(page, esperar_ms=400)
    pulsar_uno = lambda: page.keyboard.press("1")
    cuenta_opciones = lambda: page.locator('[data-demo="opciones"]').count()
    antes = cuenta_opciones()
    paso("Hay situación abierta al empezar", antes == 1)
    page.get_by_role("button", name="Menú de partida", exact=True).click()
    page.wait_for_timeout(200)
    caja = page.get_by_label("Atajos de teclado", exact=False)
    paso("El menú ⋯ tiene el interruptor «Atajos de teclado» marcado", caja.is_checked())
    caja.uncheck()
    page.wait_for_timeout(200)
    paso("Con el interruptor apagado se guarda la preferencia",
         page.evaluate("() => localStorage.getItem('lleida-viva-atajos')") in ("false", "0", "off"),
         page.evaluate("() => localStorage.getItem('lleida-viva-atajos')"))
    page.keyboard.press("Escape")
    page.evaluate("() => document.activeElement && document.activeElement.blur()")
    page.mouse.click(10, 880)
    page.wait_for_timeout(200)
    pulsar_uno()
    page.wait_for_timeout(400)
    paso("Con atajos apagados, «1» no decide", cuenta_opciones() == 1)
    paso("Con atajos apagados, «1» no cambia la semana", g.semana(page) == 1)
    page.reload(wait_until="domcontentloaded")
    g.esperar_quieto(page, 400)
    page.evaluate("() => document.activeElement && document.activeElement.blur()")
    pulsar_uno()
    page.wait_for_timeout(400)
    paso("Tras recargar, el interruptor apagado se recuerda (sin decidir con «1»)", cuenta_opciones() == 1)
    page.get_by_role("button", name="Menú de partida", exact=True).click()
    page.get_by_label("Atajos de teclado", exact=False).check()
    page.keyboard.press("Escape")
    page.mouse.click(10, 880)
    page.evaluate("() => document.activeElement && document.activeElement.blur()")
    page.wait_for_timeout(200)
    pulsar_uno()
    page.wait_for_timeout(500)
    paso("Con atajos encendidos, «1» decide", cuenta_opciones() == 0)
    contexto.close()


def atajos_no_en_campos_ni_dialogos(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="atajos-campos")
    ir(page, esperar_ms=400)
    page.get_by_role("tab", name="Vecinos", exact=True).click()
    page.wait_for_timeout(200)
    campo = page.get_by_label("Buscar vecino", exact=True)
    campo.click()
    page.keyboard.type("1")
    page.wait_for_timeout(300)
    paso("Escribir «1» en el buscador no decide la situación", page.locator('[data-demo="opciones"]').count() == 1)
    paso("El «1» llega al campo de búsqueda", campo.input_value() == "1", campo.input_value())
    campo.fill("")
    page.evaluate("() => document.activeElement && document.activeElement.blur()")
    page.get_by_role("tab", name="El barrio", exact=True).click()
    page.get_by_role("button", name="Pausar la animación del mapa").focus()
    page.get_by_role("button", name="Menú de partida", exact=True).click()
    page.wait_for_timeout(200)
    page.get_by_label("Atajos de teclado", exact=False).focus()
    page.keyboard.press("Escape")
    # Dialog abierto: la ficha de un vecino bloquea los atajos
    page.get_by_role("tab", name="Vecinos", exact=True).click()
    page.wait_for_timeout(150)
    page.locator('[role="tabpanel"] li > button[aria-pressed]').first.click()
    page.wait_for_timeout(300)
    page.keyboard.press("1")
    page.wait_for_timeout(300)
    paso("Con la ficha abierta, «1» no decide", page.locator('[data-demo="opciones"]').count() == 1)
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)
    paso("Esc cierra la ficha y deja la situación abierta", page.locator("dialog[open]").count() == 0
         and page.locator('[data-demo="opciones"]').count() == 1)
    contexto.close()


def main():
    correr(recorrido_tab)
    correr(pestanas_con_flechas)
    correr(interruptor_atajos)
    correr(atajos_no_en_campos_ni_dialogos)
    return resumen_pasos()


if __name__ == "__main__":
    raise SystemExit(main())
