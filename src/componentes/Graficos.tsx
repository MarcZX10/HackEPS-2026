"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { DATOS } from "@/motor";
import { usePartida, vecinosDeZona } from "@/estado/partida";
import { ICONO_INDICADOR, NOMBRE_INDICADOR, colorCalidad, colorConsell, nombreCorto } from "@/lib/consells";
import { Barra, Delta, Tarjeta, Vacio } from "./ui";

const LINEAS = [
  { id: "convivencia", color: "#4f9a3a" },
  { id: "ruido", color: "#c8463d" },
  { id: "seguridad_noche", color: "#3f78c4" },
  { id: "inclusion", color: "#d29a22" },
  { id: "confianza", color: "#8a5cc2" },
  { id: "limpieza", color: "#2f9e8f" },
  { id: "actividad", color: "#e0699a" },
];

/** Ánimo medio por perfil, de los vecinos de la selección. HTML puro: legible en cualquier ancho. */
export function SatisfaccionPerfiles() {
  const { estado, zona, historia } = usePartida();
  const [todos, setTodos] = useState(false);
  const previo = historia.at(-2);
  const vecinos = vecinosDeZona(zona);
  const filas = DATOS.perfiles
    .map((p) => {
      const suyos = vecinos.filter((v) => v.perfil === p.id);
      if (!suyos.length) return null;
      const media = suyos.reduce((a, v) => a + estado.vecinos[v.id].animo, 0) / suyos.length;
      const antes = previo ? suyos.reduce((a, v) => a + (previo.animo[v.id] ?? 0), 0) / suyos.length : media;
      return { id: p.id, nombre: p.nombre, media: Math.round(media), cambio: Math.round(media - antes), n: suyos.length };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.media - b.media);

  return (
    <Tarjeta titulo={`Ánimo por perfil · ${zona ? nombreCorto(zona) : "Lleida"}`} icono="📈" color={colorConsell(zona)}
      acciones={<span className="text-xs text-suave">los que peor están, arriba</span>}>
      {filas.length === 0 ? <Vacio icono="🫥">No hay vecinos en esta zona.</Vacio> : (
        <ul className="space-y-2">
          {(todos ? filas : filas.slice(0, 6)).map((f) => (
            <li key={f.id}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="truncate">{f.nombre} <span className="text-xs text-suave">({f.n})</span></span>
                <span className="flex items-center gap-2 shrink-0"><Delta valor={f.cambio} /><strong className="tabular-nums w-7 text-right" style={{ color: colorCalidad(f.media) }}>{f.media}</strong></span>
              </div>
              <Barra valor={f.media} color={colorCalidad(f.media)} etiqueta={`Ánimo de ${f.nombre}`} />
            </li>
          ))}
          {filas.length > 6 && (
            <li><button onClick={() => setTodos(!todos)} className="text-xs underline decoration-dotted text-suave">{todos ? "Ver solo los 6 peores" : `Ver los ${filas.length} perfiles`}</button></li>
          )}
        </ul>
      )}
    </Tarjeta>
  );
}

export function Evolucion() {
  const { historia, zona } = usePartida();
  const [activas, setActivas] = useState<string[]>(["convivencia", "ruido", "seguridad_noche", "confianza"]);
  const datos = historia.map((h) => ({ semana: h.semana, ...(zona ? h.zonas[zona] : h.global) }));
  const alternar = (id: string) => setActivas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  return (
    <Tarjeta titulo={`Evolución · ${zona ? nombreCorto(zona) : "media de Lleida"}`} icono="📉" color={colorConsell(zona)}>
      <div className="flex flex-wrap gap-1 mb-2">
        {LINEAS.map((l) => (
          <button key={l.id} onClick={() => alternar(l.id)} aria-pressed={activas.includes(l.id)}
            className={`text-xs rounded-full px-2 py-0.5 border transition ${activas.includes(l.id) ? "text-white border-transparent" : "border-borde text-suave"}`}
            style={activas.includes(l.id) ? { background: l.color } : undefined}>
            {ICONO_INDICADOR[l.id]} {NOMBRE_INDICADOR[l.id]}
          </button>
        ))}
      </div>
      {datos.length < 2 ? <Vacio icono="⏳">La gráfica aparece al pasar la primera semana.</Vacio> : (
        <div className="h-56 sm:h-64">
          <ResponsiveContainer>
            <LineChart data={datos} margin={{ left: -18, right: 8, top: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--borde)" />
              <XAxis dataKey="semana" fontSize={11} stroke="var(--suave)" />
              <YAxis domain={[0, 100]} fontSize={11} stroke="var(--suave)" />
              <Tooltip contentStyle={{ background: "var(--papel)", border: "1px solid var(--borde)", borderRadius: 12, fontSize: 12 }} labelFormatter={(s) => `Semana ${s}`} />
              {LINEAS.filter((l) => activas.includes(l.id)).map((l) => (
                <Line key={l.id} dataKey={l.id} name={NOMBRE_INDICADOR[l.id]} stroke={l.color} dot={false} strokeWidth={2.5} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </Tarjeta>
  );
}
