"""Utilidades compartidas para las pruebas E2E de Lleida Viva (worker pruebas-e2e).

No arranca servidores: el servidor de produccion ya esta en http://localhost:3127.
"""
import os
import sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("LLEIDA_URL", "http://localhost:3127")
CARPETA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "capturas")
os.makedirs(CARPETA, exist_ok=True)

# Coleccion global de incidencias de una ejecucion
INCIDENCIAS = {"consola_error": [], "consola_aviso": [], "pagina_error": [], "cierres": []}

# Fallos de red al cargar recursos de terceros que no son del proyecto (se anotan, no cuentan)
RUIDO_CONOCIDO = ("favicon.ico",)


def adjuntar(page, etiqueta):
    """Registra consola y errores de la pagina con una etiqueta de prueba."""

    def en_consola(msg):
        texto = msg.text
        if msg.type == "error":
            INCIDENCIAS["consola_error"].append(f"[{etiqueta}] {texto} @ {msg.location}")
        elif msg.type == "warning":
            INCIDENCIAS["consola_aviso"].append(f"[{etiqueta}] {texto}")

    def en_error(exc):
        INCIDENCIAS["pagina_error"].append(f"[{etiqueta}] {exc}")

    def en_respuesta(resp):
        if resp.status >= 400 and not any(r in resp.url for r in RUIDO_CONOCIDO):
            INCIDENCIAS["consola_error"].append(f"[{etiqueta}] HTTP {resp.status} {resp.url}")

    page.on("console", en_consola)
    page.on("pageerror", en_error)
    page.on("response", en_respuesta)


def nueva_pagina(browser, ancho=1440, alto=900, modo_color=None, reducir_movimiento=None, etiqueta="p"):
    contexto = browser.new_context(
        viewport={"width": ancho, "height": alto},
        color_scheme=modo_color or "light",
        reduced_motion=reducir_movimiento or "no-preference",
        locale="es-ES",
    )
    page = contexto.new_page()
    adjuntar(page, etiqueta)
    return contexto, page


def ir(page, url=None, esperar_ms=0):
    page.goto(url or BASE, wait_until="domcontentloaded")
    page.wait_for_load_state("networkidle")
    if esperar_ms:
        page.wait_for_timeout(esperar_ms)


def captura(page, nombre, completa=False):
    ruta = os.path.join(CARPETA, nombre)
    page.screenshot(path=ruta, full_page=completa)
    return ruta


def resumen_incidencias():
    total = sum(len(v) for v in INCIDENCIAS.values())
    print("=== Incidencias de consola y de pagina ===")
    for clave, lista in INCIDENCIAS.items():
        print(f"{clave}: {len(lista)}")
        for linea in lista[:40]:
            print("   ", linea)
    return total


def lanzar():
    p = sync_playwright().start()
    navegador = p.chromium.launch(headless=True)
    return p, navegador


def cerrar(p, navegador):
    navegador.close()
    p.stop()


def correr(funcion):
    """Ejecuta una prueba: abre el navegador, llama a la funcion y devuelve codigo de salida."""
    p, navegador = lanzar()
    try:
        funcion(navegador)
        estado = 0
    except Exception as exc:  # una prueba que falla no debe ocultar las demas incidencias
        print("EXCEPCION:", type(exc).__name__, exc)
        estado = 1
    finally:
        cerrar(p, navegador)
    resumen_incidencias()
    return estado


PASOS = []


def paso(nombre, ok, detalle=""):
    PASOS.append((nombre, ok, detalle))
    marca = "OK  " if ok else "FALLO"
    print(f"[{marca}] {nombre}" + (f" :: {detalle}" if detalle else ""))


def resumen_pasos():
    fallos = [p for p in PASOS if not p[1]]
    print(f"Pasos: {len(PASOS)}, fallidos: {len(fallos)}")
    return len(fallos)
