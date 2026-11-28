"use client";
// Modo infantil: el barrio visto por niñas y niños (8-12 años). Una sola columna clara:
// quién soy → qué pasa → qué hago → cómo se sienten → cómo está mi barrio.
// Sin presupuesto ni políticas; los personajes (docs/datos/situaciones-infantiles.json) dan la voz.

import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, buscarSituacion, indicadoresGlobales, mes, opcionDisponible, partidaTerminada, type Personaje } from "@/motor";
import { usePartida } from "@/estado/partida";
import { colorConsell, nombreCorto, nombreZona } from "@/lib/consells";
import { MapaPrincipal } from "./MapaPrincipal";
import { Barra, Esqueleto, Tarjeta, Tecla } from "./ui";

/** Termómetro del barrio: nombres sencillos para indicadores reales. */
const TERMOMETRO = [
  { id: "actividad", nombre: "Diversión", icono: "🎈" },
  { id: "seguridad_dia", nombre: "Seguro", icono: "🛡️" },
  { id: "limpieza", nombre: "Limpio", icono: "🧹" },
  { id: "convivencia", nombre: "Amigos", icono: "🤝" },
  { id: "inclusion", nombre: "Todos caben", icono: "🫶" },
];

const EMOJI_PERFIL: Record<string, string> = {
  P4: "🌙", P6: "👨‍👩‍👧", P7: "🚲", P8: "🧥", P9: "🧳", P12: "📦", P13: "🎓", P14: "📸", P15: "🏘️", P16: "🌾", P17: "🚗",
};

const cara = (v: number) => (v < 30 ? "😟" : v < 50 ? "😐" : v < 70 ? "🙂" : "😄");
const colorNino = (v: number) => (v < 30 ? "var(--mal)" : v < 50 ? "var(--regular)" : "var(--bien)");

/** Personajes por defecto si aún no hay datos infantiles. */
const POR_DEFECTO: Personaje[] = [
  { id: "C1", nombre: "Tú", emoji: "🧒", perfil: "P10", descripcion: "Vives en Lleida y vas al cole." },
  { id: "C2", nombre: "La abuela", emoji: "👵", perfil: "P5", descripcion: "Le cuesta andar y le gustan los bancos." },
  { id: "C3", nombre: "El vecino", emoji: "😴", perfil: "P1", descripcion: "Trabaja de noche y quiere dormir." },
  { id: "C4", nombre: "Los mayores del insti", emoji: "🛹", perfil: "P2", descripcion: "Quieren un sitio para quedar." },
  { id: "C5", nombre: "El tendero", emoji: "🏪", perfil: "P3", descripcion: "Tiene la tienda de la esquina." },
  { id: "C6", nombre: "La vecina del perro", emoji: "🐕", perfil: "P11", descripcion: "Pasea a su perro cada día." },
];

export function VistaInfantil() {
  const { estado, decidir, avanzar, resultado, cronica, cargando, zona } = usePartida(useShallow((p) => ({
    estado: p.estado, decidir: p.decidir, avanzar: p.avanzar, resultado: p.resultado, cronica: p.cronica, cargando: p.cargando, zona: p.zona,
  })));
  const personajes = DATOS.personajes.length ? DATOS.personajes : POR_DEFECTO;
  const yo = personajes.find((p) => p.perfil === "P10") ?? personajes[0];
  const situacionId = estado.situacion?.id;
  const sit = useMemo(() => buscarSituacion(DATOS, situacionId), [situacionId]);
  const valores = useMemo(() => (zona ? estado.zonas[zona] : indicadoresGlobales(estado)), [estado, zona]);
  const fin = partidaTerminada(estado);

  return (
    <div className="mx-auto max-w-3xl space-y-4 text-[17px]">
      {/* Quién soy */}
      <div className="tarjeta p-4 flex items-center gap-3">
        <span className="text-5xl" aria-hidden>{yo.emoji}</span>
        <div>
          <p className="font-bold text-xl">¡Hola! Soy {yo.nombre === "Tú" ? "tú" : yo.nombre}.</p>
          <p className="text-suave">Vivo en Lleida. Es {mes(estado)}, semana {estado.turno + 1}. ¿Me ayudas a decidir qué hacemos en el barrio?</p>
        </div>
      </div>

      {/* Qué pasa / qué hago */}
      {sit ? (
        <Tarjeta color={colorConsell(estado.situacion!.zona)} className="entrar">
          <div className="pt-4 space-y-4">
            <p className="text-sm font-semibold" style={{ color: colorConsell(estado.situacion!.zona) }}>📍 {nombreZona(estado.situacion!.zona)}{sit.lugar ? ` · ${sit.lugar}` : ""}</p>
            <h2 className="text-2xl font-extrabold leading-tight">{sit.pregunta ?? sit.titulo}</h2>
            <p className="leading-relaxed">{sit.descripcion}</p>
            <div data-demo="infantil-opciones" className={`grid gap-3 sm:grid-cols-2 ${sit.opciones.length === 3 ? "md:grid-cols-3" : ""}`}>
              {sit.opciones.map((o, i) => (
                <button key={o.id} onClick={() => opcionDisponible(estado, sit, o).ok && decidir(o.id)} disabled={!opcionDisponible(estado, sit, o).ok}
                  className="rounded-2xl border-2 border-borde bg-papel p-4 text-left hover:border-[var(--acento)] hover:-translate-y-0.5 hover:shadow-lg transition focus-visible:border-[var(--acento)]">
                  <span className="block text-4xl mb-2" aria-hidden>{o.emoji ?? ["🅰️", "🅱️", "©️", "🇩"][i]}</span>
                  <span className="block font-bold leading-snug">{o.texto}</span>
                  <span className="mt-2 inline-block"><Tecla>{i + 1}</Tecla></span>
                </button>
              ))}
            </div>
            <p className="text-sm rounded-xl bg-[var(--hundido)] p-3">💡 {sit.trade_off}</p>
          </div>
        </Tarjeta>
      ) : resultado ? (
        <ComoSeSienten personajes={personajes} />
      ) : (
        <Tarjeta><div className="pt-4"><p>Esta semana todo está tranquilo. ¡Pasa a la siguiente!</p></div></Tarjeta>
      )}

      {!sit && !fin && (
        <button onClick={() => avanzar()} disabled={cargando === "cronica"} className="boton boton-primario w-full py-4 text-lg rounded-2xl">
          ¡Siguiente semana! → <Tecla>N</Tecla>
        </button>
      )}

      {/* Cómo está mi barrio */}
      <Tarjeta titulo={`¿Cómo está ${zona ? nombreCorto(zona) : "Lleida"}?`} icono="🌡️" color={colorConsell(zona)}>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {TERMOMETRO.map((t) => {
            const v = Math.round(valores[t.id]);
            return (
              <div key={t.id} className="rounded-2xl bg-[var(--hundido)] p-3 text-center">
                <div className="text-3xl" aria-hidden>{cara(v)}</div>
                <div className="font-bold">{t.icono} {t.nombre}</div>
                <Barra valor={v} color={colorNino(v)} alto={10} etiqueta={t.nombre} />
              </div>
            );
          })}
        </div>
        <p className="text-sm text-suave mt-3">Toca un barrio en el mapa para verlo. Toca otra vez para ver toda la ciudad.</p>
      </Tarjeta>

      <MapaPrincipal compacto />

      {/* El Diari dels Petits */}
      <Tarjeta titulo={<span className="font-serif">El Diari dels Petits</span>} icono="🗞️">
        {cargando === "cronica" ? <Esqueleto lineas={3} /> : cronica ? (
          <article className="space-y-1">
            <h3 className="font-bold text-lg">{cronica.titular}</h3>
            <p>{cronica.entradilla}</p>
          </article>
        ) : <p className="text-suave">El periódico sale al final de cada semana.</p>}
      </Tarjeta>
    </div>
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
    .map((pf) => ({ id: pf, nombre: DATOS.perfiles.find((x) => x.id === pf)?.nombre ?? pf, emoji: EMOJI_PERFIL[pf] ?? "🙂", perfil: pf, descripcion: "" }));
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
    <Tarjeta titulo="¿Cómo se sienten?" icono="💬" color={colorConsell(resultado.zona)} className="entrar">
      <p className="mb-3">Has elegido: <strong>{resultado.opcion}</strong></p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {orden.map((p) => {
          const d = efectoDe(p.perfil);
          const frase = fraseDe(p);
          return (
            <li key={p.id} className="rounded-2xl border border-borde p-3 flex gap-3 items-start" style={{ background: d > 0 ? "var(--bien-suave)" : d < 0 ? "var(--mal-suave)" : undefined }}>
              <span className="text-4xl leading-none" aria-hidden>{p.emoji}</span>
              <div>
                <p className="font-bold">{p.nombre} <span aria-label={d > 0 ? "contento" : d < 0 ? "triste" : "igual"}>{d > 0 ? "😄" : d < 0 ? "😢" : "😐"}</span></p>
                <p className="text-sm">{frase ? `«${frase}»` : d === 0 ? "A mí no me cambia mucho." : d > 0 ? "¡Me gusta!" : "Pues a mí no me viene bien…"}</p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-suave mt-3">Fíjate: casi nunca todo el mundo está contento. Convivir es buscar el equilibrio.</p>
    </Tarjeta>
    </div>
  );
}
