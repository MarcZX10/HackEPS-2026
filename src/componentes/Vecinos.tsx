"use client";

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, estadoHabitante } from "@/motor";
import { usePartida, vecinosDeZona } from "@/estado/partida";
import { residentesDeZona, usePoblacion } from "@/estado/poblacion";
import type { Vecino, VecinoEstado } from "@/motor";
import { colorCalidad, colorCalidadTexto, colorConsell, estiloConsell } from "@/lib/consells";
import { porId, useDatos } from "@/i18n/datos";
import { useIdioma } from "@/i18n/estado";
import { numero } from "@/i18n/formato";
import { useT } from "@/i18n/textos";
import { vecinos as textosVecinos } from "@/i18n/textos/vecinos";
import { Barra, Chip, Delta, Esqueleto, Sparkline, Tarjeta, Vacio } from "./ui";
import { CaraAnimo } from "./iconos";
import {
  Bed, Building2, Briefcase, Dot, Footprints, Heart, House, MessageCircle, Moon, MoonStar, Search, Shield, Sun, Sunrise,
  TreeDeciduous, Users, X, Zap, type LucideIcon,
} from "lucide-react";

/** Icono de cada necesidad, de cada franja del día y de cada tipo de relación. Los nombres salen de los diccionarios y de useDatos(). */
const ICONO_NECESIDAD: Record<string, LucideIcon> = {
  descanso: Bed, seguridad: Shield, social: MessageCircle, movilidad: Footprints, entorno: TreeDeciduous, pertenencia: House,
};
const ICONO_FRANJA: Record<string, LucideIcon> = { manana: Sunrise, tarde: Sun, noche: Moon, madrugada: MoonStar };
const RELACION: Record<string, LucideIcon> = { familia: Users, amistad: Heart, vecindad: Building2, trabajo: Briefcase, tension: Zap };
/** Límites superiores de las franjas de ánimo del motor (ESTADOS_ANIMO en src/motor/vecinos.ts), en el mismo orden que `animos` del diccionario. */
const LIMITES_ANIMO = [20, 40, 60, 80, 101];

/** Lo que dice la respuesta sobre el ánimo de quien habla, si la IA lo ha devuelto. */
type Turno = { pregunta: string; respuesta: string; animo_percibido?: "mejor" | "igual" | "peor" };

/** Lo que se ve de cada persona de la lista: los 40 protagonistas y los 1.200 residentes. */
type Fila = { v: Vecino; ve: VecinoEstado; protagonista: boolean };
const PAGINA = 60;

/** Etiqueta del ánimo en el idioma elegido: el motor da la franja (un número), el texto sale del diccionario. */
function etiquetaDeAnimo(animo: number, etiquetas: readonly string[]) {
  const i = LIMITES_ANIMO.findIndex((max) => animo < max);
  return etiquetas[i < 0 ? etiquetas.length - 1 : i];
}

export function ListaVecinos() {
  const { estado, zona, vecino, habitante, elegirVecino, elegirHabitante } = usePartida(useShallow((p) => ({
    estado: p.estado, zona: p.zona, vecino: p.vecino, habitante: p.habitante, elegirVecino: p.elegirVecino, elegirHabitante: p.elegirHabitante,
  })));
  const { residentes, estados } = usePoblacion();
  const t = useT(textosVecinos);
  const datos = useDatos();
  const idioma = useIdioma((s) => s.idioma);
  const [busca, setBusca] = useState("");
  // La búsqueda escribe al momento; el filtrado de las 1.200 filas va detrás, para que no se trabe al teclear.
  const buscaDiferida = useDeferredValue(busca);
  const [perfil, setPerfil] = useState("");
  const [mostrar, setMostrar] = useState(PAGINA);
  const perfilNombre = useMemo(() => new Map(datos.perfiles.map((p) => [p.id, p.nombre] as const)), [datos]);

  // Toda la gente de la selección: protagonistas y residentes (estos, en cuanto su estado está calculado).
  const todas = useMemo<Fila[]>(() => [
    ...vecinosDeZona(zona).map((v) => ({ v, ve: estado.vecinos[v.id], protagonista: true })),
    ...(estados ? residentesDeZona(zona).map((i) => ({ v: residentes[i], ve: estados[i], protagonista: false })) : []),
  ], [zona, estado, estados, residentes]);

  // Orden fijo: peor ánimo primero.
  const lista = useMemo(() => {
    const q = buscaDiferida.trim().toLowerCase();
    return todas
      .filter((f) => !perfil || f.v.perfil === perfil)
      .filter((f) => !q || f.v.nombre.toLowerCase().includes(q) || (perfilNombre.get(f.v.perfil) ?? "").toLowerCase().includes(q))
      .sort((a, b) => a.ve.animo - b.ve.animo);
  }, [todas, buscaDiferida, perfil, perfilNombre]);

  const perfilesZona = useMemo(() => [...new Set(todas.map((f) => f.v.perfil))], [todas]);

  return (
    <Tarjeta titulo={t.titulo} icono={Users} acciones={<span className="text-xs text-suave">{t.contador(numero(lista.length, idioma), numero(todas.length, idioma))}</span>}>
      <div className="flex flex-wrap gap-2 mb-2">
        <input type="search" name="buscar" autoComplete="off" value={busca} onChange={(e) => { setBusca(e.target.value); setMostrar(PAGINA); }}
          placeholder={t.buscar} aria-label={t.buscarAria}
          className="min-w-40 flex-1 rounded-lg border border-borde-control bg-papel px-3 py-1.5 text-base focus-visible:border-acento sm:text-sm" />
        <select name="perfil" autoComplete="off" value={perfil} onChange={(e) => { setPerfil(e.target.value); setMostrar(PAGINA); }} aria-label={t.filtrarPerfil}
          className="max-w-44 rounded-lg border border-borde-control bg-papel px-2 py-1.5 text-base focus-visible:border-acento sm:text-sm">
          <option value="">{t.todosPerfiles}</option>
          {perfilesZona.map((p) => <option key={p} value={p}>{perfilNombre.get(p) ?? p}</option>)}
        </select>
      </div>
      {lista.length === 0 ? <Vacio icono={Search}>{t.nadieCoincide}</Vacio> : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 lg:max-h-[420px] lg:overflow-auto pr-1">
          {lista.slice(0, mostrar).map(({ v, ve, protagonista }) => {
            const sel = vecino === v.id || habitante?.id === v.id;
            return (
              <li key={v.id} className="[content-visibility:auto] [contain-intrinsic-size:auto_56px]">
                <button onClick={() => (sel ? elegirVecino(null) : protagonista ? elegirVecino(v.id) : elegirHabitante(v))} aria-pressed={sel}
                  className={`w-full text-left rounded-xl px-2.5 py-2 border flex items-center gap-2.5 transition ${sel ? "border-tinta bg-hundido" : "border-borde hover:bg-hundido"}`}>
                  <span className="fondo-consell relative shrink-0 grid place-items-center size-10 rounded-full font-bold" style={estiloConsell(v.zona_casa)}>
                    <span aria-hidden>{v.nombre[0]}</span>
                    <span className="absolute -bottom-1 -right-1 rounded-full bg-papel p-0.5"><CaraAnimo animo={ve.animo} className="size-5" /></span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-1">
                      <strong className="truncate text-sm">{v.nombre}</strong>
                      <span className="text-sm font-semibold tabular-nums" style={{ color: colorCalidadTexto(ve.animo) }}>{ve.animo}</span>
                    </span>
                    <span className="flex items-center justify-between gap-1">
                      <span className="text-xs text-suave truncate">{perfilNombre.get(v.perfil)}</span>
                      <Delta valor={ve.ultimoCambio} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {lista.length > mostrar && (
            <li className="sm:col-span-2">
              <button onClick={() => setMostrar(mostrar + PAGINA)} className="w-full rounded-xl border border-dashed border-borde py-2 text-sm text-suave hover:bg-hundido">
                {t.verMas(numero(Math.min(PAGINA, lista.length - mostrar), idioma), numero(lista.length - mostrar, idioma))}
              </button>
            </li>
          )}
        </ul>
      )}
    </Tarjeta>
  );
}

/**
 * Ficha del vecino. Solo se monta mientras hay alguien elegido. Es un <dialog> nativo abierto con showModal():
 * el resto de la página queda inerte, Escape lo cierra el navegador, y al cerrar el foco vuelve a quien la abrió.
 */
export function FichaVecino() {
  const { vecino, habitante, elegirVecino } = usePartida(useShallow((p) => ({
    vecino: p.vecino, habitante: p.habitante, elegirVecino: p.elegirVecino,
  })));
  // Uno de los 40 vecinos protagonistas, o una persona anónima del mapa (habitante generado).
  const v = DATOS.vecinos.find((x) => x.id === vecino) ?? habitante ?? null;
  if (!v) return null;
  return <Ficha persona={v} cerrar={() => elegirVecino(null)} />;
}

function Ficha({ persona: v, cerrar }: { persona: Vecino; cerrar: () => void }) {
  const { estado, pensamientos, historia, modo, elegirZona, elegirVecino } = usePartida(useShallow((p) => ({
    estado: p.estado, pensamientos: p.pensamientos, historia: p.historia, modo: p.modo, elegirZona: p.elegirZona, elegirVecino: p.elegirVecino,
  })));
  const t = useT(textosVecinos);
  const datos = useDatos();
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const idTitulo = useId();
  const esHabitante = !estado.vecinos[v.id];
  // Los protagonistas muestran su versión en el idioma elegido; los habitantes, lo que arma el motor (ya traducido allí).
  const vt: Vecino = esHabitante ? v : (porId(datos.vecinos, v.id) ?? v);
  // Las estadísticas de un habitante se calculan al momento con las mismas fórmulas que las de los vecinos.
  const estadoHab = useMemo(() => (esHabitante ? estadoHabitante(v, estado, DATOS) : null), [v, esHabitante, estado]);
  const nombreFranja: Record<string, string | undefined> = t.franjas;
  const nombreTipo: Record<string, string | undefined> = t.tipoRelacion;

  // Al abrir: modal de verdad y foco en el título. Al cerrar (desmontar): el foco vuelve a quien abrió la ficha.
  useEffect(() => {
    const dlg = dialogo.current;
    const previo = document.activeElement;
    if (dlg && !dlg.open) dlg.showModal();
    return () => {
      if (previo instanceof HTMLElement) previo.focus();
    };
  }, []);
  // Al cambiar de persona (desde una relación), el foco va al título nuevo: el botón pulsado puede haber desaparecido.
  useEffect(() => {
    titulo.current?.focus();
  }, [v.id]);

  const ve = estado.vecinos[v.id] ?? estadoHab!;
  const perfil = porId(datos.perfiles, v.perfil)?.nombre;
  const zonaCasa = porId(datos.zonas, v.zona_casa)?.nombre ?? v.zona_casa;
  const serie = esHabitante ? [] : historia.map((h) => h.animo[v.id] ?? ve.animo);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={idTitulo}
      onClose={cerrar}
      // Clic en el velo (el propio <dialog>, no su contenido) cierra la ficha.
      onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}
      className="m-0 border-0 inset-x-0 top-auto bottom-0 h-auto max-h-[88dvh] w-full max-w-none rounded-t-3xl bg-transparent p-0 text-tinta backdrop:bg-black/40 md:inset-y-0 md:right-0 md:left-auto md:h-full md:max-h-none md:w-[440px] md:rounded-none"
    >
      <div className="entrar h-full max-h-[88dvh] overflow-auto rounded-t-3xl md:max-h-none md:rounded-none">
        <Tarjeta color={colorConsell(v.zona_casa)} className="rounded-b-none md:rounded-none md:min-h-full">
          <div className="pt-3 space-y-3">
            <div className="md:hidden mx-auto h-1.5 w-10 rounded-full bg-borde" aria-hidden />
            <div className="flex items-start gap-3">
              <span className="fondo-consell relative grid place-items-center size-14 rounded-2xl text-xl font-bold shrink-0" style={estiloConsell(v.zona_casa)}>
                <span aria-hidden>{v.nombre[0]}</span>
                <span className="absolute -bottom-1.5 -right-1.5 rounded-full bg-papel p-0.5"><CaraAnimo animo={ve.animo} className="size-7" /></span>
              </span>
              <div className="min-w-0 flex-1">
                <h2 ref={titulo} tabIndex={-1} id={idTitulo} className="font-bold text-lg leading-tight">{v.nombre}, {v.edad}</h2>
                <p className="text-xs text-suave">{perfil} · {vt.pronombres}</p>
                <button onClick={() => elegirZona(v.zona_casa)} className="texto-consell inline-flex items-center gap-1 text-xs underline decoration-dotted" style={estiloConsell(v.zona_casa)}>
                  <House aria-hidden className="size-3.5 shrink-0" />{zonaCasa}
                </button>
              </div>
              <button onClick={cerrar} className="boton boton-secundario px-2.5 py-1" aria-label={t.cerrarFicha}><X aria-hidden className="size-4" /></button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-hundido p-3">
              <div>
                <div className="text-xs text-suave">{t.estadoAnimo}</div>
                <div className="font-semibold first-letter:uppercase">{etiquetaDeAnimo(ve.animo, t.animos)} · <span style={{ color: colorCalidadTexto(ve.animo) }}>{ve.animo}</span> <Delta valor={ve.ultimoCambio} /></div>
              </div>
              <Sparkline datos={serie} color={colorCalidad(ve.animo)} />
            </div>

            {pensamientos[v.id] ? <p className="text-cuerpo italic border-l-4 pl-3" style={{ borderColor: colorConsell(v.zona_casa) }}>«{pensamientos[v.id].texto}»</p>
              : esHabitante ? <p className="text-xs text-suave">{t.residente}</p>
              : <p className="text-xs text-suave">{t.pasaSemana}</p>}

            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {Object.entries(ve.necesidades).map(([k, n]) => {
                const N = porId(datos.necesidades, k);
                const IconoNec = ICONO_NECESIDAD[k];
                return (
                  <div key={k}>
                    <div className="flex justify-between text-xs"><span className="inline-flex items-center gap-1">{IconoNec && <IconoNec aria-hidden className="size-3.5 shrink-0" />}{N?.nombre ?? k}</span><span className="tabular-nums">{Math.round(n)}</span></div>
                    <Barra valor={n} color={colorCalidad(n)} etiqueta={N?.nombre ?? k} />
                  </div>
                );
              })}
            </div>

            <p className="text-sm"><strong>{t.lePreocupa}</strong> {vt.preocupacion}</p>

            <details className="text-sm group">
              <summary className="cursor-pointer font-semibold text-xs text-suave">{t.personalidad}</summary>
              <p className="mt-2">{vt.historia}</p>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
                {datos.rasgos.map((r) => (
                  <div key={r.id} title={t.rasgoAyuda(r.bajo, r.alto)}>
                    <div className="flex justify-between text-xs"><span>{r.nombre}</span><span>{v.rasgos[r.id]}</span></div>
                    <Barra valor={v.rasgos[r.id]} color="var(--info-texto)" alto={5} etiqueta={r.nombre} />
                  </div>
                ))}
              </div>
              <ul className="mt-2 space-y-0.5 text-xs">
                {vt.rutina.map((r) => {
                  const IconoFranja = ICONO_FRANJA[r.franja];
                  return (
                    <li key={r.franja} className="flex items-center gap-1">
                      {IconoFranja && <IconoFranja aria-hidden className="size-3.5 shrink-0" />}
                      <span>{nombreFranja[r.franja] ?? r.franja}: {r.actividad} · <span className="texto-consell" style={estiloConsell(r.zona)}>{r.lugar}</span></span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1">
                {vt.relaciones.map((r) => {
                  const otro = porId(datos.vecinos, r.con);
                  const IconoRelacion = RELACION[r.tipo] ?? Dot;
                  return (
                    <button key={r.con} type="button" onClick={() => elegirVecino(r.con)} className="inline-flex min-h-6 items-center rounded-full">
                      <Chip tono={r.tipo === "tension" ? "mal" : "neutro"}>
                        <IconoRelacion aria-hidden className="size-3" />
                        <span className="sr-only">{nombreTipo[r.tipo] ?? r.tipo}: </span>
                        {otro?.nombre.split(" ")[0]}
                      </Chip>
                    </button>
                  );
                })}
              </div>
              {vt.voz && <p className="mt-2 text-xs text-suave">{t.hablaAsi(vt.voz)}</p>}
            </details>

            {/* En modo infantil no hay conversación con la IA: la ficha solo cuenta cómo vive la persona. */}
            {!esHabitante && modo === "adulto" && <Conversacion id={v.id} nombre={v.nombre} />}
          </div>
        </Tarjeta>
      </div>
    </dialog>
  );
}

/** Conversación con un protagonista. Se monta por vecino (key), así que el texto a medias no pasa de uno a otro. */
function Conversacion({ id, nombre }: { id: string; nombre: string }) {
  const { conversaciones, preguntar, cargando } = usePartida(useShallow((p) => ({
    conversaciones: p.conversaciones, preguntar: p.preguntar, cargando: p.cargando,
  })));
  const t = useT(textosVecinos);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const idError = useId();
  const conv: Turno[] = conversaciones[id] ?? [];
  // Solo se bloquea mientras la IA contesta: con el campo vacío, «Enviar» responde con un aviso.
  const ocupado = cargando === "conversacion";

  return (
    <div className="border-t border-borde pt-3">
      <h3 className="text-xs font-semibold text-suave mb-2">{t.hablarCon(nombre.split(" ")[0])}</h3>
      <ul className="space-y-2 mb-2">
        {conv.map((c, i) => (
          <li key={i} className="space-y-1">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-tinta text-papel px-3 py-1.5 text-sm">{c.pregunta}</p>
            <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-hundido px-3 py-1.5 text-sm">{c.respuesta}</p>
            {c.animo_percibido && <p className="text-xs text-suave">{t.animoPercibido[c.animo_percibido]}</p>}
          </li>
        ))}
        {ocupado && <li><Esqueleto lineas={1} /></li>}
      </ul>
      {conv.length === 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {t.sugerencias.map((s) => <button key={s} type="button" onClick={() => preguntar(s)} className="text-xs rounded-full border border-borde px-2.5 py-1 hover:bg-hundido">{s}</button>)}
        </div>
      )}
      <form
        noValidate
        className="flex flex-col gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          const pregunta = texto.trim();
          if (!pregunta) {
            setError(t.faltaPregunta);
            campo.current?.focus();
            return;
          }
          setError(null);
          preguntar(pregunta);
          setTexto("");
        }}
      >
        <div className="flex gap-2">
          <input
            ref={campo}
            type="text"
            name="pregunta"
            autoComplete="off"
            value={texto}
            onChange={(e) => { setTexto(e.target.value); if (error) setError(null); }}
            placeholder={t.escribePregunta}
            aria-label={t.pregunta}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? idError : undefined}
            className="min-w-0 flex-1 rounded-lg border border-borde-control bg-papel px-3 py-2 text-base focus-visible:border-acento sm:text-sm"
          />
          <button type="submit" className="boton boton-primario" disabled={ocupado}>{t.enviar}</button>
        </div>
        {error && <p id={idError} className="text-xs text-mal-texto">{error}</p>}
      </form>
    </div>
  );
}
