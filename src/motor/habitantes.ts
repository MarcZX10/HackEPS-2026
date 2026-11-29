// Habitantes: la gente anónima del mapa, cada una con su ficha propia (nombre, edad, rasgos, rutina,
// preocupación) y sus estadísticas calculadas con las MISMAS fórmulas que los 40 vecinos modelados
// (necesidadesObjetivo y animoBase de vecinos.ts). Puro y determinista: la misma semilla da la misma persona.
//
// De dónde sale cada cosa (sin inventar datos reales):
// - Nombre: combinación ficticia de docs/datos/nombres.json (nombre y apellido del mismo grupo de origen).
// - Edad: tramo por perfil (estimación de diseño; los perfiles «Joven (16-25)» o «Infancia (menor de 12)»
//   ya lo dicen en su nombre).
// - Rasgos: individuales, al azar alrededor de 50 (rasgos.json dice que nunca se asignan por colectivo).
// - Qué necesidades le importan: la media de los vecinos modelados de su mismo perfil, con variación.
// - Qué le preocupa y qué valora: una de las frases de su perfil (perfiles.json).
// - Rutina: su barrio en las cuatro franjas; de día, a veces un barrio vecino.
//
// Idiomas: los números (rasgos, edad, pesos, rutina por zona) salen del azar con semilla y NO dependen del idioma.
// Solo cambian las palabras: `datos` debe ser datosEn(idioma) (ver poblacion.ts) y las frases salen de `idioma`.

import type { Datos, Estado, Franja, Vecino, VecinoEstado } from "./tipos";
import { animoBase, factorMemoriaNegativa, factorMemoriaPositiva, necesidadesObjetivo } from "./vecinos";
import nombresJson from "../../docs/datos/nombres.json";
import { idiomaActual, type Idioma } from "@/i18n/idioma";
import { tx } from "@/i18n/textos";
import { motor } from "@/i18n/textos/motor";

type GrupoNombres = { id: string; peso: number; mujer: string[]; hombre: string[]; apellidos: string[] };
const GRUPOS = (nombresJson as { grupos: GrupoNombres[] }).grupos;
const PESO_GRUPOS = GRUPOS.reduce((s, g) => s + g.peso, 0);

/** Tramo de edad por perfil (estimación de diseño). */
const EDAD: Record<string, [number, number]> = {
  P1: [25, 82], P2: [16, 25], P3: [28, 66], P4: [22, 58], P5: [68, 93], P6: [27, 48], P7: [16, 52], P8: [24, 66],
  P9: [18, 52], P10: [6, 11], P11: [20, 78], P12: [19, 46], P13: [18, 27], P14: [19, 72], P15: [35, 78], P16: [30, 76],
  P17: [25, 72],
};

const FRANJAS: Franja[] = ["manana", "tarde", "noche", "madrugada"];

/** Generador determinista (mulberry32) a partir de una semilla. */
function generador(semilla: number) {
  let s = semilla | 0;
  return () => {
    let t = (s = (s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pesos de necesidades medios de los vecinos modelados de cada perfil (se calcula una vez por Datos). */
const pesosPorDatos = new WeakMap<Datos, Map<string, Record<string, number>>>();
function pesosDePerfil(datos: Datos, perfil: string): Record<string, number> {
  let porPerfil = pesosPorDatos.get(datos);
  if (!porPerfil) {
    porPerfil = new Map();
    const suma = new Map<string, { n: number; p: Record<string, number> }>();
    for (const v of datos.vecinos) {
      const s = suma.get(v.perfil) ?? { n: 0, p: {} };
      s.n++;
      for (const [k, w] of Object.entries(v.pesos_necesidades)) s.p[k] = (s.p[k] ?? 0) + w;
      suma.set(v.perfil, s);
    }
    for (const [p, s] of suma) porPerfil.set(p, Object.fromEntries(Object.entries(s.p).map(([k, w]) => [k, w / s.n])));
    pesosPorDatos.set(datos, porPerfil);
  }
  return porPerfil.get(perfil) ?? Object.fromEntries(datos.necesidades.map((n) => [n.id, 1 / datos.necesidades.length]));
}

/**
 * Crea un habitante con su ficha completa. `id` es único (p. ej. "H-tarde-123"); `zona` es su barrio de casa;
 * `vecinas` son los consells vecinos (para que de día a veces salga de su barrio). `datos` y `idioma` han de
 * corresponderse (datos = datosEn(idioma)): los textos salen de ambos; los números, no.
 */
export function generarHabitante(
  datos: Datos,
  id: string,
  semilla: number,
  perfil: string,
  zona: string,
  vecinas: string[] = [],
  idioma: Idioma = idiomaActual(),
): Vecino {
  const t = tx(motor, idioma).habitantes;
  const actividades = t.actividad as Record<string, Partial<Record<Franja, string>> | undefined>;
  const azar = generador(semilla);
  const elegir = <T,>(xs: T[]): T => xs[Math.floor(azar() * xs.length) % xs.length];
  const mujer = azar() < 0.5;
  // Nombre y apellido del mismo grupo de origen, para que casen.
  let x = azar() * PESO_GRUPOS;
  const grupo = GRUPOS.find((g) => (x -= g.peso) <= 0) ?? GRUPOS[0];
  const nombre = `${elegir(mujer ? grupo.mujer : grupo.hombre)} ${elegir(grupo.apellidos)}`;
  const [e0, e1] = EDAD[perfil] ?? [20, 75];
  const edad = Math.round(e0 + azar() * (e1 - e0));

  // Rasgos individuales: suma de dos uniformes (más gente en el medio que en los extremos), 5-95.
  const rasgos: Record<string, number> = {};
  for (const r of datos.rasgos) rasgos[r.id] = Math.round(5 + ((azar() + azar()) / 2) * 90);

  // Pesos: los de su perfil, con ±30 % de variación personal, normalizados.
  const base = pesosDePerfil(datos, perfil);
  const crudos = Object.fromEntries(Object.entries(base).map(([k, w]) => [k, Math.max(0.01, w * (0.7 + azar() * 0.6))]));
  const totalPesos = Object.values(crudos).reduce((s, w) => s + w, 0);
  const pesos_necesidades = Object.fromEntries(Object.entries(crudos).map(([k, w]) => [k, Math.round((w / totalPesos) * 100) / 100]));

  const p = datos.perfiles.find((x) => x.id === perfil) as (Datos["perfiles"][number] & { valora?: string[]; le_molesta?: string[] }) | undefined;
  // Dos cosas distintas de una lista (o una, si solo hay una), unidas con «y» (en cada idioma).
  const dos = (xs: string[] = []) => {
    if (!xs.length) return "";
    const a = elegir(xs);
    const resto = xs.filter((x) => x !== a);
    return resto.length ? `${a}${t.y}${elegir(resto)}` : a;
  };
  const molesta = dos(p?.le_molesta);
  const preocupacion = molesta ? `${molesta.charAt(0).toUpperCase()}${molesta.slice(1)}.` : t.preocupacionVacia;
  const valora = dos(p?.valora);

  const rutina = FRANJAS.map((franja) => {
    const fuera = (franja === "manana" || franja === "tarde") && vecinas.length > 0 && azar() < 0.3;
    return {
      franja,
      zona: fuera ? elegir(vecinas) : zona,
      lugar: fuera ? t.lugarFuera : franja === "madrugada" ? t.lugarCasa : t.lugarBarrio,
      actividad: actividades[perfil]?.[franja] ?? t.actividadVacia,
    };
  });

  // Personalidad en palabras: sus dos rasgos más marcados, con las frases de rasgos.json.
  const marcados = [...datos.rasgos].sort((a, b) => Math.abs(rasgos[b.id] - 50) - Math.abs(rasgos[a.id] - 50)).slice(0, 2);
  const personalidad = marcados.map((r) => (rasgos[r.id] >= 50 ? r.alto : r.bajo)).join("; ");
  const barrio = datos.zonas.find((z) => z.id === zona)?.nombre ?? "Lleida";
  const historia = t.historia(
    nombre.split(" ")[0],
    edad,
    barrio,
    `${personalidad.charAt(0).toUpperCase()}${personalidad.slice(1)}`,
    valora,
  );

  return {
    id, nombre, edad, pronombres: t.pronombres[mujer ? "ella" : "el"], perfil, zona_casa: zona, rasgos, pesos_necesidades,
    necesidades: {}, animo: 50, rutina, relaciones: [], historia, voz: "", preocupacion, demo: false,
  };
}

/**
 * Memoria de decisiones de un habitante: la de los vecinos protagonistas de su perfil (los efectos de una
 * decisión sobre un perfil le llegan igual que a ellos). Los de su mismo barrio cuentan el doble.
 */
function memoriaDePerfil(v: Vecino, estado: Estado, datos: Datos): number {
  let suma = 0, peso = 0;
  for (const x of datos.vecinos) {
    if (x.perfil !== v.perfil) continue;
    const w = x.zona_casa === v.zona_casa ? 2 : 1;
    suma += w * (estado.vecinos[x.id]?.memoria ?? 0);
    peso += w;
  }
  return peso ? suma / peso : 0;
}

/**
 * Estadísticas actuales de un habitante: necesidades y ánimo con las fórmulas de los vecinos modelados.
 * La memoria heredada de su perfil pasa por su propia paciencia (si es negativa) o su confianza institucional
 * (si es positiva), igual que en los vecinos modelados (vecinos.ts).
 */
export function estadoHabitante(v: Vecino, estado: Estado, datos: Datos): VecinoEstado {
  const necesidades = necesidadesObjetivo(v, estado, datos);
  const heredada = memoriaDePerfil(v, estado, datos);
  const memoria = heredada < 0 ? heredada * factorMemoriaNegativa(v.rasgos) : heredada * factorMemoriaPositiva(v.rasgos);
  const animo = Math.round(Math.max(0, Math.min(100, animoBase(v, necesidades) + memoria)));
  return { necesidades, animo, memoria, ultimoCambio: 0 };
}
