"use client";

import { mes, partidaTerminada } from "@/motor";
import { usePartida } from "@/estado/partida";
import { MapaZonas } from "@/componentes/MapaZonas";
import { PanelSituacion } from "@/componentes/PanelSituacion";
import { FichaVecino, ListaVecinos } from "@/componentes/Vecinos";
import { Evolucion, SatisfaccionPerfiles } from "@/componentes/Graficos";
import { Acciones } from "@/componentes/Acciones";
import { Cronica, InformeFinal, Trazas } from "@/componentes/Cronica";
import { Plaza } from "@/componentes/Plaza";

export default function Inicio() {
  const { estado, nueva, error } = usePartida();
  const fin = partidaTerminada(estado);
  return (
    <main className="mx-auto w-full max-w-7xl p-4 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Lleida Viva</h1>
          <p className="text-sm text-suave">Semana {estado.turno + 1} · {mes(estado)} · decides en la Paeria, la ciudad responde.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => nueva(2026)} className="text-sm border border-borde rounded px-3 py-1">Partida de demo</button>
          <button onClick={() => nueva()} className="text-sm border border-borde rounded px-3 py-1">Nueva partida</button>
        </div>
      </header>
      {error && <p role="alert" className="text-sm text-acento">{error}</p>}
      {fin && <InformeFinal />}
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <div className="space-y-4">
          <MapaZonas />
          <Plaza />
          <Evolucion />
        </div>
        <div className="space-y-4">
          <PanelSituacion />
          <FichaVecino />
          <ListaVecinos />
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <SatisfaccionPerfiles />
        <Acciones />
        <div className="space-y-4">
          <Cronica />
          <Trazas />
          {!fin && <InformeFinal />}
        </div>
      </div>
      <footer className="text-xs text-suave pt-4">
        Prototipo para el reto HackEPS 2026 del Ajuntament de Lleida. Vecinos y escenas ficticios; lo comprobado está en docs/lleida/contexto.md.
      </footer>
    </main>
  );
}
