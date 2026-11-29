"use client";
// Modo infantil: el barrio visto por niñas y niños (8-12 años). Una sola columna clara:
// quién soy, qué pasa, qué hago, cómo se sienten y cómo está mi barrio.
// Sin presupuesto ni políticas; los personajes (docs/datos/situaciones-infantiles.json) dan la voz.

import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  ArrowRight, RotateCcw, Bike, Brush, Camera, Car, Frown, GraduationCap, Handshake, Heart, House, Lightbulb, Loader2, Luggage, Meh,
  MessageCircle, Moon, Newspaper, Package, PartyPopper, PersonStanding, Shield, Shirt, Smile, Thermometer, Users, Wheat,
  type LucideIcon,
} from "lucide-react";
import { DATOS, buscarSituacion, indicadoresGlobales, opcionDisponible, partidaTerminada, TURNOS_POR_PARTIDA, type Datos, type Personaje } from "@/motor";
import { usePartida } from "@/estado/partida";
import type { Informe } from "@/ia/esquemas";
import { colorConsell } from "@/lib/consells";
import { MapaPrincipal } from "./MapaPrincipal";
import { Barra, Esqueleto, OrigenTexto, Tarjeta } from "./ui";
import { ICONOS_DATOS, CaraAnimo, Icono } from "./iconos";
import { ultimaTraza } from "./ayudas";
import { porId, useDatos } from "@/i18n/datos";
import { useT } from "@/i18n/textos";
import { infantil } from "@/i18n/textos/infantil";

type Textos = typeof infantil.es;
type ClaveTermometro = keyof Textos["termometro"];
type ClavePersonaje = keyof Textos["personajes"];

/** Termómetro del barrio: nombres sencillos (en los textos) para indicadores reales. */
const TERMOMETRO: { id: ClaveTermometro; icono: LucideIcon }[] = [
  { id: "actividad", icono: PartyPopper },
  { id: "seguridad_dia", icono: Shield },
  { id: "limpieza", icono: Brush },
  { id: "convivencia", icono: Handshake },
  { id: "inclusion", icono: Heart },
];

/** Icono de quien sale en una situación sin ser personaje (familias, bici…), por perfil. */
const ICONO_PERFIL: Record<string, LucideIcon> = {
  P4: Moon, P6: Users, P7: Bike, P8: Shirt, P9: Luggage, P12: Package, P13: GraduationCap, P14: Camera,
  P15: House, P16: Wheat, P17: Car,
};

const colorNino = (v: number) => (v < 30 ? "var(--mal)" : v < 50 ? "var(--regular)" : "var(--bien)");

/** Personajes de respaldo, si aún no hay datos infantiles (nombres y descripciones en los textos). */
const POR_DEFECTO: { id: string; icono: string; perfil: string; clave: ClavePersonaje }[] = [
  { id: "C1", icono: "PersonStanding", perfil: "P10", clave: "tu" },
  { id: "C2", icono: "Armchair", perfil: "P5", clave: "abuela" },
  { id: "C3", icono: "Moon", perfil: "P1", clave: "vecino" },
  { id: "C4", icono: "Backpack", perfil: "P2", clave: "mayores" },
  { id: "C5", icono: "Store", perfil: "P3", clave: "tendero" },
  { id: "C6", icono: "Dog", perfil: "P11", clave: "perro" },
];

function personajesPorDefecto(t: Textos): Personaje[] {
  return POR_DEFECTO.map((p) => ({ id: p.id, nombre: t.personajes[p.clave].nombre, icono: p.icono, perfil: p.perfil, descripcion: t.personajes[p.clave].descripcion }));
}

/** Icono de un personaje: el de los datos o, si no es personaje, el de su perfil. */
function iconoDePersonaje(p: Personaje): LucideIcon {
  return ICONOS_DATOS[p.icono] ?? ICONO_PERFIL[p.perfil] ?? PersonStanding;
}

/** Nombre corto de un consell (sin «i entorns» ni el tramo tras la coma), para los títulos. */
function nombreCorto(d: Datos, zona: string): string {
  const nombre = porId(d.zonas, zona)?.nombre ?? zona;
  return nombre.split(",")[0].replace(/-.*$/, "").trim();
}

export function VistaInfantil() {
  const { estado, decidir, avanzar, nueva, resultado, cronica, cargando, zona, informe, trazas } = usePartida(useShallow((p) => ({
    estado: p.estado, decidir: p.decidir, avanzar: p.avanzar, nueva: p.nueva, resultado: p.resultado, cronica: p.cronica, cargando: p.cargando, zona: p.zona,
    informe: p.informe, trazas: p.trazas,
  })));
  const t = useT(infantil);
  const d = useDatos();
  const sinDatosInfantiles = DATOS.personajes.length === 0;
  const personajes = sinDatosInfantiles ? personajesPorDefecto(t) : d.personajes;
  const yo = personajes.find((p) => p.perfil === "P10") ?? personajes[0];
  // Con los personajes de respaldo, «Tú» se presenta como tal; con los datos, «Soy Nil» (u otro nombre).
  const soyTu = sinDatosInfantiles && yo.id === "C1";
  const situacionId = estado.situacion?.id;
  const sit = useMemo(() => buscarSituacion(DATOS, situacionId), [situacionId]);
  const sitT = useMemo(() => (sit ? buscarSituacion(d, sit.id) ?? sit : undefined), [d, sit]);
  const valores = useMemo(() => (zona ? estado.zonas[zona] : indicadoresGlobales(estado)), [estado, zona]);
  const fin = partidaTerminada(estado);
  const escribiendo = cargando === "cronica";

  return (
    <div className="mx-auto max-w-3xl space-y-4 text-[17px]">
      {/* Quién soy */}
      <div className="tarjeta p-4 flex items-center gap-3">
        <Icono nombre={yo.icono} className="size-12 text-acento" strokeWidth={1.5} />
        <div>
          {soyTu ? (
            <>
              <h2 className="font-bold text-xl">{t.hola}</h2>
              <p className="text-suave">{t.vivesTu}</p>
            </>
          ) : (
            <>
              <h2 className="font-bold text-xl">{t.soy(yo.nombre)}</h2>
              <p className="text-suave">{t.vivoYo}</p>
            </>
          )}
        </div>
      </div>

      {/* Qué pasa / qué hago */}
      {sit && sitT && !fin ? (
        <Tarjeta color={colorConsell(estado.situacion!.zona)} className="entrar">
          <div className="pt-4 space-y-4">
            <p className="text-sm font-semibold inline-flex items-center gap-1.5 text-tinta">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: colorConsell(estado.situacion!.zona) }} />
              {porId(d.zonas, estado.situacion!.zona)?.nombre ?? estado.situacion!.zona}{sitT.lugar ? ` · ${sitT.lugar}` : ""}
            </p>
            <h2 className="text-2xl font-extrabold leading-tight">{sitT.pregunta ?? sitT.titulo}</h2>
            <p className="leading-relaxed">{sitT.descripcion}</p>
            <div data-demo="infantil-opciones" className={`grid gap-3 sm:grid-cols-2 ${sit.opciones.length === 3 ? "md:grid-cols-3" : ""}`}>
              {sit.opciones.map((o) => {
                const oT = sitT.opciones.find((x) => x.id === o.id) ?? o;
                const disp = opcionDisponible(estado, sit, o);
                return (
                  <button key={o.id} type="button" onClick={() => disp.ok && decidir(o.id)} disabled={!disp.ok}
                    className="rounded-2xl border-2 border-borde-control bg-papel p-4 text-left transition-[transform,box-shadow,border-color] duration-150 ease-out hover:border-acento hover:-translate-y-0.5 hover:shadow-tarjeta focus-visible:border-acento disabled:opacity-55 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:hover:border-borde-control">
                    <Icono nombre={o.icono} className="size-9 mb-2 text-acento" strokeWidth={1.5} />
                    <span className="block font-bold leading-snug">{oT.texto}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-sm rounded-xl bg-hundido p-3 flex items-start gap-2">
              <Lightbulb className="size-4 shrink-0 mt-0.5" aria-hidden /><span>{sitT.trade_off}</span>
            </p>
          </div>
        </Tarjeta>
      ) : resultado ? (
        <ComoSeSienten personajes={personajes} />
      ) : fin ? (
        <Tarjeta>
          <div className="pt-4 space-y-3">
            <h2 className="text-xl font-bold">{t.finTitulo}</h2>
            <p>{t.finPre} <span lang="ca">El Diari dels Petits</span>{t.finPost}</p>
            <BalanceInfantil informe={informe} cargando={cargando} />
            <button onClick={() => nueva(2026)} className="boton boton-primario inline-flex items-center gap-2">
              <RotateCcw className="size-4" aria-hidden />{t.volver}
            </button>
          </div>
        </Tarjeta>
      ) : (
        <Tarjeta><div className="pt-4"><p>{t.tranquilo}</p></div></Tarjeta>
      )}

      {!sit && !fin && (
        <button onClick={() => avanzar()} disabled={escribiendo} aria-busy={escribiendo || undefined}
          className="boton boton-primario inline-flex items-center justify-center gap-2 w-full py-4 text-lg rounded-2xl">
          {escribiendo ? <><Loader2 className="size-5 animate-spin" aria-hidden />{t.escribiendo}</> : <>{estado.turno + 1 >= TURNOS_POR_PARTIDA ? t.finAnio : t.siguiente} <ArrowRight className="size-5" aria-hidden /></>}
        </button>
      )}

      {/* Cómo está mi barrio */}
      <Tarjeta titulo={t.comoEsta(zona ? nombreCorto(d, zona) : "Lleida")} icono={Thermometer} color={colorConsell(zona)}>
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))]">
          {TERMOMETRO.map((m) => {
            const v = Math.round(valores[m.id]);
            const I = m.icono;
            const nombre = t.termometro[m.id];
            return (
              <div key={m.id} className="rounded-2xl bg-hundido p-3 text-center">
                <div className="flex justify-center"><CaraAnimo animo={v} className="size-8" /></div>
                <div className="font-bold leading-snug">
                  <I className="mr-1 inline size-4 -mt-0.5 align-middle" aria-hidden />{nombre}
                </div>
                <Barra valor={v} color={colorNino(v)} alto={10} etiqueta={nombre} />
              </div>
            );
          })}
        </div>
      </Tarjeta>

      <MapaPrincipal compacto />

      {/* El Diari dels Petits */}
      <Tarjeta titulo={<span className="font-serif" lang="ca">El Diari dels Petits</span>} icono={Newspaper}>
        <div aria-busy={escribiendo || undefined}>
          {escribiendo ? <Esqueleto lineas={3} /> : cronica ? (
            <article className="space-y-1">
              <h3 className="font-bold text-lg">{cronica.titular}</h3>
              <p>{cronica.entradilla}</p>
              <div><OrigenTexto sinConexion={ultimaTraza(trazas, "cronica")?.sin_conexion} /></div>
            </article>
          ) : <p className="text-suave">{t.periodico}</p>}
        </div>
      </Tarjeta>
    </div>
  );
}

/** Balance del año en palabras sencillas: quién ha ganado y quién ha perdido. Sin informe y sin pedirlo, no pinta nada. */
function BalanceInfantil({ informe, cargando }: { informe: Informe | null; cargando: string | null }) {
  const t = useT(infantil);
  const d = useDatos();
  if (!informe) return cargando === "informe" ? <Esqueleto lineas={4} /> : null;
  const nombre = (k: string) => porId(d.perfiles, k)?.nombre ?? k;
  return (
    <section aria-label={t.balance} className="space-y-3 rounded-2xl bg-hundido p-4">
      <h3 className="font-serif text-xl font-bold">{informe.titulo}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-[var(--bien-suave)] p-3">
          <h4 className="font-bold text-[var(--bien-texto)] mb-1">{t.hanGanado}</h4>
          <ul className="space-y-1 text-sm">
            {informe.ganadores.length ? informe.ganadores.map((g) => <li key={g.perfil}><strong>{nombre(g.perfil)}</strong>: {g.por_que}</li>) : <li>{t.nadieDestacado}</li>}
          </ul>
        </div>
        <div className="rounded-xl bg-[var(--mal-suave)] p-3">
          <h4 className="font-bold text-[var(--mal-texto)] mb-1">{t.hanPerdido}</h4>
          <ul className="space-y-1 text-sm">
            {informe.perdedores.length ? informe.perdedores.map((g) => <li key={g.perfil}><strong>{nombre(g.perfil)}</strong>: {g.por_que}</li>) : <li>{t.nadieDestacado}</li>}
          </ul>
        </div>
      </div>
    </section>
  );
}

function ComoSeSienten({ personajes }: { personajes: Personaje[] }) {
  const { resultado, reacciones } = usePartida(useShallow((p) => ({ resultado: p.resultado, reacciones: p.reacciones })));
  const t = useT(infantil);
  const d = useDatos();
  if (!resultado) return null;
  const sit = buscarSituacion(DATOS, resultado.situacionId);
  const op = sit?.opciones.find((o) => o.id === resultado.opcionId);
  const sitT = buscarSituacion(d, resultado.situacionId);
  const opT = sitT?.opciones.find((o) => o.id === resultado.opcionId);
  const efectoDe = (perfil: string) => op?.efectos[perfil] ?? 0;
  // Personajes fijos más quien sale en la situación aunque no sea personaje (familias, bici…).
  const extra: Personaje[] = (sit?.perfiles ?? [])
    .filter((pf) => !personajes.some((p) => p.perfil === pf))
    .map((pf) => ({ id: pf, nombre: porId(d.perfiles, pf)?.nombre ?? pf, icono: "", perfil: pf, descripcion: "" }));
  // Primero quien sale en la situación y a quien más afecta la decisión.
  const enSituacion = (p: Personaje) => (sit?.perfiles.includes(p.perfil) ? 1 : 0);
  const orden = [...personajes, ...extra].sort((a, b) => enSituacion(b) - enSituacion(a) || Math.abs(efectoDe(b.perfil)) - Math.abs(efectoDe(a.perfil)));
  const fraseDe = (p: Personaje) => {
    const propia = opT?.reacciones?.[p.perfil];
    if (propia) return propia;
    const vecino = d.vecinos.find((v) => v.perfil === p.perfil && reacciones.some((r) => r.id === v.id));
    return vecino ? reacciones.find((r) => r.id === vecino.id)?.frase : undefined;
  };

  return (
    <div data-demo="infantil-sienten">
    <Tarjeta titulo={t.sienten} icono={MessageCircle} color={colorConsell(resultado.zona)} className="entrar">
      <p className="mb-3">{t.elegiste} <strong>{opT?.texto ?? resultado.opcion}</strong></p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {orden.map((p, i) => {
          const dEfecto = efectoDe(p.perfil);
          const frase = fraseDe(p);
          const I = iconoDePersonaje(p);
          const Estado = dEfecto > 0 ? Smile : dEfecto < 0 ? Frown : Meh;
          const colorEstado = dEfecto > 0 ? "var(--bien)" : dEfecto < 0 ? "var(--mal)" : "var(--regular)";
          const etiquetaEstado = dEfecto > 0 ? t.estados.contento : dEfecto < 0 ? t.estados.triste : t.estados.igual;
          const sustituta = dEfecto === 0 ? t.sinCambio : dEfecto > 0 ? t.leGusta : t.noLeGusta;
          return (
            <li key={p.id} className="rounded-2xl border border-borde p-3 flex gap-3 items-start" style={{ background: dEfecto > 0 ? "var(--bien-suave)" : dEfecto < 0 ? "var(--mal-suave)" : undefined }}>
              <I className="size-9 shrink-0" strokeWidth={1.5} aria-hidden />
              <div>
                <p className="font-bold inline-flex items-center gap-1.5">
                  {p.nombre}
                  <Estado className="size-4" style={{ color: colorEstado }} aria-hidden />
                  <span className="sr-only">({etiquetaEstado})</span>
                </p>
                <p className="text-sm">{frase ? `${t.comillas[0]}${frase}${t.comillas[1]}` : sustituta[i % 4]}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-suave mt-3">{t.fijate}</p>
    </Tarjeta>
    </div>
  );
}
