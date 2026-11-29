"use client";

import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  ArrowRight, Ban, BookOpen, CalendarDays, ChartColumn, ChevronDown, CircleHelp, Construction, Handshake, Hourglass, MapPin, Megaphone, Puzzle, Siren, Vote, type LucideIcon,
} from "lucide-react";
import { DATOS, buscarSituacion, opcionDisponible, partidaTerminada, saturacion } from "@/motor";
import { IconoIndicador } from "./iconos";
import { usePartida } from "@/estado/partida";
import type { Reacciones } from "@/ia/esquemas";
import { NOMBRE_INDICADOR, colorConsell, nombreZona, subirEsBueno } from "@/lib/consells";
import { Chip, Delta, Esqueleto, Tarjeta } from "./ui";

type Postura = Reacciones["reacciones"][number]["postura"];

const TIPO: Record<string, { nombre: string; icono: LucideIcon }> = {
  sancion: { nombre: "Sanción", icono: Siren },
  mediacion: { nombre: "Mediación", icono: Handshake },
  infraestructura: { nombre: "Obra", icono: Construction },
  educacion: { nombre: "Educación", icono: BookOpen },
  participacion: { nombre: "Participación", icono: Vote },
  comunicacion: { nombre: "Comunicación", icono: Megaphone },
  no_intervenir: { nombre: "No intervenir", icono: CircleHelp },
  mixta: { nombre: "Mixta", icono: Puzzle },
};
const COSTE: Record<string, string> = { cero: "Gratis", bajo: "€", medio: "€€", "medio-alto": "€€€", alto: "€€€€", ahorro: "Ahorra" };

const esPerfil = (k: string) => /^P\d+$/.test(k);
const nombrePerfil = (k: string) => DATOS.perfiles.find((p) => p.id === k)?.nombre ?? k;

/** Postura de un vecino ante la decisión (viene de la IA o del modo sin conexión): color del chip. */
const POSTURA: Record<Postura, { nombre: string; tono: "bien" | "mal" | "neutro" }> = {
  "a favor": { nombre: "A favor", tono: "bien" },
  "en contra": { nombre: "En contra", tono: "mal" },
  dividida: { nombre: "Dividida", tono: "neutro" },
};

export function PanelSituacion() {
  // Con la partida terminada no se ofrece ninguna opción: solo el resultado de lo último o el cierre.
  const { estado, decidir, resultado, fin } = usePartida(useShallow((p) => ({
    estado: p.estado, decidir: p.decidir, resultado: p.resultado, fin: partidaTerminada(p.estado),
  })));
  const situacionId = estado.situacion?.id;
  const sit = useMemo(() => buscarSituacion(DATOS, situacionId), [situacionId]);

  if (!sit || fin) return resultado ? <ResultadoDecision /> : <SinSituacion />;

  const zona = estado.situacion!.zona;
  const color = colorConsell(zona);
  return (
    <Tarjeta color={color} className="entrar">
      <div className="pt-3 space-y-3" aria-live="polite">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="rounded-full px-2 py-0.5 text-white font-semibold" style={{ background: color }}>{nombreZona(zona)}</span>
          {sit.lugar && <span className="inline-flex items-center gap-1 text-suave"><MapPin className="size-3.5 shrink-0" aria-hidden />{sit.lugar}</span>}
        </div>
        <h2 className="text-xl font-bold leading-snug">{sit.titulo}</h2>
        <p className="text-[15px] leading-relaxed">{sit.descripcion}</p>

        <ol className="space-y-2" data-demo="opciones">
          {sit.opciones.map((o) => {
            const ef = Object.entries(o.efectos);
            const ganan = ef.filter(([k, d]) => esPerfil(k) && d > 0);
            const pierden = ef.filter(([k, d]) => esPerfil(k) && d < 0);
            const inds = ef.filter(([k]) => !esPerfil(k));
            const tipo = TIPO[o.tipo ?? ""];
            const disp = opcionDisponible(estado, sit, o);
            const rinde = saturacion(estado, { tipo: o.tipo, zona });
            return (
              <li key={o.id} data-demo={`opcion-${o.id}`}>
                <button onClick={() => disp.ok && decidir(o.id)} disabled={!disp.ok} title={disp.motivo}
                  className="w-full text-left rounded-xl border border-borde p-3 hover:border-[var(--acento)] hover:shadow-md focus-visible:border-[var(--acento)] transition bg-papel disabled:opacity-55 disabled:hover:border-borde disabled:hover:shadow-none disabled:cursor-not-allowed">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold leading-snug">{o.texto}</span>
                    {(tipo || COSTE[o.coste]) && (
                      <span className="inline-flex items-center gap-1 text-xs text-suave whitespace-nowrap" title={`Coste ${o.coste}`}>
                        {tipo && <tipo.icono className="size-3.5 shrink-0" aria-hidden />}
                        {[tipo?.nombre === o.texto ? null : tipo?.nombre, COSTE[o.coste] ?? o.coste].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </div>
                  {(!disp.ok || rinde < 0.99) && (
                    <div className="mt-2 flex flex-wrap gap-1 text-xs">
                      {!disp.ok && <Chip tono="mal"><Ban className="size-3.5 shrink-0" aria-hidden />{disp.motivo}</Chip>}
                      {disp.ok && rinde < 0.99 && <Chip tono="info" title="Repetir la misma medida en el mismo consell rinde menos"><ChevronDown className="size-3.5 shrink-0" aria-hidden />Ya lo has hecho aquí: rinde un {Math.round(rinde * 100)} %</Chip>}
                    </div>
                  )}
                  <div className="mt-2 grid gap-1 text-xs">
                    {ganan.length > 0 && (
                      <div className="flex flex-wrap gap-1 items-center"><span className="text-suave w-14">Ganan</span>
                        {ganan.map(([k, d]) => <Chip key={k} tono="bien">{nombrePerfil(k)} +{d}</Chip>)}</div>
                    )}
                    {pierden.length > 0 && (
                      <div className="flex flex-wrap gap-1 items-center"><span className="text-suave w-14">Pierden</span>
                        {pierden.map(([k, d]) => <Chip key={k} tono="mal">{nombrePerfil(k)} {d}</Chip>)}</div>
                    )}
                    {inds.length > 0 && (
                      <div className="flex flex-wrap gap-1 items-center"><span className="text-suave w-14">Barrio</span>
                        {inds.map(([k, d]) => {
                          const bueno = subirEsBueno(k) ? d > 0 : d < 0;
                          return <Chip key={k} tono={bueno ? "bien" : "mal"}><IconoIndicador clave={k} />{NOMBRE_INDICADOR[k] ?? k} {d > 0 ? "+" : ""}{d}{o.retardo?.[k] ? ` · en ${o.retardo[k]} sem.` : ""}</Chip>;
                        })}</div>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="text-sm rounded-xl bg-[var(--hundido)] p-3"><strong>Lo que está en juego:</strong> {sit.trade_off}</p>
      </div>
    </Tarjeta>
  );
}

function ResultadoDecision() {
  // Semana y fin de partida, no el estado entero: esta tarjeta no se re-renderiza con cada cambio del motor.
  const { resultado, reacciones, cargando, avanzar, turno, fin, elegirVecino } = usePartida(useShallow((p) => ({
    resultado: p.resultado, reacciones: p.reacciones, cargando: p.cargando, avanzar: p.avanzar,
    turno: p.estado.turno, fin: partidaTerminada(p.estado), elegirVecino: p.elegirVecino,
  })));
  // Con la partida terminada no hay «Pasar a la semana»: la decisión es la última.
  if (!resultado) return null;
  const color = colorConsell(resultado.zona);
  const cambiosInd = Object.keys(resultado.despues)
    .map((k) => ({ k, d: Math.round(resultado.despues[k] - resultado.antes[k]) }))
    .filter((x) => x.d !== 0);
  const afectados = Object.entries(resultado.cambios).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  const reaccion = (id: string) => reacciones.find((r) => r.id === id);

  return (
    <div data-demo="resultado">
    <Tarjeta color={color} titulo="Resultado de tu decisión" icono={ChartColumn} className="entrar">
      <div className="space-y-4" aria-live="polite">
        <div>
          <p className="text-xs text-suave">{resultado.titulo} · {nombreZona(resultado.zona)}</p>
          <p className="font-semibold">«{resultado.opcion}»</p>
        </div>

        {cambiosInd.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-suave mb-1">En el barrio, ahora</h3>
            <div className="grid grid-cols-2 gap-2">
              {cambiosInd.map(({ k, d }) => (
                <div key={k} className="rounded-lg border border-borde px-2 py-1.5 flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-1.5"><IconoIndicador clave={k} />{NOMBRE_INDICADOR[k]}</span>
                  <span className="inline-flex items-center gap-1 tabular-nums text-xs">{Math.round(resultado.antes[k])}<ArrowRight className="size-3 shrink-0" aria-hidden /><strong>{Math.round(resultado.despues[k])}</strong><Delta valor={d} invertido={!subirEsBueno(k)} /></span>
                </div>
              ))}
            </div>
          </div>
        )}
        {resultado.retardados.length > 0 && (() => {
          const txt = `Más adelante: ${resultado.retardados.map((r) => `${NOMBRE_INDICADOR[r.clave] ?? nombrePerfil(r.clave)} ${r.delta > 0 ? "+" : ""}${r.delta} en ${r.semanas} sem.`).join(" · ")}`;
          return (
            <p className="flex items-center gap-1 text-xs text-suave" title={txt}>
              <Hourglass className="size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 truncate">{txt}</span>
            </p>
          );
        })()}

        <div>
          <h3 className="text-xs font-semibold text-suave mb-1">Cómo lo viven los vecinos</h3>
          {afectados.length === 0 && <p className="text-sm text-suave">Ningún vecino lo nota directamente.</p>}
          <ul className="space-y-2">
            {afectados.map(([id, d]) => {
              const v = DATOS.vecinos.find((x) => x.id === id)!;
              const r = reaccion(id);
              return (
                <li key={id} className="flex gap-2">
                  <button onClick={() => elegirVecino(id)}
                    className="shrink-0 grid place-items-center size-9 rounded-full text-white font-bold text-sm" style={{ background: d > 0 ? "var(--bien)" : "var(--mal)" }} aria-label={`Ver ficha de ${v.nombre}`}>
                    {v.nombre[0]}
                  </button>
                  <div className="min-w-0 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="truncate">{v.nombre}</strong><Delta valor={d} />
                      {r && <Chip tono={POSTURA[r.postura].tono}>{POSTURA[r.postura].nombre}</Chip>}
                    </div>
                    {r ? <p className="text-[13px]">«{r.frase}»</p> : cargando === "reacciones" ? <Esqueleto lineas={1} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {!fin && (
          <button onClick={() => avanzar()} disabled={cargando === "cronica"} className="boton boton-primario w-full py-3">
            <span className="inline-flex items-center justify-center gap-1">Pasar a la semana {turno + 2}<ArrowRight className="size-4" aria-hidden /></span>
          </button>
        )}
      </div>
    </Tarjeta>
    </div>
  );
}

function SinSituacion() {
  const { turno, fin, avanzar, cargando } = usePartida(useShallow((p) => ({
    turno: p.estado.turno, fin: partidaTerminada(p.estado), avanzar: p.avanzar, cargando: p.cargando,
  })));
  if (fin) {
    return (
      <Tarjeta titulo="Partida terminada" icono={CalendarDays}>
        <p className="text-sm text-suave">No quedan semanas por decidir. Mira el informe de la partida y la crónica.</p>
      </Tarjeta>
    );
  }
  return (
    <Tarjeta titulo={`Semana ${turno + 1}`} icono={CalendarDays}>
      <div className="space-y-3">
        <p className="text-sm text-suave">Sin situación abierta esta semana.</p>
        <button onClick={() => avanzar()} disabled={cargando === "cronica"} className="boton boton-primario w-full py-3">
          <span className="inline-flex items-center justify-center gap-1">Pasar a la semana {turno + 2}<ArrowRight className="size-4" aria-hidden /></span>
        </button>
      </div>
    </Tarjeta>
  );
}
