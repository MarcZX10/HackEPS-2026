"use client";
// Mapa real de Lleida: los 15 consells de barri (polígonos aproximados, ver docs/datos/mapa/README.md)
// y el río Segre, proyectados con d3-geo (Mercator ajustada al tamaño del SVG).
// Sustituye al esquema de MapaZonas cuando se monta. La API de props es la misma (compacto).

import { useState } from "react";
import { geoArea, geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import type { FeatureCollection, Geometry } from "geojson";
import consellsJson from "../../docs/datos/mapa/consells.json";
import segreJson from "../../docs/datos/mapa/segre.json";
import { usePartida, type Capa } from "@/estado/partida";
import { COLOR_CONSELL, NOMBRE_INDICADOR, calidad, nombreZona } from "@/lib/consells";
import { Tarjeta } from "./ui";

const CAPAS: Capa[] = ["convivencia", "ruido", "seguridad_noche", "inclusion", "limpieza", "confianza", "actividad"];

interface PropsConsell {
  zona: string;
  consell: number;
  nombre: string;
  aproximado: boolean;
  fuente?: string;
}

/**
 * d3-geo trabaja en la esfera: un anillo en sentido antihorario (como escribe GeoJSON RFC 7946)
 * se interpreta como «todo el planeta menos este trozo». Si el área sale mayor que media esfera,
 * se da la vuelta a los anillos.
 */
function enderezar<T extends Geometry>(fc: FeatureCollection<T, PropsConsell>): FeatureCollection<T, PropsConsell> {
  for (const f of fc.features) {
    if (geoArea(f as GeoPermissibleObjects) <= 2 * Math.PI) continue;
    const g = f.geometry as unknown as { type: string; coordinates: number[][][] | number[][][][] };
    if (g.type === "Polygon") (g.coordinates as number[][][]).forEach((r) => r.reverse());
    if (g.type === "MultiPolygon") (g.coordinates as number[][][][]).forEach((p) => p.forEach((r) => r.reverse()));
  }
  return fc;
}

const CONSELLS = enderezar(consellsJson as unknown as FeatureCollection<Geometry, PropsConsell>);
const SEGRE = segreJson as unknown as GeoPermissibleObjects;

// Tamaño lógico del SVG (viewBox). El mapa se escala con el contenedor.
const W = 640;
const H = 512;

// Encuadre: el núcleo urbano (todo menos L'Horta, que rodea la ciudad y se recorta en los bordes).
const URBANOS = { ...CONSELLS, features: CONSELLS.features.filter((f) => f.properties.zona !== "Z13") };
const PROYECCION = geoMercator().fitExtent([[12, 12], [W - 12, H - 12]], URBANOS as GeoPermissibleObjects);
const TRAZO = geoPath(PROYECCION);

// Geometría precalculada una sola vez: los datos son estáticos.
const PIEZAS = CONSELLS.features.map((f) => ({
  zona: f.properties.zona,
  consell: f.properties.consell,
  aproximado: f.properties.aproximado,
  d: TRAZO(f) ?? "",
  // L'Horta rodea la ciudad: su centroide caería en el centro, así que su etiqueta va a una esquina.
  centro: (f.properties.zona === "Z13" ? [W * 0.07, H * 0.08] : TRAZO.centroid(f)) as [number, number],
}));

const RIO = TRAZO(SEGRE) ?? "";
const HAY_APROXIMADOS = CONSELLS.features.some((f) => f.properties.aproximado);

function relleno(q: number): string {
  const h = Math.round((q / 100) * 120); // rojo → verde
  return `hsl(${h} 60% 50% / 0.4)`;
}

export function MapaReal({ compacto = false }: { compacto?: boolean }) {
  const { estado, zona, capa, elegirZona, elegirCapa } = usePartida();
  // Consell bajo el ratón o con el foco del teclado (muestra el tooltip y lo resalta).
  const [ver, setVer] = useState<string | null>(null);
  const [anillo, setAnillo] = useState(false); // foco visible (teclado), no ratón

  const verPieza = PIEZAS.find((p) => p.zona === ver) ?? null;
  const verValor = verPieza ? Math.round(estado.zonas[verPieza.zona][capa]) : null;

  const mapa = (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto select-none"
        role="group"
        aria-label={`Mapa de Lleida coloreado por ${NOMBRE_INDICADOR[capa]}`}
      >
        {PIEZAS.map((p) => {
          const v = Math.round(estado.zonas[p.zona][capa]);
          const q = calidad(capa, v);
          const sel = zona === p.zona;
          const atenuada = zona !== null && !sel;
          const resaltada = ver === p.zona;
          const aqui = estado.situacion?.zona === p.zona;
          const color = COLOR_CONSELL[p.zona];
          const nombre = nombreZona(p.zona);
          return (
            <g
              key={p.zona}
              onClick={() => elegirZona(sel ? null : p.zona)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  elegirZona(sel ? null : p.zona);
                }
              }}
              onMouseEnter={() => setVer(p.zona)}
              onMouseLeave={() => setVer((x) => (x === p.zona ? null : x))}
              onFocus={(e) => {
                setVer(p.zona);
                setAnillo(e.currentTarget.matches(":focus-visible"));
              }}
              onBlur={() => {
                setVer((x) => (x === p.zona ? null : x));
                setAnillo(false);
              }}
              role="button"
              tabIndex={0}
              aria-pressed={sel}
              aria-label={`${p.consell}. ${nombre}: ${NOMBRE_INDICADOR[capa]} ${v}${aqui ? ", situación abierta" : ""}`}
              className="cursor-pointer outline-none"
              style={{
                opacity: atenuada ? 0.45 : 1,
                transform: resaltada && !sel ? "translateY(-4px)" : undefined,
                transition: "opacity .2s, transform .15s",
              }}
            >
              <path
                d={p.d}
                fill={relleno(q)}
                stroke={color}
                strokeWidth={sel ? 6 : resaltada ? 4.5 : 2}
                strokeLinejoin="round"
                style={{ transition: "stroke-width .15s" }}
              />
              {anillo && resaltada && (
                <path d={p.d} fill="none" stroke="var(--tinta)" strokeWidth={2} strokeDasharray="10 6" pointerEvents="none" />
              )}
              <text
                x={p.centro[0]}
                y={p.centro[1]}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={sel ? 30 : 24}
                fontWeight={800}
                fill="var(--tinta)"
                stroke="var(--papel)"
                strokeWidth={5}
                paintOrder="stroke"
                pointerEvents="none"
              >
                {p.consell}
              </text>
              {aqui && (
                <g pointerEvents="none">
                  <circle cx={p.centro[0]} cy={p.centro[1] - 34} r={9} fill="var(--acento)">
                    <animate attributeName="r" values="9;20;9" dur="1.8s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.9;0;0.9" dur="1.8s" repeatCount="indefinite" />
                  </circle>
                  <circle cx={p.centro[0]} cy={p.centro[1] - 34} r={9} fill="var(--acento)" stroke="#fff" strokeWidth={2} />
                  <text x={p.centro[0]} y={p.centro[1] - 34} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={800} fill="#fff">!</text>
                </g>
              )}
            </g>
          );
        })}
        {RIO && <path d={RIO} fill="none" stroke="#2b7bb9" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" opacity={0.85} />}
      </svg>

      {verPieza && verValor !== null && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full mb-2 max-w-[220px] rounded-lg border border-borde bg-papel px-3 py-2 text-xs shadow-md"
          style={{ left: `${(verPieza.centro[0] / W) * 100}%`, top: `${(verPieza.centro[1] / H) * 100}%`, marginTop: -8 }}
        >
          <div className="font-bold text-[13px] leading-tight">{verPieza.consell}. {nombreZona(verPieza.zona)}</div>
          <div className="text-suave mt-0.5">
            {NOMBRE_INDICADOR[capa]}: <span className="font-semibold text-tinta">{verValor}</span>
          </div>
          {estado.situacion?.zona === verPieza.zona && (
            <div className="mt-1 font-semibold text-acento">● Situación abierta</div>
          )}
        </div>
      )}
    </div>
  );

  const leyenda = (
    <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-xs text-suave">
      <span className="flex items-center gap-1">
        peor <span className="inline-block h-2 w-24 rounded-full" style={{ background: "linear-gradient(90deg, hsl(0 60% 50% / .5), hsl(60 60% 50% / .5), hsl(120 60% 50% / .5))" }} /> mejor
      </span>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-1">
          <span className="inline-block h-0.5 w-5 rounded-full bg-[#2b7bb9]" aria-hidden /> río Segre
        </span>
        <span><span className="text-acento font-bold">●</span> situación abierta</span>
        {HAY_APROXIMADOS && <span>Límites aproximados</span>}
      </span>
    </div>
  );

  const atribucion = HAY_APROXIMADOS && (
    <p className="mt-1 text-[11px] text-suave">Límites aproximados · © OpenStreetMap contributors</p>
  );

  if (compacto) {
    return (
      <div>
        {mapa}
        {leyenda}
        {atribucion}
      </div>
    );
  }

  return (
    <Tarjeta
      titulo="Mapa de Lleida"
      icono="🗺️"
      acciones={
        <select
          className="border border-borde rounded-lg px-2 py-1 text-sm bg-papel"
          value={capa}
          onChange={(e) => elegirCapa(e.target.value as Capa)}
          aria-label="Indicador que pinta el mapa"
        >
          {CAPAS.map((c) => <option key={c} value={c}>{NOMBRE_INDICADOR[c]}</option>)}
        </select>
      }
    >
      {mapa}
      {leyenda}
      {atribucion}
    </Tarjeta>
  );
}
