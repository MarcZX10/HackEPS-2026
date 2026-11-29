"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  Ban, Bike, BookOpen, Brush, ChevronDown, CircleCheck, Construction, FolderOpen, Handshake, Heart, Landmark, Megaphone, Search, Shield, Trees, Vote, type LucideIcon,
} from "lucide-react";
import { DATOS, mantenimientoTotal, puedeActivar, saturacion, zonaMasTensa } from "@/motor";
import { IconoIndicador } from "./iconos";
import { usePartida } from "@/estado/partida";
import { COSTE, NOMBRE_INDICADOR, colorConsell, estiloConsell, nombreCorto, subirEsBueno } from "@/lib/consells";
import { Chip, Pastilla, Tarjeta, Vacio } from "./ui";

const AMBITO: Record<string, { nombre: string; icono: LucideIcon }> = {
  educativo: { nombre: "Educativo", icono: BookOpen },
  espacio_publico: { nombre: "Espacio público", icono: Trees },
  buen_trato: { nombre: "Buen trato", icono: Heart },
  mediacion: { nombre: "Mediación", icono: Handshake },
  seguridad: { nombre: "Seguridad", icono: Shield },
  movilidad: { nombre: "Movilidad", icono: Bike },
  limpieza: { nombre: "Limpieza", icono: Brush },
  participacion: { nombre: "Participación", icono: Vote },
  comunicacion: { nombre: "Comunicación", icono: Megaphone },
  urbanismo: { nombre: "Urbanismo", icono: Construction },
};
const nombre = (k: string) => NOMBRE_INDICADOR[k] ?? DATOS.perfiles.find((p) => p.id === k)?.nombre ?? k;

export function Acciones() {
  const { estado, activar, desactivar, zona } = usePartida(useShallow((p) => ({
    estado: p.estado, activar: p.activar, desactivar: p.desactivar, zona: p.zona,
  })));
  const [ambito, setAmbito] = useState<string>("activas");
  const [busca, setBusca] = useState("");
  const [soloDisponibles, setSoloDisponibles] = useState(false);
  const ambitos = useMemo(() => [...new Set(DATOS.acciones.map((a) => a.ambito))], []);
  const destino = useMemo(() => zona ?? zonaMasTensa(estado), [zona, estado]);

  // Filtro y comprobaciones de cada política (si puede activarse, cuánto rinde): solo al cambiar el estado o el filtro.
  const filas = useMemo(() => DATOS.acciones
    .filter((a) => {
      const activa = estado.activas.some((x) => x.id === a.id);
      if (ambito === "activas" && !activa) return false;
      if (ambito === "pacte" && !a.real) return false;
      if (!["activas", "pacte", "todas"].includes(ambito) && a.ambito !== ambito) return false;
      if (soloDisponibles && !activa && !puedeActivar(estado, DATOS, a.id).ok) return false;
      const q = busca.trim().toLowerCase();
      return !q || a.nombre.toLowerCase().includes(q) || a.descripcion.toLowerCase().includes(q);
    })
    .map((a) => {
      const activa = estado.activas.find((x) => x.id === a.id);
      const ok = puedeActivar(estado, DATOS, a.id);
      // La saturación solo hace falta si se puede activar y aún no está activa.
      const sat = !activa && ok.ok ? saturacion(estado, { accionId: a.id, zona: a.alcance === "zona" ? destino : undefined }) : 1;
      return { a, activa, ok, sat };
    }), [estado, ambito, busca, soloDisponibles, destino]);

  const pestañas: { id: string; nombre: string; icono?: LucideIcon }[] = [
    { id: "activas", nombre: `Activas (${estado.activas.length})`, icono: CircleCheck },
    { id: "pacte", nombre: "Del Pacte", icono: Landmark },
    { id: "todas", nombre: "Todas" },
    ...ambitos.map((a) => ({ id: a, nombre: AMBITO[a]?.nombre ?? a, icono: AMBITO[a]?.icono })),
  ];

  return (
    <Tarjeta titulo="Políticas municipales" icono={Landmark} color={colorConsell(zona)}
      acciones={mantenimientoTotal(estado, DATOS) > 0 ? <span className="text-xs text-suave">Mantenimiento −{mantenimientoTotal(estado, DATOS)}/sem.</span> : undefined}>
      <div className="flex gap-1 overflow-x-auto sin-barra pb-2 -mx-1 px-1">
        {pestañas.map((p) => {
          const I = p.icono;
          const activo = ambito === p.id;
          return (
            // El botón da el área de toque (36 px en móvil); la pastilla, el aspecto.
            <button key={p.id} type="button" onClick={() => setAmbito(p.id)} aria-pressed={activo}
              className="shrink-0 inline-flex min-h-9 items-center rounded-full sm:min-h-0">
              <Pastilla className={activo ? "bg-tinta! border-tinta! text-papel!" : "hover:bg-hundido"}>
                {I && <I className="size-3.5 shrink-0" aria-hidden />}
                {p.nombre}
              </Pastilla>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <input type="search" name="buscar-politica" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar política…" aria-label="Buscar política"
          className="min-w-36 flex-1 rounded-lg border border-borde-control bg-papel px-3 py-1.5 text-base sm:text-sm focus-visible:border-acento" />
        <label className="flex items-center gap-1.5 text-xs">
          <input type="checkbox" name="solo-disponibles" checked={soloDisponibles} onChange={(e) => setSoloDisponibles(e.target.checked)} className="accent-[var(--acento)]" />
          Solo disponibles
        </label>
      </div>
      {filas.length === 0 ? (
        <Vacio icono={ambito === "activas" ? FolderOpen : Search}>{ambito === "activas" ? "Aún no has activado ninguna política. Mira en «Del Pacte» o en «Todas»." : "No hay políticas con ese filtro."}</Vacio>
      ) : (
        <ul className="space-y-2 lg:max-h-[520px] lg:overflow-auto pr-1">
          {filas.map(({ a, activa, ok, sat }) => {
            // Consell de destino (solo para las de barrio) y, si no puede activarse, el motivo: los lee el botón.
            const donde = a.alcance === "zona" ? `Se aplica en ${nombreCorto(destino)}${zona ? "" : " (el consell con menos convivencia; elige otro en el mapa)"}` : "";
            const idAyuda = `politica-${a.id}-ayuda`;
            const ayuda = [donde, !ok.ok ? ok.motivo : undefined].filter(Boolean).join(". ");
            return (
              <li key={a.id} className={`rounded-xl border p-3 text-sm ${activa ? "border-bien bg-bien-suave/40" : "border-borde"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold leading-snug">{a.nombre}</div>
                    {a.real && (
                      <div className="mt-1"><Chip tono="info" title="Acción real del Pacte per la Convivència i el Civisme 2026">Pacte 2026</Chip></div>
                    )}
                    <div className="text-xs text-suave mt-0.5">
                      {a.alcance === "zona" ? "Barrio" : "Ciudad"} · Coste: {COSTE[a.coste]} · Mantenimiento: −{a.coste_mantenimiento}/sem. · {a.duracion}
                    </div>
                  </div>
                  {activa ? (
                    <button onClick={() => desactivar(a.id)} aria-label={`Retirar ${a.nombre}`} className="boton boton-secundario text-xs py-1 shrink-0">Retirar</button>
                  ) : (
                    <button onClick={() => activar(a.id)} disabled={!ok.ok} aria-label={`Activar ${a.nombre}`}
                      aria-describedby={ayuda ? idAyuda : undefined} className="boton boton-primario text-xs py-1 shrink-0">Activar</button>
                  )}
                </div>
                {!activa && ayuda && <span id={idAyuda} className="sr-only">{ayuda}</span>}
                <p className="text-xs text-suave mt-2 line-clamp-2" title={a.descripcion}>{a.descripcion}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {Object.entries(a.efectos).map(([k, d]) => {
                    const bueno = /^P\d+$/.test(k) ? d > 0 : subirEsBueno(k) ? d > 0 : d < 0;
                    return <Chip key={k} tono={bueno ? "bien" : "mal"}><IconoIndicador clave={k} />{nombre(k)} {d > 0 ? "+" : ""}{d}</Chip>;
                  })}
                </div>
                {activa?.zona && (
                  <p className="texto-consell text-xs mt-1" style={estiloConsell(activa.zona)}>
                    Activa en {nombreCorto(activa.zona)} desde la semana {activa.desde + 1}{activa.hasta ? ` hasta la ${activa.hasta}` : ""}
                  </p>
                )}
                {!activa && !ok.ok && (
                  <p className="flex items-center gap-1 text-xs text-mal-texto mt-1"><Ban className="size-3.5 shrink-0" aria-hidden />{ok.motivo}</p>
                )}
                {!activa && ok.ok && sat < 0.99 && (
                  <p className="flex items-center gap-1 text-xs text-info-texto mt-1"><ChevronDown className="size-3.5 shrink-0" aria-hidden />Ya la usaste hace poco: rinde un {Math.round(sat * 100)} %</p>
                )}
                <details className="text-xs mt-1"><summary className="cursor-pointer text-suave">Qué puede salir mal</summary><p className="mt-1">{a.efectos_secundarios}</p></details>
              </li>
            );
          })}
        </ul>
      )}
    </Tarjeta>
  );
}
