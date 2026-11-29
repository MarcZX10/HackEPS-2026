"""Grupo 7: anchos 360, 390, 768, 1024 y 1440, en claro y oscuro.

Comprueba: sin scroll horizontal de página, elementos fuera de pantalla, controles que se solapan,
texto recortado. Guarda capturas de página completa. Ejecutar: python 07_responsive_tema.py
"""
from comun import captura, ir, nueva_pagina, paso, resumen_pasos, correr
from importlib import import_module

g = import_module("02_modo_adulto")

ANCHOS = [360, 390, 768, 1024, 1440]

FUERA_DE_PANTALLA = """() => {
  const vw = document.documentElement.clientWidth; const res = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (el.closest('.sr-only, [aria-hidden=true]')) continue;
    if (r.right > vw + 1 || r.left < -1) {
      let p = el.parentElement, dentro = false;
      while (p && p !== document.body) {
        if (/(auto|hidden|scroll)/.test(getComputedStyle(p).overflowX)) { dentro = true; break; }
        p = p.parentElement;
      }
      if (!dentro) res.push(el.tagName + '.' + String(el.className).slice(0, 50) + ' right=' + Math.round(r.right) + ' «' + (el.innerText || '').slice(0, 30).replace(/\\n/g, ' ') + '»');
    }
  }
  return res.slice(0, 12);
}"""

SOLAPES = """() => {
  const sel = 'button, a[href], select, input, [role=tab], [role=radio], [role=checkbox], [aria-pressed]';
  // Parte visible de una caja: recortada por cada ancestro con desbordamiento (un chip fuera de una fila con scroll no cuenta)
  const visible = (el) => {
    let r = el.getBoundingClientRect(); let p = el.parentElement;
    while (p && p !== document.documentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const pr = p.getBoundingClientRect();
        r = { left: Math.max(r.left, pr.left), right: Math.min(r.right, pr.right), top: Math.max(r.top, pr.top), bottom: Math.min(r.bottom, pr.bottom) };
      }
      p = p.parentElement;
    }
    return r;
  };
  const els = [...document.querySelectorAll(sel)].filter(e => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'
      && !e.closest('.sr-only, [aria-hidden=true], dialog:not([open])');
  });
  const out = [];
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const a = els[i], b = els[j];
    if (a.contains(b) || b.contains(a)) continue;
    const ra = visible(a), rb = visible(b);
    if (ra.right - ra.left <= 0 || rb.right - rb.left <= 0) continue;
    const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
    const oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (ox > 4 && oy > 4) out.push(((a.getAttribute('aria-label') || a.innerText || a.tagName).slice(0, 25)) + ' <> ' + ((b.getAttribute('aria-label') || b.innerText || b.tagName).slice(0, 25)));
  }
  return out.slice(0, 12);
}"""

CONTROLES_CORTADOS = """() => {
  const res = [];
  for (const b of document.querySelectorAll('button, a[href], [role=tab]')) {
    if (b.closest('.sr-only, [aria-hidden=true], dialog:not([open])')) continue;
    const r = b.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
    let izq = r.left, der = r.right; let p = b.parentElement;
    while (p && p !== document.documentElement) {
      const cs = getComputedStyle(p);
      if (cs.overflowX !== 'visible') { const pr = p.getBoundingClientRect(); izq = Math.max(izq, pr.left); der = Math.min(der, pr.right); }
      p = p.parentElement;
    }
    const visible = Math.max(0, Math.min(der, innerWidth) - Math.max(izq, 0));
    const frac = visible / r.width;
    if (frac < 0.5) res.push((b.getAttribute('aria-label') || b.innerText || b.tagName).trim().slice(0, 30).replace(/\\n/g, ' ') + ' (' + Math.round(frac * 100) + '% visible)');
  }
  return res.slice(0, 10);
}"""

RECORTADO = """() => {
  const res = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('.sr-only, [aria-hidden=true]')) continue;
    const cs = getComputedStyle(el);
    if (!/(hidden|clip)/.test(cs.overflowX) && !/(hidden|clip)/.test(cs.overflowY)) continue;
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && (el.innerText || '').trim()) {
      if (String(el.className).includes('truncate') || cs.textOverflow === 'ellipsis') continue;
      res.push(el.tagName + '.' + String(el.className).slice(0, 40) + ' «' + el.innerText.slice(0, 40).replace(/\\n/g, ' ') + '» ancho=' + el.clientWidth + ' contenido=' + el.scrollWidth);
    }
  }
  return res.slice(0, 10);
}"""


def comprobar(page, etiqueta, nombre):
    g.esperar_quieto(page, 800)
    desbordado = page.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
    paso(f"{etiqueta} {nombre}: sin scroll horizontal de página", desbordado <= 0, f"desborde={desbordado}px")
    fuera = page.evaluate(FUERA_DE_PANTALLA)
    paso(f"{etiqueta} {nombre}: nada fuera de pantalla", not fuera, "; ".join(fuera[:6]))
    solapes = page.evaluate(SOLAPES)
    paso(f"{etiqueta} {nombre}: controles sin solapes", not solapes, "; ".join(solapes[:6]))
    ocultos = page.evaluate(CONTROLES_CORTADOS)
    paso(f"{etiqueta} {nombre}: controles en filas con scroll, al menos la mitad a la vista", not ocultos,
         "; ".join(ocultos[:8]))
    recortes = page.evaluate(RECORTADO)
    paso(f"{etiqueta} {nombre}: sin texto recortado", not recortes, " | ".join(recortes[:4]))


def barrido(navegador):
    for esquema in ("light", "dark"):
        for ancho in ANCHOS:
            contexto, page = nueva_pagina(navegador, ancho=ancho, alto=900, modo_color=esquema,
                                          etiqueta=f"resp-{ancho}-{esquema}")
            ir(page, esperar_ms=500)
            comprobar(page, f"[{ancho} {esquema}]", "adulto")
            captura(page, f"resp-{ancho}-{esquema}.png", completa=True)
            contexto.close()


def infantil_ancho(navegador):
    for ancho in (360, 1440):
        contexto, page = nueva_pagina(navegador, ancho=ancho, alto=900, etiqueta=f"resp-inf-{ancho}")
        ir(page, esperar_ms=400)
        page.get_by_role("button", name="Infantil", exact=True).click()
        g.esperar_quieto(page, 500)
        comprobar(page, f"[{ancho} infantil]", "infantil")
        captura(page, f"resp-infantil-{ancho}.png", completa=True)
        contexto.close()


def tema_colores(navegador):
    """El modo oscuro cambia de verdad el fondo y el texto."""
    fondos = {}
    for esquema in ("light", "dark"):
        contexto, page = nueva_pagina(navegador, modo_color=esquema, etiqueta=f"tema-{esquema}")
        ir(page, esperar_ms=400)
        fondos[esquema] = page.evaluate("() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color, getComputedStyle(document.documentElement).colorScheme]")
        contexto.close()
    paso("Claro y oscuro dan fondos distintos", fondos["light"][0] != fondos["dark"][0], str(fondos))


def main():
    correr(barrido)
    correr(infantil_ancho)
    correr(tema_colores)
    return resumen_pasos()


if __name__ == "__main__":
    raise SystemExit(main())
