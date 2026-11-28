"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, INDICADORES_ZONA, indicadoresGlobales } from "@/motor";
import { usePartida, valoresSeleccion, vecinosDeZona, type Capa } from "@/estado/partida";
import { ICONO_INDICADOR, NOMBRE_INDICADOR, calidad, colorCalidad, colorConsell, nombreZona, subirEsBueno } from "@/lib/consells";
import { Delta, Sparkline, Tarjeta } from "./ui";

/** Indicadores que se ven por defecto (fuera del componente: no se recrea en cada render). */
const PRINCIPALES = ["convivencia", "seguridad_noche", "ruido", "limpieza", "inclusion"];

export function Indicadores() {
  const { estado, zona, historia, capa, elegirCapa } = usePartida(useShallow((p) => ({
    estado: p.estado, zona: p.zona, historia: p.historia, capa: p.capa, elegirCapa: p.elegirCapa,
  })));
  const valores = useMemo(() => valoresSeleccion(estado, zona), [estado, zona]);
  const glob = useMemo(() => indicadoresGlobales(estado), [estado]);
  const serie = (ind: string) => historia.map((h) => (zona ? h.zonas[zona]?.[ind] : h.global[ind]) ?? 0);
  const previo = historia.at(-2);

  const vecinos = vecinosDeZona(zona);
  const animo = Math.round(vecinos.reduce((a, v) => a + estado.vecinos[v.id].animo, 0) / Math.max(1, vecinos.length));
  const animoPrevio = previo ? Math.round(vecinos.reduce((a, v) => a + (previo.animo[v.id] ?? 0), 0) / Math.max(1, vecinos.length)) : animo;
  const color = colorConsell(zona);
  const [todos, setTodos] = useState(false);
  const visibles = todos ? [...INDICADORES_ZONA] : PRINCIPALES;

  return (
    <Tarjeta titulo={zona ? nombreZona(zona) : "Overview · media de Lleida"} icono={zona ? "📍" : "🏙️"} color={color}
      acciones={<button onClick={() => setTodos(!todos)} className="text-xs underline decoration-dotted text-suave">{todos ? "Ver solo los principales" : `Ver los ${INDICADORES_ZONA.length} indicadores`}</button>}>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="rounded-xl p-3 text-white col-span-2 sm:col-span-1" style={{ background: color }}>
          <div className="text-xs opacity-80">😊 Ánimo medio</div>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold leading-none">{animo}</span>
            <span className="text-xs font-semibold">{animo - animoPrevio > 0 ? "▲" : animo - animoPrevio < 0 ? "▼" : "="} {Math.abs(animo - animoPrevio) || ""}</span>
          </div>
          <div className="text-[11px] opacity-80 mt-1">de {vecinos.length} vecinos</div>
        </div>
        {visibles.map((ind) => {
          const v = Math.round(valores[ind]);
          const antes = previo ? (zona ? previo.zonas[zona]?.[ind] : previo.global[ind]) ?? v : v;
          const sel = capa === ind;
          const q = calidad(ind, v);
          const pintable = ["convivencia", "ruido", "seguridad_noche", "inclusion", "limpieza", "confianza", "actividad"].includes(ind);
          return (
            <button key={ind} onClick={() => pintable && elegirCapa(ind as Capa)} aria-pressed={sel} disabled={!pintable}
              className={`text-left rounded-xl p-3 border transition ${sel ? "border-tinta ring-1 ring-tinta" : "border-borde hover:bg-[var(--hundido)]"} disabled:cursor-default`}>
              <div className="flex items-center justify-between text-xs text-suave">
                <span className="truncate">{ICONO_INDICADOR[ind]} {NOMBRE_INDICADOR[ind]}</span>
              </div>
              <div className="flex items-end justify-between gap-1 mt-1">
                <span className="text-2xl font-bold leading-none tabular-nums" style={{ color: colorCalidad(q) }}>{v}</span>
                <Sparkline datos={serie(ind)} color={colorCalidad(q)} ancho={56} alto={22} />
              </div>
              <div className="flex items-center justify-between mt-1">
                <Delta valor={v - antes} invertido={!subirEsBueno(ind)} />
                {zona && <span className="text-[10px] text-suave" title="Media de la ciudad">media {glob[ind]}</span>}
              </div>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-suave mt-3">Pulsa un indicador para pintarlo en el mapa.</p>
      {zona && (
        <p className="text-xs text-suave mt-1">
          Espacios comprobados: {DATOS.zonas.find((z) => z.id === zona)?.espacios.filter((e) => e.verificado).map((e) => e.nombre).join(", ") || "ninguno registrado aún"}.
        </p>
      )}
    </Tarjeta>
  );
}
