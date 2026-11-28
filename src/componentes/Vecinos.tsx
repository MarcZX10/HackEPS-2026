"use client";

import { useEffect, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, etiquetaAnimo } from "@/motor";
import { usePartida, vecinosDeZona } from "@/estado/partida";
import { COLOR_CONSELL, colorCalidad, nombreCorto, nombreZona } from "@/lib/consells";
import { Barra, Chip, Delta, Esqueleto, Sparkline, Tarjeta, Vacio } from "./ui";

const NEC: Record<string, { nombre: string; icono: string }> = {
  descanso: { nombre: "Descanso", icono: "😴" },
  seguridad: { nombre: "Seguridad", icono: "🛡️" },
  social: { nombre: "Vida social", icono: "💬" },
  movilidad: { nombre: "Moverse", icono: "🚶" },
  entorno: { nombre: "Entorno", icono: "🌳" },
  pertenencia: { nombre: "Pertenencia", icono: "🏠" },
};
const FRANJA: Record<string, string> = { manana: "🌅 Mañana", tarde: "🌇 Tarde", noche: "🌙 Noche", madrugada: "🌌 Madrugada" };
const RELACION: Record<string, string> = { familia: "👪", amistad: "🫶", vecindad: "🏘️", trabajo: "💼", tension: "⚡" };

const caraAnimo = (a: number) => (a < 20 ? "😫" : a < 40 ? "😠" : a < 60 ? "😐" : a < 80 ? "🙂" : "😄");

type Orden = "animo" | "cambio" | "nombre";

export function ListaVecinos() {
  const { estado, zona, vecino, elegirVecino, pensamientos } = usePartida(useShallow((p) => ({
    estado: p.estado, zona: p.zona, vecino: p.vecino, elegirVecino: p.elegirVecino, pensamientos: p.pensamientos,
  })));
  const [busca, setBusca] = useState("");
  const [orden, setOrden] = useState<Orden>("animo");
  const [perfil, setPerfil] = useState("");

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return vecinosDeZona(zona)
      .filter((v) => !perfil || v.perfil === perfil)
      .filter((v) => !q || v.nombre.toLowerCase().includes(q) || (DATOS.perfiles.find((p) => p.id === v.perfil)?.nombre ?? "").toLowerCase().includes(q))
      .sort((a, b) => {
        if (orden === "nombre") return a.nombre.localeCompare(b.nombre);
        if (orden === "cambio") return estado.vecinos[a.id].ultimoCambio - estado.vecinos[b.id].ultimoCambio;
        return estado.vecinos[a.id].animo - estado.vecinos[b.id].animo;
      });
  }, [zona, busca, orden, perfil, estado]);

  const perfilesZona = useMemo(() => [...new Set(vecinosDeZona(zona).map((v) => v.perfil))], [zona]);

  return (
    <Tarjeta titulo={`Vecinos · ${zona ? nombreCorto(zona) : "toda Lleida"}`} icono="👥" acciones={<span className="text-xs text-suave">{lista.length} de {vecinosDeZona(zona).length}</span>}>
      <div className="flex flex-wrap gap-2 mb-2">
        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar por nombre o perfil…" aria-label="Buscar vecino"
          className="flex-1 min-w-40 border border-borde rounded-lg px-3 py-1.5 text-sm bg-papel" />
        <select value={perfil} onChange={(e) => setPerfil(e.target.value)} aria-label="Filtrar por perfil" className="border border-borde rounded-lg px-2 py-1.5 text-sm bg-papel max-w-44">
          <option value="">Todos los perfiles</option>
          {perfilesZona.map((p) => <option key={p} value={p}>{DATOS.perfiles.find((x) => x.id === p)?.nombre}</option>)}
        </select>
        <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)} aria-label="Ordenar" className="border border-borde rounded-lg px-2 py-1.5 text-sm bg-papel">
          <option value="animo">Peor ánimo primero</option>
          <option value="cambio">Más bajada primero</option>
          <option value="nombre">Nombre</option>
        </select>
      </div>
      {lista.length === 0 ? <Vacio icono="🔍">Nadie coincide con la búsqueda.</Vacio> : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[420px] overflow-auto pr-1">
          {lista.map((v) => {
            const ve = estado.vecinos[v.id];
            const sel = vecino === v.id;
            return (
              <li key={v.id}>
                <button onClick={() => elegirVecino(sel ? null : v.id)} aria-pressed={sel}
                  className={`w-full text-left rounded-xl px-2.5 py-2 border flex items-center gap-2.5 transition ${sel ? "border-tinta bg-[var(--hundido)]" : "border-borde hover:bg-[var(--hundido)]"}`}>
                  <span className="relative shrink-0 grid place-items-center size-10 rounded-full text-white font-bold" style={{ background: COLOR_CONSELL[v.zona_casa] }}>
                    {v.nombre[0]}
                    <span className="absolute -bottom-1 -right-1 text-base leading-none">{pensamientos[v.id]?.emoji ?? caraAnimo(ve.animo)}</span>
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
        </ul>
      )}
    </Tarjeta>
  );
}

/** Ficha del vecino: columna en escritorio, hoja deslizante en móvil. */
export function FichaVecino() {
  const { estado, vecino, pensamientos, conversaciones, preguntar, cargando, elegirVecino, historia, elegirZona } = usePartida(useShallow((p) => ({
    estado: p.estado, vecino: p.vecino, pensamientos: p.pensamientos, conversaciones: p.conversaciones, preguntar: p.preguntar,
    cargando: p.cargando, elegirVecino: p.elegirVecino, historia: p.historia, elegirZona: p.elegirZona,
  })));
  const [texto, setTexto] = useState("");
  const v = DATOS.vecinos.find((x) => x.id === vecino);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && elegirVecino(null);
    window.addEventListener("keydown", cerrar);
    return () => window.removeEventListener("keydown", cerrar);
  }, [elegirVecino]);

  if (!v) return null;
  const ve = estado.vecinos[v.id];
  const perfil = DATOS.perfiles.find((p) => p.id === v.perfil);
  const conv = conversaciones[v.id] ?? [];
  const serie = historia.map((h) => h.animo[v.id] ?? ve.animo);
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
                <span className="absolute -bottom-1.5 -right-1.5 text-2xl leading-none">{pensamientos[v.id]?.emoji ?? caraAnimo(ve.animo)}</span>
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-lg leading-tight">{v.nombre}, {v.edad}</h2>
                <p className="text-xs text-suave">{perfil?.nombre} · {v.pronombres}</p>
                <button onClick={() => elegirZona(v.zona_casa)} className="text-xs underline decoration-dotted" style={{ color: COLOR_CONSELL[v.zona_casa] }}>🏠 {nombreZona(v.zona_casa)}</button>
              </div>
              <button onClick={() => elegirVecino(null)} className="boton boton-secundario px-2.5 py-1" aria-label="Cerrar ficha">✕</button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[var(--hundido)] p-3">
              <div>
                <div className="text-xs text-suave">Estado de ánimo</div>
                <div className="font-semibold first-letter:uppercase">{etiquetaAnimo(ve.animo)} · <span style={{ color: colorCalidad(ve.animo) }}>{ve.animo}</span> <Delta valor={ve.ultimoCambio} /></div>
              </div>
              <Sparkline datos={serie} color={colorCalidad(ve.animo)} />
            </div>

            {pensamientos[v.id] ? <p className="text-[15px] italic border-l-4 pl-3" style={{ borderColor: COLOR_CONSELL[v.zona_casa] }}>«{pensamientos[v.id].texto}»</p>
              : <p className="text-xs text-suave">Pasa una semana para leer lo que piensa.</p>}

            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              {Object.entries(ve.necesidades).map(([k, n]) => (
                <div key={k}>
                  <div className="flex justify-between text-xs"><span>{NEC[k]?.icono} {NEC[k]?.nombre ?? k}</span><span className="tabular-nums">{Math.round(n)}</span></div>
                  <Barra valor={n} color={colorCalidad(n)} etiqueta={NEC[k]?.nombre} />
                </div>
              ))}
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
                {v.rutina.map((r) => <li key={r.franja}>{FRANJA[r.franja] ?? r.franja}: {r.actividad} · <span style={{ color: COLOR_CONSELL[r.zona] }}>{r.lugar}</span></li>)}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1">
                {v.relaciones.map((r) => {
                  const otro = DATOS.vecinos.find((x) => x.id === r.con);
                  return <button key={r.con} onClick={() => elegirVecino(r.con)}><Chip tono={r.tipo === "tension" ? "mal" : "neutro"}>{RELACION[r.tipo] ?? "•"} {otro?.nombre.split(" ")[0]}</Chip></button>;
                })}
              </div>
              <p className="mt-2 text-xs text-suave">Habla así: {v.voz}</p>
            </details>

            <div className="border-t border-borde pt-3">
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
            </div>
          </div>
        </Tarjeta>
      </div>
    </>
  );
}
