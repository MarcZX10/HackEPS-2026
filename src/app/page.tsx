"use client";

import { useEffect } from "react";
import { DATOS, buscarSituacion, partidaTerminada } from "@/motor";
import { usePartida, type Vista } from "@/estado/partida";
import { Cabecera } from "@/componentes/Cabecera";
import { PestanasConsell } from "@/componentes/PestanasConsell";
import { Indicadores } from "@/componentes/Indicadores";
import { MapaZonas } from "@/componentes/MapaZonas";
import { PanelSituacion } from "@/componentes/PanelSituacion";
import { FichaVecino, ListaVecinos } from "@/componentes/Vecinos";
import { Evolucion, SatisfaccionPerfiles } from "@/componentes/Graficos";
import { Acciones } from "@/componentes/Acciones";
import { Cronica, InformeFinal, Trazas } from "@/componentes/Cronica";
import { Plaza } from "@/componentes/Plaza";
import { Avisos } from "@/componentes/Avisos";
import { Intro } from "@/componentes/Intro";
import { NavMovil } from "@/componentes/NavMovil";

/** Atajos: 1-5 elegir opción, N siguiente semana. No actúan mientras se escribe. */
function useAtajos() {
  const { estado, decidir, avanzar } = usePartida();
  useEffect(() => {
    const manejar = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const sit = buscarSituacion(DATOS, estado.situacion?.id);
      if (sit && /^[1-9]$/.test(e.key)) {
        const op = sit.opciones[Number(e.key) - 1];
        if (op) { e.preventDefault(); decidir(op.id); }
      } else if (!sit && (e.key === "n" || e.key === "N")) {
        e.preventDefault();
        avanzar();
      }
    };
    window.addEventListener("keydown", manejar);
    return () => window.removeEventListener("keydown", manejar);
  }, [estado, decidir, avanzar]);
}

export default function Inicio() {
  const { estado, vista } = usePartida();
  const fin = partidaTerminada(estado);
  useAtajos();
  // En móvil solo se ve la sección elegida; en escritorio (lg) se ve todo.
  const en = (...vs: Vista[]) => (vs.includes(vista) ? "" : "hidden lg:block");

  return (
    <>
      <Cabecera />
      <Intro />
      <main className="mx-auto w-full max-w-[1440px] px-3 sm:px-5 pt-3 pb-28 lg:pb-10 space-y-4">
        <PestanasConsell />

        {fin && <div className="entrar"><InformeFinal /></div>}

        <div className="grid gap-4 lg:grid-cols-12 items-start">
          {/* Columna principal */}
          <div className="lg:col-span-7 space-y-4 min-w-0">
            <div className={en("ciudad")}><Indicadores /></div>
            <div className={en("ciudad")}><MapaZonas /></div>
            <div className={en("vecinos")}><Plaza /></div>
            <div className={en("ciudad")}><Evolucion /></div>
          </div>

          {/* Columna lateral: decidir y vecinos */}
          <div className="lg:col-span-5 space-y-4 min-w-0">
            <div className={en("decidir")}><PanelSituacion /></div>
            <FichaVecino />
            <div className={en("vecinos")}><ListaVecinos /></div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 items-start">
          <div className={en("ciudad")}><SatisfaccionPerfiles /></div>
          <div className={`${en("politicas")} xl:row-span-2`}><Acciones /></div>
          <div className={`${en("cronica")} space-y-4`}>
            <Cronica />
            {!fin && <InformeFinal />}
            <Trazas />
          </div>
        </div>

        <footer className="text-xs text-suave pt-2 pb-4">
          Prototipo para el reto HackEPS 2026 del Ajuntament de Lleida. Vecinos y escenas ficticios; lo comprobado está en docs/lleida/contexto.md.
        </footer>
      </main>
      <Avisos />
      <NavMovil />
    </>
  );
}
