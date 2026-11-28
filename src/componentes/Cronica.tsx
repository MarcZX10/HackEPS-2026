"use client";

import { DATOS } from "@/motor";
import { usePartida } from "@/estado/partida";

export function Cronica() {
  const { cronica, cargando, estado } = usePartida();
  return (
    <section className="tarjeta p-3" aria-label="La Veu del Barri" aria-live="polite">
      <h2 className="font-serif font-bold text-lg border-b border-borde mb-2">La Veu del Barri</h2>
      {cargando === "cronica" && <p className="text-sm text-suave">Imprimiendo…</p>}
      {cronica ? (
        <article className="space-y-1 text-sm">
          <h3 className="font-semibold">{cronica.titular}</h3>
          <p>{cronica.entradilla}</p>
          {cronica.voces.map((v) => <p key={v.id} className="italic">«{v.cita}» — {DATOS.vecinos.find((x) => x.id === v.id)?.nombre ?? v.id}</p>)}
          <p className="text-suave">{cronica.pista}</p>
        </article>
      ) : (
        <p className="text-sm text-suave">La primera edición sale al acabar la semana.</p>
      )}
      {estado.registro.length > 0 && (
        <details className="text-xs mt-2"><summary className="cursor-pointer">Registro del motor</summary>
          <ul className="list-disc pl-4">{estado.registro.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </details>
      )}
    </section>
  );
}

export function Trazas() {
  const trazas = usePartida((p) => p.trazas);
  return (
    <section className="tarjeta p-3" aria-label="Uso de la IA">
      <h2 className="font-semibold mb-1">Uso de la IA (trazabilidad)</h2>
      <p className="text-xs text-suave mb-1">La IA da voz; los números los calcula el motor.</p>
      <ul className="text-xs space-y-0.5 max-h-40 overflow-auto font-mono">
        {trazas.length === 0 && <li className="text-suave">Aún no hay llamadas.</li>}
        {trazas.map((t, i) => (
          <li key={i}>
            {t.tarea} · {t.modelo} · {t.ms} ms
            {t.tokens_entrada !== undefined && ` · ${t.tokens_entrada}→${t.tokens_salida} tok (caché ${t.cache_leida})`}
            {t.sin_conexion && ` · sin conexión${t.error ? ` (${t.error})` : ""}`}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function InformeFinal() {
  const { informe, estado, pedirInforme, cargando } = usePartida();
  if (!informe) {
    return (
      <button onClick={() => pedirInforme()} disabled={cargando === "informe"} className="text-sm underline text-suave">
        {cargando === "informe" ? "Escribiendo informe…" : `Pedir informe de la partida (semana ${estado.turno + 1})`}
      </button>
    );
  }
  return (
    <section className="tarjeta p-4 space-y-2 border-acento" aria-label="Informe final">
      <h2 className="text-lg font-semibold">{informe.titulo}</h2>
      <p className="text-sm">{informe.retrato}</p>
      <div className="grid sm:grid-cols-2 gap-2 text-sm">
        <div><h3 className="font-semibold text-verde">Han ganado</h3><ul>{informe.ganadores.map((g) => <li key={g.perfil}><strong>{g.perfil}</strong>: {g.por_que}</li>)}</ul></div>
        <div><h3 className="font-semibold text-acento">Han perdido</h3><ul>{informe.perdedores.map((g) => <li key={g.perfil}><strong>{g.perfil}</strong>: {g.por_que}</li>)}</ul></div>
      </div>
      <p className="text-sm"><strong>Desplazado, no resuelto:</strong> {informe.desplazados}</p>
      <p className="text-sm italic">{informe.pregunta_final}</p>
    </section>
  );
}
