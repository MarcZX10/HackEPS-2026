"use client";
// Avisos flotantes: eventos, reglas que saltan (desplazamientos incluidos) y errores.

import { useShallow } from "zustand/react/shallow";
import { CalendarDays, CircleCheck, Settings, TriangleAlert, X } from "lucide-react";
import { usePartida } from "@/estado/partida";

const ESTILO = {
  evento: { icono: CalendarDays, borde: "var(--info-texto)" },
  regla: { icono: Settings, borde: "var(--regular)" },
  info: { icono: CircleCheck, borde: "var(--bien)" },
  error: { icono: TriangleAlert, borde: "var(--mal)" },
} as const;

function IconoAviso({ tipo }: { tipo: keyof typeof ESTILO }) {
  const I = ESTILO[tipo].icono;
  return <I aria-hidden className="size-4 shrink-0 mt-0.5" />;
}

export function Avisos() {
  const { avisos, quitarAviso } = usePartida(useShallow((p) => ({ avisos: p.avisos, quitarAviso: p.quitarAviso })));
  return (
    <div className="fixed z-[60] bottom-20 lg:bottom-4 right-3 left-3 sm:left-auto sm:w-96 space-y-2 pointer-events-none" aria-live="polite" role="status">
      {avisos.map((a) => (
        <div key={a.id} className="tarjeta pointer-events-auto flex items-start gap-2 px-3 py-2 text-sm entrar" style={{ borderLeft: `5px solid ${ESTILO[a.tipo].borde}` }}>
          <IconoAviso tipo={a.tipo} />
          <p className="flex-1">{a.texto}</p>
          <button onClick={() => quitarAviso(a.id)} className="text-suave" aria-label="Cerrar aviso"><X aria-hidden className="size-4" /></button>
        </div>
      ))}
    </div>
  );
}
