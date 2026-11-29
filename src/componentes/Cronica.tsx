"use client";

import { useShallow } from "zustand/react/shallow";
import { DATOS, partidaTerminada } from "@/motor";
import { usePartida } from "@/estado/partida";
import { Chip, Esqueleto, OrigenTexto, Sparkline, Tarjeta, Vacio } from "./ui";
import { animoMedioPorSemana, formatoTokens, totalesTrazas, ultimaTraza } from "./ayudas";
import { Bot, ClipboardList, Newspaper, RotateCcw, Sparkles } from "lucide-react";

const nombrePerfil = (k: string) => DATOS.perfiles.find((p) => p.id === k)?.nombre ?? k;

export function Cronica() {
  // Solo se suscribe a lo que pinta: la semana (no el estado entero), la crónica, si está escribiéndose, las llamadas y la función.
  const turno = usePartida((p) => p.estado.turno);
  const cronica = usePartida((p) => p.cronica);
  const cargando = usePartida((p) => p.cargando);
  const trazas = usePartida((p) => p.trazas);
  const elegirVecino = usePartida((p) => p.elegirVecino);
  return (
    <Tarjeta titulo={<span lang="ca" className="font-serif text-lg">La Veu del Barri</span>} icono={Newspaper}
      acciones={<span className="text-xs text-suave">Edición semana {turno + 1}</span>}>
      {/* Sin aria-live aquí: la crónica se anuncia una vez, con la región de avisos de la página. */}
      <div>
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
            <p className="flex items-start gap-1 text-xs text-suave"><Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />{cronica.pista}</p>
            <div><OrigenTexto sinConexion={ultimaTraza(trazas, "cronica")?.sin_conexion} /></div>
          </article>
        ) : <Vacio icono={Newspaper}>La primera edición sale al acabar la semana.</Vacio>}
      </div>
    </Tarjeta>
  );
}

export function Trazas() {
  const trazas = usePartida((p) => p.trazas);
  const conIA = trazas.filter((t) => !t.sin_conexion).length;
  const total = totalesTrazas(trazas);
  return (
    <Tarjeta titulo="Uso de la IA" icono={Bot} acciones={<Chip tono={conIA ? "bien" : "neutro"}>{conIA ? `${conIA} ${conIA === 1 ? "llamada" : "llamadas"} a Claude` : "sin conexión"}</Chip>}>
      {trazas.length === 0 ? <p className="text-xs text-suave">Aún no hay llamadas.</p> : (
        <>
          <ul className="text-xs space-y-1 max-h-48 overflow-auto font-mono">
            {trazas.map((t, i) => (
              <li key={i} className="flex flex-wrap gap-x-2 border-b border-borde/60 pb-1" title={t.error || undefined}>
                <strong>{t.tarea}</strong>
                <span className="text-suave">{t.modelo}</span>
                <span>{t.ms} ms</span>
                {t.tokens_entrada !== undefined && (
                  <span className="text-suave" title="Tokens de entrada, de salida y leídos de la caché">
                    entrada {formatoTokens(t.tokens_entrada)} · salida {formatoTokens(t.tokens_salida ?? 0)} · caché {formatoTokens(t.cache_leida ?? 0)}
                  </span>
                )}
                {t.sin_conexion && conIA > 0 && <span className="text-mal-texto">sin conexión</span>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs font-mono">
            <span className="text-suave">Total ({total.llamadas} llamadas): </span>
            entrada {formatoTokens(total.entrada)} · salida {formatoTokens(total.salida)} · caché {formatoTokens(total.cache)}
          </p>
        </>
      )}
    </Tarjeta>
  );
}

export function InformeFinal() {
  // Solo la semana, el historial y si la partida ha acabado: no se re-renderiza con cada cambio del estado.
  const { informe, turno, fin, pedirInforme, cargando, historia, trazas, nueva } = usePartida(useShallow((p) => ({
    informe: p.informe, turno: p.estado.turno, fin: partidaTerminada(p.estado), pedirInforme: p.pedirInforme, cargando: p.cargando,
    historia: p.historia, trazas: p.trazas, nueva: p.nueva,
  })));
  const jugarOtra = fin ? (
    <button onClick={() => nueva()} className="boton boton-primario inline-flex items-center justify-center gap-2">
      <RotateCcw aria-hidden className="size-4" />Jugar otra vez
    </button>
  ) : null;

  if (!informe) {
    return (
      <div data-demo="informe"><Tarjeta titulo="Informe de la partida" icono={ClipboardList}>
        <p className="text-sm text-suave mb-3">{fin ? "La partida ha terminado." : "Puedes pedir un balance en cualquier momento."} El informe cuenta quién ha ganado y quién ha perdido con tus decisiones.</p>
        <div className="flex flex-col gap-2">
          <button onClick={() => pedirInforme()} disabled={cargando === "informe"} className="boton boton-secundario w-full">
            {cargando === "informe" ? "Escribiendo informe…" : `Pedir informe (semana ${turno + 1})`}
          </button>
          {jugarOtra}
        </div>
      </Tarjeta></div>
    );
  }

  // Evolución del ánimo medio de los protagonistas: de la primera semana a la última del historial.
  const serie = animoMedioPorSemana(historia);
  const primera = historia[0];
  const ultima = historia.at(-1);
  const inicio = serie[0];
  const final = serie.at(-1) ?? 0;
  const evolucion = serie.length >= 2 && primera && ultima ? (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span>Ánimo medio de los vecinos: <strong className="tabular-nums">{Math.round(inicio)}</strong> en la semana {primera.semana} y <strong className="tabular-nums">{Math.round(final)}</strong> en la semana {ultima.semana}.</span>
      <Sparkline datos={serie} color={final >= inicio ? "var(--bien)" : "var(--mal)"} ancho={120} alto={32} />
    </div>
  ) : null;

  return (
    <div data-demo="informe">
    <Tarjeta titulo={informe.titulo} icono={ClipboardList} color="var(--acento)" className="entrar">
      <div className="space-y-3">
        <p className="text-sm leading-relaxed">{informe.retrato}</p>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-bien-suave p-3"><h3 className="font-semibold text-bien-texto mb-1">Han ganado</h3><ul className="space-y-1">{informe.ganadores.map((g) => <li key={g.perfil}><strong>{nombrePerfil(g.perfil)}</strong>: {g.por_que}</li>)}</ul></div>
          <div className="rounded-xl bg-mal-suave p-3"><h3 className="font-semibold text-mal-texto mb-1">Han perdido</h3><ul className="space-y-1">{informe.perdedores.map((g) => <li key={g.perfil}><strong>{nombrePerfil(g.perfil)}</strong>: {g.por_que}</li>)}</ul></div>
        </div>
        <p className="text-sm"><strong>Desplazado, no resuelto:</strong> {informe.desplazados}</p>
        {evolucion}
        <p className="text-base italic font-serif">{informe.pregunta_final}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => pedirInforme()} disabled={cargando === "informe"} className="boton boton-secundario text-xs">Actualizar informe</button>
          <OrigenTexto sinConexion={ultimaTraza(trazas, "informe")?.sin_conexion} />
          {jugarOtra}
        </div>
      </div>
    </Tarjeta>
    </div>
  );
}
