"use client";
// Tarjeta sobre el mapa: qué se está viendo (toda Lleida o un consell) y su valor en el indicador elegido.
// El consell se elige pulsando en el mapa o con «Consell anterior» y «Consell siguiente». Con el teclado, ← y → recorren
// los consells y Esc vuelve a toda Lleida.
// Lo que se elige manda en toda la pantalla: indicadores, mapa, vecinos, gráficos y políticas.

import type { KeyboardEvent } from "react";
import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, indicadoresGlobales } from "@/motor";
import { usePartida } from "@/estado/partida";
import { estiloConsell } from "@/lib/consells";
import { porId, useDatos } from "@/i18n/datos";
import { useT } from "@/i18n/textos";
import { cabecera } from "@/i18n/textos/cabecera";
import { ui } from "@/i18n/textos/ui";
import { Building2, ChevronLeft, ChevronRight, X } from "lucide-react";

export function ConsellActual() {
  const { estado, zona, capa, elegirZona } = usePartida(useShallow((p) => ({
    estado: p.estado, zona: p.zona, capa: p.capa, elegirZona: p.elegirZona,
  })));
  const t = useT(cabecera).consell;
  const nombreIndicador = useT(ui).indicadores;
  // Nombres de los consells en el idioma elegido; los ids siguen saliendo de DATOS.
  const d = useDatos();
  const glob = useMemo(() => indicadoresGlobales(estado), [estado]);
  const z = zona ? porId(d.zonas, zona) : undefined;

  // Toda Lleida es la posición «null»: desde ella, «siguiente» va al primer consell y «anterior» al último.
  const mover = (dir: number) => {
    const ids = [null, ...DATOS.zonas.map((x) => x.id)];
    const i = ids.indexOf(zona);
    elegirZona(ids[(i + dir + ids.length) % ids.length]);
  };
  const valor = z ? Math.round(estado.zonas[z.id][capa]) : glob[capa];

  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") { e.preventDefault(); mover(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); mover(-1); }
    else if (e.key === "Escape" && z) { e.preventDefault(); elegirZona(null); }
  };

  return (
    <div
      role="group"
      aria-label={t.grupo}
      onKeyDown={alTeclear}
      className={`w-full rounded-2xl px-4 py-3 shadow-tarjeta ${z ? "fondo-consell" : "bg-tinta text-papel"}`}
      style={z ? estiloConsell(z.id) : undefined}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {z
            ? <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/25 text-sm font-bold">{z.consell}</span>
            : <Building2 aria-hidden className="size-5 shrink-0" />}
          <div className="min-w-0">
            <p className="truncate font-semibold">{z ? z.nombre : "Lleida"}</p>
            {z && (
              <button type="button" onClick={() => elegirZona(null)} className="mt-0.5 inline-flex min-h-6 items-center gap-1 text-xs hover:underline">
                <X aria-hidden className="size-3" />{t.volver}
              </button>
            )}
          </div>
        </div>
        <p aria-live="polite" className="shrink-0 text-right">
          <span className="block text-2xl font-bold leading-none tabular-nums">{valor}</span>
          <span className="block text-xs">{nombreIndicador[capa]}</span>
        </p>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" onClick={() => mover(-1)} className="boton boton-secundario text-tinta">
          <ChevronLeft aria-hidden className="size-4" />{t.anterior}
        </button>
        <button type="button" onClick={() => mover(1)} className="boton boton-secundario text-tinta">
          {t.siguiente}<ChevronRight aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
