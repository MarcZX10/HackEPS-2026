"use client";
// Guía de tres pasos siempre a la vista: dice qué hacer ahora mismo.

import { useShallow } from "zustand/react/shallow";
import { partidaTerminada } from "@/motor";
import { usePartida } from "@/estado/partida";

export function Guia() {
  // Solo dos booleanos: la guía no se re-renderiza con cada cambio del estado.
  const { fin, abierta } = usePartida(useShallow((p) => ({ fin: partidaTerminada(p.estado), abierta: Boolean(p.estado.situacion) })));
  // Con una situación abierta es el paso 1; si no, el 3 (y el 4 al terminar la partida).
  const paso = fin ? 4 : abierta ? 1 : 3;
  const pasos = [
    { n: 1, texto: "Lee lo que pasa en el barrio" },
    { n: 2, texto: "Elige qué hacer" },
    { n: 3, texto: "Mira cómo reacciona la gente y pasa de semana" },
  ];
  return (
    <ol className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Cómo se juega">
      {pasos.map((p) => {
        const hecho = paso > p.n || (paso === 3 && p.n < 3);
        const ahora = paso === p.n || (paso === 1 && p.n === 2);
        return (
          <li key={p.n} className={`flex items-center gap-1.5 ${ahora ? "font-semibold text-tinta" : "text-suave"}`} aria-current={ahora ? "step" : undefined}>
            <span className={`grid place-items-center size-5 rounded-full text-[11px] font-bold ${hecho ? "bg-[var(--bien)] text-white" : ahora ? "bg-acento text-white" : "bg-[var(--hundido)]"}`}>{hecho ? "✓" : p.n}</span>
            {p.texto}
          </li>
        );
      })}
    </ol>
  );
}
