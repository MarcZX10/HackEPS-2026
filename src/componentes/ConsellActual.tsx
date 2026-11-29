"use client";
// Tarjeta sobre el mapa: qué se está viendo (toda Lleida o un consell) y su valor en el indicador elegido.
// El consell se elige pulsando en el mapa; con el teclado, ← y → recorren los consells y Esc vuelve a toda Lleida.
// Lo que se elige manda en toda la pantalla: indicadores, mapa, vecinos, gráficos y políticas.

import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, indicadoresGlobales } from "@/motor";
import { usePartida } from "@/estado/partida";
import { COLOR_CONSELL, NOMBRE_INDICADOR } from "@/lib/consells";
import { Building2, X } from "lucide-react";

export function ConsellActual() {
  const { estado, zona, capa, elegirZona } = usePartida(useShallow((p) => ({
    estado: p.estado, zona: p.zona, capa: p.capa, elegirZona: p.elegirZona,
  })));
  const glob = useMemo(() => indicadoresGlobales(estado), [estado]);
  const z = DATOS.zonas.find((x) => x.id === zona);

  const mover = (dir: number) => {
    const ids = [null, ...DATOS.zonas.map((x) => x.id)];
    const i = ids.indexOf(zona);
    elegirZona(ids[(i + dir + ids.length) % ids.length]);
  };
  const valor = z ? Math.round(estado.zonas[z.id][capa]) : glob[capa];

  return (
    <button
      onClick={() => z && elegirZona(null)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); mover(1); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); mover(-1); }
        else if (e.key === "Escape" && z) { e.preventDefault(); elegirZona(null); }
      }}
      aria-label={z
        ? `${z.consell}. ${z.nombre}: ${NOMBRE_INDICADOR[capa]} ${valor}. Pulsa para volver a toda Lleida; flechas para cambiar de consell.`
        : `Toda Lleida: ${NOMBRE_INDICADOR[capa]} ${valor}. Pulsa un consell en el mapa o usa las flechas para elegirlo.`}
      className={`w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left shadow-md transition ${z ? "cursor-pointer text-white" : "cursor-default bg-tinta text-[var(--papel)]"}`}
      style={z ? { background: COLOR_CONSELL[z.id] } : undefined}
    >
      <span className="flex min-w-0 items-center gap-3">
        {z
          ? <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/25 text-sm font-bold">{z.consell}</span>
          : <Building2 aria-hidden className="size-5 shrink-0" />}
        <span className="min-w-0">
          <span className="block truncate font-semibold">{z ? z.nombre : "Lleida"}</span>
          {z && <span className="flex items-center gap-1 text-[11px] opacity-80"><X aria-hidden className="size-3" />Volver a toda Lleida</span>}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-2xl font-bold leading-none">{valor}</span>
        <span className="block text-[11px] opacity-70">{NOMBRE_INDICADOR[capa]}</span>
      </span>
    </button>
  );
}
