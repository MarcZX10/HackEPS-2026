"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, INDICADORES_ZONA, indicadoresGlobales } from "@/motor";
import { ICONO_INDICADOR } from "./iconos";
import { usePartida, valoresSeleccion, vecinosDeZona, type Capa } from "@/estado/partida";
import { residentesDeZona, usePoblacion } from "@/estado/poblacion";
import { CAPAS, NOMBRE_INDICADOR, calidad, colorCalidad, colorCalidadTexto, colorConsell, estiloConsell, nombreCorto, subirEsBueno } from "@/lib/consells";
import { Delta, Sparkline, Tarjeta } from "./ui";
import { choquesDe, listaNombres, NOMBRE_FRANJA } from "./ayudas";
import { ArrowDown, ArrowUp, Bed, Building2, MapPin, Minus, Smile, CircleHelp, Swords, Users } from "lucide-react";

const MAX_CHOQUES = 6;
const nombresDe = (ids: string[]) => listaNombres(ids.map((id) => DATOS.vecinos.find((v) => v.id === id)?.nombre ?? id));

/**
 * Choques del barrio: en una zona y una franja, quien quiere vida social y quien quiere calma.
 * Sale de `conflictos` del motor para la selección (un consell o toda Lleida). Sin choques, no pinta nada.
 */
export function ConflictosBarrio() {
  const { estado, zona } = usePartida(useShallow((p) => ({ estado: p.estado, zona: p.zona })));
  const choques = useMemo(() => choquesDe(estado, DATOS, zona), [estado, zona]);
  if (choques.length === 0) return null;
  return (
    <Tarjeta titulo="Choques en el barrio" icono={Swords} color={colorConsell(zona)}
      acciones={<span className="text-xs text-suave">{choques.length} {choques.length === 1 ? "choque" : "choques"} ahora</span>}>
      <ul className="grid gap-2 sm:grid-cols-2">
        {choques.slice(0, MAX_CHOQUES).map((c) => (
          <li key={`${c.zona}-${c.franja}`} className="rounded-xl border border-borde p-3 text-sm space-y-1">
            <p className="font-semibold">
              <span className="texto-consell" style={estiloConsell(c.zona)}>{nombreCorto(c.zona)}</span>
              <span className="text-suave"> · {NOMBRE_FRANJA[c.franja] ?? c.franja}</span>
            </p>
            {c.quiere_vida.length > 0 && (
              <p className="text-xs flex gap-1.5"><Users aria-hidden className="mt-0.5 size-3.5 shrink-0 text-suave" /><span><span className="text-suave">Quiere vida social:</span> {nombresDe(c.quiere_vida)}</span></p>
            )}
            {c.quiere_calma.length > 0 && (
              <p className="text-xs flex gap-1.5"><Bed aria-hidden className="mt-0.5 size-3.5 shrink-0 text-suave" /><span><span className="text-suave">Quiere calma:</span> {nombresDe(c.quiere_calma)}</span></p>
            )}
          </li>
        ))}
      </ul>
      {choques.length > MAX_CHOQUES && <p className="text-xs text-suave mt-2">Y {choques.length - MAX_CHOQUES} más.</p>}
    </Tarjeta>
  );
}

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
  const textoCambio = cambioAnimo > 0 ? `sube ${cambioAnimo}` : cambioAnimo < 0 ? `baja ${Math.abs(cambioAnimo)}` : "sin cambio";
  const [todos, setTodos] = useState(false);
  const visibles = todos ? [...INDICADORES_ZONA] : PRINCIPALES;

  return (
    <Tarjeta titulo="Indicadores" icono={zona ? MapPin : Building2} color={colorConsell(zona)}
      acciones={<button onClick={() => setTodos(!todos)} className="text-xs underline decoration-dotted text-suave">{todos ? "Ver solo los principales" : `Ver los ${INDICADORES_ZONA.length} indicadores`}</button>}>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="fondo-consell col-span-2 rounded-xl p-3 sm:col-span-1" style={estiloConsell(zona)}>
          <div className="flex items-center gap-1 text-xs"><Smile aria-hidden className="size-3.5 shrink-0" />Ánimo medio</div>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold leading-none">{animo}</span>
            <span className="inline-flex items-center gap-0.5 text-xs font-semibold">
              <FlechaAnimo aria-hidden className="size-3.5" />
              <span aria-hidden>{Math.abs(cambioAnimo) || ""}</span>
              <span className="sr-only">{textoCambio} frente a la semana pasada</span>
            </span>
          </div>
          <div className="mt-1 text-xs">de {total.toLocaleString("es")} vecinos</div>
        </div>
        {visibles.map((ind) => {
          const v = Math.round(valores[ind]);
          const antes = previo ? (zona ? previo.zonas[zona]?.[ind] : previo.global[ind]) ?? v : v;
          const sel = capa === ind;
          const q = calidad(ind, v);
          const IconoInd = ICONO_INDICADOR[ind] ?? CircleHelp;
          const pintable = (CAPAS as readonly string[]).includes(ind);
          const clases = `block w-full text-left rounded-xl p-3 border transition ${sel ? "border-tinta ring-1 ring-tinta" : "border-borde"}`;
          const contenido = (
            <>
              <span className="flex items-center justify-between text-xs text-suave">
                <span className="flex min-w-0 items-center gap-1 truncate"><IconoInd aria-hidden className="size-3.5 shrink-0" />{NOMBRE_INDICADOR[ind]}</span>
              </span>
              <span className="mt-1 flex items-end justify-between gap-1">
                <span className="text-2xl font-bold leading-none tabular-nums" style={{ color: colorCalidadTexto(q) }}>{v}</span>
                <Sparkline datos={serie(ind)} color={colorCalidad(q)} ancho={56} alto={22} />
              </span>
              <span className="mt-1 flex items-center justify-between">
                <Delta valor={v - antes} invertido={!subirEsBueno(ind)} />
                {zona && <span className="text-xs text-suave" title="Media de la ciudad">media {glob[ind]}</span>}
              </span>
            </>
          );
          // Lo que no se puede pintar en el mapa no es un botón: no hay nada que pulsar.
          return pintable ? (
            <button key={ind} type="button" onClick={() => elegirCapa(ind as Capa)} aria-pressed={sel}
              title={`Pintar ${NOMBRE_INDICADOR[ind]} en el mapa`} className={`${clases} hover:bg-hundido`}>
              {contenido}
            </button>
          ) : (
            <div key={ind} className={clases}>{contenido}</div>
          );
        })}
      </div>
    </Tarjeta>
  );
}
