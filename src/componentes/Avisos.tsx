"use client";
// Avisos flotantes: eventos, reglas que saltan (desplazamientos incluidos) y errores.

import { useShallow } from "zustand/react/shallow";
import { usePartida } from "@/estado/partida";

const ESTILO = {
  evento: { icono: "📅", borde: "var(--info-texto)" },
  regla: { icono: "⚙️", borde: "var(--regular)" },
  info: { icono: "✔️", borde: "var(--bien)" },
  error: { icono: "⚠️", borde: "var(--mal)" },
} as const;

export function Avisos() {
  const { avisos, quitarAviso } = usePartida(useShallow((p) => ({ avisos: p.avisos, quitarAviso: p.quitarAviso })));
  return (
    <div className="fixed z-[60] bottom-20 lg:bottom-4 right-3 left-3 sm:left-auto sm:w-96 space-y-2 pointer-events-none" aria-live="polite" role="status">
      {avisos.map((a) => (
        <div key={a.id} className="tarjeta pointer-events-auto flex items-start gap-2 px-3 py-2 text-sm entrar" style={{ borderLeft: `5px solid ${ESTILO[a.tipo].borde}` }}>
          <span aria-hidden>{ESTILO[a.tipo].icono}</span>
          <p className="flex-1">{a.texto}</p>
          <button onClick={() => quitarAviso(a.id)} className="text-suave" aria-label="Cerrar aviso">✕</button>
        </div>
      ))}
    </div>
  );
}
