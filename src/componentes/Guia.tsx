"use client";
// Guía de tres pasos siempre a la vista: dice qué hacer ahora mismo.

import { partidaTerminada } from "@/motor";
import { usePartida } from "@/estado/partida";

export function Guia() {
  const { estado, resultado } = usePartida();
  const paso = partidaTerminada(estado) ? 4 : estado.situacion ? 1 : resultado ? 3 : 3;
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
