"""Grupo 2: modo adulto, partida completa de 52 semanas.

Mezcla teclas 1-4 y N con clics. Comprueba: sin «Semana 53», sin NaN en presupuesto, informe final
y «Jugar otra vez». Ejecutar: python 02_modo_adulto.py
"""
import re
from comun import captura, ir, nueva_pagina, paso, resumen_pasos, correr

RE_SEM = re.compile(r"Semana (\d+) de (\d+)")
RE_EUR = re.compile(r"(-?\d[\d\.,\s]*)\s?€")
MAX_ITER = 120  # margen de sobra para 52 semanas


def texto(page):
    return page.inner_text("body")


def semana(page):
    m = RE_SEM.search(page.inner_text("header"))
    return int(m.group(1)) if m else None


def esperar_quieto(page, ms=250):
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(ms)
    for _ in range(60):
        if page.locator('[aria-busy="true"]').count() == 0:
            break
        page.wait_for_timeout(200)


def situacion_abierta(page):
    return page.locator('[data-demo="opciones"]').count() > 0


def fin_partida(page):
    return "Partida terminada" in texto(page)


def botones_opcion(page):
    return page.locator('[data-demo="opciones"] button')


def primera_disponible(page):
    btns = botones_opcion(page)
    for i in range(btns.count()):
        if btns.nth(i).get_attribute("aria-disabled") != "true":
            return i
    return None


def revisar_texto(page, problemas, etiqueta):
    t = texto(page)
    for malo in ("NaN", "Infinity", "undefined", "[object Object]"):
        if malo in t:
            problemas.append(f"{etiqueta}: aparece «{malo}» en el texto")
    if re.search(r"Semana 53", t, re.I):
        problemas.append(f"{etiqueta}: aparece «Semana 53»")
    m = RE_EUR.search(page.inner_text("header"))
    if m:
        valor = m.group(1).replace(".", "").replace(",", ".").replace(" ", "")
        try:
            float(valor)
        except ValueError:
            problemas.append(f"{etiqueta}: presupuesto ilegible «{m.group(0)}»")


def decidir(page, por_teclas, problemas, etiqueta):
    idx = primera_disponible(page)
    if idx is None:
        return False
    if por_teclas:
        page.keyboard.press(str(idx + 1))
    else:
        botones_opcion(page).nth(idx).click()
    try:
        page.wait_for_selector('[data-demo="opciones"]', state="detached", timeout=5000)
        return True
    except Exception:
        problemas.append(f"{etiqueta}: la decisión con {'tecla' if por_teclas else 'clic'} no se registra")
        return False


def probar_opcion_no_disponible(page, problemas, etiqueta):
    """Una opción deshabilitada no debe elegirse ni con su tecla ni con clic."""
    btns = botones_opcion(page)
    for i in range(btns.count()):
        if btns.nth(i).get_attribute("aria-disabled") == "true":
            antes = texto(page)
            page.keyboard.press(str(i + 1))
            page.wait_for_timeout(300)
            if situacion_abierta(page) is False or texto(page) != antes:
                problemas.append(f"{etiqueta}: la tecla {i + 1} eligió una opción no disponible")
                return "tecla-mal"
            # clic en la deshabilitada: no debe decidir
            btns.nth(i).click(force=True)
            page.wait_for_timeout(300)
            if not situacion_abierta(page):
                problemas.append(f"{etiqueta}: un clic en una opción no disponible decidió")
                return "clic-mal"
            return "ok"
    return "no-hay-deshabilitada"


def avanzar(page, por_teclas, problemas, etiqueta, semana_antes):
    if por_teclas:
        page.keyboard.press("n")
    else:
        boton = page.get_by_role("button", name=re.compile(r"Pasar a la semana|Siguiente semana|Ver el final del año"))
        if boton.count() == 0:
            return False
        boton.first.click()
    if not fin_partida(page):
        try:
            page.wait_for_function(
                "(a) => { const h = document.querySelector('header'); const m = h && h.innerText.match(/Semana (\\d+)/);"
                " return m && Number(m[1]) !== a; }", arg=semana_antes, timeout=6000)
        except Exception:
            problemas.append(f"{etiqueta}: no avanza de semana con {'N' if por_teclas else 'clic'}")
            return False
    esperar_quieto(page)
    return True


def partida_adulto(navegador):
    contexto, page = nueva_pagina(navegador, etiqueta="adulto")
    ir(page, esperar_ms=400)
    problemas = []
    paso("Partida nueva en semana 1", semana(page) == 1, f"semana={semana(page)}")
    captura(page, "adulto-semana-01.png")
    semanas_avanzadas = 0
    decisiones = {"tecla": 0, "clic": 0}
    pruebas_no_disp = []
    vio_semana_53 = False
    marcas_pasar = []
    for it in range(MAX_ITER):
        if fin_partida(page):
            break
        s = semana(page)
        etiqueta = f"semana {s} (it {it})"
        revisar_texto(page, problemas, etiqueta)
        if re.search(r"semana 53", texto(page), re.I):
            vio_semana_53 = True
        if situacion_abierta(page):
            hay_bloqueada = botones_opcion(page).evaluate_all(
                "els => els.some(e => e.getAttribute('aria-disabled') === 'true')")
            if hay_bloqueada and len(pruebas_no_disp) < 10:
                pruebas_no_disp.append(probar_opcion_no_disponible(page, problemas, etiqueta))
            por_teclas = it % 3 != 1
            if decidir(page, por_teclas, problemas, etiqueta):
                decisiones["tecla" if por_teclas else "clic"] += 1
            esperar_quieto(page)
            if s in (1, 26, 52) and not fin_partida(page):
                captura(page, f"adulto-semana-{s:02d}-decidida.png")
        # El texto del botón «Pasar a la semana N» debe ir una semana por delante del encabezado
        btn = page.get_by_role("button", name=re.compile(r"Pasar a la semana \d+"))
        if btn.count():
            m = re.search(r"Pasar a la semana (\d+)", btn.first.inner_text())
            if m:
                marcas_pasar.append((s, int(m.group(1))))
                if int(m.group(1)) != s + 1:
                    problemas.append(f"{etiqueta}: el botón dice «Pasar a la semana {m.group(1)}» con la cabecera en {s}")
        revisar_texto(page, problemas, etiqueta)
        if fin_partida(page):
            break
        if not avanzar(page, por_teclas=(it % 2 == 0), problemas=problemas, etiqueta=etiqueta, semana_antes=s):
            break
        semanas_avanzadas += 1
    paso("La partida llega a «Partida terminada»", fin_partida(page), f"semanas avanzadas={semanas_avanzadas}")
    paso("Nunca aparece «Semana 53»", not vio_semana_53)
    paso("Decisiones con tecla y con clic", decisiones["tecla"] > 0 and decisiones["clic"] > 0, str(decisiones))
    paso("Opciones no disponibles no se eligen", all(r in ("ok", "no-hay-deshabilitada") for r in pruebas_no_disp),
         str(pruebas_no_disp))
    esperar_quieto(page, 800)
    captura(page, "adulto-fin-partida.png", completa=True)
    captura(page, "adulto-fin-partida-vista.png")
    paso("En el fin no queda «Pasar a la semana»",
         page.get_by_role("button", name=re.compile(r"Pasar a la semana")).count() == 0)
    paso("Ninguna opción visible al terminar", not situacion_abierta(page))
    # Informe final: la pestaña Crónica o la tarjeta de arriba
    esperar_quieto(page, 1500)
    hay_informe = "Han ganado" in texto(page) or "Han perdido" in texto(page) or "Pedir informe" in texto(page)
    paso("Informe final visible (ganan/pierden o botón de pedir)", hay_informe)
    jugar = page.get_by_role("button", name="Jugar otra vez", exact=True)
    paso("Botón «Jugar otra vez» presente", jugar.count() >= 1, f"n={jugar.count()}")
    if jugar.count():
        jugar.first.click()
        esperar_quieto(page, 600)
        paso("«Jugar otra vez» vuelve a semana 1", semana(page) == 1, f"semana={semana(page)}")
        paso("Tras reiniciar ya no hay «Partida terminada»", not fin_partida(page))
        captura(page, "adulto-tras-jugar-otra-vez.png")
    for p in problemas:
        paso("Revisión de texto", False, p)
    if not problemas:
        paso("Sin NaN, Infinity ni «Semana 53» en el texto durante la partida", True)
    print("Marcas del botón de semana (cabecera, botón):", marcas_pasar[-6:])
    contexto.close()


if __name__ == "__main__":
    correr(partida_adulto)
    raise SystemExit(resumen_pasos())
