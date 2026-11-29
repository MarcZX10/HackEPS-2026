"use client";
// Interruptor entre el modo adulto y el infantil. Recuerda la elección en localStorage.

import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import type { Modo } from "@/motor";
import { usePartida } from "@/estado/partida";
import { Landmark, PersonStanding, type LucideIcon } from "lucide-react";

const MODOS: { id: Modo; nombre: string; icono: LucideIcon; ayuda: string }[] = [
  { id: "adulto", nombre: "Adulto", icono: Landmark, ayuda: "Gestiona la ciudad con datos, políticas y 40 vecinos" },
  { id: "infantil", nombre: "Infantil", icono: PersonStanding, ayuda: "El barrio visto por niñas y niños, más sencillo" },
];

export function SelectorModo({ compacto = false }: { compacto?: boolean }) {
  const { modo, cambiarModo } = usePartida(useShallow((p) => ({ modo: p.modo, cambiarModo: p.cambiarModo })));

  // Recupera el modo guardado al cargar.
  useEffect(() => {
    let guardado: string | null = null;
    try { guardado = localStorage.getItem("lleida-viva-modo"); } catch {}
    if (guardado === "infantil" || guardado === "adulto") cambiarModo(guardado);
  }, [cambiarModo]);

  return (
    <div role="radiogroup" aria-label="Modo de juego" className="inline-flex rounded-xl border border-borde bg-[var(--hundido)] p-0.5">
      {MODOS.map((m) => {
        const sel = modo === m.id;
        const I = m.icono;
        return (
          <button key={m.id} role="radio" aria-checked={sel} title={m.ayuda} onClick={() => cambiarModo(m.id)}
            className={`flex items-center gap-1 rounded-[10px] px-2.5 py-1 text-sm font-semibold transition ${sel ? "bg-papel shadow-sm" : "text-suave hover:text-tinta"}`}>
            <I aria-hidden className="size-4 shrink-0" />
            <span className={compacto ? "sr-only sm:not-sr-only" : ""}>{m.nombre}</span>
          </button>
        );
      })}
    </div>
  );
}
