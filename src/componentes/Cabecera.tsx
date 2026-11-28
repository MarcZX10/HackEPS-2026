"use client";

import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, TURNOS_POR_PARTIDA, mantenimientoTotal, mes, partidaTerminada } from "@/motor";
import { usePartida } from "@/estado/partida";
import { Tecla } from "./ui";
import { SelectorModo } from "./SelectorModo";

export function Cabecera() {
  const { estado, avanzar, nueva, cargando, modo, avisar, irDemo, demo } = usePartida(useShallow((p) => ({
    estado: p.estado, avanzar: p.avanzar, nueva: p.nueva, cargando: p.cargando, modo: p.modo, avisar: p.avisar, irDemo: p.irDemo, demo: p.demo,
  })));
  const nino = modo === "infantil";
  const [menu, setMenu] = useState(false);
  const abierta = Boolean(estado.situacion);
  const fin = partidaTerminada(estado);
  const progreso = Math.min(100, (estado.turno / TURNOS_POR_PARTIDA) * 100);
  const mant = mantenimientoTotal(estado, DATOS);

  return (
    <header className="sticky top-0 z-30 border-b border-borde bg-[color-mix(in_srgb,var(--fondo)_88%,transparent)] backdrop-blur">
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 py-2 flex items-center gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="grid place-items-center size-9 rounded-xl bg-acento text-white font-black text-lg shrink-0" aria-hidden>L</span>
          <div className="min-w-0">
            <h1 className="font-bold leading-tight truncate">Lleida Viva</h1>
            <p className="text-xs text-suave leading-tight truncate">
              Semana {estado.turno + 1} de {TURNOS_POR_PARTIDA} · <span className="capitalize">{mes(estado)}</span>
            </p>
          </div>
        </div>

        <SelectorModo compacto />

        <div className="hidden lg:block flex-1 max-w-xs" aria-label={`Progreso del año: ${Math.round(progreso)} %`}>
          <div className="h-1.5 rounded-full bg-[var(--hundido)] overflow-hidden">
            <div className="h-full bg-acento transition-[width] duration-500" style={{ width: `${progreso}%` }} />
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {demo === null && (
            <button onClick={() => irDemo(0)} className="boton boton-secundario px-2.5 sm:px-3" title="Visita guiada de 3 minutos">
              <span aria-hidden>▶</span><span className="hidden md:inline">Visita guiada</span>
            </button>
          )}
          {!nino && <div className="hidden sm:flex flex-col items-end text-xs leading-tight" title="Presupuesto disponible y mantenimiento semanal de las políticas activas">
            <span className="font-semibold text-sm">€ {Math.round(estado.presupuesto)}</span>
            <span className="text-suave">−{mant}/sem.</span>
          </div>}
          <button
            onClick={() => avanzar()}
            disabled={abierta || fin || cargando === "cronica"}
            title={abierta ? "Primero decide la situación abierta" : fin ? "La partida ha terminado" : "Pasar a la semana siguiente (N)"}
            className="boton boton-primario"
          >
            <span className="hidden sm:inline">{abierta ? (nino ? "¡Elige primero!" : "Decide primero") : nino ? "¡Siguiente!" : "Siguiente semana"}</span>
            <span className="sm:hidden">{abierta ? "Decide" : "Semana"}</span>
            <span aria-hidden>→</span>
            {!abierta && <Tecla>N</Tecla>}
          </button>
          <div className="relative">
            <button onClick={() => setMenu(!menu)} className="boton boton-secundario px-2.5" aria-haspopup="menu" aria-expanded={menu} aria-label="Menú de partida">⋯</button>
            {menu && (
              <div role="menu" className="absolute right-0 mt-2 w-56 tarjeta p-1 entrar" onMouseLeave={() => setMenu(false)}>
                <button role="menuitem" className="w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-[var(--hundido)]" onClick={() => { nueva(2026); setMenu(false); avisar("Partida de demo (semilla 2026)"); }}>🎬 Partida de demo (semilla 2026)</button>
                <button role="menuitem" className="w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-[var(--hundido)]" onClick={() => { nueva(); setMenu(false); avisar("Nueva partida"); }}>🎲 Nueva partida aleatoria</button>
                <button role="menuitem" className="w-full text-left rounded-lg px-3 py-2 text-sm hover:bg-[var(--hundido)]" onClick={() => { try { localStorage.removeItem("lleida-viva-intro"); } catch {} location.reload(); }}>❓ Ver la introducción</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
