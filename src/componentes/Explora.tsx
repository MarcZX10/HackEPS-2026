"use client";
// «Explora»: todo lo secundario en pestañas, una visible cada vez. Así la página principal
// solo tiene dos cosas a la vista: la decisión de la semana y el mapa.

import { useDeferredValue, useRef, ViewTransition, type KeyboardEvent } from "react";
import { useShallow } from "zustand/react/shallow";
import { usePartida, type Pestana } from "@/estado/partida";
import { colorConsell, nombreCorto } from "@/lib/consells";
import { ConflictosBarrio, Indicadores } from "./Indicadores";
import { SatisfaccionPerfiles, Evolucion } from "./Graficos";
import { ListaVecinos } from "./Vecinos";
import { Acciones } from "./Acciones";
import { Cronica, InformeFinal, Trazas } from "./Cronica";
import { Landmark, MapPin, Newspaper, TrendingUp, Users, type LucideIcon } from "lucide-react";

const PESTANAS: { id: Pestana; icono: LucideIcon; nombre: string }[] = [
  { id: "barrio", icono: MapPin, nombre: "El barrio" },
  { id: "vecinos", icono: Users, nombre: "Vecinos" },
  { id: "politicas", icono: Landmark, nombre: "Políticas" },
  { id: "evolucion", icono: TrendingUp, nombre: "Evolución" },
  { id: "cronica", icono: Newspaper, nombre: "Crónica" },
];

/** Id del panel de pestañas: cada pestaña lo apunta con aria-controls. */
const PANEL = "panel-explora";

export function Explora() {
  // Explora solo cambia con la pestaña o el consell: el resto del store (avisos, IA, estado…) no la re-renderiza.
  const { pestana, elegirPestana, zona } = usePartida(useShallow((p) => ({ pestana: p.pestana, elegirPestana: p.elegirPestana, zona: p.zona })));
  // El contenido cambia con la pestaña diferida: React pinta primero la pestaña marcada y luego el contenido, con transición.
  const vista = useDeferredValue(pestana);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);

  /** Flechas, Inicio y Fin mueven entre pestañas (patrón de pestañas ARIA). Se detiene la propagación: Recorrido no debe recogerlas. */
  const alTeclear = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = PESTANAS.length;
    const j = e.key === "ArrowRight" ? (i + 1) % n
      : e.key === "ArrowLeft" ? (i - 1 + n) % n
      : e.key === "Home" ? 0
      : e.key === "End" ? n - 1
      : null;
    if (j === null) return;
    e.preventDefault();
    e.stopPropagation();
    elegirPestana(PESTANAS[j].id);
    botones.current[j]?.focus();
  };

  return (
    // Fuera de pantalla no se calcula ni se pinta (content-visibility): cambios de estado más baratos.
    <section aria-label="Explora" className="space-y-3 min-w-0" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 900px" }}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-lg font-bold">
          Explora{" "}
          {zona ? (
            <span className="inline-flex items-center gap-1.5 align-middle">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: colorConsell(zona) }} />
              <span className="text-tinta">· {nombreCorto(zona)}</span>
            </span>
          ) : <span className="text-tinta">· toda Lleida</span>}
        </h2>
      </div>
      {/* Con flex-wrap todas las pestañas se ven en móvil (pueden ir en dos filas); sin scroll oculto. */}
      <div role="tablist" aria-label="Secciones" className="flex flex-wrap gap-1 border-b border-borde">
        {PESTANAS.map((p, i) => {
          const sel = pestana === p.id;
          return (
            <button key={p.id} ref={(el) => { botones.current[i] = el; }} id={`tab-${p.id}`} type="button" role="tab"
              aria-selected={sel} aria-controls={PANEL} tabIndex={sel ? 0 : -1}
              onClick={() => elegirPestana(p.id)} onKeyDown={(e) => alTeclear(e, i)}
              className={`min-h-11 shrink-0 flex items-center gap-1.5 px-3 py-2 text-sm font-semibold border-b-[3px] -mb-px transition ${sel ? "border-acento text-tinta" : "border-transparent text-suave hover:text-tinta"}`}>
              <p.icono aria-hidden className="size-4 shrink-0" />{p.nombre}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={PANEL} aria-labelledby={`tab-${pestana}`} tabIndex={0} className="min-w-0">
        <ViewTransition key={vista} enter="pestana-entra" exit="pestana-sale" default="none">
          <div>
            {vista === "barrio" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start">
                  <Indicadores />
                  <SatisfaccionPerfiles />
                </div>
                <ConflictosBarrio />
              </div>
            )}
            {vista === "vecinos" && <ListaVecinos />}
            {vista === "politicas" && <Acciones />}
            {vista === "evolucion" && <Evolucion />}
            {vista === "cronica" && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
                <Cronica />
                <div className="space-y-4"><InformeFinal /><Trazas /></div>
              </div>
            )}
          </div>
        </ViewTransition>
      </div>
    </section>
  );
}
