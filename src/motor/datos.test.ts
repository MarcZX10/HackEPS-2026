// Forma de los datos que usa el motor. Lee los mismos JSON que src/motor/datos.ts (DATOS) y comprueba
// su estructura con Zod: tipos, campos obligatorios, valores permitidos y ids con su formato.
// No comprueba el contenido (eso lo hace docs/datos/validar.py: referencias entre archivos, claves de efectos…).
// Los objetos van en modo estricto: un campo mal escrito o inventado falla aquí y no se ignora en silencio.
// Si se añade un campo nuevo a los datos, hay que añadirlo también aquí.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import perfiles from "../../docs/datos/perfiles.json";
import zonas from "../../docs/datos/zonas.json";
import situaciones from "../../docs/datos/situaciones.json";
import infantiles from "../../docs/datos/situaciones-infantiles.json";
import acciones from "../../docs/datos/acciones.json";
import eventos from "../../docs/datos/eventos.json";
import reglas from "../../docs/datos/reglas.json";
import vecinos from "../../docs/datos/vecinos.json";
import demo from "../../docs/datos/demo.json";
import poblacion from "../../docs/datos/mapa/poblacion.json";

// ---------- Piezas comunes ----------

const ID_PERFIL = z.string().regex(/^P\d+$/, "id de perfil (P1, P2…)");
const ID_ZONA = z.string().regex(/^Z\d{2}$/, "id de zona (Z01…Z15)");
const ID_ACCION = z.string().regex(/^A\d{3}$/, "id de acción (A001…)");
const COSTE = z.enum(["cero", "bajo", "medio", "medio-alto", "alto", "ahorro"]);
/** Efectos: indicador o perfil -> delta entero entre −3 y 3. */
const EFECTOS = z.record(z.string().min(1), z.number().int().min(-3).max(3));
/** Retardos: semanas enteras de 1 o más (ver docs/datos/README.md, «Formato de efectos»). */
const RETARDO = z.record(z.string().min(1), z.number().int().min(1));
/** Valor de 0 a 100 (rasgos, necesidades, ánimo). */
const ESCALA = z.number().min(0).max(100);

/** Franjas de las situaciones de adultos. El motor no filtra por franja; dia y todo el dia son sólo texto. */
const FRANJA_ADULTOS = z.enum(["manana", "tarde", "noche", "madrugada", "dia", "todo el dia"]);
/** Franjas de las situaciones del modo infantil. */
const FRANJA_INFANTIL = z.enum(["manana", "tarde", "noche"]);
/** Franjas de la rutina de cada vecino. */
const FRANJA_RUTINA = z.enum(["manana", "tarde", "noche", "madrugada"]);

function sinIdsRepetidos<T extends { id: string }>(xs: T[]): boolean {
  return new Set(xs.map((x) => x.id)).size === xs.length;
}

/** Errores legibles de un esquema (los primeros diez), o [] si los datos son válidos. */
function errores(esquema: z.ZodType, datos: unknown): string[] {
  const r = esquema.safeParse(datos);
  return r.success ? [] : r.error.issues.slice(0, 10).map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`);
}

// ---------- Esquemas ----------

const perfil = z.strictObject({
  id: ID_PERFIL,
  nombre: z.string().min(1),
  demo: z.boolean().optional(),
  valora: z.array(z.string().min(1)).optional(),
  le_molesta: z.array(z.string().min(1)).optional(),
  indicadores_clave: z.array(z.string().min(1)).min(1),
  nota: z.string().optional(),
});
const perfilesJson = z.looseObject({
  perfiles: z.array(perfil).min(1).refine(sinIdsRepetidos, "ids de perfil repetidos"),
});

const espacio = z.strictObject({
  nombre: z.string().min(1),
  tipo: z.string().min(1),
  verificado: z.boolean(),
  nota: z.string().optional(),
});
const zona = z.strictObject({
  id: ID_ZONA,
  consell: z.number().int().min(1).max(15),
  nombre: z.string().min(1),
  // Hay consells sin espacios listados en zonas.json: su lista puede estar vacía.
  espacios: z.array(espacio),
});
const zonasJson = z.looseObject({
  zonas: z.array(zona).length(15, "tienen que ser los 15 consells").refine(sinIdsRepetidos, "ids de zona repetidos"),
  toda_la_ciudad: z.array(espacio),
});

/** Opción de una situación de adultos. */
const opcionAdulto = z.strictObject({
  id: z.string().min(1),
  texto: z.string().min(1),
  tipo: z.string().optional(),
  coste: COSTE,
  efectos: EFECTOS,
  retardo: RETARDO.optional(),
  condicion: z.string().optional(),
  nota: z.string().optional(),
  consecuencia_larga: z.string().optional(),
});
/** Opción del modo infantil: icono de Lucide y una frase por cada personaje de la situación. */
const opcionInfantil = z.strictObject({
  id: z.string().min(1),
  texto: z.string().min(1),
  tipo: z.string().optional(),
  icono: z.string().min(1),
  coste: COSTE,
  efectos: EFECTOS,
  reacciones: z.record(ID_PERFIL, z.string().min(1)),
});

const situacionComun = {
  id: z.string().regex(/^[SK]\d{2,3}$/, "id de situación (S… o K…)"),
  titulo: z.string().min(1),
  tema: z.string().optional(),
  zona: ID_ZONA.optional(),
  lugar: z.string().optional(),
  temporada: z.string().optional(),
  perfiles: z.array(ID_PERFIL).min(1),
  descripcion: z.string().min(1),
  trade_off: z.string().min(1),
  encadena: z.array(z.string().min(1)).optional(),
  pacte: z.string().optional(),
  validado: z.boolean().optional(),
};
const situacionAdulto = z.strictObject({
  ...situacionComun,
  franja: FRANJA_ADULTOS,
  demo: z.boolean().optional(),
  evento: z.string().optional(),
  nota: z.string().optional(),
  opciones: z.array(opcionAdulto).min(2),
});
const situacionInfantil = z.strictObject({
  ...situacionComun,
  franja: FRANJA_INFANTIL,
  pregunta: z.string().min(1),
  opciones: z.array(opcionInfantil).min(2),
}).refine((s) => s.perfiles.includes("P10"), "las situaciones infantiles incluyen P10 (infancia)");
const situacionesJson = z.looseObject({
  situaciones: z.array(situacionAdulto).min(1).refine(sinIdsRepetidos, "ids de situación repetidos"),
});

const personaje = z.strictObject({
  id: z.string().regex(/^C\d$/, "id de personaje (C1…)"),
  nombre: z.string().min(1),
  icono: z.string().min(1),
  perfil: ID_PERFIL,
  descripcion: z.string().min(1),
});
const infantilesJson = z.looseObject({
  personajes: z.array(personaje).min(1).refine(sinIdsRepetidos, "ids de personaje repetidos"),
  situaciones: z.array(situacionInfantil).min(1).refine(sinIdsRepetidos, "ids de situación infantil repetidos"),
});

const accion = z.strictObject({
  id: ID_ACCION,
  nombre: z.string().min(1),
  ambito: z.string().min(1),
  tipo: z.string().min(1),
  descripcion: z.string().min(1),
  real: z.boolean(),
  alcance: z.enum(["zona", "ciudad"]),
  coste: COSTE,
  coste_mantenimiento: z.enum(["cero", "bajo", "medio", "alto"]),
  duracion: z.string().regex(/^(permanente|\d+ turnos)$/, "«permanente» o «N turnos»"),
  efectos: EFECTOS,
  retardo: RETARDO.optional(),
  efectos_secundarios: z.string().min(1),
  requiere: z.array(ID_ACCION).optional(),
  incompatible: z.array(ID_ACCION).optional(),
  pacte: z.string().optional(),
});
const accionesJson = z.looseObject({
  acciones: z.array(accion).min(1).refine(sinIdsRepetidos, "ids de acción repetidos"),
});

const evento = z.strictObject({
  id: z.string().regex(/^E\d{3}$/, "id de evento (E001…)"),
  nombre: z.string().min(1),
  tipo: z.enum(["calendario", "clima", "social", "aleatorio"]),
  cuando: z.string().min(1),
  fecha_verificada: z.boolean(),
  zona: z.union([ID_ZONA, z.literal("ciudad")]),
  probabilidad: z.number().gt(0).lte(1).optional(),
  descripcion: z.string().min(1),
  efectos: EFECTOS,
  modifica: z.string().optional(),
  situaciones_relacionadas: z.array(z.string().min(1)).optional(),
});
const eventosJson = z.looseObject({
  eventos: z.array(evento).min(1).refine(sinIdsRepetidos, "ids de evento repetidos"),
});

const regla = z.strictObject({
  id: z.string().regex(/^R\d{3}$/, "id de regla (R001…)"),
  nombre: z.string().min(1),
  si: z.string().min(1),
  si_expr: z.string().min(1),
  entonces: z.string().min(1),
  efectos: EFECTOS.optional(),
  desplaza: z.strictObject({
    a: z.enum(["vecina_mas_tranquila", "todas_vecinas"]),
    efectos: EFECTOS,
  }).optional(),
  desbloquea: z.array(z.string().min(1)).optional(),
  bloquea: z.array(z.string().min(1)).optional(),
  una_vez: z.boolean(),
});
const reglasJson = z.looseObject({
  reglas: z.array(regla).min(1).refine(sinIdsRepetidos, "ids de regla repetidos"),
});

const vecino = z.strictObject({
  id: z.string().regex(/^V\d{2}$/, "id de vecino (V01…)"),
  nombre: z.string().min(1),
  edad: z.number().int().min(0).max(120),
  pronombres: z.string().min(1),
  perfil: ID_PERFIL,
  zona_casa: ID_ZONA,
  rasgos: z.record(z.string().min(1), ESCALA),
  pesos_necesidades: z.record(z.string().min(1), z.number().min(0).max(1)),
  necesidades: z.record(z.string().min(1), ESCALA),
  animo: ESCALA,
  rutina: z.array(z.strictObject({
    franja: FRANJA_RUTINA,
    zona: ID_ZONA,
    lugar: z.string().min(1),
    actividad: z.string().min(1),
  })).refine((rs) => new Set(rs.map((r) => r.franja)).size === rs.length, "una entrada por franja, sin repetir"),
  relaciones: z.array(z.strictObject({
    con: z.string().regex(/^V\d{2}$/, "id de vecino"),
    tipo: z.enum(["vecindad", "amistad", "tension", "familia", "trabajo"]),
    intensidad: z.number().int().min(1).max(3),
  })),
  historia: z.string().min(1),
  voz: z.string().min(1),
  preocupacion: z.string().min(1),
  demo: z.boolean(),
}).refine((v) => Math.abs(Object.values(v.pesos_necesidades).reduce((a, b) => a + b, 0) - 1) <= 0.02, "los pesos de necesidades suman 1");
const vecinosJson = z.looseObject({
  vecinos: z.array(vecino).min(1).refine(sinIdsRepetidos, "ids de vecino repetidos"),
});

const guionDemo = z.looseObject({
  semilla: z.number().int(),
  botellon: z.strictObject({ situacion: z.string().min(1), zona: ID_ZONA, opcionSancion: z.string().min(1), opcionMediacion: z.string().min(1) }),
  segunda: z.strictObject({ situacion: z.string().min(1), zona: ID_ZONA, opcionMediacion: z.string().min(1) }),
  infantil: z.strictObject({ situacion: z.string().min(1), opcion: z.string().min(1) }),
});

const poblacionJson = z.looseObject({
  _fuente: z.string().min(1),
  pesos: z.record(ID_ZONA, z.number().int().positive()),
});

// ---------- Pruebas ----------

describe("forma de los datos del motor (docs/datos, como en src/motor/datos.ts)", () => {
  it("perfiles.json", () => {
    expect(errores(perfilesJson, perfiles)).toEqual([]);
  });

  it("zonas.json: los 15 consells y los espacios de toda la ciudad", () => {
    expect(errores(zonasJson, zonas)).toEqual([]);
  });

  it("situaciones.json: franjas de adultos, opciones con coste y efectos válidos", () => {
    expect(errores(situacionesJson, situaciones)).toEqual([]);
  });

  it("situaciones-infantiles.json y personajes: franjas infantiles, icono y frase por personaje", () => {
    expect(errores(infantilesJson, infantiles)).toEqual([]);
  });

  it("acciones.json: alcance, mantenimiento, duración y referencias con formato de id", () => {
    expect(errores(accionesJson, acciones)).toEqual([]);
  });

  it("eventos.json: tipo, zona y probabilidad entre 0 y 1", () => {
    expect(errores(eventosJson, eventos)).toEqual([]);
  });

  it("reglas.json: si_expr, efectos opcionales y desplazamiento con destino válido", () => {
    expect(errores(reglasJson, reglas)).toEqual([]);
  });

  it("vecinos.json: rasgos y necesidades en 0-100, una rutina por franja, pesos que suman 1", () => {
    expect(errores(vecinosJson, vecinos)).toEqual([]);
  });

  it("demo.json: el guion de la visita guiada tiene su semilla y sus escenas", () => {
    expect(errores(guionDemo, demo)).toEqual([]);
  });

  it("mapa/poblacion.json: un peso entero por consell", () => {
    expect(errores(poblacionJson, poblacion)).toEqual([]);
    expect(Object.keys(poblacion.pesos).sort()).toEqual(zonas.zonas.map((z) => z.id).sort());
  });
});

describe("pesos de población (mapa/poblacion.json)", () => {
  it("L'Horta (Z13) pesa un 4 % del total: es una estimación de diseño, no hay calles suyas en los datos", () => {
    const total = Object.values(poblacion.pesos).reduce((a, b) => a + b, 0);
    expect(poblacion.pesos.Z13 / total).toBeCloseTo(0.04, 2);
  });
});

describe("copias del mapa (scripts/mapa/generar.mjs)", () => {
  const leer = (archivo: string) => readFileSync(fileURLToPath(new URL(`../../docs/datos/mapa/${archivo}`, import.meta.url)), "utf8");

  it.each(["consells", "segre"])("%s.json es copia exacta de %s.geojson", (nombre) => {
    expect(leer(`${nombre}.json`)).toBe(leer(`${nombre}.geojson`));
  });
});
