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
import { DATOS, buscarSituacion, indicadoresGlobales, opcionDisponible, partidaTerminada, TURNOS_POR_PARTIDA, type Personaje } from "@/motor";
import { usePartida } from "@/estado/partida";
import type { Informe } from "@/ia/esquemas";
import { colorConsell, nombreCorto, nombreZona } from "@/lib/consells";
import { MapaPrincipal } from "./MapaPrincipal";
import { Barra, Esqueleto, OrigenTexto, Tarjeta } from "./ui";
import { ICONOS_DATOS, CaraAnimo, Icono } from "./iconos";
import { ultimaTraza } from "./ayudas";

/** Termómetro del barrio: nombres sencillos para indicadores reales. */
const TERMOMETRO: { id: string; nombre: string; icono: LucideIcon }[] = [
  { id: "actividad", nombre: "Diversión", icono: PartyPopper },
  { id: "seguridad_dia", nombre: "Seguro", icono: Shield },
  { id: "limpieza", nombre: "Limpio", icono: Brush },
  { id: "convivencia", nombre: "Amigos", icono: Handshake },
  { id: "inclusion", nombre: "Todos caben", icono: Heart },
];

/** Icono de quien sale en una situación sin ser personaje (familias, bici…), por perfil. */
const ICONO_PERFIL: Record<string, LucideIcon> = {
  P4: Moon, P6: Users, P7: Bike, P8: Shirt, P9: Luggage, P12: Package, P13: GraduationCap, P14: Camera,
  P15: House, P16: Wheat, P17: Car,
};

/** Lo que dice un personaje sin frase propia: cuatro variantes para que no repitan todos lo mismo. */
const SIN_CAMBIO = ["A mí no me cambia mucho.", "Para mí, todo sigue igual.", "Yo casi no lo noto.", "Ni fu ni fa."];
const LE_GUSTA = ["¡Me gusta!", "¡Qué bien!", "Esto me viene genial.", "¡Bien pensado!"];
const NO_LE_GUSTA = ["Pues a mí no me viene bien…", "Esto no me gusta.", "Uf, a mí me fastidia.", "Yo lo habría hecho de otra forma."];

const colorNino = (v: number) => (v < 30 ? "var(--mal)" : v < 50 ? "var(--regular)" : "var(--bien)");

/** Personajes por defecto si aún no hay datos infantiles. */
const POR_DEFECTO: Personaje[] = [
  { id: "C1", nombre: "Tú", icono: "PersonStanding", perfil: "P10", descripcion: "Vives en Lleida y vas al cole." },
  { id: "C2", nombre: "La abuela", icono: "Armchair", perfil: "P5", descripcion: "Le cuesta andar y le gustan los bancos." },
  { id: "C3", nombre: "El vecino", icono: "Moon", perfil: "P1", descripcion: "Trabaja de noche y quiere dormir." },
  { id: "C4", nombre: "Los mayores del insti", icono: "Backpack", perfil: "P2", descripcion: "Quieren un sitio para quedar." },
  { id: "C5", nombre: "El tendero", icono: "Store", perfil: "P3", descripcion: "Tiene la tienda de la esquina." },
  { id: "C6", nombre: "La vecina del perro", icono: "Dog", perfil: "P11", descripcion: "Pasea a su perro cada día." },
];

/** Icono de un personaje: el de los datos o, si no es personaje, el de su perfil. */
function iconoDePersonaje(p: Personaje): LucideIcon {
  return ICONOS_DATOS[p.icono] ?? ICONO_PERFIL[p.perfil] ?? PersonStanding;
}

export function VistaInfantil() {
  const { estado, decidir, avanzar, nueva, resultado, cronica, cargando, zona, informe, trazas } = usePartida(useShallow((p) => ({
    estado: p.estado, decidir: p.decidir, avanzar: p.avanzar, nueva: p.nueva, resultado: p.resultado, cronica: p.cronica, cargando: p.cargando, zona: p.zona,
    informe: p.informe, trazas: p.trazas,
  })));
  const personajes = DATOS.personajes.length ? DATOS.personajes : POR_DEFECTO;
  const yo = personajes.find((p) => p.perfil === "P10") ?? personajes[0];
  const situacionId = estado.situacion?.id;
  const sit = useMemo(() => buscarSituacion(DATOS, situacionId), [situacionId]);
  const valores = useMemo(() => (zona ? estado.zonas[zona] : indicadoresGlobales(estado)), [estado, zona]);
  const fin = partidaTerminada(estado);
  const escribiendo = cargando === "cronica";

  return (
    <div className="mx-auto max-w-3xl space-y-4 text-[17px]">
      {/* Quién soy */}
      <div className="tarjeta p-4 flex items-center gap-3">
        <Icono nombre={yo.icono} className="size-12 text-acento" strokeWidth={1.5} />
        <div>
          {yo.nombre === "Tú" ? (
            <>
              <h2 className="font-bold text-xl">¡Hola!</h2>
              <p className="text-suave">Vives en Lleida. ¿Decidimos qué hacer en el barrio?</p>
            </>
          ) : (
            <>
              <h2 className="font-bold text-xl">¡Hola! Soy {yo.nombre}.</h2>
              <p className="text-suave">Vivo en Lleida. ¿Me ayudas a decidir qué hacemos en el barrio?</p>
            </>
          )}
        </div>
      </div>

      {/* Qué pasa / qué hago */}
      {sit && !fin ? (
        <Tarjeta color={colorConsell(estado.situacion!.zona)} className="entrar">
          <div className="pt-4 space-y-4">
            <p className="text-sm font-semibold inline-flex items-center gap-1.5 text-tinta">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: colorConsell(estado.situacion!.zona) }} />
              {nombreZona(estado.situacion!.zona)}{sit.lugar ? ` · ${sit.lugar}` : ""}
            </p>
            <h2 className="text-2xl font-extrabold leading-tight">{sit.pregunta ?? sit.titulo}</h2>
            <p className="leading-relaxed">{sit.descripcion}</p>
            <div data-demo="infantil-opciones" className={`grid gap-3 sm:grid-cols-2 ${sit.opciones.length === 3 ? "md:grid-cols-3" : ""}`}>
              {sit.opciones.map((o) => {
                const disp = opcionDisponible(estado, sit, o);
                return (
                  <button key={o.id} type="button" onClick={() => disp.ok && decidir(o.id)} disabled={!disp.ok}
                    className="rounded-2xl border-2 border-borde-control bg-papel p-4 text-left transition-[transform,box-shadow,border-color] duration-150 ease-out hover:border-acento hover:-translate-y-0.5 hover:shadow-tarjeta focus-visible:border-acento disabled:opacity-55 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:hover:border-borde-control">
                    <Icono nombre={o.icono} className="size-9 mb-2 text-acento" strokeWidth={1.5} />
                    <span className="block font-bold leading-snug">{o.texto}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-sm rounded-xl bg-hundido p-3 flex items-start gap-2">
              <Lightbulb className="size-4 shrink-0 mt-0.5" aria-hidden /><span>{sit.trade_off}</span>
            </p>
          </div>
        </Tarjeta>
      ) : resultado ? (
        <ComoSeSienten personajes={personajes} />
      ) : fin ? (
        <Tarjeta>
          <div className="pt-4 space-y-3">
            <h2 className="text-xl font-bold">¡Se ha acabado el año en el barrio!</h2>
            <p>Mira abajo cómo ha quedado Lleida y qué cuenta <span lang="ca">El Diari dels Petits</span>.</p>
            <BalanceInfantil informe={informe} cargando={cargando} />
            <button onClick={() => nueva(2026)} className="boton boton-primario inline-flex items-center gap-2">
              <RotateCcw className="size-4" aria-hidden />Volver a empezar
            </button>
          </div>
        </Tarjeta>
      ) : (
        <Tarjeta><div className="pt-4"><p>Esta semana todo está tranquilo. ¡Pasa a la siguiente!</p></div></Tarjeta>
      )}

      {!sit && !fin && (
        <button onClick={() => avanzar()} disabled={escribiendo} aria-busy={escribiendo || undefined}
          className="boton boton-primario inline-flex items-center justify-center gap-2 w-full py-4 text-lg rounded-2xl">
          {escribiendo ? <><Loader2 className="size-5 animate-spin" aria-hidden />Escribiendo la crónica…</> : <>{estado.turno + 1 >= TURNOS_POR_PARTIDA ? "¡Ver cómo acaba el año!" : "¡Siguiente semana!"} <ArrowRight className="size-5" aria-hidden /></>}
        </button>
      )}

      {/* Cómo está mi barrio */}
      <Tarjeta titulo={`¿Cómo está ${zona ? nombreCorto(zona) : "Lleida"}?`} icono={Thermometer} color={colorConsell(zona)}>
        <div className="grid gap-3 grid-cols-[repeat(auto-fit,minmax(7.5rem,1fr))]">
          {TERMOMETRO.map((t) => {
            const v = Math.round(valores[t.id]);
            const I = t.icono;
            return (
              <div key={t.id} className="rounded-2xl bg-hundido p-3 text-center">
                <div className="flex justify-center"><CaraAnimo animo={v} className="size-8" /></div>
                <div className="font-bold leading-snug">
                  <I className="mr-1 inline size-4 -mt-0.5 align-middle" aria-hidden />{t.nombre}
                </div>
                <Barra valor={v} color={colorNino(v)} alto={10} etiqueta={t.nombre} />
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
          ) : <p className="text-suave">El periódico sale al final de cada semana.</p>}
        </div>
      </Tarjeta>
    </div>
  );
}

/** Balance del año en palabras sencillas: quién ha ganado y quién ha perdido. Sin informe y sin pedirlo, no pinta nada. */
function BalanceInfantil({ informe, cargando }: { informe: Informe | null; cargando: string | null }) {
  if (!informe) return cargando === "informe" ? <Esqueleto lineas={4} /> : null;
  const nombre = (k: string) => DATOS.perfiles.find((p) => p.id === k)?.nombre ?? k;
  return (
    <section aria-label="Balance del año" className="space-y-3 rounded-2xl bg-hundido p-4">
      <h3 className="font-serif text-xl font-bold">{informe.titulo}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-[var(--bien-suave)] p-3">
          <h4 className="font-bold text-[var(--bien-texto)] mb-1">Han ganado</h4>
          <ul className="space-y-1 text-sm">
            {informe.ganadores.length ? informe.ganadores.map((g) => <li key={g.perfil}><strong>{nombre(g.perfil)}</strong>: {g.por_que}</li>) : <li>Nadie destacado.</li>}
          </ul>
        </div>
        <div className="rounded-xl bg-[var(--mal-suave)] p-3">
          <h4 className="font-bold text-[var(--mal-texto)] mb-1">Han perdido</h4>
          <ul className="space-y-1 text-sm">
            {informe.perdedores.length ? informe.perdedores.map((g) => <li key={g.perfil}><strong>{nombre(g.perfil)}</strong>: {g.por_que}</li>) : <li>Nadie destacado.</li>}
          </ul>
        </div>
      </div>
    </section>
  );
}

function ComoSeSienten({ personajes }: { personajes: Personaje[] }) {
  const { resultado, reacciones } = usePartida(useShallow((p) => ({ resultado: p.resultado, reacciones: p.reacciones })));
  if (!resultado) return null;
  const sit = buscarSituacion(DATOS, resultado.situacionId);
  const op = sit?.opciones.find((o) => o.id === resultado.opcionId);
  const efectoDe = (perfil: string) => op?.efectos[perfil] ?? 0;
  // Personajes fijos más quien sale en la situación aunque no sea personaje (familias, bici…).
  const extra: Personaje[] = (sit?.perfiles ?? [])
    .filter((pf) => !personajes.some((p) => p.perfil === pf))
    .map((pf) => ({ id: pf, nombre: DATOS.perfiles.find((x) => x.id === pf)?.nombre ?? pf, icono: "", perfil: pf, descripcion: "" }));
  // Primero quien sale en la situación y a quien más afecta la decisión.
  const enSituacion = (p: Personaje) => (sit?.perfiles.includes(p.perfil) ? 1 : 0);
  const orden = [...personajes, ...extra].sort((a, b) => enSituacion(b) - enSituacion(a) || Math.abs(efectoDe(b.perfil)) - Math.abs(efectoDe(a.perfil)));
  const fraseDe = (p: Personaje) => {
    const propia = op?.reacciones?.[p.perfil];
    if (propia) return propia;
    const vecino = DATOS.vecinos.find((v) => v.perfil === p.perfil && reacciones.some((r) => r.id === v.id));
    return vecino ? reacciones.find((r) => r.id === vecino.id)?.frase : undefined;
  };

  return (
    <div data-demo="infantil-sienten">
    <Tarjeta titulo="¿Cómo se sienten?" icono={MessageCircle} color={colorConsell(resultado.zona)} className="entrar">
      <p className="mb-3">Has elegido: <strong>{resultado.opcion}</strong></p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {orden.map((p, i) => {
          const d = efectoDe(p.perfil);
          const frase = fraseDe(p);
          const I = iconoDePersonaje(p);
          const Estado = d > 0 ? Smile : d < 0 ? Frown : Meh;
          const colorEstado = d > 0 ? "var(--bien)" : d < 0 ? "var(--mal)" : "var(--regular)";
          const etiquetaEstado = d > 0 ? "contento" : d < 0 ? "triste" : "igual";
          return (
            <li key={p.id} className="rounded-2xl border border-borde p-3 flex gap-3 items-start" style={{ background: d > 0 ? "var(--bien-suave)" : d < 0 ? "var(--mal-suave)" : undefined }}>
              <I className="size-9 shrink-0" strokeWidth={1.5} aria-hidden />
              <div>
                <p className="font-bold inline-flex items-center gap-1.5">
                  {p.nombre}
                  <Estado className="size-4" style={{ color: colorEstado }} aria-hidden />
                  <span className="sr-only">({etiquetaEstado})</span>
                </p>
                <p className="text-sm">{frase ? `«${frase}»` : (d === 0 ? SIN_CAMBIO : d > 0 ? LE_GUSTA : NO_LE_GUSTA)[i % 4]}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-suave mt-3">Fíjate: casi nunca todo el mundo está contento.</p>
    </Tarjeta>
    </div>
  );
}
