"use client";
// Visita guiada genérica. Resalta una pieza de la app (atributo data-demo) con un recuadro luminoso
// que oscurece el resto, y muestra una tarjeta con el paso. Es presentacional: el orquestador guarda
// el índice y ejecuta las acciones.
// Ojo: recuadro y tarjeta son position: fixed; móntalo fuera de ancestros con transform, filter o perspective.

import { movimientoReducido } from "@/lib/ajustes";
import { useEffect, useId, useRef, useSyncExternalStore, type JSX, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, X, type LucideIcon } from "lucide-react";
import { useT } from "@/i18n/textos";
import { visita } from "@/i18n/textos/visita";

export interface PasoRecorrido {
  id: string;
  titulo: string;
  texto: ReactNode;         // 1-3 frases (puede llevar <span lang="ca">)
  objetivo?: string;        // valor de data-demo del elemento a resaltar (p. ej. "mapa"); sin objetivo, tarjeta centrada
  icono?: LucideIcon;       // icono de Lucide grande opcional
  accion?: { etiqueta: string; alPulsar: () => void; principal?: boolean }; // p. ej. «Sancionar» o «Hazlo por mí»
  bloqueaSiguiente?: boolean; // true: «Siguiente» se desactiva hasta que el orquestador avance (el usuario hace la acción en la app)
  pista?: string;           // p. ej. «Pulsa la opción resaltada o usa “Hazlo por mí”»
}

type Rect = { top: number; left: number; width: number; height: number };

const CONSULTA_MOVIL = "(max-width: 767px)"; // por debajo de md (768 px)
const MARGEN = 16;          // margen mínimo a los bordes de la ventana
const SEPARACION = 16;      // hueco entre la pieza resaltada y la tarjeta
const ANCHO_TARJETA = 380;
const MARGEN_PIEZA = 8;     // aire alrededor de la pieza resaltada
const ESPERA_PIEZA_MS = 1500;
const ALTO_ESTIMADO = 300;  // hasta medir la tarjeta real
const VIAJE_MS = 320;       // lo que tarda el recuadro en ir de una pieza a la siguiente
const QUIETO_FRAMES = 45;   // fotogramas sin cambios antes de dormir el bucle

function suscribirMovil(avisar: () => void) {
  const mq = window.matchMedia(CONSULTA_MOVIL);
  mq.addEventListener("change", avisar);
  return () => mq.removeEventListener("change", avisar);
}
function esMovil() {
  return window.matchMedia(CONSULTA_MOVIL).matches;
}

const suave = (u: number) => 1 - (1 - u) ** 3;
const mezclar = (a: number, b: number, e: number) => a + (b - a) * e;
function mezclarRect(a: Rect, b: Rect, e: number): Rect {
  return { top: mezclar(a.top, b.top, e), left: mezclar(a.left, b.left, e), width: mezclar(a.width, b.width, e), height: mezclar(a.height, b.height, e) };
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
 * Visita guiada. Teclado: flecha derecha o Enter = siguiente (si no está bloqueado), flecha izquierda = atrás, Esc = salir.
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
  const t = useT(visita);
  const tituloId = useId();
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const tarjetaRef = useRef<HTMLDivElement>(null);
  const marcoRef = useRef<HTMLDivElement>(null);
  const veloRef = useRef<HTMLDivElement>(null);
  // Lo que se ve ahora (para que el siguiente paso salga desde aquí).
  const visto = useRef<{ rect: Rect | null; tarjeta: { left: number; top: number } | null }>({ rect: null, tarjeta: null });

  // Seguimiento de la pieza. Escribe la posición directamente en el DOM (sin re-render por fotograma):
  // el recuadro y la tarjeta siguen a la pieza al instante mientras la página se desplaza, y solo al
  // cambiar de paso viajan de la pieza anterior a la nueva. El bucle duerme si nada cambia.
  useEffect(() => {
    if (!idPaso) return;
    const mqMovil = window.matchMedia(CONSULTA_MOVIL);
    const reducir = movimientoReducido(); // ajuste efectivo (Ajustes o sistema), leído al empezar el paso
    let el: HTMLElement | null = null;
    let buscando = !!objetivo;
    let inicio = performance.now();
    let encuadrado = false;
    let raf = 0;
    let dormido = true;
    let quieto = 0;
    let firma = "";
    // Avance del viaje: suma el tiempo de cada fotograma, con un tope de 20 ms. Si un fotograma tarda
    // (la página cambia por debajo), el recuadro no da un salto: sigue desde donde iba.
    let recorrido = 0;
    let anterior = -1;
    const rectDesde = visto.current.rect;
    const tarjetaDesde = visto.current.tarjeta;

    const frame = (ahora: number) => {
      if (objetivo) {
        if (el && !el.isConnected) { el = null; buscando = true; inicio = ahora; }
        if (!el && buscando) {
          el = document.querySelector<HTMLElement>(`[data-demo="${CSS.escape(objetivo)}"]`);
          if (el) buscando = false;
          else if (ahora - inicio >= ESPERA_PIEZA_MS) buscando = false;
        }
      }
      let vivo: Rect | null = null;
      if (el) {
        if (!encuadrado) { encuadrado = true; encuadrar(el, mqMovil.matches, reducir); }
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          vivo = { top: r.top - MARGEN_PIEZA, left: r.left - MARGEN_PIEZA, width: r.width + 2 * MARGEN_PIEZA, height: r.height + 2 * MARGEN_PIEZA };
        }
      }
      if (anterior >= 0) recorrido += Math.min(20, ahora - anterior);
      anterior = ahora;
      const u = reducir ? 1 : Math.min(1, recorrido / VIAJE_MS);
      const e = suave(u);
      const rect = vivo && rectDesde && u < 1 ? mezclarRect(rectDesde, vivo, e) : vivo;

      const marco = marcoRef.current;
      if (marco && rect) {
        // Posición con transform (lo mueve el compositor, sin repintar la sombra); el tamaño solo si cambia.
        marco.style.transform = `translate3d(${Math.round(rect.left)}px, ${Math.round(rect.top)}px, 0)`;
        const w = `${Math.round(rect.width)}px`, h = `${Math.round(rect.height)}px`;
        if (marco.style.width !== w) marco.style.width = w;
        if (marco.style.height !== h) marco.style.height = h;
      }
      if (marco) marco.style.display = rect ? "" : "none";
      if (veloRef.current) veloRef.current.style.display = rect ? "none" : "";

      const tarjeta = tarjetaRef.current;
      let pos: { left: number; top: number } | null = null;
      if (tarjeta) {
        if (mqMovil.matches) {
          tarjeta.style.transform = "";
          tarjeta.style.width = "";
        } else {
          const vw = window.innerWidth, vh = window.innerHeight;
          const ancho = Math.min(ANCHO_TARJETA, vw - 2 * MARGEN);
          const destino = colocarTarjeta(vivo, vw, vh, ancho, tarjeta.offsetHeight || ALTO_ESTIMADO);
          pos = tarjetaDesde && u < 1
            ? { left: mezclar(tarjetaDesde.left, destino.left, e), top: mezclar(tarjetaDesde.top, destino.top, e) }
            : destino;
          tarjeta.style.width = `${ancho}px`;
          tarjeta.style.transform = `translate3d(${Math.round(pos.left)}px, ${Math.round(pos.top)}px, 0)`;
        }
        tarjeta.style.visibility = "visible";
      }
      visto.current = { rect, tarjeta: pos };

      // ¿Algo se ha movido? Si no, el bucle se duerme hasta que haya scroll o cambios de tamaño o de contenido.
      const f = `${rect ? `${Math.round(rect.top)},${Math.round(rect.left)},${Math.round(rect.width)},${Math.round(rect.height)}` : "-"}|${pos ? `${Math.round(pos.left)},${Math.round(pos.top)}` : "-"}`;
      quieto = f === firma && u >= 1 && !buscando ? quieto + 1 : 0;
      firma = f;
      if (quieto > QUIETO_FRAMES) { dormido = true; return; }
      raf = requestAnimationFrame(frame);
    };
    const despertar = () => {
      quieto = 0;
      if (!dormido) return;
      dormido = false;
      anterior = -1;
      raf = requestAnimationFrame(frame);
    };
    despertar();
    window.addEventListener("scroll", despertar, { passive: true, capture: true });
    window.addEventListener("resize", despertar);
    const ro = new ResizeObserver(despertar);
    ro.observe(document.body);
    if (tarjetaRef.current) ro.observe(tarjetaRef.current);
    // Cambios en la página (aparece la pieza, se abre un panel…): solo despiertan el bucle.
    const mo = new MutationObserver(despertar);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", despertar, { capture: true });
      window.removeEventListener("resize", despertar);
      ro.disconnect();
      mo.disconnect();
    };
  }, [idPaso, objetivo]);

  // Foco al título en cada paso, para lectores de pantalla.
  useEffect(() => {
    // En el fotograma siguiente: enfocar ahora forzaría un cálculo de layout en mitad del cambio de paso.
    if (!idPaso) return;
    const id = requestAnimationFrame(() => tituloRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [idPaso]);

  // Teclado. Con el foco en un campo, las teclas son suyas; Enter sobre un botón lo activa el propio botón.
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      // Otro escucha (p. ej. la ficha de un vecino, que tiene prioridad) ya ha atendido la tecla.
      if (e.defaultPrevented) return;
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
  const IconoPaso = paso.icono;

  return (
    <>
      {/* Recuadro alrededor de la pieza (oscurece el resto) o, sin pieza, velo entero. El bucle decide cuál se ve. */}
      <div
        ref={marcoRef}
        aria-hidden
        className="pointer-events-none fixed z-[60] rounded-2xl border-[3px] border-acento"
        style={{ display: "none", top: 0, left: 0, boxShadow: "0 0 0 100vmax rgba(0,0,0,.45)", willChange: "transform" }}
      />
      <div ref={veloRef} aria-hidden className="pointer-events-none fixed inset-0 z-[60] bg-black/45" />

      <div
        ref={tarjetaRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby={tituloId}
        className={`fixed z-[61] flex flex-col overflow-hidden border border-borde bg-papel text-tinta ${
          movil ? "inset-x-0 bottom-0 max-h-[52dvh] rounded-t-3xl border-b-0" : "rounded-2xl max-h-[calc(100dvh_-_2rem)]"
        }`}
        style={
          movil
            ? { boxShadow: "var(--sombra)" }
            : { left: 0, top: 0, boxShadow: "var(--sombra)", visibility: "hidden", willChange: "transform" }
        }
      >
        <div
          role="progressbar"
          aria-label={t.progreso}
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={indice + 1}
          aria-valuetext={t.paso(indice + 1, total)}
          className="h-1.5 shrink-0 bg-[var(--hundido)]"
        >
          <div className="h-full w-full origin-left bg-acento transition-transform duration-300" style={{ transform: `scaleX(${(indice + 1) / total})` }} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain sin-barra">
          <div
            key={paso.id}
            className="entrar flex flex-col gap-2 p-5 sm:gap-3 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-suave">{t.paso(indice + 1, total)}</p>
              <button
                type="button"
                onClick={() => onSalir()}
                className="-mr-1 min-h-9 rounded-md px-1 text-sm text-suave underline-offset-4 hover:text-tinta hover:underline"
              >
                <span className="inline-flex items-center gap-1">{t.salir} <X aria-hidden className="size-4 shrink-0" /></span>
              </button>
            </div>

            {IconoPaso && (
              <div aria-hidden className="grid size-12 place-items-center rounded-2xl bg-[var(--hundido)] text-[var(--acento)]">
                <IconoPaso className="size-7" strokeWidth={1.75} />
              </div>
            )}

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
              <ArrowLeft aria-hidden className="size-4 shrink-0" /> {t.atras}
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
              className={`boton min-h-11 ${bloqueado ? "boton-secundario" : "boton-primario"}`}
            >
              {ultimo ? (etiquetaFinal ?? t.terminar) : <>{t.siguiente} <ArrowRight aria-hidden className="size-4 shrink-0" /></>}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
