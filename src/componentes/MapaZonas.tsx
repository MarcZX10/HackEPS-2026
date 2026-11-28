"use client";
// Mapa esquemático de los 15 consells de barri. No está a escala ni es geográfico:
// es una cuadrícula legible. Sustituir por un GeoJSON real si se consigue con licencia.

import { DATOS } from "@/motor";
import { usePartida, type Capa } from "@/estado/partida";
import { COLOR_CONSELL, NOMBRE_INDICADOR, calidad, nombreCorto } from "@/lib/consells";
import { Tarjeta } from "./ui";

const CAPAS: Capa[] = ["convivencia", "ruido", "seguridad_noche", "inclusion", "limpieza", "confianza", "actividad"];

// Posición en una cuadrícula 5×4 aproximando la disposición relativa (norte arriba). Supuesto de diseño.
const POS: Record<string, [number, number]> = {
  Z05: [1, 0], Z04: [2, 0], Z03: [3, 0], Z14: [4, 0],
  Z07: [0, 1], Z02: [2, 1], Z01: [3, 1], Z13: [4, 1],
  Z08: [0, 2], Z06: [1, 2], Z15: [2, 2], Z10: [3, 2],
  Z09: [1, 3], Z11: [2, 3], Z12: [3, 3],
};

function relleno(q: number): string {
  const h = Math.round((q / 100) * 120); // rojo → verde
  return `hsl(${h} 60% 50% / 0.4)`;
}

export function MapaZonas() {
  const { estado, zona, capa, elegirZona, elegirCapa } = usePartida();
  const W = 124, H = 86;
  return (
    <Tarjeta titulo="Mapa de consells" icono="🗺️"
      acciones={
        <select className="border border-borde rounded-lg px-2 py-1 text-sm bg-papel" value={capa} onChange={(e) => elegirCapa(e.target.value as Capa)} aria-label="Indicador que pinta el mapa">
          {CAPAS.map((c) => <option key={c} value={c}>{NOMBRE_INDICADOR[c]}</option>)}
        </select>
      }>
      <svg viewBox={`0 0 ${5 * W} ${4 * H}`} className="w-full h-auto select-none" role="group" aria-label={`Mapa coloreado por ${NOMBRE_INDICADOR[capa]}`}>
        {DATOS.zonas.map((z) => {
          const [x, y] = POS[z.id] ?? [0, 0];
          const v = Math.round(estado.zonas[z.id][capa]);
          const q = calidad(capa, v);
          const sel = zona === z.id;
          const atenuada = zona !== null && !sel;
          const aqui = estado.situacion?.zona === z.id;
          const color = COLOR_CONSELL[z.id];
          return (
            <g key={z.id} transform={`translate(${x * W + 4},${y * H + 4})`} onClick={() => elegirZona(sel ? null : z.id)}
               onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), elegirZona(sel ? null : z.id))}
               role="button" tabIndex={0} aria-pressed={sel} aria-label={`${z.nombre}: ${NOMBRE_INDICADOR[capa]} ${v}`}
               className="cursor-pointer" style={{ opacity: atenuada ? 0.45 : 1, transition: "opacity .2s" }}>
              <rect width={W - 8} height={H - 8} rx={14} fill="var(--papel)" />
              <rect width={W - 8} height={H - 8} rx={14} fill={relleno(q)} stroke={color} strokeWidth={sel ? 5 : 2} />
              <rect x={0} y={0} width={W - 8} height={6} rx={3} fill={color} />
              <text x={10} y={24} fontSize={11} fontWeight={700} fill="var(--tinta)">{z.consell}. {nombreCorto(z.id).slice(0, 16)}</text>
              <text x={10} y={60} fontSize={26} fontWeight={800} fill="var(--tinta)">{v}</text>
              {aqui && (
                <g transform={`translate(${W - 34},40)`}>
                  <circle r={12} fill="var(--acento)" />
                  <text textAnchor="middle" y={5} fontSize={14} fontWeight={800} fill="#fff">!</text>
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-xs text-suave">
        <span className="flex items-center gap-1">
          peor <span className="inline-block h-2 w-24 rounded-full" style={{ background: "linear-gradient(90deg, hsl(0 60% 50% / .5), hsl(60 60% 50% / .5), hsl(120 60% 50% / .5))" }} /> mejor
        </span>
        <span>Esquema, no a escala · valores iniciales ficticios · <span className="text-acento font-bold">!</span> situación abierta</span>
      </div>
    </Tarjeta>
  );
}
