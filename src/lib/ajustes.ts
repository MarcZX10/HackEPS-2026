// Ajustes de la persona (panel de ajustes, src/componentes/Ajustes.tsx): idioma, tema, tamaño del texto y movimiento.
// Se guardan en localStorage y se aplican como atributos de <html>, que es lo que lee el CSS (globals.css):
//   data-oscuro    el tema efectivo es oscuro (elegido, o «sistema» con el sistema en oscuro)
//   data-reducido  el movimiento efectivo es reducido (elegido, o «sistema» con el sistema pidiéndolo)
//   data-texto     "grande": el texto de toda la interfaz sube un 12,5 %
//   data-restaurando  hay guardado el modo infantil o un idioma distinto del catalán (el del HTML del servidor):
//                  el contenido se oculta hasta que la página los aplica (lo quita page.tsx). Así no se ve un instante
//                  el modo adulto ni el catalán; sin nada de eso guardado no se oculta nada.
// El idioma también va al atributo lang de <html>.
// El script SCRIPT_AJUSTES hace lo mismo en el <head> antes del primer pintado (sin parpadeo de tema).
// Los atajos de teclado no están aquí: son estado de la partida (src/estado/partida.ts).

import { IDIOMA_INICIAL, IDIOMAS, esIdioma, type Idioma } from "@/i18n/idioma";

export type Tema = "sistema" | "claro" | "oscuro";
export type Movimiento = "sistema" | "reducido" | "completo";
export type TamanoTexto = "normal" | "grande";
export type Ajustes = { idioma: Idioma; tema: Tema; movimiento: Movimiento; texto: TamanoTexto };

export const AJUSTES_INICIALES: Ajustes = { idioma: IDIOMA_INICIAL, tema: "sistema", movimiento: "sistema", texto: "normal" };
export const CLAVE_AJUSTES = "lleida-viva-ajustes";
/** Evento en `window` cuando cambian los atributos efectivos (lo escuchan el mapa y la visita guiada). */
export const EVENTO_AJUSTES = "lleida-viva-ajustes";

const OSCURO = "(prefers-color-scheme: dark)";
const REDUCIR = "(prefers-reduced-motion: reduce)";

/** Normaliza lo guardado: cualquier valor desconocido vuelve al inicial. */
export function normalizar(dato: unknown): Ajustes {
  const d = (dato && typeof dato === "object" ? dato : {}) as Partial<Record<keyof Ajustes, unknown>>;
  return {
    idioma: esIdioma(d.idioma) ? d.idioma : IDIOMA_INICIAL,
    tema: d.tema === "claro" || d.tema === "oscuro" ? d.tema : "sistema",
    movimiento: d.movimiento === "reducido" || d.movimiento === "completo" ? d.movimiento : "sistema",
    texto: d.texto === "grande" ? "grande" : "normal",
  };
}

/** El tema y el movimiento que se aplican, dados los ajustes y lo que pide el sistema. */
export function efectivos(a: Ajustes, sistemaOscuro: boolean, sistemaReduce: boolean) {
  return {
    oscuro: a.tema === "oscuro" || (a.tema === "sistema" && sistemaOscuro),
    reducido: a.movimiento === "reducido" || (a.movimiento === "sistema" && sistemaReduce),
  };
}

export function leerAjustes(): Ajustes {
  try {
    const t = localStorage.getItem(CLAVE_AJUSTES);
    return normalizar(t ? JSON.parse(t) : null);
  } catch {
    return AJUSTES_INICIALES;
  }
}

export function guardarAjustes(a: Ajustes) {
  try { localStorage.setItem(CLAVE_AJUSTES, JSON.stringify(a)); } catch {}
  aplicarAjustes(a);
}

/** Escribe los atributos en <html> y avisa a quien pinta por su cuenta (canvas del mapa, visita guiada). */
export function aplicarAjustes(a: Ajustes) {
  const raiz = document.documentElement;
  const e = efectivos(a, matchMedia(OSCURO).matches, matchMedia(REDUCIR).matches);
  raiz.toggleAttribute("data-oscuro", e.oscuro);
  raiz.toggleAttribute("data-reducido", e.reducido);
  if (a.texto === "grande") raiz.setAttribute("data-texto", "grande");
  else raiz.removeAttribute("data-texto");
  window.dispatchEvent(new Event(EVENTO_AJUSTES));
}

/** Movimiento reducido efectivo (lee el atributo: vale para «sistema» y para la elección de la persona). */
export function movimientoReducido(): boolean {
  return typeof document !== "undefined" && document.documentElement.hasAttribute("data-reducido");
}

/**
 * Sigue los cambios del sistema (tema y movimiento) mientras la página está abierta: si la persona eligió
 * «sistema», el tema cambia con él. Devuelve la función para dejar de escuchar.
 */
export function seguirSistema(): () => void {
  const alCambiar = () => aplicarAjustes(leerAjustes());
  const medios = [matchMedia(OSCURO), matchMedia(REDUCIR)];
  medios.forEach((m) => m.addEventListener("change", alCambiar));
  return () => medios.forEach((m) => m.removeEventListener("change", alCambiar));
}

/** Para el <head>: aplica los ajustes guardados antes de pintar. Debe coincidir con aplicarAjustes. */
export const SCRIPT_AJUSTES = `(function(){try{var a=JSON.parse(localStorage.getItem(${JSON.stringify(CLAVE_AJUSTES)})||"{}")||{};var r=document.documentElement;var o=a.tema==="oscuro"||(a.tema!=="claro"&&matchMedia(${JSON.stringify(OSCURO)}).matches);var m=a.movimiento==="reducido"||(a.movimiento!=="completo"&&matchMedia(${JSON.stringify(REDUCIR)}).matches);if(o)r.setAttribute("data-oscuro","");if(m)r.setAttribute("data-reducido","");if(a.texto==="grande")r.setAttribute("data-texto","grande");var i=a.idioma;var L=${JSON.stringify(Object.fromEntries(IDIOMAS.map((x) => [x.id, x.bcp47])))};if(L[i])r.lang=L[i];if(localStorage.getItem("lleida-viva-modo")==="infantil"||(L[i]&&i!==${JSON.stringify(IDIOMA_INICIAL)}))r.setAttribute("data-restaurando","");}catch(e){}})();`;
