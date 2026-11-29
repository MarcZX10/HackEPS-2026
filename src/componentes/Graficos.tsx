"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { usePartida, vecinosDeZona } from "@/estado/partida";
import { residentesDeZona, usePoblacion } from "@/estado/poblacion";
import { colorCalidad, colorCalidadTexto, colorConsell } from "@/lib/consells";
import { Barra, Delta, Pastilla, Tarjeta, Vacio } from "./ui";
import { GraficaLineas } from "./GraficaLineas";
import { ICONO_INDICADOR } from "./iconos";
import { ChartColumn, CircleHelp, Hourglass, TrendingUp, UserX } from "lucide-react";
import { porId, useDatos } from "@/i18n/datos";
import { useIdioma } from "@/i18n/estado";
import { numero } from "@/i18n/formato";
import { useT } from "@/i18n/textos";
import { graficos as textosGraficos } from "@/i18n/textos/graficos";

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

const MAX_PERFILES = 6;

/** Ánimo medio por perfil, de los vecinos de la selección. HTML puro: legible en cualquier ancho. */
export function SatisfaccionPerfiles() {
  const { estado, zona, historia } = usePartida(useShallow((p) => ({ estado: p.estado, zona: p.zona, historia: p.historia })));
  const { residentes, estados } = usePoblacion();
  const [todos, setTodos] = useState(false);
  const t = useT(textosGraficos);
  const d = useDatos();
  const idioma = useIdioma((s) => s.idioma);
  // Medias por perfil: solo se recalculan cuando cambian el estado, la zona o el historial.
  const filas = useMemo(() => {
    const previo = historia.at(-2);
    // Ánimo actual y de la semana pasada de toda la gente de la selección (protagonistas y residentes).
    const gente = [
      ...vecinosDeZona(zona).map((v) => ({ perfil: v.perfil, animo: estado.vecinos[v.id].animo, antes: previo?.animo[v.id] ?? estado.vecinos[v.id].animo })),
      ...(estados ? residentesDeZona(zona).map((i) => ({ perfil: residentes[i].perfil, animo: estados[i].animo, antes: estados[i].animo - estados[i].ultimoCambio })) : []),
    ];
    return d.perfiles
      .map((p) => {
        const suyos = gente.filter((g) => g.perfil === p.id);
        if (!suyos.length) return null;
        const media = suyos.reduce((a, g) => a + g.animo, 0) / suyos.length;
        const antes = previo ? suyos.reduce((a, g) => a + g.antes, 0) / suyos.length : media;
        return { id: p.id, nombre: p.nombre, media: Math.round(media), cambio: Math.round(media - antes), n: suyos.length };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.media - b.media);
  }, [estado, historia, zona, estados, residentes, d]);

  return (
    <Tarjeta titulo={t.animoPorPerfil} icono={ChartColumn} color={colorConsell(zona)}>
      {filas.length === 0 ? <Vacio icono={UserX}>{t.sinVecinos}</Vacio> : (
        <ul className="space-y-2">
          {(todos ? filas : filas.slice(0, MAX_PERFILES)).map((f) => (
            <li key={f.id}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{f.nombre} <span className="text-xs text-suave">({numero(f.n, idioma)})</span></span>
                <span className="flex items-center gap-2 shrink-0"><Delta valor={f.cambio} /><strong className="tabular-nums w-7 text-right" style={{ color: colorCalidadTexto(f.media) }}>{numero(f.media, idioma)}</strong></span>
              </div>
              <Barra valor={f.media} color={colorCalidad(f.media)} etiqueta={t.animoDe(f.nombre)} />
            </li>
          ))}
          {filas.length > MAX_PERFILES && (
            <li><button onClick={() => setTodos(!todos)} className="text-xs underline decoration-dotted text-suave">{todos ? t.verMenos(MAX_PERFILES) : t.verTodos(filas.length)}</button></li>
          )}
        </ul>
      )}
    </Tarjeta>
  );
}

export function Evolucion() {
  const { historia, zona } = usePartida(useShallow((p) => ({ historia: p.historia, zona: p.zona })));
  const [activas, setActivas] = useState<string[]>(["convivencia", "ruido", "seguridad_noche", "confianza"]);
  const t = useT(textosGraficos);
  const d = useDatos();
  const nombreInd = (k: string) => porId(d.indicadores, k)?.nombre ?? k;
  const datos = useMemo(() => historia.map((h) => ({ semana: h.semana, ...(zona ? h.zonas[zona] : h.global) })), [historia, zona]);
  const series = useMemo(
    () => LINEAS.filter((l) => activas.includes(l.id)).map((l) => ({ id: l.id, nombre: porId(d.indicadores, l.id)?.nombre ?? l.id, color: l.color })),
    [activas, d],
  );
  const alternar = (id: string) => setActivas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  return (
    <Tarjeta titulo={t.evolucion} icono={TrendingUp} color={colorConsell(zona)}>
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
                {nombreInd(l.id)}
              </Pastilla>
            </button>
          );
        })}
      </div>
      {datos.length < 2 ? <Vacio icono={Hourglass}>{t.sinGrafica}</Vacio> : (
        <GraficaLineas datos={datos} series={series} min={0} max={100} alto={240} />
      )}
    </Tarjeta>
  );
}
