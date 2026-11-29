"use client";
// Avisos flotantes: eventos, reglas que saltan (desplazamientos incluidos) y errores.
// Los errores se quedan hasta cerrarlos. El resto se cierran solos, y se pausan mientras el ratón o el foco están encima.

import { useShallow } from "zustand/react/shallow";
import { CalendarDays, CircleCheck, Settings, TriangleAlert, X } from "lucide-react";
import { usePartida } from "@/estado/partida";
import { useT } from "@/i18n/textos";
import { cabecera } from "@/i18n/textos/cabecera";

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
  const t = useT(cabecera);
  const { avisos, quitarAviso, pausarAviso, reanudarAviso } = usePartida(useShallow((p) => ({
    avisos: p.avisos, quitarAviso: p.quitarAviso, pausarAviso: p.pausarAviso, reanudarAviso: p.reanudarAviso,
  })));
  return (
    // En móvil, abajo (sobre la barra inferior). En escritorio, arriba a la derecha, bajo la cabecera: no tapan los controles del mapa.
    <div className="fixed z-[60] bottom-20 lg:bottom-auto lg:top-[4.5rem] right-3 left-3 sm:left-auto sm:w-96 lg:max-w-sm space-y-2 pointer-events-none" aria-live="polite">
      {avisos.map((a) => (
        <div key={a.id}
          role={a.tipo === "error" ? "alert" : undefined}
          onMouseEnter={() => pausarAviso(a.id)}
          onMouseLeave={() => reanudarAviso(a.id)}
          onFocus={() => pausarAviso(a.id)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) reanudarAviso(a.id); }}
          className="tarjeta pointer-events-auto flex items-start gap-2 px-3 py-2 text-sm entrar"
          style={{ borderLeft: `5px solid ${ESTILO[a.tipo].borde}` }}>
          <IconoAviso tipo={a.tipo} />
          <p className="flex-1 min-w-0">{a.texto}</p>
          <button type="button" onClick={() => quitarAviso(a.id)} aria-label={t.cerrarAviso}
            className="grid size-7 shrink-0 place-items-center rounded-md text-suave hover:bg-hundido hover:text-tinta">
            <X aria-hidden className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
