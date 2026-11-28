"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, mantenimientoTotal, puedeActivar, saturacion, zonaMasTensa } from "@/motor";
import { usePartida } from "@/estado/partida";
import { COLOR_CONSELL, ICONO_INDICADOR, NOMBRE_INDICADOR, colorConsell, nombreCorto, subirEsBueno } from "@/lib/consells";
import { Chip, Tarjeta, Vacio } from "./ui";

const AMBITO: Record<string, string> = {
  educativo: "📚 Educativo", espacio_publico: "🏞️ Espacio público", buen_trato: "💛 Buen trato", mediacion: "🤝 Mediación",
  seguridad: "🛡️ Seguridad", movilidad: "🚲 Movilidad", limpieza: "🧹 Limpieza", participacion: "🗳️ Participación",
  comunicacion: "📣 Comunicación", urbanismo: "🏗️ Urbanismo",
};
const COSTE: Record<string, string> = { cero: "0", bajo: "1", medio: "2", "medio-alto": "3", alto: "4", ahorro: "−1" };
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

  const pestañas = [
    { id: "activas", nombre: `✅ Activas (${estado.activas.length})` },
    { id: "pacte", nombre: "🏛️ Del Pacte" },
    { id: "todas", nombre: "Todas" },
    ...ambitos.map((a) => ({ id: a, nombre: AMBITO[a] ?? a })),
  ];

  return (
    <Tarjeta titulo="Políticas municipales" icono="🏛️" color={colorConsell(zona)}
      acciones={<span className="text-xs text-suave">€ {Math.round(estado.presupuesto)} · mantenimiento −{mantenimientoTotal(estado, DATOS)}/sem.</span>}>
      <div className="flex gap-1 overflow-x-auto sin-barra pb-2 -mx-1 px-1">
        {pestañas.map((p) => (
          <button key={p.id} onClick={() => setAmbito(p.id)} aria-pressed={ambito === p.id}
            className={`shrink-0 text-xs rounded-full px-2.5 py-1 border whitespace-nowrap ${ambito === p.id ? "bg-tinta text-[var(--papel)] border-tinta" : "border-borde hover:bg-[var(--hundido)]"}`}>
            {p.nombre}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar política…" aria-label="Buscar política"
          className="flex-1 min-w-36 border border-borde rounded-lg px-3 py-1.5 text-sm bg-papel" />
        <label className="text-xs flex items-center gap-1.5"><input type="checkbox" checked={soloDisponibles} onChange={(e) => setSoloDisponibles(e.target.checked)} /> Solo disponibles</label>
      </div>
      <p className="text-xs text-suave mb-2">
        Las políticas de barrio se aplican en <strong style={{ color: COLOR_CONSELL[destino] }}>{nombreCorto(destino)}</strong>
        {zona ? "" : " (el consell más tenso; elige otro en las pestañas)"}.
      </p>

      {filas.length === 0 ? (
        <Vacio icono={ambito === "activas" ? "🗂️" : "🔍"}>{ambito === "activas" ? "Aún no has activado ninguna política. Mira en «Del Pacte» o en «Todas»." : "No hay políticas con ese filtro."}</Vacio>
      ) : (
        <ul className="space-y-2 max-h-[520px] overflow-auto pr-1">
          {filas.map(({ a, activa, ok, sat }) => {
            return (
              <li key={a.id} className={`rounded-xl border p-3 text-sm ${activa ? "border-[var(--bien)] bg-[var(--bien-suave)]/40" : "border-borde"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold leading-snug">{a.nombre}</div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {a.real && <Chip tono="info" title="Acción real del Pacte per la Convivència i el Civisme 2026">Pacte 2026</Chip>}
                      <Chip>{a.alcance === "zona" ? "📍 Barrio" : "🏙️ Ciudad"}</Chip>
                      <Chip title="Coste de entrada en puntos de presupuesto">€ {COSTE[a.coste]}</Chip>
                      <Chip title="Mantenimiento por semana">🔁 {a.coste_mantenimiento}</Chip>
                      <Chip>⏱️ {a.duracion}</Chip>
                    </div>
                  </div>
                  {activa ? (
                    <button onClick={() => desactivar(a.id)} className="boton boton-secundario text-xs py-1 shrink-0">Retirar</button>
                  ) : (
                    <button onClick={() => activar(a.id)} disabled={!ok.ok} title={ok.motivo} className="boton boton-primario text-xs py-1 shrink-0">Activar</button>
                  )}
                </div>
                <p className="text-xs text-suave mt-2">{a.descripcion}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {Object.entries(a.efectos).map(([k, d]) => {
                    const bueno = /^P\d+$/.test(k) ? d > 0 : subirEsBueno(k) ? d > 0 : d < 0;
                    return <Chip key={k} tono={bueno ? "bien" : "mal"}>{ICONO_INDICADOR[k] ?? "👤"} {nombre(k)} {d > 0 ? "+" : ""}{d}</Chip>;
                  })}
                </div>
                {activa?.zona && <p className="text-xs mt-1" style={{ color: COLOR_CONSELL[activa.zona] }}>Activa en {nombreCorto(activa.zona)} desde la semana {activa.desde + 1}{activa.hasta ? ` hasta la ${activa.hasta}` : ""}</p>}
                {!activa && !ok.ok && <p className="text-xs text-[var(--mal-texto)] mt-1">⛔ {ok.motivo}</p>}
                {!activa && ok.ok && sat < 0.99 && (
                  <p className="text-xs text-[var(--info-texto)] mt-1">↓ Ya la usaste hace poco: rinde un {Math.round(sat * 100)} %</p>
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
