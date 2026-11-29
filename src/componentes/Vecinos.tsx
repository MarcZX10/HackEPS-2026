"use client";

import { useEffect, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, estadoHabitante, etiquetaAnimo } from "@/motor";
import { usePartida, vecinosDeZona } from "@/estado/partida";
import { residentesDeZona, usePoblacion } from "@/estado/poblacion";
import type { Vecino, VecinoEstado } from "@/motor";
import { COLOR_CONSELL, colorCalidad, nombreZona } from "@/lib/consells";
import { Barra, Chip, Delta, Esqueleto, Sparkline, Tarjeta, Vacio } from "./ui";
import { CaraAnimo } from "./iconos";
import {
  Bed, Building2, Briefcase, Dot, Footprints, Heart, House, MessageCircle, Moon, MoonStar, Search, Shield, Sun, Sunrise,
  TreeDeciduous, Users, X, Zap, type LucideIcon,
} from "lucide-react";

const NEC: Record<string, { nombre: string; icono: LucideIcon }> = {
  descanso: { nombre: "Descanso", icono: Bed },
  seguridad: { nombre: "Seguridad", icono: Shield },
  social: { nombre: "Vida social", icono: MessageCircle },
  movilidad: { nombre: "Moverse", icono: Footprints },
  entorno: { nombre: "Entorno", icono: TreeDeciduous },
  pertenencia: { nombre: "Pertenencia", icono: House },
};
const FRANJA: Record<string, { nombre: string; icono: LucideIcon }> = {
  manana: { nombre: "Mañana", icono: Sunrise },
  tarde: { nombre: "Tarde", icono: Sun },
  noche: { nombre: "Noche", icono: Moon },
  madrugada: { nombre: "Madrugada", icono: MoonStar },
};
const RELACION: Record<string, LucideIcon> = { familia: Users, amistad: Heart, vecindad: Building2, trabajo: Briefcase, tension: Zap };

/** Lo que se ve de cada persona de la lista: los 40 protagonistas y los 1.200 residentes. */
type Fila = { v: Vecino; ve: VecinoEstado; protagonista: boolean };
const PAGINA = 60;
const NOMBRE_PERFIL_LISTA = new Map(DATOS.perfiles.map((p) => [p.id, p.nombre] as const));

export function ListaVecinos() {
  const { estado, zona, vecino, habitante, elegirVecino, elegirHabitante } = usePartida(useShallow((p) => ({
    estado: p.estado, zona: p.zona, vecino: p.vecino, habitante: p.habitante, elegirVecino: p.elegirVecino, elegirHabitante: p.elegirHabitante,
  })));
  const { residentes, estados } = usePoblacion();
  const [busca, setBusca] = useState("");
  const [perfil, setPerfil] = useState("");
  const [mostrar, setMostrar] = useState(PAGINA);

  // Toda la gente de la selección: protagonistas y residentes (estos, en cuanto su estado está calculado).
  const todas = useMemo<Fila[]>(() => [
    ...vecinosDeZona(zona).map((v) => ({ v, ve: estado.vecinos[v.id], protagonista: true })),
    ...(estados ? residentesDeZona(zona).map((i) => ({ v: residentes[i], ve: estados[i], protagonista: false })) : []),
  ], [zona, estado, estados, residentes]);

  // Orden fijo: peor ánimo primero.
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return todas
      .filter((f) => !perfil || f.v.perfil === perfil)
      .filter((f) => !q || f.v.nombre.toLowerCase().includes(q) || (NOMBRE_PERFIL_LISTA.get(f.v.perfil) ?? "").toLowerCase().includes(q))
      .sort((a, b) => a.ve.animo - b.ve.animo);
  }, [todas, busca, perfil]);

  const perfilesZona = useMemo(() => [...new Set(todas.map((f) => f.v.perfil))], [todas]);

  return (
    <Tarjeta titulo="Vecinos" icono={Users} acciones={<span className="text-xs text-suave">{lista.length.toLocaleString("es")} de {todas.length.toLocaleString("es")}</span>}>
      <div className="flex flex-wrap gap-2 mb-2">
        <input value={busca} onChange={(e) => { setBusca(e.target.value); setMostrar(PAGINA); }} placeholder="Buscar por nombre o perfil…" aria-label="Buscar vecino"
          className="flex-1 min-w-40 border border-borde rounded-lg px-3 py-1.5 text-sm bg-papel" />
        <select value={perfil} onChange={(e) => { setPerfil(e.target.value); setMostrar(PAGINA); }} aria-label="Filtrar por perfil" className="border border-borde rounded-lg px-2 py-1.5 text-sm bg-papel max-w-44">
          <option value="">Todos los perfiles</option>
          {perfilesZona.map((p) => <option key={p} value={p}>{DATOS.perfiles.find((x) => x.id === p)?.nombre}</option>)}
        </select>
      </div>
      {lista.length === 0 ? <Vacio icono={Search}>Nadie coincide con la búsqueda.</Vacio> : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[420px] overflow-auto pr-1">
          {lista.slice(0, mostrar).map(({ v, ve, protagonista }) => {
            const sel = vecino === v.id || habitante?.id === v.id;
            return (
              <li key={v.id}>
                <button onClick={() => (sel ? elegirVecino(null) : protagonista ? elegirVecino(v.id) : elegirHabitante(v))} aria-pressed={sel}
                  className={`w-full text-left rounded-xl px-2.5 py-2 border flex items-center gap-2.5 transition ${sel ? "border-tinta bg-[var(--hundido)]" : "border-borde hover:bg-[var(--hundido)]"}`}>
                  <span className="relative shrink-0 grid place-items-center size-10 rounded-full text-white font-bold" style={{ background: COLOR_CONSELL[v.zona_casa] }}>
                    {v.nombre[0]}
                    <span className="absolute -bottom-1 -right-1 rounded-full bg-papel p-0.5"><CaraAnimo animo={ve.animo} className="size-5" /></span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-1">
                      <strong className="truncate text-sm">{v.nombre}</strong>
                      <span className="text-sm font-semibold tabular-nums" style={{ color: colorCalidad(ve.animo) }}>{ve.animo}</span>
                    </span>
                    <span className="flex items-center justify-between gap-1">
                      <span className="text-xs text-suave truncate">{DATOS.perfiles.find((p) => p.id === v.perfil)?.nombre}</span>
                      <Delta valor={ve.ultimoCambio} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {lista.length > mostrar && (
            <li className="sm:col-span-2">
              <button onClick={() => setMostrar(mostrar + PAGINA)} className="w-full rounded-xl border border-dashed border-borde py-2 text-sm text-suave hover:bg-[var(--hundido)]">
                Ver {Math.min(PAGINA, lista.length - mostrar)} más ({(lista.length - mostrar).toLocaleString("es")} por ver)
              </button>
            </li>
          )}
        </ul>
      )}
    </Tarjeta>
  );
}

/** Ficha del vecino: columna en escritorio, hoja deslizante en móvil. */
export function FichaVecino() {
  const { estado, vecino, habitante, pensamientos, conversaciones, preguntar, cargando, elegirVecino, historia, elegirZona, modo } = usePartida(useShallow((p) => ({
    estado: p.estado, vecino: p.vecino, habitante: p.habitante, pensamientos: p.pensamientos, conversaciones: p.conversaciones, preguntar: p.preguntar,
    cargando: p.cargando, elegirVecino: p.elegirVecino, historia: p.historia, elegirZona: p.elegirZona, modo: p.modo,
  })));
  const [texto, setTexto] = useState("");
  // Uno de los 40 vecinos protagonistas, o una persona anónima del mapa (habitante generado).
  const v = DATOS.vecinos.find((x) => x.id === vecino) ?? habitante ?? undefined;
  const esHabitante = !!v && !estado.vecinos[v.id];
  // Las estadísticas de un habitante se calculan al momento con las mismas fórmulas que las de los vecinos.
  const estadoHab = useMemo(() => (v && esHabitante ? estadoHabitante(v, estado, DATOS) : null), [v, esHabitante, estado]);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && elegirVecino(null);
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [elegirVecino]);

  if (!v) return null;
  const ve = estado.vecinos[v.id] ?? estadoHab!;
  const perfil = DATOS.perfiles.find((p) => p.id === v.perfil);
  const conv = conversaciones[v.id] ?? [];
  const serie = esHabitante ? [] : historia.map((h) => h.animo[v.id] ?? ve.animo);
  const sugerencias = ["¿Qué tal el barrio esta semana?", "¿Qué cambiarías tú?", "¿Qué te parece mi última decisión?"];

  return (
    <>
      <button className="fixed inset-0 z-40 bg-black/40" aria-label="Cerrar ficha" onClick={() => elegirVecino(null)} />
      <div className="fixed z-50 inset-x-0 bottom-0 max-h-[88vh] overflow-auto rounded-t-3xl md:inset-x-auto md:right-0 md:top-0 md:bottom-0 md:max-h-none md:h-full md:w-[440px] md:rounded-none entrar" role="dialog" aria-modal="true" aria-label={`Ficha de ${v.nombre}`}>
        <Tarjeta color={COLOR_CONSELL[v.zona_casa]} className="rounded-b-none md:rounded-none md:min-h-full">
          <div className="pt-3 space-y-3">
            <div className="md:hidden mx-auto h-1.5 w-10 rounded-full bg-borde" aria-hidden />
            <div className="flex items-start gap-3">
              <span className="relative grid place-items-center size-14 rounded-2xl text-white text-xl font-bold shrink-0" style={{ background: COLOR_CONSELL[v.zona_casa] }}>
                {v.nombre[0]}
                <span className="absolute -bottom-1.5 -right-1.5 rounded-full bg-papel p-0.5"><CaraAnimo animo={ve.animo} className="size-7" /></span>
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-lg leading-tight">{v.nombre}, {v.edad}</h2>
                <p className="text-xs text-suave">{perfil?.nombre} · {v.pronombres}</p>
                <button onClick={() => elegirZona(v.zona_casa)} className="inline-flex items-center gap-1 text-xs underline decoration-dotted" style={{ color: COLOR_CONSELL[v.zona_casa] }}><House aria-hidden className="size-3.5 shrink-0" />{nombreZona(v.zona_casa)}</button>
              </div>
              <button onClick={() => elegirVecino(null)} className="boton boton-secundario px-2.5 py-1" aria-label="Cerrar ficha"><X aria-hidden className="size-4" /></button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[var(--hundido)] p-3">
              <div>
                <div className="text-xs text-suave">Estado de ánimo</div>
                <div className="font-semibold first-letter:uppercase">{etiquetaAnimo(ve.animo)} · <span style={{ color: colorCalidad(ve.animo) }}>{ve.animo}</span> <Delta valor={ve.ultimoCambio} /></div>
              </div>
              <Sparkline datos={serie} color={colorCalidad(ve.animo)} />
            </div>

            {pensamientos[v.id] ? <p className="text-[15px] italic border-l-4 pl-3" style={{ borderColor: COLOR_CONSELL[v.zona_casa] }}>«{pensamientos[v.id].texto}»</p>
              : esHabitante ? <p className="text-xs text-suave">Vive en la Lleida del juego como los 40 vecinos protagonistas: sus necesidades y su ánimo cambian con tus decisiones, pero no habla con la IA.</p>
              : <p className="text-xs text-suave">Pasa una semana para leer lo que piensa.</p>}

            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {Object.entries(ve.necesidades).map(([k, n]) => {
                const N = NEC[k];
                const IconoNec = N?.icono;
                return (
                  <div key={k}>
                    <div className="flex justify-between text-xs"><span className="inline-flex items-center gap-1">{IconoNec && <IconoNec aria-hidden className="size-3.5 shrink-0" />}{N?.nombre ?? k}</span><span className="tabular-nums">{Math.round(n)}</span></div>
                    <Barra valor={n} color={colorCalidad(n)} etiqueta={N?.nombre} />
                  </div>
                );
              })}
            </div>

            <p className="text-sm"><strong>Le preocupa:</strong> {v.preocupacion}</p>

            <details className="text-sm group">
              <summary className="cursor-pointer font-semibold text-xs text-suave">Personalidad, rutina y relaciones</summary>
              <p className="mt-2">{v.historia}</p>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
                {DATOS.rasgos.map((r) => (
                  <div key={r.id} title={`Bajo: ${r.bajo} · Alto: ${r.alto}`}>
                    <div className="flex justify-between text-[11px]"><span>{r.nombre}</span><span>{v.rasgos[r.id]}</span></div>
                    <Barra valor={v.rasgos[r.id]} color="var(--info-texto)" alto={5} />
                  </div>
                ))}
              </div>
              <ul className="mt-2 space-y-0.5 text-xs">
                {v.rutina.map((r) => {
                  const F = FRANJA[r.franja];
                  const IconoFranja = F?.icono;
                  return (
                    <li key={r.franja} className="flex items-center gap-1">
                      {IconoFranja && <IconoFranja aria-hidden className="size-3.5 shrink-0" />}
                      <span>{F?.nombre ?? r.franja}: {r.actividad} · <span style={{ color: COLOR_CONSELL[r.zona] }}>{r.lugar}</span></span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1">
                {v.relaciones.map((r) => {
                  const otro = DATOS.vecinos.find((x) => x.id === r.con);
                  const IconoRelacion = RELACION[r.tipo] ?? Dot;
                  return <button key={r.con} onClick={() => elegirVecino(r.con)}><Chip tono={r.tipo === "tension" ? "mal" : "neutro"}><IconoRelacion aria-hidden className="size-3" />{otro?.nombre.split(" ")[0]}</Chip></button>;
                })}
              </div>
              {v.voz && <p className="mt-2 text-xs text-suave">Habla así: {v.voz}</p>}
            </details>

            {/* En modo infantil no hay conversación con la IA: la ficha solo cuenta cómo vive la persona. */}
            {!esHabitante && modo === "adulto" && <div className="border-t border-borde pt-3">
              <h3 className="text-xs font-semibold text-suave mb-2">Hablar con {v.nombre.split(" ")[0]}</h3>
              <ul className="space-y-2 mb-2">
                {conv.map((c, i) => (
                  <li key={i} className="space-y-1">
                    <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-tinta text-[var(--papel)] px-3 py-1.5 text-sm">{c.pregunta}</p>
                    <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-[var(--hundido)] px-3 py-1.5 text-sm">{c.respuesta}</p>
                  </li>
                ))}
                {cargando === "conversacion" && <li><Esqueleto lineas={1} /></li>}
              </ul>
              {conv.length === 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {sugerencias.map((s) => <button key={s} onClick={() => preguntar(s)} className="text-xs rounded-full border border-borde px-2.5 py-1 hover:bg-[var(--hundido)]">{s}</button>)}
                </div>
              )}
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) { preguntar(texto.trim()); setTexto(""); } }}>
                <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe una pregunta…" aria-label="Pregunta"
                  className="flex-1 border border-borde rounded-lg px-3 py-2 text-sm bg-papel" />
                <button className="boton boton-primario" disabled={cargando === "conversacion" || !texto.trim()}>Enviar</button>
              </form>
            </div>}
          </div>
        </Tarjeta>
      </div>
    </>
  );
}
