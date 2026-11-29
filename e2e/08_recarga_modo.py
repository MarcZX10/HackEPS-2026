"""Grupo 8: recargar a mitad de partida y cambiar de modo.

Comprueba que el modo infantil se restaura al recargar, que no hay parpadeo (se registra la historia de
aria-pressed desde el primer instante), y que cambiar de modo empieza partida nueva. Ejecutar: python 08_recarga_modo.py
"""
from comun import captura, ir, nueva_pagina, paso, resumen_pasos, correr, BASE
from importlib import import_module

g = import_module("02_modo_adulto")

REGISTRO_MODO = """
(() => {
  window.__modoHist = [];
  const leer = () => {
    const botones = [...document.querySelectorAll('button')].filter(b => ['Adulto', 'Infantil'].includes(b.innerText.trim()));
    if (botones.length < 2) return;
    const estado = botones.map(b => b.innerText.trim() + ':' + b.getAttribute('aria-pressed')).join(',');
    if (window.__modoHist[window.__modoHist.length - 1] !== estado) window.__modoHist.push(estado);
  };
  new MutationObserver(leer).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] });
  document.addEventListener('DOMContentLoaded', leer);
  leer();
})();
"""


def modo_pulsado(page, nombre):
    return page.get_by_role("button", name=nombre, exact=True).get_attribute("aria-pressed") == "true"


def recarga_con_infantil(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="recarga-infantil")
    ir(page, esperar_ms=400)
    page.get_by_role("button", name="Infantil", exact=True).click()
    g.esperar_quieto(page, 500)
    # Mitad de partida: unas cuantas semanas en modo infantil
    for _ in range(6):
        if page.locator('[data-demo="infantil-opciones"]').count():
            page.keyboard.press("1")
            page.wait_for_timeout(300)
        page.keyboard.press("n")
        g.esperar_quieto(page, 300)
    semana_antes = g.semana(page)
    paso("Partida a mitad (semana > 1 antes de recargar)", semana_antes is not None and semana_antes > 1,
         f"semana={semana_antes}")
    valor = page.evaluate("() => localStorage.getItem('lleida-viva-modo')")
    paso("La elección queda en localStorage (lleida-viva-modo=infantil)", valor == "infantil", str(valor))

    contexto2 = page.context
    page2 = contexto2.new_page()
    g.adjuntar = None
    page2.add_init_script(REGISTRO_MODO)
    from comun import adjuntar
    adjuntar(page2, "recarga-infantil-2")
    page2.goto(BASE, wait_until="domcontentloaded")
    page2.wait_for_load_state("networkidle")
    page2.wait_for_timeout(600)
    historia = page2.evaluate("() => window.__modoHist")
    print("   historia de aria-pressed tras recargar:", historia)
    paso("Tras recargar, el modo infantil queda seleccionado", modo_pulsado(page2, "Infantil"))
    paso("Tras recargar, el modo adulto no queda seleccionado", not modo_pulsado(page2, "Adulto"))
    sin_parpadeo = len(historia) <= 1 or all("Infantil:true" in h for h in historia[1:]) and historia[0].count("Infantil:true") == 1
    # Antes de restaurar no se marca ningún modo; lo que no puede pasar es que «Adulto» salga marcado.
    paso("Sin parpadeo: «Adulto» nunca sale marcado y acaba en infantil",
         bool(historia) and all("Adulto:true" not in h for h in historia) and "Infantil:true" in historia[-1],
         " -> ".join(historia))
    captura(page2, "recarga-infantil-tras-recargar.png")
    contexto.close()


def recarga_con_adulto_por_defecto(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="recarga-adulto")
    ir(page, esperar_ms=400)
    page.reload(wait_until="domcontentloaded")
    page.wait_for_load_state("networkidle")
    paso("Sin elección guardada, modo adulto por defecto", modo_pulsado(page, "Adulto"))
    contexto.close()


def cambio_de_modo_reinicia(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="cambio-modo")
    ir(page, esperar_ms=400)
    for _ in range(3):
        page.keyboard.press("1") if page.locator('[data-demo="opciones"]').count() else None
        page.wait_for_timeout(250)
        page.keyboard.press("n")
        g.esperar_quieto(page, 300)
    antes = g.semana(page)
    page.get_by_role("button", name="Infantil", exact=True).click()
    g.esperar_quieto(page, 500)
    page.get_by_role("button", name="Adulto", exact=True).click()
    g.esperar_quieto(page, 500)
    despues = g.semana(page)
    paso("Cambiar de modo empieza partida nueva (semana 1)", despues == 1, f"antes={antes} despues={despues}")
    contexto.close()


def main():
    correr(recarga_con_infantil)
    correr(recarga_con_adulto_por_defecto)
    correr(cambio_de_modo_reinicia)
    return resumen_pasos()


if __name__ == "__main__":
    raise SystemExit(main())
