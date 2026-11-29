"use client";

import { useEffect } from "react";
import { DATOS, buscarSituacion, opcionDisponible, partidaTerminada } from "@/motor";
import { usePartida } from "@/estado/partida";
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

/**
 * Atajos: 1-9 elegir opción, N siguiente semana. No actúan mientras se escribe ni con la partida terminada.
 * Lee el estado en el momento de pulsar (getState) en vez de suscribirse: así la página no se
 * re-renderiza con cada cambio del store, y el listener no se vuelve a registrar en cada semana.
 */
function useAtajos() {
  useEffect(() => {
    const manejar = (e: KeyboardEvent) => {
      const t = e.target;
      if ((t instanceof Element && t.closest("input, textarea, select, [contenteditable]")) || e.ctrlKey || e.metaKey || e.altKey) return;
      const { estado, decidir, avanzar } = usePartida.getState();
      if (partidaTerminada(estado)) return;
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
  // Solo dos valores: la página no se re-renderiza por cada cambio del estado (sus hijos son la mayoría del árbol).
  const modo = usePartida((p) => p.modo);
  const fin = usePartida((p) => partidaTerminada(p.estado));
  useAtajos();

  return (
    <>
      <Cabecera />
      <main className="mx-auto w-full max-w-[1320px] px-3 sm:px-5 pt-4 pb-16 space-y-6">
        {modo === "infantil" ? <VistaInfantil /> : (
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
      </main>
      <FichaVecino />
      <VisitaGuiada />
      <Avisos />
    </>
  );
}
