"use client";
// Selector de consell de barri: "Overview" (media de la ciudad) y, debajo, una pestaña de color por consell.
// Lo que se elige aquí manda en toda la pantalla: indicadores, mapa, plaza, vecinos, gráficos y políticas.

import { useEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, indicadoresGlobales } from "@/motor";
import { usePartida } from "@/estado/partida";
import { COLOR_CONSELL, NOMBRE_INDICADOR, calidad, colorCalidad, nombreCorto } from "@/lib/consells";
import { Building2, ChevronLeft, ChevronRight } from "lucide-react";

export function PestanasConsell() {
  const { estado, zona, capa, elegirZona } = usePartida(useShallow((p) => ({
    estado: p.estado, zona: p.zona, capa: p.capa, elegirZona: p.elegirZona,
  })));
  const glob = useMemo(() => indicadoresGlobales(estado), [estado]);
  const fila = useRef<HTMLDivElement>(null);
  // ¿Quedan pestañas ocultas a la izquierda o a la derecha? (para mostrar las flechas)
  const [hay, setHay] = useState({ izq: false, der: false });

  // En ordenador, la rueda del ratón desplaza la fila en horizontal (y con las flechas o arrastrando el trackpad).
  useEffect(() => {
    const el = fila.current;
    if (!el) return;
    const medir = () => setHay({ izq: el.scrollLeft > 4, der: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    const rueda = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const antes = el.scrollLeft;
      el.scrollLeft += e.deltaY;
      if (el.scrollLeft !== antes) e.preventDefault(); // en los extremos, la página sigue bajando
    };
    medir();
    el.addEventListener("scroll", medir, { passive: true });
    el.addEventListener("wheel", rueda, { passive: false });
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", medir); el.removeEventListener("wheel", rueda); ro.disconnect(); };
  }, []);
  const desplazar = (dir: number) => fila.current?.scrollBy({ left: dir * fila.current.clientWidth * 0.8, behavior: "smooth" });

  // Mantiene visible la pestaña seleccionada al cambiar desde el mapa.
  useEffect(() => {
    const el = fila.current?.querySelector<HTMLElement>(`[data-zona="${zona ?? "overview"}"]`);
    el?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [zona]);

  const mover = (dir: number) => {
    const ids = [null, ...DATOS.zonas.map((z) => z.id)];
    const i = ids.indexOf(zona);
    elegirZona(ids[(i + dir + ids.length) % ids.length]);
  };

  const activo = zona === null;
  return (
    <nav aria-label="Consells de barri" className="space-y-2"
      onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); mover(1); } if (e.key === "ArrowLeft") { e.preventDefault(); mover(-1); } }}>
      <button
        data-zona="overview"
        onClick={() => elegirZona(null)}
        aria-pressed={activo}
        className={`w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition border ${activo ? "bg-tinta text-[var(--papel)] border-transparent shadow-md" : "bg-papel border-borde hover:bg-[var(--hundido)]"}`}
      >
        <span className="flex items-center gap-3">
          <Building2 aria-hidden className="size-5 shrink-0" />
          <span>
            <span className="block font-semibold">Overview · Lleida</span>
          </span>
        </span>
        <span className="text-right">
          <span className="block text-2xl font-bold leading-none">{glob[capa]}</span>
          <span className={`block text-[11px] ${activo ? "opacity-70" : "text-suave"}`}>{NOMBRE_INDICADOR[capa]}</span>
        </span>
      </button>

      <div className="relative">
      {hay.izq && (
        <button type="button" onClick={() => desplazar(-1)} aria-label="Ver consells anteriores"
          className="absolute left-0 top-0 bottom-1 z-10 grid w-9 place-items-center rounded-l-xl bg-gradient-to-r from-[var(--fondo)] via-[var(--fondo)] to-transparent text-suave hover:text-tinta">
          <ChevronLeft aria-hidden className="size-5" />
        </button>
      )}
      {hay.der && (
        <button type="button" onClick={() => desplazar(1)} aria-label="Ver más consells"
          className="absolute right-0 top-0 bottom-1 z-10 grid w-9 place-items-center rounded-r-xl bg-gradient-to-l from-[var(--fondo)] via-[var(--fondo)] to-transparent text-suave hover:text-tinta">
          <ChevronRight aria-hidden className="size-5" />
        </button>
      )}
      <div ref={fila} role="tablist" aria-label="Elige un consell" className="flex gap-1.5 overflow-x-auto sin-barra pb-1 -mx-1 px-1 snap-x">
        {DATOS.zonas.map((z) => {
          const sel = zona === z.id;
          const color = COLOR_CONSELL[z.id];
          const v = Math.round(estado.zonas[z.id][capa]);
          const aqui = estado.situacion?.zona === z.id;
          return (
            <button
              key={z.id}
              data-zona={z.id}
              role="tab"
              aria-selected={sel}
              onClick={() => elegirZona(sel ? null : z.id)}
              title={`${z.consell}. ${z.nombre} · ${NOMBRE_INDICADOR[capa]} ${v}`}
              className={`snap-start shrink-0 relative flex items-center gap-2 rounded-xl pl-2 pr-3 py-1.5 text-sm border transition ${sel ? "shadow-md text-white border-transparent" : "bg-papel border-borde hover:-translate-y-px"}`}
              style={sel ? { background: color } : { borderLeft: `5px solid ${color}` }}
            >
              <span className={`grid place-items-center size-6 rounded-lg text-[11px] font-bold ${sel ? "bg-white/25" : "text-white"}`} style={sel ? undefined : { background: color }}>{z.consell}</span>
              <span className="font-medium whitespace-nowrap">{nombreCorto(z.id)}</span>
              <span className={`text-xs font-semibold tabular-nums rounded px-1 ${sel ? "bg-white/20" : ""}`} style={sel ? undefined : { color: colorCalidad(calidad(capa, v)) }}>{v}</span>
              {aqui && <span className="absolute -top-1 -right-1 size-3 rounded-full bg-acento ring-2 ring-[var(--papel)]" aria-label="Situación abierta aquí" />}
            </button>
          );
        })}
      </div>
      </div>
    </nav>
  );
}
