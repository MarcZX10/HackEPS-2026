"use client";
// Mapa esquemático de los 15 consells de barri. No está a escala ni es geográfico:
// es una cuadrícula legible. Sustituir por un GeoJSON real si se consigue con licencia.

import { DATOS } from "@/motor";
import { usePartida, type Capa } from "@/estado/partida";

const CAPAS: { id: Capa; nombre: string }[] = [
  { id: "convivencia", nombre: "Convivencia" },
  { id: "ruido", nombre: "Ruido" },
  { id: "seguridad_noche", nombre: "Seguridad de noche" },
  { id: "inclusion", nombre: "Inclusión" },
  { id: "limpieza", nombre: "Limpieza" },
  { id: "confianza", nombre: "Confianza" },
  { id: "actividad", nombre: "Actividad" },
];

// Posición en una cuadrícula 5×4 aproximando la disposición relativa (norte arriba). Supuesto de diseño.
const POS: Record<string, [number, number]> = {
  Z05: [1, 0], Z04: [2, 0], Z03: [3, 0], Z14: [4, 0],
  Z07: [0, 1], Z02: [2, 1], Z01: [3, 1], Z13: [4, 1],
  Z08: [0, 2], Z06: [1, 2], Z15: [2, 2], Z10: [3, 2],
  Z09: [1, 3], Z11: [2, 3], Z12: [3, 3],
};

function color(valor: number, invertido: boolean): string {
  const v = invertido ? 100 - valor : valor; // 0 = mal, 100 = bien
  const h = Math.round((v / 100) * 120); // rojo → verde
  return `hsl(${h} 55% ${88 - v * 0.25}%)`;
}

export function MapaZonas() {
  const { estado, zona, capa, elegirZona, elegirCapa } = usePartida();
  const W = 120, H = 84;
  return (
    <section className="tarjeta p-3" aria-label="Mapa de Lleida por consells de barri">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <h2 className="font-semibold">Lleida · 15 consells de barri</h2>
        <select className="border border-borde rounded px-2 py-1 text-sm bg-papel" value={capa} onChange={(e) => elegirCapa(e.target.value as Capa)} aria-label="Capa del mapa">
          {CAPAS.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </div>
      <svg viewBox={`0 0 ${5 * W} ${4 * H}`} className="w-full h-auto" role="group">
        {DATOS.zonas.map((z) => {
          const [x, y] = POS[z.id] ?? [0, 0];
          const v = Math.round(estado.zonas[z.id][capa]);
          const sel = zona === z.id;
          const aqui = estado.situacion?.zona === z.id;
          return (
            <g key={z.id} transform={`translate(${x * W + 4},${y * H + 4})`} onClick={() => elegirZona(sel ? null : z.id)}
               onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && elegirZona(sel ? null : z.id)}
               role="button" tabIndex={0} aria-pressed={sel} aria-label={`${z.nombre}: ${capa} ${v}`} className="cursor-pointer">
              <rect width={W - 8} height={H - 8} rx={10} fill={color(v, capa === "ruido")} stroke={sel ? "var(--acento)" : "var(--borde)"} strokeWidth={sel ? 4 : 1.5} />
              <text x={8} y={20} fontSize={11} fontWeight={600} fill="var(--tinta)">{z.consell}. {z.nombre.split(",")[0].slice(0, 18)}</text>
              <text x={8} y={56} fontSize={24} fontWeight={700} fill="var(--tinta)">{v}</text>
              {aqui && <text x={W - 34} y={56} fontSize={22} aria-label="Situación abierta aquí">❗</text>}
            </g>
          );
        })}
      </svg>
      <p className="text-xs text-suave mt-1">Esquema, no a escala. Valores iniciales ficticios.</p>
    </section>
  );
}
