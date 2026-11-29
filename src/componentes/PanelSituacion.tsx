"use client";

import { useId, useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  ArrowRight, Ban, BookOpen, CalendarDays, ChartColumn, ChevronDown, CircleHelp, Construction, Handshake, Hourglass, Loader2, MapPin, Megaphone, Puzzle, Siren, Vote, type LucideIcon,
} from "lucide-react";
import { DATOS, TURNOS_POR_PARTIDA, buscarSituacion, opcionDisponible, partidaTerminada, saturacion, type Datos } from "@/motor";
import { IconoIndicador } from "./iconos";
import { usePartida } from "@/estado/partida";
import type { Reacciones } from "@/ia/esquemas";
import { colorConsell, subirEsBueno } from "@/lib/consells";
import { Chip, Delta, Esqueleto, Pastilla, Tarjeta, Tecla } from "./ui";
import { porId, useDatos } from "@/i18n/datos";
import { useT } from "@/i18n/textos";
import { panel } from "@/i18n/textos/panel";

type Postura = Reacciones["reacciones"][number]["postura"];
type Textos = typeof panel.es;
type TipoClave = keyof Textos["tipos"];
type CosteClave = keyof Textos["coste"];
/** Lo que devuelve opcionDisponible: `contiene` (patrón de la condición) llega cuando el motor lo añade. */
type Disponible = { ok: boolean; motivo?: string; contiene?: string };

/** Icono de cada tipo de medida (el nombre sale de los textos). */
const ICONO_TIPO: Partial<Record<string, LucideIcon>> = {
  sancion: Siren,
  mediacion: Handshake,
  infraestructura: Construction,
  educacion: BookOpen,
  participacion: Vote,
  comunicacion: Megaphone,
  no_intervenir: CircleHelp,
  mixta: Puzzle,
};

const TONO_POSTURA: Record<Postura, "bien" | "mal" | "neutro"> = { "a favor": "bien", "en contra": "mal", dividida: "neutro" };

const esPerfil = (k: string) => /^P\d+$/.test(k);
/** Nombre de un perfil o de un indicador, en el idioma de los datos para mostrar. */
const nombreDe = (d: Datos, k: string) => porId(d.perfiles, k)?.nombre ?? porId(d.indicadores, k)?.nombre ?? k;
const zonaNombre = (d: Datos, zona: string | null, t: Textos) => (zona ? porId(d.zonas, zona)?.nombre ?? zona : t.zonaMedia);

/** Motivo de una opción no disponible: la condición traducida si el motor trae `contiene`; si no, su texto. */
function motivoDe(disp: Disponible, d: Datos, t: Textos): string | undefined {
  if (disp.contiene) {
    const descripcion = d.condiciones.find((c) => c.contiene === disp.contiene)?.descripcion;
    if (descripcion) return t.motivo.noDisponible(descripcion.toLowerCase());
  }
  // Texto del motor (simulacion.ts, MOTIVO_SALDO) para el presupuesto insuficiente.
  if (disp.motivo === "No hay presupuesto suficiente") return t.motivo.sinPresupuesto;
  return disp.motivo;
}

export function PanelSituacion() {
  const idBase = useId();
  const t = useT(panel);
  const d = useDatos();
  // Con la partida terminada no se ofrece ninguna opción: solo el resultado de lo último o el cierre.
  const { estado, decidir, resultado, fin } = usePartida(useShallow((p) => ({
    estado: p.estado, decidir: p.decidir, resultado: p.resultado, fin: partidaTerminada(p.estado),
  })));
  const situacionId = estado.situacion?.id;
  // La lógica usa DATOS (castellano); lo que se pinta sale de los datos del idioma elegido, por id.
  const sit = useMemo(() => buscarSituacion(DATOS, situacionId), [situacionId]);
  const sitT = useMemo(() => (sit ? buscarSituacion(d, sit.id) ?? sit : undefined), [d, sit]);

  if (!sit || !sitT || fin) return resultado ? <ResultadoDecision /> : <SinSituacion />;

  const zona = estado.situacion!.zona;
  const color = colorConsell(zona);
  return (
    <Tarjeta color={color} className="entrar">
      <div className="pt-3 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Pastilla relleno color={color} className="font-semibold">{zonaNombre(d, zona, t)}</Pastilla>
          {sitT.lugar && <span className="inline-flex items-center gap-1 text-suave"><MapPin className="size-3.5 shrink-0" aria-hidden />{sitT.lugar}</span>}
        </div>
        <h2 className="text-xl font-bold leading-snug">{sitT.titulo}</h2>
        <p className="text-[15px] leading-relaxed">{sitT.descripcion}</p>

        <ol className="space-y-2" data-demo="opciones">
          {sit.opciones.map((o, i) => {
            const oT = sitT.opciones.find((x) => x.id === o.id) ?? o;
            const ef = Object.entries(o.efectos);
            const ganan = ef.filter(([k, v]) => esPerfil(k) && v > 0);
            const pierden = ef.filter(([k, v]) => esPerfil(k) && v < 0);
            const inds = ef.filter(([k]) => !esPerfil(k));
            const iconoTipo = ICONO_TIPO[o.tipo ?? ""];
            const tipo = iconoTipo && o.tipo ? { nombre: t.tipos[o.tipo as TipoClave], icono: iconoTipo } : undefined;
            const disp: Disponible = opcionDisponible(estado, sit, o);
            const rinde = saturacion(estado, { tipo: o.tipo, zona });
            const idTitulo = `${idBase}-titulo-${i}`;
            const idEfectos = `${idBase}-efectos-${i}`;
            const idMotivo = `${idBase}-motivo-${i}`;
            const motivo = disp.ok ? undefined : motivoDe(disp, d, t);
            return (
              <li key={o.id} data-demo={`opcion-${o.id}`}>
                {/* aria-disabled, no disabled: la opción sigue enfocable y su motivo se lee. */}
                <button type="button" onClick={() => disp.ok && decidir(o.id)} aria-disabled={!disp.ok || undefined}
                  aria-labelledby={idTitulo} aria-describedby={disp.ok ? idEfectos : `${idMotivo} ${idEfectos}`}
                  className="w-full text-left rounded-xl border border-borde-control p-3 bg-papel transition duration-150 ease-out hover:border-acento hover:shadow-tarjeta focus-visible:border-acento aria-disabled:opacity-55 aria-disabled:cursor-not-allowed aria-disabled:hover:shadow-none aria-disabled:hover:border-borde-control">
                  <div className="flex items-start justify-between gap-2">
                    <span id={idTitulo} className="font-semibold leading-snug">{oT.texto}</span>
                    <span className="flex shrink-0 items-start gap-2">
                      {(tipo || t.coste[o.coste as CosteClave]) && (
                        <span className="inline-flex items-center gap-1 text-xs text-suave whitespace-nowrap">
                          {tipo && <tipo.icono className="size-3.5 shrink-0" aria-hidden />}
                          {[tipo?.nombre === oT.texto ? null : tipo?.nombre, t.coste[o.coste as CosteClave] ?? o.coste].filter(Boolean).join(" · ")}
                        </span>
                      )}
                      {i < 9 && <span aria-hidden><Tecla>{i + 1}</Tecla></span>}
                    </span>
                  </div>
                  {motivo && (
                    <div id={idMotivo} className="mt-2 flex flex-wrap gap-1 text-xs">
                      <Chip tono="mal"><Ban className="size-3.5 shrink-0" aria-hidden />{motivo}</Chip>
                    </div>
                  )}
                  {disp.ok && rinde < 0.99 && (
                    <div className="mt-2 flex flex-wrap gap-1 text-xs">
                      <Chip tono="info" title={t.repetidaAyuda}><ChevronDown className="size-3.5 shrink-0" aria-hidden />{t.repetida(Math.round(rinde * 100))}</Chip>
                    </div>
                  )}
                  <div id={idEfectos} className="mt-2 grid gap-1 text-xs">
                    {ganan.length > 0 && (
                      <div className="flex flex-wrap gap-1 items-center"><span className="text-suave w-28 shrink-0">{t.ganan}</span>
                        {ganan.map(([k, v]) => <Chip key={k} tono="bien">{nombreDe(d, k)} +{v}</Chip>)}</div>
                    )}
                    {pierden.length > 0 && (
                      <div className="flex flex-wrap gap-1 items-center"><span className="text-suave w-28 shrink-0">{t.pierden}</span>
                        {pierden.map(([k, v]) => <Chip key={k} tono="mal">{nombreDe(d, k)} {v}</Chip>)}</div>
                    )}
                    {inds.length > 0 && (
                      <div className="flex flex-wrap gap-1 items-center"><span className="text-suave w-28 shrink-0">{t.barrio}</span>
                        {inds.map(([k, v]) => {
                          const bueno = subirEsBueno(k) ? v > 0 : v < 0;
                          return <Chip key={k} tono={bueno ? "bien" : "mal"}><IconoIndicador clave={k} />{nombreDe(d, k)} {v > 0 ? "+" : ""}{v}{o.retardo?.[k] ? ` · ${t.enSemanas(o.retardo[k])}` : ""}</Chip>;
                        })}</div>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="text-sm rounded-xl bg-hundido p-3"><strong>{t.enJuego}:</strong> {sitT.trade_off}</p>
      </div>
    </Tarjeta>
  );
}

/**
 * Botón «Pasar a la semana». Mientras se escribe la crónica, muestra el indicador de carga.
 * En la última semana (turno + 1 = 52) no hay semana siguiente: el botón cierra el año y termina la partida.
 */
function BotonSemana({ turno, cargando, avanzar }: { turno: number; cargando: string | null; avanzar: () => void }) {
  const t = useT(panel);
  const escribiendo = cargando === "cronica";
  const ultimaSemana = turno + 1 >= TURNOS_POR_PARTIDA;
  return (
    <button type="button" onClick={() => avanzar()} disabled={escribiendo} aria-busy={escribiendo || undefined}
      className="boton boton-primario w-full py-3">
      {escribiendo ? (
        <><Loader2 className="size-4 animate-spin" aria-hidden />{t.escribiendo}</>
      ) : ultimaSemana ? (
        <>{t.verFinAnio}<ArrowRight className="size-4" aria-hidden /><span aria-hidden><Tecla>N</Tecla></span></>
      ) : (
        <>{t.pasarSemana(turno + 2)}<ArrowRight className="size-4" aria-hidden /><span aria-hidden><Tecla>N</Tecla></span></>
      )}
    </button>
  );
}

function ResultadoDecision() {
  // Semana y fin de partida, no el estado entero: esta tarjeta no se re-renderiza con cada cambio del motor.
  const { resultado, reacciones, cargando, avanzar, turno, fin, elegirVecino } = usePartida(useShallow((p) => ({
    resultado: p.resultado, reacciones: p.reacciones, cargando: p.cargando, avanzar: p.avanzar,
    turno: p.estado.turno, fin: partidaTerminada(p.estado), elegirVecino: p.elegirVecino,
  })));
  const t = useT(panel);
  const d = useDatos();
  // Con la partida terminada no hay «Pasar a la semana»: la decisión es la última.
  if (!resultado) return null;
  const color = colorConsell(resultado.zona);
  const cambiosInd = Object.keys(resultado.despues)
    .map((k) => ({ k, d: Math.round(resultado.despues[k] - resultado.antes[k]) }))
    .filter((x) => x.d !== 0);
  const afectados = Object.entries(resultado.cambios).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  const reaccion = (id: string) => reacciones.find((r) => r.id === id);
  // Título y opción en el idioma elegido, por id (el resultado guarda el texto de cuando se decidió).
  const sitR = buscarSituacion(d, resultado.situacionId);
  const textoSituacion = sitR?.titulo ?? resultado.titulo;
  const textoOpcion = sitR?.opciones.find((o) => o.id === resultado.opcionId)?.texto ?? resultado.opcion;
  const masAdelante = resultado.retardados.length > 0
    ? `${t.masAdelante} ${resultado.retardados.map((r) => `${nombreDe(d, r.clave)} ${r.delta > 0 ? "+" : ""}${r.delta} ${t.enSemanas(r.semanas)}`).join(" · ")}`
    : "";

  return (
    <div data-demo="resultado">
    <Tarjeta color={color} titulo={t.resultado} icono={ChartColumn} className="entrar">
      <div className="space-y-4">
        <div>
          <p className="text-xs text-suave">{textoSituacion} · {zonaNombre(d, resultado.zona, t)}</p>
          <p className="font-semibold">{t.comillas[0]}{textoOpcion}{t.comillas[1]}</p>
        </div>

        {cambiosInd.length > 0 && (
          <div>
            <h3 className="text-xs font-semibold text-suave mb-1">{t.enElBarrio}</h3>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
              {cambiosInd.map(({ k, d: cambio }) => (
                <div key={k} className="rounded-lg border border-borde px-2 py-1.5 flex items-center justify-between gap-2 text-sm">
                  <span className="inline-flex min-w-0 items-center gap-1.5"><IconoIndicador clave={k} /><span className="truncate">{nombreDe(d, k)}</span></span>
                  <span className="inline-flex shrink-0 items-center gap-1 tabular-nums text-xs">{Math.round(resultado.antes[k])}<ArrowRight className="size-3 shrink-0" aria-hidden /><strong>{Math.round(resultado.despues[k])}</strong><Delta valor={cambio} invertido={!subirEsBueno(k)} /></span>
                </div>
              ))}
            </div>
          </div>
        )}
        {masAdelante && (
          <p className="flex items-center gap-1 text-xs text-suave" title={masAdelante}>
            <Hourglass className="size-3.5 shrink-0" aria-hidden />
            <span className="min-w-0 truncate">{masAdelante}</span>
          </p>
        )}

        <div>
          <h3 className="text-xs font-semibold text-suave mb-1">{t.comoViven}</h3>
          {afectados.length === 0 && <p className="text-sm text-suave">{t.nadieLoNota}</p>}
          <ul className="space-y-2">
            {afectados.map(([id, cambio]) => {
              const v = d.vecinos.find((x) => x.id === id)!;
              const r = reaccion(id);
              return (
                <li key={id} className="flex gap-2">
                  <button onClick={() => elegirVecino(id)}
                    className="shrink-0 grid place-items-center size-9 rounded-full font-bold text-sm"
                    style={{ background: cambio > 0 ? "var(--bien-texto)" : "var(--mal-texto)", color: "var(--papel)" }}
                    aria-label={t.verFicha(v.nombre)}>
                    {v.nombre[0]}
                  </button>
                  <div className="min-w-0 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="truncate">{v.nombre}</strong><Delta valor={cambio} />
                      {r && <Chip tono={TONO_POSTURA[r.postura]}>{t.posturas[r.postura]}</Chip>}
                    </div>
                    {r ? <p className="text-[13px]">{t.comillas[0]}{r.frase}{t.comillas[1]}</p> : cargando === "reacciones" ? <Esqueleto lineas={1} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {!fin && <BotonSemana turno={turno} cargando={cargando} avanzar={avanzar} />}
      </div>
    </Tarjeta>
    </div>
  );
}

function SinSituacion() {
  const { turno, fin, avanzar, cargando } = usePartida(useShallow((p) => ({
    turno: p.estado.turno, fin: partidaTerminada(p.estado), avanzar: p.avanzar, cargando: p.cargando,
  })));
  const t = useT(panel);
  if (fin) {
    return (
      <Tarjeta titulo={t.partidaTerminada} icono={CalendarDays}>
        <p className="text-sm text-suave">{t.finPartida}</p>
      </Tarjeta>
    );
  }
  return (
    <Tarjeta titulo={t.semana(turno + 1)} icono={CalendarDays}>
      <div className="space-y-3">
        <p className="text-sm text-suave">{t.sinSituacion}</p>
        <BotonSemana turno={turno} cargando={cargando} avanzar={avanzar} />
      </div>
    </Tarjeta>
  );
}
