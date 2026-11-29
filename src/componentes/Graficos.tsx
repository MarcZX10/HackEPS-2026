"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS } from "@/motor";
import { usePartida, vecinosDeZona } from "@/estado/partida";
import { residentesDeZona, usePoblacion } from "@/estado/poblacion";
import { NOMBRE_INDICADOR, colorCalidad, colorCalidadTexto, colorConsell } from "@/lib/consells";
import { Barra, Delta, Pastilla, Tarjeta, Vacio } from "./ui";
import { GraficaLineas } from "./GraficaLineas";
import { ICONO_INDICADOR } from "./iconos";
import { ChartColumn, CircleHelp, Hourglass, TrendingUp, UserX } from "lucide-react";

// Colores de estado con los tokens de globals.css (cambian en modo oscuro); el resto, tonos fijos de cada serie.
const LINEAS = [
  { id: "convivencia", color: "var(--bien)" },
  { id: "ruido", color: "var(--mal)" },
  { id: "seguridad_noche", color: "#3f78c4" },
  { id: "inclusion", color: "var(--regular)" },
  { id: "confianza", color: "#8a5cc2" },
  { id: "limpieza", color: "#2f9e8f" },
  { id: "actividad", color: "#e0699a" },
];

/** Ánimo medio por perfil, de los vecinos de la selección. HTML puro: legible en cualquier ancho. */
export function SatisfaccionPerfiles() {
  const { estado, zona, historia } = usePartida(useShallow((p) => ({ estado: p.estado, zona: p.zona, historia: p.historia })));
  const { residentes, estados } = usePoblacion();
  const [todos, setTodos] = useState(false);
  // Medias por perfil: solo se recalculan cuando cambian el estado, la zona o el historial.
  const filas = useMemo(() => {
    const previo = historia.at(-2);
    // Ánimo actual y de la semana pasada de toda la gente de la selección (protagonistas y residentes).
    const gente = [
      ...vecinosDeZona(zona).map((v) => ({ perfil: v.perfil, animo: estado.vecinos[v.id].animo, antes: previo?.animo[v.id] ?? estado.vecinos[v.id].animo })),
      ...(estados ? residentesDeZona(zona).map((i) => ({ perfil: residentes[i].perfil, animo: estados[i].animo, antes: estados[i].animo - estados[i].ultimoCambio })) : []),
    ];
    return DATOS.perfiles
      .map((p) => {
        const suyos = gente.filter((g) => g.perfil === p.id);
        if (!suyos.length) return null;
        const media = suyos.reduce((a, g) => a + g.animo, 0) / suyos.length;
        const antes = previo ? suyos.reduce((a, g) => a + g.antes, 0) / suyos.length : media;
        return { id: p.id, nombre: p.nombre, media: Math.round(media), cambio: Math.round(media - antes), n: suyos.length };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.media - b.media);
  }, [estado, historia, zona, estados, residentes]);

  return (
    <Tarjeta titulo="Ánimo por perfil" icono={ChartColumn} color={colorConsell(zona)}>
      {filas.length === 0 ? <Vacio icono={UserX}>No hay vecinos en esta zona.</Vacio> : (
        <ul className="space-y-2">
          {(todos ? filas : filas.slice(0, 6)).map((f) => (
            <li key={f.id}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{f.nombre} <span className="text-xs text-suave">({f.n})</span></span>
                <span className="flex items-center gap-2 shrink-0"><Delta valor={f.cambio} /><strong className="tabular-nums w-7 text-right" style={{ color: colorCalidadTexto(f.media) }}>{f.media}</strong></span>
              </div>
              <Barra valor={f.media} color={colorCalidad(f.media)} etiqueta={`Ánimo de ${f.nombre}`} />
            </li>
          ))}
          {filas.length > 6 && (
            <li><button onClick={() => setTodos(!todos)} className="text-xs underline decoration-dotted text-suave">{todos ? "Ver solo los 6 con menos ánimo" : `Ver los ${filas.length} perfiles`}</button></li>
          )}
        </ul>
      )}
    </Tarjeta>
  );
}

export function Evolucion() {
  const { historia, zona } = usePartida(useShallow((p) => ({ historia: p.historia, zona: p.zona })));
  const [activas, setActivas] = useState<string[]>(["convivencia", "ruido", "seguridad_noche", "confianza"]);
  const datos = useMemo(() => historia.map((h) => ({ semana: h.semana, ...(zona ? h.zonas[zona] : h.global) })), [historia, zona]);
  const series = useMemo(
    () => LINEAS.filter((l) => activas.includes(l.id)).map((l) => ({ id: l.id, nombre: NOMBRE_INDICADOR[l.id], color: l.color })),
    [activas],
  );
  const alternar = (id: string) => setActivas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  return (
    <Tarjeta titulo="Evolución" icono={TrendingUp} color={colorConsell(zona)}>
      <div className="flex flex-wrap gap-1 mb-2">
        {LINEAS.map((l) => {
          const IconoLinea = ICONO_INDICADOR[l.id] ?? CircleHelp;
          const activa = activas.includes(l.id);
          return (
            // El botón da el área de toque (36 px en móvil); la pastilla, el aspecto: fondo papel, borde del color y punto.
            <button key={l.id} type="button" onClick={() => alternar(l.id)} aria-pressed={activa}
              className="inline-flex min-h-9 items-center rounded-full sm:min-h-6">
              <Pastilla color={activa ? l.color : undefined} className={activa ? "" : "border-2! text-suave! hover:bg-hundido"}>
                <IconoLinea aria-hidden className="size-3.5 shrink-0" />
                {NOMBRE_INDICADOR[l.id]}
              </Pastilla>
            </button>
          );
        })}
      </div>
      {datos.length < 2 ? <Vacio icono={Hourglass}>La gráfica aparece al pasar la primera semana.</Vacio> : (
        <GraficaLineas datos={datos} series={series} min={0} max={100} alto={240} />
      )}
    </Tarjeta>
  );
}
