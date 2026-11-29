"use client";
// «Explora»: todo lo secundario en pestañas, una visible cada vez. Así la página principal
// solo tiene dos cosas a la vista: la decisión de la semana y el mapa.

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

export function Explora() {
  // Explora solo cambia con la pestaña o el consell: el resto del store (avisos, IA, estado…) no la re-renderiza.
  const { pestana, elegirPestana, zona } = usePartida(useShallow((p) => ({ pestana: p.pestana, elegirPestana: p.elegirPestana, zona: p.zona })));
  return (
    // Fuera de pantalla no se calcula ni se pinta (content-visibility): cambios de estado más baratos.
    <section aria-label="Explora" className="space-y-3 min-w-0" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 900px" }}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-lg font-bold">Explora {zona ? <span style={{ color: colorConsell(zona) }}>· {nombreCorto(zona)}</span> : "· toda Lleida"}</h2>
      </div>
      <div role="tablist" aria-label="Secciones" className="flex gap-1 overflow-x-auto sin-barra border-b border-borde">
        {PESTANAS.map((p) => (
          <button key={p.id} role="tab" aria-selected={pestana === p.id} onClick={() => elegirPestana(p.id)}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-2 text-sm font-semibold border-b-[3px] -mb-px transition ${pestana === p.id ? "border-acento text-tinta" : "border-transparent text-suave hover:text-tinta"}`}>
            <p.icono aria-hidden className="size-4 shrink-0" />{p.nombre}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="entrar" key={pestana}>
        {pestana === "barrio" && (
          <div className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr] items-start">
              <Indicadores />
              <SatisfaccionPerfiles />
            </div>
            <ConflictosBarrio />
          </div>
        )}
        {pestana === "vecinos" && <ListaVecinos />}
        {pestana === "politicas" && <Acciones />}
        {pestana === "evolucion" && <Evolucion />}
        {pestana === "cronica" && (
          <div className="grid gap-4 lg:grid-cols-2 items-start">
            <Cronica />
            <div className="space-y-4"><InformeFinal /><Trazas /></div>
          </div>
        )}
      </div>
    </section>
  );
}
