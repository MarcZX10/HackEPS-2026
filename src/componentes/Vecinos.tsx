"use client";

import { useState } from "react";
import { DATOS, etiquetaAnimo } from "@/motor";
import { usePartida } from "@/estado/partida";

const NEC: Record<string, string> = {
  descanso: "Descanso", seguridad: "Seguridad", social: "Vida social",
  movilidad: "Moverse", entorno: "Entorno", pertenencia: "Pertenencia",
};

function Barra({ valor, etiqueta }: { valor: number; etiqueta: string }) {
  const v = Math.round(valor);
  return (
    <div className="text-xs">
      <div className="flex justify-between"><span>{etiqueta}</span><span>{v}</span></div>
      <div className="h-2 rounded bg-borde" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={etiqueta}>
        <div className="h-2 rounded" style={{ width: `${v}%`, background: v < 35 ? "var(--acento)" : v < 60 ? "var(--ambar)" : "var(--verde)" }} />
      </div>
    </div>
  );
}

export function ListaVecinos() {
  const { estado, zona, vecino, elegirVecino, pensamientos } = usePartida();
  const lista = DATOS.vecinos.filter((v) => !zona || v.zona_casa === zona || v.rutina.some((r) => r.zona === zona));
  return (
    <section className="tarjeta p-3" aria-label="Vecinos">
      <h2 className="font-semibold mb-2">Vecinos {zona ? `de ${DATOS.zonas.find((z) => z.id === zona)?.nombre}` : "de Lleida"} ({lista.length})</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-72 overflow-auto">
        {lista.map((v) => {
          const ve = estado.vecinos[v.id];
          const cambio = Math.round(ve.ultimoCambio);
          return (
            <li key={v.id}>
              <button onClick={() => elegirVecino(v.id)} aria-pressed={vecino === v.id}
                className={`w-full text-left rounded px-2 py-1 text-sm border ${vecino === v.id ? "border-acento" : "border-transparent hover:border-borde"}`}>
                <span className="mr-1">{pensamientos[v.id]?.emoji ?? "🙂"}</span>
                <strong>{v.nombre}</strong> <span className="text-suave">· {ve.animo}</span>
                {cambio !== 0 && <span className={cambio > 0 ? "text-verde" : "text-acento"}> {cambio > 0 ? "▲" : "▼"}{Math.abs(cambio)}</span>}
                <div className="text-xs text-suave truncate">{DATOS.perfiles.find((p) => p.id === v.perfil)?.nombre}</div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FichaVecino() {
  const { estado, vecino, pensamientos, conversacion, preguntar, cargando, elegirVecino } = usePartida();
  const [texto, setTexto] = useState("");
  const v = DATOS.vecinos.find((x) => x.id === vecino);
  if (!v) return <section className="tarjeta p-3 text-sm text-suave">Elige a un vecino para ver su ficha.</section>;
  const ve = estado.vecinos[v.id];
  const zona = DATOS.zonas.find((z) => z.id === v.zona_casa);
  return (
    <section className="tarjeta p-3 space-y-2" aria-label={`Ficha de ${v.nombre}`}>
      <div className="flex justify-between items-start">
        <div>
          <h2 className="font-semibold">{pensamientos[v.id]?.emoji ?? "🙂"} {v.nombre}, {v.edad}</h2>
          <p className="text-xs text-suave">{DATOS.perfiles.find((p) => p.id === v.perfil)?.nombre} · vive en {zona?.nombre}</p>
        </div>
        <button onClick={() => elegirVecino(null)} className="text-suave text-sm" aria-label="Cerrar ficha">✕</button>
      </div>
      <p className="text-sm"><strong>{etiquetaAnimo(ve.animo)}</strong> · ánimo {ve.animo}</p>
      {pensamientos[v.id] && <p className="text-sm italic">«{pensamientos[v.id].texto}»</p>}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
        {Object.entries(ve.necesidades).map(([k, n]) => <Barra key={k} valor={n} etiqueta={NEC[k] ?? k} />)}
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer">Personalidad, rutina y relaciones</summary>
        <p className="mt-1">{v.historia}</p>
        <ul className="mt-1">{DATOS.rasgos.map((r) => <li key={r.id}>{r.nombre}: {v.rasgos[r.id]}</li>)}</ul>
        <ul className="mt-1">{v.rutina.map((r) => <li key={r.franja}>{r.franja}: {r.actividad} ({r.lugar})</li>)}</ul>
        <ul className="mt-1">{v.relaciones.map((r) => <li key={r.con}>{r.tipo} con {DATOS.vecinos.find((x) => x.id === r.con)?.nombre}</li>)}</ul>
      </details>
      <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (texto.trim()) { preguntar(texto.trim()); setTexto(""); } }}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={`Pregunta a ${v.nombre.split(" ")[0]}…`} className="flex-1 border border-borde rounded px-2 py-1 text-sm bg-papel" aria-label="Pregunta" />
        <button className="rounded bg-tinta text-white px-3 text-sm" disabled={cargando === "conversacion"}>Hablar</button>
      </form>
      <ul className="space-y-1 text-sm">
        {conversacion.map((c, i) => <li key={i}><span className="text-suave">Tú: {c.pregunta}</span><br />«{c.respuesta}»</li>)}
      </ul>
    </section>
  );
}
