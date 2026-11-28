"use client";

import { DATOS } from "@/motor";
import { usePartida } from "@/estado/partida";

const TIPO: Record<string, string> = {
  sancion: "Sanción", mediacion: "Mediación", infraestructura: "Obra", educacion: "Educación",
  participacion: "Participación", comunicacion: "Comunicación", no_intervenir: "No intervenir", mixta: "Mixta",
};

const nombreClave = (k: string) =>
  DATOS.perfiles.find((p) => p.id === k)?.nombre ?? DATOS.indicadores.find((i) => i.id === k)?.nombre ?? k;

export function PanelSituacion() {
  const { estado, decidir, avanzar, cargando, ultimaDecision, reacciones } = usePartida();
  const sit = DATOS.situaciones.find((s) => s.id === estado.situacion?.id);
  const zona = DATOS.zonas.find((z) => z.id === estado.situacion?.zona);

  if (!sit) {
    return (
      <section className="tarjeta p-4 space-y-3" aria-live="polite">
        <h2 className="font-semibold">Semana {estado.turno + 1}</h2>
        {ultimaDecision && <p className="text-sm">Has decidido: <strong>{ultimaDecision}</strong></p>}
        {cargando === "reacciones" && <p className="text-sm text-suave">Los vecinos están reaccionando…</p>}
        <ul className="space-y-2">
          {reacciones.map((r) => {
            const v = DATOS.vecinos.find((x) => x.id === r.id);
            return (
              <li key={r.id} className="text-sm border-l-4 pl-2" style={{ borderColor: r.postura === "a favor" ? "var(--verde)" : r.postura === "en contra" ? "var(--acento)" : "var(--ambar)" }}>
                <strong>{v?.nombre}</strong> <span className="text-suave">({r.postura})</span>: «{r.frase}»
              </li>
            );
          })}
        </ul>
        <button onClick={() => avanzar()} disabled={cargando !== null && cargando !== "reacciones"} className="w-full rounded-lg bg-acento text-white py-2 font-semibold disabled:opacity-50">
          Pasar a la semana {estado.turno + 2} →
        </button>
      </section>
    );
  }

  return (
    <section className="tarjeta p-4 space-y-3" aria-live="polite">
      <div className="text-xs text-suave">
        Semana {estado.turno + 1} · {zona?.nombre} · {sit.lugar ?? ""} · {sit.franja}
        {sit.validado === false && <span title="Escena plausible, no medida"> · escena de juego</span>}
      </div>
      <h2 className="text-lg font-semibold">{sit.titulo}</h2>
      <p className="text-sm">{sit.descripcion}</p>
      <div className="space-y-2">
        {sit.opciones.map((o) => (
          <button key={o.id} onClick={() => decidir(o.id)} className="w-full text-left rounded-lg border border-borde p-3 hover:border-acento focus-visible:border-acento">
            <div className="flex justify-between gap-2">
              <span className="font-medium">{o.id}. {o.texto}</span>
              <span className="text-xs text-suave whitespace-nowrap">{TIPO[o.tipo ?? ""] ?? o.tipo} · coste {o.coste}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {Object.entries(o.efectos).map(([k, d]) => (
                <span key={k} className="text-[11px] rounded px-1.5 py-0.5" style={{ background: (k === "ruido" ? -d : d) > 0 ? "#e3efdc" : "#f6dcd9" }}>
                  {nombreClave(k)} {d > 0 ? "+" : ""}{d}{o.retardo?.[k] ? ` (en ${o.retardo[k]} sem.)` : ""}
                </span>
              ))}
            </div>
          </button>
        ))}
      </div>
      <p className="text-xs text-suave"><strong>Lo que está en juego:</strong> {sit.trade_off}</p>
    </section>
  );
}
