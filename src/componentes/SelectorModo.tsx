"use client";
// Interruptor entre el modo adulto y el infantil. La partida lee y guarda la elección (restaurarModo en page.tsx).

import { useShallow } from "zustand/react/shallow";
import type { Modo } from "@/motor";
import { usePartida } from "@/estado/partida";
import { Landmark, PersonStanding, type LucideIcon } from "lucide-react";

const MODOS: { id: Modo; nombre: string; icono: LucideIcon; ayuda: string }[] = [
  { id: "adulto", nombre: "Adulto", icono: Landmark, ayuda: "Gestiona la ciudad con presupuesto y políticas" },
  { id: "infantil", nombre: "Infantil", icono: PersonStanding, ayuda: "El barrio visto por niñas y niños, más sencillo" },
];

export function SelectorModo() {
  const { modo, modoListo, cambiarModo } = usePartida(useShallow((p) => ({ modo: p.modo, modoListo: p.modoListo, cambiarModo: p.cambiarModo })));

  // Dos botones con aria-pressed dentro de un grupo: el teclado llega a cada uno con Tab.
  // En pantallas pequeñas se ve solo el icono; el nombre queda para lectores de pantalla.
  return (
    <div role="group" aria-label="Modo de juego" className="inline-flex rounded-xl border border-borde bg-hundido p-0.5">
      {/* Hasta restaurar el modo guardado no se marca ninguno: así no salta de «Adulto» al guardado al cargar. */}
      {MODOS.map((m) => {
        const sel = modoListo && modo === m.id;
        const I = m.icono;
        return (
          <button key={m.id} type="button" aria-pressed={sel} title={m.ayuda} onClick={() => cambiarModo(m.id)}
            className={`flex min-h-9 items-center gap-1 rounded-[10px] px-2.5 text-sm font-semibold transition ${sel ? "bg-papel text-tinta shadow-sm" : "text-suave hover:text-tinta"}`}>
            <I aria-hidden className="size-4 shrink-0" />
            <span className="sr-only sm:not-sr-only">{m.nombre}</span>
          </button>
        );
      })}
    </div>
  );
}
