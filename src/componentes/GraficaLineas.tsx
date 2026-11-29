"use client";

// Gráfica de líneas en SVG puro (sin librerías). Ocupa el ancho del contenedor (ResizeObserver),
// dibuja una polilínea por serie y muestra un tooltip con la semana más cercana al puntero o al dedo.
// Los colores de ejes y texto salen de los tokens de globals.css, así que funciona en modo oscuro.
// Textos y números en el idioma elegido (src/i18n/textos/graficos.ts).

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useIdioma } from "@/i18n/estado";
import { numero } from "@/i18n/formato";
import { useT } from "@/i18n/textos";
import { graficos } from "@/i18n/textos/graficos";

export interface SerieGrafica {
  id: string;
  nombre: string;
  color: string;
}

export interface GraficaLineasProps {
  datos: { semana: number; [serie: string]: number }[];
  series: SerieGrafica[];
  min?: number;
  max?: number;
  alto?: number;
}

const MARGEN = { izq: 34, der: 12, arr: 10, aba: 22 };
const PASO_REJILLA = 25;
const MAX_ETIQUETAS_X = 8;

export function GraficaLineas({ datos, series, min = 0, max = 100, alto = 240 }: GraficaLineasProps) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  const [activo, setActivo] = useState<number | null>(null);
  const t = useT(graficos);
  const idioma = useIdioma((s) => s.idioma);
  const fmt = (v: number) => (Number.isFinite(v) ? numero(v, idioma) : "—");

  useEffect(() => {
    const el = caja.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entradas) => setAncho(Math.floor(entradas[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Geometría: solo se recalcula cuando cambian los datos, las series, los límites o el ancho.
  const geo = useMemo(() => {
    const w = Math.max(0, ancho - MARGEN.izq - MARGEN.der);
    const h = Math.max(0, alto - MARGEN.arr - MARGEN.aba);
    const n = datos.length;
    const s0 = n ? datos[0].semana : 0;
    const s1 = n ? datos[n - 1].semana : 0;
    const x = (semana: number) => MARGEN.izq + (s1 === s0 ? w / 2 : ((semana - s0) / (s1 - s0)) * w);
    const y = (v: number) => {
      const c = Math.min(max, Math.max(min, v));
      return MARGEN.arr + (1 - (c - min) / (max - min || 1)) * h;
    };

    const xs = datos.map((d) => x(d.semana));
    const rutas = series.map((s) => ({
      id: s.id,
      color: s.color,
      d: datos.map((d, i) => `${i ? "L" : "M"}${xs[i].toFixed(1)} ${y(d[s.id]).toFixed(1)}`).join(""),
    }));

    const ticksY: { v: number; y: number }[] = [];
    for (let v = Math.ceil(min / PASO_REJILLA) * PASO_REJILLA; v <= max; v += PASO_REJILLA) ticksY.push({ v, y: y(v) });

    const indices = new Set<number>();
    if (n <= MAX_ETIQUETAS_X) for (let i = 0; i < n; i++) indices.add(i);
    else for (let k = 0; k < MAX_ETIQUETAS_X; k++) indices.add(Math.round((k * (n - 1)) / (MAX_ETIQUETAS_X - 1)));
    const etiquetasX = Array.from(indices)
      .sort((a, b) => a - b)
      .map((i) => ({
        i,
        texto: datos[i].semana,
        x: xs[i],
        ancla: i === 0 ? ("start" as const) : i === n - 1 ? ("end" as const) : ("middle" as const),
      }));

    return { w, h, xs, y, rutas, ticksY, etiquetasX };
  }, [datos, series, min, max, alto, ancho]);

  const alMover = (e: PointerEvent<SVGSVGElement>) => {
    const { xs } = geo;
    if (!xs.length) return;
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let mejor = 0;
    for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - px) < Math.abs(xs[mejor] - px)) mejor = i;
    setActivo(mejor);
  };

  const resumen = t.resumen(series.length, datos.length);
  const punto = activo !== null ? geo.xs[activo] : undefined;
  const fila = activo !== null ? datos[activo] : undefined;
  const aDerecha = punto !== undefined && punto > ancho / 2;

  return (
    <div ref={caja} className="relative w-full" style={{ height: alto }}>
      {ancho > 0 && (
        <svg
          role="img"
          aria-label={resumen}
          width={ancho}
          height={alto}
          className="block select-none"
          style={{ touchAction: "pan-y" }}
          onPointerDown={alMover}
          onPointerMove={alMover}
          onPointerLeave={() => setActivo(null)}
          onPointerCancel={() => setActivo(null)}
        >
          {geo.ticksY.map((tk) => (
            <g key={tk.v}>
              <line x1={MARGEN.izq} x2={MARGEN.izq + geo.w} y1={tk.y} y2={tk.y} strokeDasharray="3 3" strokeWidth={1} style={{ stroke: "var(--borde)" }} />
              <text x={MARGEN.izq - 6} y={tk.y + 4} textAnchor="end" fontSize={12} style={{ fill: "var(--suave)" }}>{numero(tk.v, idioma)}</text>
            </g>
          ))}
          {geo.etiquetasX.map((e) => (
            <text key={e.i} x={e.x} y={alto - 6} textAnchor={e.ancla} fontSize={12} style={{ fill: "var(--suave)" }}>{numero(e.texto, idioma)}</text>
          ))}
          {geo.rutas.map((r) => (
            // El color va en style: los tokens (var(--bien)…) no siempre se resuelven en un atributo SVG.
            <path key={r.id} d={r.d} fill="none" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: r.color }} />
          ))}
          {punto !== undefined && fila && (
            <g pointerEvents="none">
              <line x1={punto} x2={punto} y1={MARGEN.arr} y2={MARGEN.arr + geo.h} strokeWidth={1} style={{ stroke: "var(--suave)" }} />
              {series.map((s) => (
                <circle key={s.id} cx={punto} cy={geo.y(fila[s.id])} r={3.5} strokeWidth={1.5} style={{ fill: s.color, stroke: "var(--papel)" }} />
              ))}
            </g>
          )}
        </svg>
      )}

      {punto !== undefined && fila && (
        <div
          className="tarjeta pointer-events-none absolute z-10 px-3 py-2 text-xs min-w-36"
          style={{ top: MARGEN.arr, ...(aDerecha ? { right: ancho - punto + 10 } : { left: punto + 10 }) }}
        >
          <div className="font-semibold mb-1">{t.semana(fila.semana)}</div>
          <ul className="space-y-0.5">
            {series.map((s) => (
              <li key={s.id} className="flex items-center gap-1.5">
                <span className="inline-block size-2 rounded-full shrink-0" style={{ background: s.color }} aria-hidden />
                <span className="truncate">{s.nombre}</span>
                <strong className="ml-auto pl-3 tabular-nums">{fmt(fila[s.id])}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      <table className="sr-only">
        <caption>{resumen}. {t.valoresSemana}.</caption>
        <thead>
          <tr>
            <th scope="col">{t.columnaSemana}</th>
            {series.map((s) => <th key={s.id} scope="col">{s.nombre}</th>)}
          </tr>
        </thead>
        <tbody>
          {datos.map((d) => (
            <tr key={d.semana}>
              <th scope="row">{numero(d.semana, idioma)}</th>
              {series.map((s) => <td key={s.id}>{fmt(d[s.id])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
