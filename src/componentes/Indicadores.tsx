"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { INDICADORES_ZONA, indicadoresGlobales } from "@/motor";
import { ICONO_INDICADOR } from "./iconos";
import { usePartida, valoresSeleccion, vecinosDeZona, type Capa } from "@/estado/partida";
import { residentesDeZona, usePoblacion } from "@/estado/poblacion";
import { NOMBRE_INDICADOR, calidad, colorCalidad, colorConsell, subirEsBueno } from "@/lib/consells";
import { Delta, Sparkline, Tarjeta } from "./ui";
import { ArrowDown, ArrowUp, Building2, MapPin, Minus, Smile, CircleHelp } from "lucide-react";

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

  // Ánimo medio de toda la gente de la selección: los 40 protagonistas y los residentes.
  const { estados } = usePoblacion();
  const vecinos = vecinosDeZona(zona);
  const residentes = estados ? residentesDeZona(zona) : [];
  const total = vecinos.length + residentes.length;
  const suma = vecinos.reduce((a, v) => a + estado.vecinos[v.id].animo, 0) + residentes.reduce((a, i) => a + estados![i].animo, 0);
  const sumaPrevia = vecinos.reduce((a, v) => a + (previo?.animo[v.id] ?? estado.vecinos[v.id].animo), 0)
    + residentes.reduce((a, i) => a + estados![i].animo - estados![i].ultimoCambio, 0);
  const animo = Math.round(suma / Math.max(1, total));
  const animoPrevio = previo ? Math.round(sumaPrevia / Math.max(1, total)) : animo;
  const cambioAnimo = animo - animoPrevio;
  const FlechaAnimo = cambioAnimo > 0 ? ArrowUp : cambioAnimo < 0 ? ArrowDown : Minus;
  const color = colorConsell(zona);
  const [todos, setTodos] = useState(false);
  const visibles = todos ? [...INDICADORES_ZONA] : PRINCIPALES;

  return (
    <Tarjeta titulo="Indicadores" icono={zona ? MapPin : Building2} color={color}
      acciones={<button onClick={() => setTodos(!todos)} className="text-xs underline decoration-dotted text-suave">{todos ? "Ver solo los principales" : `Ver los ${INDICADORES_ZONA.length} indicadores`}</button>}>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="rounded-xl p-3 text-white col-span-2 sm:col-span-1" style={{ background: color }}>
          <div className="flex items-center gap-1 text-xs opacity-80"><Smile aria-hidden className="size-3.5 shrink-0" />Ánimo medio</div>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold leading-none">{animo}</span>
            <span className="inline-flex items-center gap-0.5 text-xs font-semibold"><FlechaAnimo aria-hidden className="size-3.5" />{Math.abs(cambioAnimo) || ""}</span>
          </div>
          <div className="text-[11px] opacity-80 mt-1">de {total.toLocaleString("es")} vecinos</div>
        </div>
        {visibles.map((ind) => {
          const v = Math.round(valores[ind]);
          const antes = previo ? (zona ? previo.zonas[zona]?.[ind] : previo.global[ind]) ?? v : v;
          const sel = capa === ind;
          const q = calidad(ind, v);
          const IconoInd = ICONO_INDICADOR[ind] ?? CircleHelp;
          const pintable = ["convivencia", "ruido", "seguridad_noche", "inclusion", "limpieza", "confianza", "actividad"].includes(ind);
          return (
            <button key={ind} onClick={() => pintable && elegirCapa(ind as Capa)} aria-pressed={sel} disabled={!pintable}
              title={pintable ? `Pintar ${NOMBRE_INDICADOR[ind]} en el mapa` : NOMBRE_INDICADOR[ind]}
              className={`text-left rounded-xl p-3 border transition ${sel ? "border-tinta ring-1 ring-tinta" : "border-borde hover:bg-[var(--hundido)]"} disabled:cursor-default`}>
              <div className="flex items-center justify-between text-xs text-suave">
                <span className="flex min-w-0 items-center gap-1 truncate"><IconoInd aria-hidden className="size-3.5 shrink-0" />{NOMBRE_INDICADOR[ind]}</span>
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
    </Tarjeta>
  );
}
