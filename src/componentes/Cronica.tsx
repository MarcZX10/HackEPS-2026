"use client";

import { useShallow } from "zustand/react/shallow";
import { DATOS, partidaTerminada } from "@/motor";
import { usePartida } from "@/estado/partida";
import { Chip, Esqueleto, Tarjeta, Vacio } from "./ui";

export function Cronica() {
  const { cronica, cargando, estado, elegirVecino } = usePartida(useShallow((p) => ({
    cronica: p.cronica, cargando: p.cargando, estado: p.estado, elegirVecino: p.elegirVecino,
  })));
  return (
    <Tarjeta titulo={<span className="font-serif text-lg">La Veu del Barri</span>} icono="📰"
      acciones={<span className="text-xs text-suave">Edición semana {estado.turno + 1}</span>}>
      <div aria-live="polite">
        {cargando === "cronica" ? <Esqueleto lineas={4} /> : cronica ? (
          <article className="space-y-2">
            <h3 className="font-serif font-bold text-xl leading-snug">{cronica.titular}</h3>
            <p className="text-sm leading-relaxed">{cronica.entradilla}</p>
            {cronica.voces.map((v) => {
              const vec = DATOS.vecinos.find((x) => x.id === v.id);
              return (
                <blockquote key={v.id} className="text-sm italic border-l-4 border-borde pl-3">
                  «{v.cita}» — <button className="not-italic underline decoration-dotted" onClick={() => elegirVecino(v.id)}>{vec?.nombre ?? v.id}</button>
                </blockquote>
              );
            })}
            <p className="text-xs text-suave">🔮 {cronica.pista}</p>
          </article>
        ) : <Vacio icono="🗞️">La primera edición sale al acabar la semana.</Vacio>}
        {estado.registro.length > 0 && (
          <details className="text-xs mt-3">
            <summary className="cursor-pointer text-suave">Lo que ha calculado el motor esta semana ({estado.registro.length})</summary>
            <ul className="mt-1 space-y-0.5 list-disc pl-4">{estado.registro.map((r, i) => <li key={i}>{r}</li>)}</ul>
          </details>
        )}
      </div>
    </Tarjeta>
  );
}

export function Trazas() {
  const trazas = usePartida((p) => p.trazas);
  const conIA = trazas.filter((t) => !t.sin_conexion).length;
  return (
    <Tarjeta titulo="Uso de la IA" icono="🤖" acciones={<Chip tono={conIA ? "bien" : "neutro"}>{conIA ? `${conIA} con Claude` : "sin conexión"}</Chip>}>
      <p className="text-xs text-suave mb-2">La IA da voz; los números los calcula el motor. Cada llamada queda aquí.</p>
      {trazas.length === 0 ? <p className="text-xs text-suave">Aún no hay llamadas.</p> : (
        <ul className="text-xs space-y-1 max-h-48 overflow-auto font-mono">
          {trazas.map((t, i) => (
            <li key={i} className="flex flex-wrap gap-x-2 border-b border-borde/60 pb-1">
              <strong>{t.tarea}</strong>
              <span className="text-suave">{t.modelo}</span>
              <span>{t.ms} ms</span>
              {t.tokens_entrada !== undefined && <span>{t.tokens_entrada}→{t.tokens_salida} tok · caché {t.cache_leida}</span>}
              {t.sin_conexion && <span className="text-[var(--mal-texto)]">sin conexión{t.error ? ` (${t.error})` : ""}</span>}
            </li>
          ))}
        </ul>
      )}
    </Tarjeta>
  );
}

export function InformeFinal() {
  // Solo la semana y si la partida ha acabado: no se re-renderiza con cada cambio del estado.
  const { informe, turno, fin, pedirInforme, cargando } = usePartida(useShallow((p) => ({
    informe: p.informe, turno: p.estado.turno, fin: partidaTerminada(p.estado), pedirInforme: p.pedirInforme, cargando: p.cargando,
  })));
  if (!informe) {
    return (
      <div data-demo="informe"><Tarjeta titulo="Informe de la partida" icono="📋">
        <p className="text-sm text-suave mb-3">{fin ? "La partida ha terminado." : "Puedes pedir un balance en cualquier momento."} La IA escribe quién ha ganado y quién ha perdido con tus decisiones.</p>
        <button onClick={() => pedirInforme()} disabled={cargando === "informe"} className="boton boton-secundario w-full">
          {cargando === "informe" ? "Escribiendo informe…" : `Pedir informe (semana ${turno + 1})`}
        </button>
      </Tarjeta></div>
    );
  }
  return (
    <div data-demo="informe">
    <Tarjeta titulo={informe.titulo} icono="📋" color="var(--acento)" className="entrar">
      <div className="space-y-3">
        <p className="text-sm leading-relaxed">{informe.retrato}</p>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-[var(--bien-suave)] p-3"><h3 className="font-semibold text-[var(--bien-texto)] mb-1">Han ganado</h3><ul className="space-y-1">{informe.ganadores.map((g) => <li key={g.perfil}><strong>{g.perfil}</strong>: {g.por_que}</li>)}</ul></div>
          <div className="rounded-xl bg-[var(--mal-suave)] p-3"><h3 className="font-semibold text-[var(--mal-texto)] mb-1">Han perdido</h3><ul className="space-y-1">{informe.perdedores.map((g) => <li key={g.perfil}><strong>{g.perfil}</strong>: {g.por_que}</li>)}</ul></div>
        </div>
        <p className="text-sm"><strong>Desplazado, no resuelto:</strong> {informe.desplazados}</p>
        <p className="text-base italic font-serif">{informe.pregunta_final}</p>
        <button onClick={() => pedirInforme()} disabled={cargando === "informe"} className="boton boton-secundario text-xs">Actualizar informe</button>
      </div>
    </Tarjeta>
    </div>
  );
}
