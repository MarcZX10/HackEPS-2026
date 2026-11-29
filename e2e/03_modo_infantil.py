"""Grupo 3: modo infantil. Recorre la partida hasta la tarjeta final y «Volver a empezar».

Ejecutar: python 03_modo_infantil.py
"""
import re
from comun import captura, ir, nueva_pagina, paso, resumen_pasos, correr
from importlib import import_module

g = import_module("02_modo_adulto")  # reutiliza texto(), semana(), esperar_quieto(), revisar_texto()

FIN_TEXTO = "¡Se ha acabado el año en el barrio!"
OPCIONES = '[data-demo="infantil-opciones"] button'


def opciones_infantil(page):
    return page.locator(OPCIONES)


def hay_situacion(page):
    return page.locator('[data-demo="infantil-opciones"]').count() > 0


def primera_habilitada(page):
    btns = opciones_infantil(page)
    for i in range(btns.count()):
        if btns.nth(i).is_enabled():
            return i
    return None


def partida_infantil(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="infantil")
    ir(page, esperar_ms=300)
    boton_infantil = page.get_by_role("button", name="Infantil", exact=True)
    boton_infantil.click()
    g.esperar_quieto(page)
    paso("Modo infantil se activa", boton_infantil.get_attribute("aria-pressed") == "true")
    paso("En infantil no hay presupuesto ni Explora",
         page.get_by_role("tab", name="El barrio").count() == 0
         and "Tu ciudad" not in g.texto(page)
         and "Lleida" in g.texto(page))
    captura(page, "infantil-inicio.png", completa=True)

    problemas = []
    decisiones = 0
    fin_visto = False
    semanas_pasadas = 0
    prueba_tecla_4 = None
    vio_53 = False
    for it in range(200):  # ~2 iteraciones por semana (decidir y avanzar): hasta 52 semanas
        if page.get_by_role("button", name="Volver a empezar", exact=True).count():
            fin_visto = True
            break
        etiqueta = f"infantil it {it} sem {g.semana(page)}"
        g.revisar_texto(page, problemas, etiqueta)
        if re.search(r"semana 53", g.texto(page), re.I):
            vio_53 = True
        if hay_situacion(page):
            idx = primera_habilitada(page)
            if idx is None:
                problemas.append(f"{etiqueta}: no hay ninguna opción habilitada")
                break
            if prueba_tecla_4 is None and opciones_infantil(page).count() == 3:
                # Solo hay tres opciones: la tecla 4 no debe hacer nada
                antes = g.texto(page)
                page.keyboard.press("4")
                page.wait_for_timeout(300)
                prueba_tecla_4 = (g.texto(page) == antes) and hay_situacion(page)
            if it % 2 == 0:
                page.keyboard.press(str(idx + 1))
            else:
                opciones_infantil(page).nth(idx).click()
            try:
                page.wait_for_selector('[data-demo="infantil-opciones"]', state="detached", timeout=5000)
                decisiones += 1
            except Exception:
                problemas.append(f"{etiqueta}: la decisión no se registra")
                break
            g.esperar_quieto(page)
            if it in (0, 30):
                captura(page, f"infantil-sienten-it{it:02d}.png", completa=True)
            continue
        # Sin situación abierta: pasar de semana, con el botón o con la tecla N
        siguiente = page.get_by_role("button", name=re.compile("Siguiente semana"))
        antes_sem = g.semana(page)
        if siguiente.count() and siguiente.first.is_enabled() and it % 3 != 0:
            siguiente.first.click()
        else:
            page.keyboard.press("n")
        try:
            page.wait_for_function(
                "(a) => { const h = document.querySelector('header'); const m = h && h.innerText.match(/Semana (\\d+)/);"
                " return (m && Number(m[1]) !== a) || document.body.innerText.includes('acabado el año'); }",
                arg=antes_sem, timeout=6000)
            semanas_pasadas += 1
        except Exception:
            problemas.append(f"{etiqueta}: no pasa de semana")
            break
        g.esperar_quieto(page)

    paso("La partida infantil llega a la tarjeta final", fin_visto or FIN_TEXTO in g.texto(page),
         f"semanas pasadas={semanas_pasadas}, decisiones={decisiones}")
    paso("Tecla 4 no elige en una situación de tres opciones", prueba_tecla_4 is not False,
         str(prueba_tecla_4))
    paso("Nunca aparece «Semana 53» en infantil", not vio_53)
    paso("Tarjeta final: «¡Se ha acabado el año en el barrio!»", FIN_TEXTO in g.texto(page))
    esperar = g.esperar_quieto
    esperar(page, 1200)
    captura(page, "infantil-fin.png", completa=True)
    boton = page.get_by_role("button", name="Volver a empezar", exact=True)
    paso("Botón «Volver a empezar» presente", boton.count() == 1)
    if boton.count():
        boton.click()
        esperar(page, 600)
        paso("«Volver a empezar» reinicia en semana 1", g.semana(page) == 1, f"semana={g.semana(page)}")
        paso("Tras reiniciar sigue en modo infantil",
             page.get_by_role("button", name="Infantil", exact=True).get_attribute("aria-pressed") == "true")
        captura(page, "infantil-tras-reiniciar.png")
    for p in problemas:
        paso("Revisión de texto", False, p)
    if not problemas:
        paso("Sin NaN, Infinity ni undefined en el texto de la partida infantil", True)
    contexto.close()


if __name__ == "__main__":
    correr(partida_infantil)
    raise SystemExit(resumen_pasos())
