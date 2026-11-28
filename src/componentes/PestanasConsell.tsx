"use client";
// Selector de consell de barri: "Overview" (media de la ciudad) y, debajo, una pestaña de color por consell.
// Lo que se elige aquí manda en toda la pantalla: indicadores, mapa, plaza, vecinos, gráficos y políticas.

import { useEffect, useMemo, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, indicadoresGlobales } from "@/motor";
import { usePartida } from "@/estado/partida";
import { COLOR_CONSELL, NOMBRE_INDICADOR, calidad, colorCalidad, nombreCorto } from "@/lib/consells";

export function PestanasConsell() {
  const { estado, zona, capa, elegirZona } = usePartida(useShallow((p) => ({
    estado: p.estado, zona: p.zona, capa: p.capa, elegirZona: p.elegirZona,
  })));
  const glob = useMemo(() => indicadoresGlobales(estado), [estado]);
  const fila = useRef<HTMLDivElement>(null);

  // Mantiene visible la pestaña seleccionada al cambiar desde el mapa.
  useEffect(() => {
    const el = fila.current?.querySelector<HTMLElement>(`[data-zona="${zona ?? "overview"}"]`);
    el?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [zona]);

  const mover = (dir: number) => {
    const ids = [null, ...DATOS.zonas.map((z) => z.id)];
    const i = ids.indexOf(zona);
    elegirZona(ids[(i + dir + ids.length) % ids.length]);
  };

  const activo = zona === null;
  return (
    <nav aria-label="Consells de barri" className="space-y-2"
      onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); mover(1); } if (e.key === "ArrowLeft") { e.preventDefault(); mover(-1); } }}>
      <button
        data-zona="overview"
        onClick={() => elegirZona(null)}
        aria-pressed={activo}
        className={`w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition border ${activo ? "bg-tinta text-[var(--papel)] border-transparent shadow-md" : "bg-papel border-borde hover:bg-[var(--hundido)]"}`}
      >
        <span className="flex items-center gap-3">
          <span className="text-xl" aria-hidden>🏙️</span>
          <span>
            <span className="block font-semibold">Overview · Lleida</span>
            <span className={`block text-xs ${activo ? "opacity-70" : "text-suave"}`}>Media de los 15 consells de barri</span>
          </span>
        </span>
        <span className="text-right">
          <span className="block text-2xl font-bold leading-none">{glob[capa]}</span>
          <span className={`block text-[11px] ${activo ? "opacity-70" : "text-suave"}`}>{NOMBRE_INDICADOR[capa]}</span>
        </span>
      </button>

      <div ref={fila} role="tablist" aria-label="Elige un consell" className="flex gap-1.5 overflow-x-auto sin-barra pb-1 -mx-1 px-1 snap-x">
        {DATOS.zonas.map((z) => {
          const sel = zona === z.id;
          const color = COLOR_CONSELL[z.id];
          const v = Math.round(estado.zonas[z.id][capa]);
          const aqui = estado.situacion?.zona === z.id;
          return (
            <button
              key={z.id}
              data-zona={z.id}
              role="tab"
              aria-selected={sel}
              onClick={() => elegirZona(sel ? null : z.id)}
              title={`${z.consell}. ${z.nombre} · ${NOMBRE_INDICADOR[capa]} ${v}`}
              className={`snap-start shrink-0 relative flex items-center gap-2 rounded-xl pl-2 pr-3 py-1.5 text-sm border transition ${sel ? "shadow-md text-white border-transparent" : "bg-papel border-borde hover:-translate-y-px"}`}
              style={sel ? { background: color } : { borderLeft: `5px solid ${color}` }}
            >
              <span className={`grid place-items-center size-6 rounded-lg text-[11px] font-bold ${sel ? "bg-white/25" : "text-white"}`} style={sel ? undefined : { background: color }}>{z.consell}</span>
              <span className="font-medium whitespace-nowrap">{nombreCorto(z.id)}</span>
              <span className={`text-xs font-semibold tabular-nums rounded px-1 ${sel ? "bg-white/20" : ""}`} style={sel ? undefined : { color: colorCalidad(calidad(capa, v)) }}>{v}</span>
              {aqui && <span className="absolute -top-1 -right-1 size-3 rounded-full bg-acento ring-2 ring-[var(--papel)]" aria-label="Situación abierta aquí" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
