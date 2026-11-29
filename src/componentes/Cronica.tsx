"use client";

import { useShallow } from "zustand/react/shallow";
import { partidaTerminada } from "@/motor";
import { usePartida } from "@/estado/partida";
import { Chip, Esqueleto, OrigenTexto, Sparkline, Tarjeta, Vacio } from "./ui";
import { animoMedioPorSemana, totalesTrazas, ultimaTraza } from "./ayudas";
import { Bot, ClipboardList, Newspaper, RotateCcw, Sparkles } from "lucide-react";
import { porId, useDatos } from "@/i18n/datos";
import { useIdioma } from "@/i18n/estado";
import { bcp47, type Idioma } from "@/i18n/idioma";
import { numero } from "@/i18n/formato";
import { useT } from "@/i18n/textos";
import { cronica as textosCronica } from "@/i18n/textos/cronica";

/** Tokens en forma compacta y con el separador decimal del idioma: 812, 1,2 k (es), 1.2k (en). */
function tokens(n: number, idioma: Idioma): string {
  const redondo = Math.round(n || 0);
  if (redondo < 1000) return numero(redondo, idioma);
  return `${new Intl.NumberFormat(bcp47(idioma), { maximumFractionDigits: 1 }).format(redondo / 1000)} k`;
}

export function Cronica() {
  // Solo se suscribe a lo que pinta: la semana (no el estado entero), la crónica, si está escribiéndose, las llamadas y la función.
  const turno = usePartida((p) => p.estado.turno);
  const cronica = usePartida((p) => p.cronica);
  const cargando = usePartida((p) => p.cargando);
  const trazas = usePartida((p) => p.trazas);
  const elegirVecino = usePartida((p) => p.elegirVecino);
  const t = useT(textosCronica);
  const d = useDatos();
  const [abre, cierra] = t.comillas;
  return (
    <Tarjeta titulo={<span lang="ca" className="font-serif text-lg">La Veu del Barri</span>} icono={Newspaper}
      acciones={<span className="text-xs text-suave">{t.edicion(turno + 1)}</span>}>
      {/* Sin aria-live aquí: la crónica se anuncia una vez, con la región de avisos de la página. */}
      <div>
        {cargando === "cronica" ? <Esqueleto lineas={4} /> : cronica ? (
          <article className="space-y-2">
            <h3 className="font-serif font-bold text-xl leading-snug">{cronica.titular}</h3>
            <p className="text-sm leading-relaxed">{cronica.entradilla}</p>
            {cronica.voces.map((v) => {
              const vec = porId(d.vecinos, v.id);
              return (
                <blockquote key={v.id} className="text-sm italic border-l-4 border-borde pl-3">
                  {abre}{v.cita}{cierra} —<button className="not-italic underline decoration-dotted" onClick={() => elegirVecino(v.id)}>{vec?.nombre ?? v.id}</button>
                </blockquote>
              );
            })}
            <p className="flex items-start gap-1 text-xs text-suave"><Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />{cronica.pista}</p>
            <div><OrigenTexto sinConexion={ultimaTraza(trazas, "cronica")?.sin_conexion} /></div>
          </article>
        ) : <Vacio icono={Newspaper}>{t.primeraEdicion}</Vacio>}
      </div>
    </Tarjeta>
  );
}

export function Trazas() {
  const trazas = usePartida((p) => p.trazas);
  const t = useT(textosCronica);
  const idioma = useIdioma((s) => s.idioma);
  const conIA = trazas.filter((x) => !x.sin_conexion).length;
  const total = totalesTrazas(trazas);
  const nombreTarea = (k: string) => (t.tareas as Record<string, string>)[k] ?? k;
  return (
    <Tarjeta titulo={t.usoIA} icono={Bot} acciones={<Chip tono={conIA ? "bien" : "neutro"}>{conIA ? t.llamadas(conIA) : t.sinConexion}</Chip>}>
      {trazas.length === 0 ? <p className="text-xs text-suave">{t.sinLlamadas}</p> : (
        <>
          <ul className="text-xs space-y-1 max-h-48 overflow-auto font-mono">
            {trazas.map((x, i) => (
              <li key={i} className="flex flex-wrap gap-x-2 border-b border-borde/60 pb-1" title={x.error || undefined}>
                <strong>{nombreTarea(x.tarea)}</strong>
                <span className="text-suave">{x.modelo}</span>
                <span>{x.ms} ms</span>
                {x.tokens_entrada !== undefined && (
                  <span className="text-suave" title={t.tokensAyuda}>
                    {t.entrada} {tokens(x.tokens_entrada, idioma)} · {t.salida} {tokens(x.tokens_salida ?? 0, idioma)} · {t.cache} {tokens(x.cache_leida ?? 0, idioma)}
                  </span>
                )}
                {x.sin_conexion && conIA > 0 && <span className="text-mal-texto">{t.sinConexion}</span>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs font-mono">
            <span className="text-suave">{t.total(total.llamadas)}</span>
            {t.entrada} {tokens(total.entrada, idioma)} · {t.salida} {tokens(total.salida, idioma)} · {t.cache} {tokens(total.cache, idioma)}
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
  const t = useT(textosCronica);
  const d = useDatos();
  const idioma = useIdioma((s) => s.idioma);
  const nombrePerfil = (k: string) => porId(d.perfiles, k)?.nombre ?? k;
  const jugarOtra = fin ? (
    <button onClick={() => nueva()} className="boton boton-primario inline-flex items-center justify-center gap-2">
      <RotateCcw aria-hidden className="size-4" />{t.jugarOtra}
    </button>
  ) : null;

  if (!informe) {
    return (
      <div data-demo="informe"><Tarjeta titulo={t.informe} icono={ClipboardList}>
        <p className="text-sm text-suave mb-3">{fin ? t.partidaAcabada : t.puedesPedir} {t.informeCuenta}</p>
        <div className="flex flex-col gap-2">
          <button onClick={() => pedirInforme()} disabled={cargando === "informe"} className="boton boton-secundario w-full">
            {cargando === "informe" ? t.escribiendoInforme : t.pedirInforme(turno + 1)}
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
      <span>{t.animoMedio} <strong className="tabular-nums">{numero(Math.round(inicio), idioma)}</strong> {t.enSemana(primera.semana)} {t.y} <strong className="tabular-nums">{numero(Math.round(final), idioma)}</strong> {t.enSemana(ultima.semana)}.</span>
      <Sparkline datos={serie} color={final >= inicio ? "var(--bien)" : "var(--mal)"} ancho={120} alto={32} />
    </div>
  ) : null;

  return (
    <div data-demo="informe">
    <Tarjeta titulo={informe.titulo} icono={ClipboardList} color="var(--acento)" className="entrar">
      <div className="space-y-3">
        <p className="text-sm leading-relaxed">{informe.retrato}</p>
        <div className="grid sm:grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-bien-suave p-3"><h3 className="font-semibold text-bien-texto mb-1">{t.hanGanado}</h3><ul className="space-y-1">{informe.ganadores.map((g) => <li key={g.perfil}><strong>{nombrePerfil(g.perfil)}</strong>: {g.por_que}</li>)}</ul></div>
          <div className="rounded-xl bg-mal-suave p-3"><h3 className="font-semibold text-mal-texto mb-1">{t.hanPerdido}</h3><ul className="space-y-1">{informe.perdedores.map((g) => <li key={g.perfil}><strong>{nombrePerfil(g.perfil)}</strong>: {g.por_que}</li>)}</ul></div>
        </div>
        <p className="text-sm"><strong>{t.desplazado}</strong> {informe.desplazados}</p>
        {evolucion}
        <p className="text-base italic font-serif">{informe.pregunta_final}</p>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => pedirInforme()} disabled={cargando === "informe"} className="boton boton-secundario text-xs">{t.actualizarInforme}</button>
          <OrigenTexto sinConexion={ultimaTraza(trazas, "informe")?.sin_conexion} />
          {jugarOtra}
        </div>
      </div>
    </Tarjeta>
    </div>
  );
}
