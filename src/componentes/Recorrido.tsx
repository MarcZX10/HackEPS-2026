"use client";
// Visita guiada genérica. Resalta una pieza de la app (atributo data-demo) con un recuadro luminoso
// que oscurece el resto, y muestra una tarjeta con el paso. Es presentacional: el orquestador guarda
// el índice y ejecuta las acciones.
// Ojo: recuadro y tarjeta son position: fixed; móntalo fuera de ancestros con transform, filter o perspective.

import { useEffect, useId, useRef, useState, useSyncExternalStore, type JSX } from "react";

export interface PasoRecorrido {
  id: string;
  titulo: string;
  texto: string;            // 1-3 frases
  objetivo?: string;        // valor de data-demo del elemento a resaltar (p. ej. "mapa"); sin objetivo → tarjeta centrada
  icono?: string;           // emoji grande opcional
  accion?: { etiqueta: string; alPulsar: () => void; principal?: boolean }; // p. ej. «Sancionar» o «Hazlo por mí»
  bloqueaSiguiente?: boolean; // true: «Siguiente» se desactiva hasta que el orquestador avance (el usuario hace la acción en la app)
  pista?: string;           // p. ej. «Pulsa la opción resaltada o usa “Hazlo por mí”»
}

type Rect = { top: number; left: number; width: number; height: number };
type Medida = { rect: Rect | null; vw: number; vh: number; alto: number };

const CONSULTA_MOVIL = "(max-width: 767px)"; // por debajo de md (768 px)
const MARGEN = 16;          // margen mínimo a los bordes de la ventana
const SEPARACION = 16;      // hueco entre la pieza resaltada y la tarjeta
const ANCHO_TARJETA = 380;
const MARGEN_PIEZA = 8;     // aire alrededor de la pieza resaltada
const ESPERA_PIEZA_MS = 1500;
const ALTO_ESTIMADO = 300;  // hasta medir la tarjeta real

function suscribirMovil(avisar: () => void) {
  const mq = window.matchMedia(CONSULTA_MOVIL);
  mq.addEventListener("change", avisar);
  return () => mq.removeEventListener("change", avisar);
}
function esMovil() {
  return window.matchMedia(CONSULTA_MOVIL).matches;
}

function iguales(a: Medida, b: Medida) {
  const r = a.rect, s = b.rect;
  const mismoRect = r === s || (!!r && !!s && r.top === s.top && r.left === s.left && r.width === s.width && r.height === s.height);
  return mismoRect && a.vw === b.vw && a.vh === b.vh && a.alto === b.alto;
}

/** Desplaza la pieza para que se vea. En móvil, la hoja inferior tapa la mitad de abajo: si la pieza cae ahí (o fuera), la subimos a un tercio. */
function encuadrar(el: HTMLElement, movil: boolean, reducir: boolean) {
  const behavior: ScrollBehavior = reducir ? "auto" : "smooth";
  if (!movil) {
    el.scrollIntoView({ block: "center", behavior });
    return;
  }
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const centro = r.top + r.height / 2;
  if (centro < 0 || centro > vh / 2) {
    window.scrollTo({ top: window.scrollY + centro - vh * 0.3, behavior });
  }
}

/** Posición (fixed) de la tarjeta en escritorio: a la derecha, si no a la izquierda, si no debajo o encima (la de más espacio). */
function colocarTarjeta(rect: Rect | null, vw: number, vh: number, ancho: number, alto: number) {
  const acotar = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));
  const maxLeft = vw - ancho - MARGEN;
  const maxTop = vh - alto - MARGEN;
  if (!rect) {
    return { left: acotar((vw - ancho) / 2, MARGEN, maxLeft), top: acotar((vh - alto) / 2, MARGEN, maxTop) };
  }
  const derecha = rect.left + rect.width;
  const abajo = rect.top + rect.height;
  const top = acotar(rect.top, MARGEN, maxTop);
  if (derecha + SEPARACION + ancho <= vw - MARGEN) return { left: derecha + SEPARACION, top };
  if (rect.left - SEPARACION - ancho >= MARGEN) return { left: rect.left - SEPARACION - ancho, top };
  const left = acotar(rect.left, MARGEN, maxLeft);
  const espacioDebajo = vh - abajo - MARGEN;
  const espacioEncima = rect.top - MARGEN;
  if (espacioDebajo >= espacioEncima) return { left, top: acotar(abajo + SEPARACION, MARGEN, maxTop) };
  return { left, top: acotar(rect.top - SEPARACION - alto, MARGEN, maxTop) };
}

/**
 * Visita guiada. Teclado: → o Enter = siguiente (si no está bloqueado), ← = atrás, Esc = salir.
 * En el último paso «Siguiente» llama igualmente a onSiguiente; el orquestador decide si cierra.
 */
export function Recorrido({ pasos, indice, onSiguiente, onAtras, onSalir, etiquetaFinal }: {
  pasos: PasoRecorrido[];
  indice: number;
  onSiguiente: () => void;
  onAtras: () => void;
  onSalir: () => void;
  etiquetaFinal?: string;
}): JSX.Element | null {
  const paso = pasos[indice];
  const idPaso = paso?.id ?? "";
  const objetivo = paso?.objetivo;
  const bloqueado = !!paso?.bloqueaSiguiente;
  const total = pasos.length;
  const ultimo = indice >= total - 1;
  const movil = useSyncExternalStore(suscribirMovil, esMovil, () => false);
  const tituloId = useId();
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const tarjetaRef = useRef<HTMLDivElement>(null);
  const [medida, setMedida] = useState<Medida>({ rect: null, vw: 1280, vh: 800, alto: ALTO_ESTIMADO });

  // Seguimiento de la pieza y de la ventana: un bucle rAF mientras el paso esté activo.
  // Solo actualiza el estado si algo cambió, así no re-renderiza en cada frame sin motivo.
  useEffect(() => {
    if (!idPaso) return;
    const mqMovil = window.matchMedia(CONSULTA_MOVIL);
    const mqReducir = window.matchMedia("(prefers-reduced-motion: reduce)");
    let el: HTMLElement | null = null;
    let buscando = true;
    let inicio = performance.now();
    let encuadrado = false;
    let raf = 0;

    const frame = (ahora: number) => {
      if (objetivo) {
        if (el && !el.isConnected) { el = null; buscando = true; inicio = ahora; }
        if (!el && buscando) {
          el = document.querySelector<HTMLElement>(`[data-demo="${CSS.escape(objetivo)}"]`);
          if (!el && ahora - inicio >= ESPERA_PIEZA_MS) buscando = false;
        }
      }
      let rect: Rect | null = null;
      if (el) {
        if (!encuadrado) {
          encuadrado = true;
          encuadrar(el, mqMovil.matches, mqReducir.matches);
        }
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          rect = {
            top: Math.round(r.top - MARGEN_PIEZA),
            left: Math.round(r.left - MARGEN_PIEZA),
            width: Math.round(r.width + 2 * MARGEN_PIEZA),
            height: Math.round(r.height + 2 * MARGEN_PIEZA),
          };
        }
      }
      const alto = tarjetaRef.current?.offsetHeight ?? 0;
      const siguiente: Medida = { rect, vw: window.innerWidth, vh: window.innerHeight, alto: alto || ALTO_ESTIMADO };
      setMedida(prev => (iguales(prev, siguiente) ? prev : siguiente));
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [idPaso, objetivo]);

  // Foco al título en cada paso, para lectores de pantalla.
  useEffect(() => {
    if (idPaso) tituloRef.current?.focus({ preventScroll: true });
  }, [idPaso]);

  // Teclado. Con el foco en un campo, las teclas son suyas; Enter sobre un botón lo activa el propio botón.
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || t.closest("input, textarea, select"))) return;
      const esControl = t instanceof HTMLElement && !!t.closest("button, a[href], summary, [role='button'], [role='link']");
      if (e.key === "ArrowRight" || (e.key === "Enter" && !esControl)) {
        if (bloqueado) return;
        e.preventDefault();
        onSiguiente();
      } else if (e.key === "ArrowLeft") {
        if (indice === 0) return;
        e.preventDefault();
        onAtras();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onSalir();
      }
    };
    window.addEventListener("keydown", alPulsar);
    return () => window.removeEventListener("keydown", alPulsar);
  }, [bloqueado, indice, onSiguiente, onAtras, onSalir]);

  if (!paso) return null;

  const accion = paso.accion;
  // Con el paso sin objetivo, o si la pieza aún no existe, no hay recuadro: la tarjeta va centrada.
  const rect = objetivo ? medida.rect : null;
  const ancho = Math.min(ANCHO_TARJETA, medida.vw - 2 * MARGEN);
  const pos = colocarTarjeta(rect, medida.vw, medida.vh, ancho, medida.alto);

  return (
    <>
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[60] rounded-2xl border-[3px] border-acento"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: "0 0 0 9999px rgba(0,0,0,.45)",
            transition: "top 250ms ease, left 250ms ease, width 250ms ease, height 250ms ease",
          }}
        />
      ) : (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-[60] bg-black/45" />
      )}

      <div
        ref={tarjetaRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={tituloId}
        className={`fixed z-[61] flex flex-col overflow-hidden border border-borde bg-papel text-tinta ${
          movil ? "inset-x-0 bottom-0 max-h-[52vh] rounded-t-3xl border-b-0" : "rounded-2xl max-h-[calc(100vh_-_2rem)]"
        }`}
        style={
          movil
            ? { boxShadow: "var(--sombra)" }
            : { left: pos.left, top: pos.top, width: ancho, boxShadow: "var(--sombra)", transition: "left 250ms ease, top 250ms ease" }
        }
      >
        <div
          role="progressbar"
          aria-label="Progreso de la visita"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={indice + 1}
          aria-valuetext={`Paso ${indice + 1} de ${total}`}
          className="h-1.5 shrink-0 bg-[var(--hundido)]"
        >
          <div className="h-full bg-acento transition-[width] duration-300" style={{ width: `${((indice + 1) / total) * 100}%` }} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain sin-barra">
          <div
            key={paso.id}
            className="entrar flex flex-col gap-2 p-5 sm:gap-3 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-suave">Paso {indice + 1} de {total}</p>
              <button
                type="button"
                onClick={() => onSalir()}
                className="-mr-1 min-h-9 rounded-md px-1 text-sm text-suave underline-offset-4 hover:text-tinta hover:underline"
              >
                Salir de la visita <span aria-hidden>✕</span>
              </button>
            </div>

            {paso.icono && <div aria-hidden className="text-4xl sm:text-5xl leading-none">{paso.icono}</div>}

            <h2 id={tituloId} ref={tituloRef} tabIndex={-1} className="text-xl font-bold leading-snug outline-none focus:outline-none focus-visible:outline-none">
              {paso.titulo}
            </h2>
            <p aria-live="polite" className="text-[15px] leading-relaxed">{paso.texto}</p>
            {paso.pista && <p className="text-sm text-suave">{paso.pista}</p>}

          </div>
        </div>
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-borde px-5 py-3 sm:px-6" style={movil ? { paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" } : undefined}>
          {indice > 0 ? (
            <button type="button" onClick={() => onAtras()} className="boton boton-secundario min-h-11">
              <span aria-hidden>←</span> Atrás
            </button>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {accion && (
              <button
                type="button"
                onClick={() => accion.alPulsar()}
                className={`boton min-h-11 ${accion.principal ? "boton-primario" : "boton-secundario"}`}
              >
                {accion.etiqueta}
              </button>
            )}
            <button
              type="button"
              onClick={() => onSiguiente()}
              disabled={bloqueado}
              className="boton boton-primario min-h-11"
            >
              {ultimo ? (etiquetaFinal ?? "Terminar") : <>Siguiente <span aria-hidden>→</span></>}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
