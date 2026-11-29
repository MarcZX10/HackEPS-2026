"use client";

import { useDeferredValue, useEffect, ViewTransition } from "react";
import { DATOS, buscarSituacion, opcionDisponible, partidaTerminada } from "@/motor";
import { actualizarAnuncioIdioma, restaurarAtajos, restaurarModo, usePartida } from "@/estado/partida";
import { useIdioma } from "@/i18n/estado";
import { useT } from "@/i18n/textos";
import { pagina } from "@/i18n/textos/pagina";
import { leerAjustes } from "@/lib/ajustes";
import { Cabecera } from "@/componentes/Cabecera";
import { ConsellActual } from "@/componentes/ConsellActual";
import { MapaPrincipal } from "@/componentes/MapaPrincipal";
import { PanelSituacion } from "@/componentes/PanelSituacion";
import { FichaVecino } from "@/componentes/Vecinos";
import { InformeFinal } from "@/componentes/Cronica";
import { Explora } from "@/componentes/Explora";
import { VistaInfantil } from "@/componentes/VistaInfantil";
import { Avisos } from "@/componentes/Avisos";
import { VisitaGuiada } from "@/componentes/VisitaGuiada";

/** Un diálogo abierto (la ficha de un vecino, la visita guiada…) tiene sus propias teclas: los atajos no actúan. */
const hayDialogoAbierto = () => document.querySelector('dialog[open], [role="dialog"]') !== null;

/**
 * Atajos: 1-9 elegir opción, N siguiente semana. No actúan mientras se escribe, con un diálogo abierto,
 * con la partida terminada o con el interruptor «Atajos de teclado» apagado (panel de Ajustes).
 * Lee el estado en el momento de pulsar (getState) en vez de suscribirse: así la página no se
 * re-renderiza con cada cambio del store, y el listener no se vuelve a registrar en cada semana.
 */
function useAtajos() {
  useEffect(() => {
    const manejar = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof Element && t.closest("input, textarea, select, [contenteditable]")) return;
      if (hayDialogoAbierto()) return;
      const { estado, decidir, avanzar, atajos } = usePartida.getState();
      if (!atajos || partidaTerminada(estado)) return;
      const sit = buscarSituacion(DATOS, estado.situacion?.id);
      if (sit && /^[1-9]$/.test(e.key)) {
        const op = sit.opciones[Number(e.key) - 1];
        if (op && opcionDisponible(estado, sit, op).ok) { e.preventDefault(); decidir(op.id); }
      } else if (!sit && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        avanzar();
      }
    };
    window.addEventListener("keydown", manejar);
    return () => window.removeEventListener("keydown", manejar);
  }, []);
}

export default function Inicio() {
  const t = useT(pagina);
  const idioma = useIdioma((s) => s.idioma);
  // Solo lo que cambia la pantalla: la página no se re-renderiza por cada cambio del estado (sus hijos son la mayoría del árbol).
  const modo = usePartida((p) => p.modo);
  const fin = usePartida((p) => partidaTerminada(p.estado));
  const anuncio = usePartida((p) => p.anuncio);
  // Con el modo infantil guardado, el contenido está oculto (data-restaurando, puesto antes de pintar) hasta
  // restaurarlo: así no se ve el modo adulto antes que el infantil. Se descubre tras pintar el modo restaurado.
  const modoListo = usePartida((p) => p.modoListo);
  useEffect(() => {
    if (modoListo) document.documentElement.removeAttribute("data-restaurando");
  }, [modoListo]);
  useEffect(() => {
    actualizarAnuncioIdioma();
  }, [idioma]);
  const animarModo = usePartida((p) => p.animarModo);
  // Con useDeferredValue la transición entre modos sale del cambio diferido, no bloquea el clic en el selector.
  const vista = useDeferredValue(modo);
  useAtajos();

  // Recupera el idioma, el modo y el interruptor de atajos guardados. Cada uno se lee una sola vez.
  // El idioma va primero y en el mismo efecto: la página se pinta ya con el idioma y el modo guardados.
  useEffect(() => {
    useIdioma.getState().elegirIdioma(leerAjustes().idioma);
    restaurarModo();
    restaurarAtajos();
  }, []);

  return (
    <>
      <a href="#principal" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-papel focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-lg">
        {t.saltar}
      </a>
      {/* Una sola región para lectores de pantalla: frases cortas (situación abierta, decisión, crónica). */}
      <p className="sr-only" aria-live="polite">{anuncio}</p>
      <Cabecera />
      <main id="principal" tabIndex={-1} className="mx-auto w-full max-w-juego px-3 sm:px-5 pt-4 pb-16 space-y-6">
        {/* La restauración del modo al cargar no anima: solo el cambio que hace la persona (animarModo). */}
        <ViewTransition key={vista} enter={animarModo ? "modo-entra" : "none"} exit={animarModo ? "modo-sale" : "none"} default="none">
          <div className="space-y-6">
            {vista === "infantil" ? <VistaInfantil /> : (
              <>
                {fin && <div className="entrar"><InformeFinal /></div>}

                {/* Lo importante: la decisión de la semana y el mapa. */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start">
                  <div className="space-y-2 min-w-0">
                    <div data-demo="situacion"><PanelSituacion /></div>
                  </div>
                  <div className="space-y-2 min-w-0">
                    <div data-demo="consells"><ConsellActual /></div>
                    <div data-demo="mapa"><MapaPrincipal /></div>
                  </div>
                </div>

                <Explora />
              </>
            )}
          </div>
        </ViewTransition>
      </main>
      <FichaVecino />
      <VisitaGuiada />
      <Avisos />
    </>
  );
}
