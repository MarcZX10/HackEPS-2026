// Núcleo determinista del juego. Funciones puras: reciben un Estado y devuelven uno nuevo.
// La IA nunca decide números: solo narra lo que este motor calcula.

import { COSTE_PUNTOS, DATOS, ESCALA_DELTA, INDICADORES_ZONA, MANTENIMIENTO_PUNTOS, MESES } from "./datos";
import { analizar, evaluar, separarTurnos, usaZona, type Contexto, type Nodo, type Valor } from "./reglas";
import { elegirPonderado, siguiente } from "./rng";
import type { Accion, Datos, Desplaza, Desplazamiento, Efectos, Estado, Mensaje, Modo, Opcion, Regla, Situacion, Valores } from "./tipos";
import { conflictos, factorMemoriaNegativa, factorMemoriaPositiva, recalcularVecinos, satisfaccionPerfiles, vecinoInicial } from "./vecinos";
import { idiomaActual } from "@/i18n/idioma";
import { datosEn } from "@/i18n/datos";
import { tx } from "@/i18n/textos";
import { motor as txMotor } from "@/i18n/textos/motor";

const limitar = (x: number) => Math.max(0, Math.min(100, x));
const clonar = <T>(x: T): T => structuredClone(x);
const esPerfil = (k: string) => /^P\d+$/.test(k);

/** Textos del motor en el idioma actual (src/i18n/textos/motor.ts). Fuera de React, `tx` usa el idioma actual. */
const tm = () => tx(txMotor);

/**
 * Datos para mostrar (títulos, nombres) en el idioma actual. En castellano, los mismos que se pasan.
 * El motor compara siempre con los datos en castellano: esto solo se usa para lo que se escribe en el registro.
 */
function paraMostrar(datos: Datos): Datos {
  const idioma = idiomaActual();
  return idioma === "es" ? datos : datosEn(idioma);
}

/** Nombres y títulos para mostrar, en el idioma actual (caen al dato que se pasa si no hay traducción). */
const nombreAccion = (datos: Datos, id: string): string =>
  paraMostrar(datos).acciones.find((x) => x.id === id)?.nombre ?? datos.acciones.find((x) => x.id === id)?.nombre ?? id;
const nombreEvento = (datos: Datos, id: string): string =>
  paraMostrar(datos).eventos.find((x) => x.id === id)?.nombre ?? datos.eventos.find((x) => x.id === id)?.nombre ?? id;
const tituloDe = (datos: Datos, sit: Situacion): string => buscarSituacion(paraMostrar(datos), sit.id)?.titulo ?? sit.titulo;

/**
 * Añade una línea al registro del turno: su texto (`registro`) y su clase (`mensajes`), que es lo que la interfaz
 * usa para decidir los avisos. `alInicio`: el aviso de saldo negativo va el primero.
 */
function anotar(s: Estado, m: Mensaje, alInicio = false): void {
  if (alInicio) { s.mensajes.unshift(m); s.registro.unshift(m.texto); }
  else { s.mensajes.push(m); s.registro.push(m.texto); }
}

export const PRESUPUESTO_INICIAL = 20;
export const PRESUPUESTO_POR_TURNO = 2;
export const TURNOS_POR_PARTIDA = 52;
const ENFRIAMIENTO_REGLA = 4;
/** Los efectos de ciudad (eventos y reglas sin zona) se reparten: cada zona recibe esta fracción. */
export const FACTOR_CIUDAD = 0.4;
const INERCIA = 0.08;
/** Tope de la memoria de decisiones de un vecino, en puntos de ánimo. */
export const MEMORIA_MAX = 40;
/**
 * Aversión a la pérdida: lo que perjudica a un vecino pesa el doble en su memoria que lo que le beneficia.
 * Tversky y Kahneman (1992) estimaron un coeficiente de unos 2,25; se usa 2.
 */
export const AVERSION_PERDIDA = 2;
const ENFRIAMIENTO_SITUACION = 10;
/** Saturación: cuenta los usos previos de la misma medida en esta ventana de turnos (incluido el actual). */
const VENTANA_SATURACION = 6;
/** Saturación: factor = 1 / (1 + PESO_SATURACION · n), con n = usos previos en la ventana y la zona. */
const PESO_SATURACION = 0.5;
/** Sanción en un tema de ruido u ocio: probabilidad de que el problema se vaya a la vecina. */
const PROB_DESPLAZAMIENTO_SANCION = 0.5;
/** Temas que cuentan como botellón, ruido, ocio, fiesta, grafiti o patinete (texto sin tildes, inicio de palabra). */
const TEMA_DESPLAZA = /\b(botellon|ruido|ocio|fiesta|grafiti|patinet)/;
/**
 * Lo que se va a la vecina si la sanción no tiene efecto negativo sobre ruido ni convivencia: el problema de fondo.
 * Estimación de diseño (un punto de ruido, 5 puntos de indicador).
 */
const PROBLEMA_DE_FONDO: Efectos = { ruido: 1 };
/**
 * Aviso del turno cuando el mantenimiento deja el presupuesto del modo adulto por debajo de 0. Es el texto en castellano
 * (lo que usan los tests). Lo que se muestra sale de `tx(motor)` y la interfaz lo reconoce por la clase «saldo».
 */
export const AVISO_SALDO_NEGATIVO: string = txMotor.es.registro.saldoNegativo;
/** Cuántos desplazamientos guarda el estado para la interfaz. */
const MAX_DESPLAZAMIENTOS = 20;

// ---------- Creación ----------

export function crearPartida(datos: Datos, semilla = 2026, modo: Modo = "adulto"): Estado {
  let rng = semilla >>> 0;
  const zonas: Record<string, Valores> = {};
  for (const z of datos.zonas) {
    const v: Valores = {};
    for (const ind of INDICADORES_ZONA) {
      // Valores iniciales ficticios: 50 ± 10. No representan datos reales de Lleida.
      const [r, n] = siguiente(rng);
      rng = n;
      v[ind] = Math.round((ind === "ruido" ? 40 : 55) + (r - 0.5) * 20);
    }
    zonas[z.id] = v;
  }
  const vecinos: Estado["vecinos"] = {};
  for (const v of datos.vecinos) vecinos[v.id] = vecinoInicial(v);

  const estado: Estado = {
    modo,
    turno: 0,
    semilla,
    rng,
    zonas,
    vecinos,
    activas: [],
    bloqueadas: ["A028", "A044", "A048", "A049"].filter((id) => datos.acciones.some((a) => a.id === id)),
    desbloqueadas: [],
    eventosActivos: [],
    pendientes: [],
    historial: [],
    contadores: {},
    enfriamiento: {},
    reglasUnaVez: [],
    finales: [],
    presupuesto: PRESUPUESTO_INICIAL,
    usadas: {},
    encadenadas: [],
    registro: [],
    mensajes: [],
    desplazamientos: [],
  };
  // Calentamiento: las necesidades y el ánimo se asientan sobre los indicadores iniciales,
  // para que la primera semana no arranque con una caída artificial.
  for (let i = 0; i < 8; i++) recalcularVecinos(estado, datos);
  for (const v of Object.values(estado.vecinos)) v.ultimoCambio = 0;
  return estado;
}

// ---------- Consultas ----------

export function mes(estado: Estado): string {
  return MESES[Math.min(11, Math.floor((estado.turno % TURNOS_POR_PARTIDA) / (TURNOS_POR_PARTIDA / 12)))];
}

export function indicadoresGlobales(estado: Estado): Valores {
  const res: Valores = {};
  const ids = Object.keys(estado.zonas);
  for (const ind of INDICADORES_ZONA) {
    res[ind] = Math.round(ids.reduce((a, z) => a + estado.zonas[z][ind], 0) / ids.length);
  }
  return res;
}

export function mantenimientoTotal(estado: Estado, datos: Datos): number {
  return estado.activas.reduce((a, x) => {
    const acc = datos.acciones.find((y) => y.id === x.id);
    return a + (acc ? MANTENIMIENTO_PUNTOS[acc.coste_mantenimiento] ?? 0 : 0);
  }, 0);
}

// ---------- Efectos ----------

/**
 * Aplica efectos. Indicadores: a la zona indicada o, sin zona, a todas.
 * Perfiles: a la memoria de sus vecinos (×1 si viven o pasan por la zona, ×`lejos` si no). Lo negativo se
 * amplifica según la paciencia del vecino y lo positivo según su confianza institucional (vecinos.ts).
 */
export function aplicarEfectos(estado: Estado, datos: Datos, efectos: Efectos, zona: string | undefined, factor = 1, lejos = 0.5): void {
  for (const [clave, delta] of Object.entries(efectos)) {
    const puntos = delta * ESCALA_DELTA * factor;
    if (esPerfil(clave)) {
      for (const v of datos.vecinos.filter((x) => x.perfil === clave)) {
        const cerca = !zona || v.zona_casa === zona || v.rutina.some((r) => r.zona === zona);
        const ve = estado.vecinos[v.id];
        const rasgo = puntos < 0 ? factorMemoriaNegativa(v.rasgos) : factorMemoriaPositiva(v.rasgos);
        const efecto = puntos * (cerca ? 1 : lejos) * (puntos < 0 ? AVERSION_PERDIDA : 1) * rasgo;
        ve.memoria = Math.max(-MEMORIA_MAX, Math.min(MEMORIA_MAX, ve.memoria + efecto));
      }
    } else if ((INDICADORES_ZONA as readonly string[]).includes(clave)) {
      const enZona = Boolean(zona && estado.zonas[zona]);
      const zonas = enZona ? [zona!] : Object.keys(estado.zonas);
      const p = enZona ? puntos : puntos * FACTOR_CIUDAD;
      for (const z of zonas) estado.zonas[z][clave] = limitar(estado.zonas[z][clave] + p);
    }
  }
}

/** Separa efectos inmediatos de los retardados y programa estos últimos. */
function programarEfectos(estado: Estado, datos: Datos, efectos: Efectos, retardo: Record<string, number> | undefined, zona: string | undefined, origen: string): void {
  const ahora: Efectos = {};
  for (const [k, d] of Object.entries(efectos)) {
    const t = retardo?.[k];
    if (t && t > 0) estado.pendientes.push({ turno: estado.turno + t, zona, clave: k, delta: d, origen });
    else ahora[k] = d;
  }
  aplicarEfectos(estado, datos, ahora, zona);
}

// ---------- Situaciones ----------

/** Situaciones que tocan según el modo. Si el modo infantil aún no tiene datos, usa las de adultos. */
export function situacionesDelModo(s: Pick<Estado, "modo">, datos: Datos): Situacion[] {
  return s.modo === "infantil" && datos.situacionesInfantiles.length ? datos.situacionesInfantiles : datos.situaciones;
}

/** Busca una situación por id en cualquiera de los dos conjuntos. */
export function buscarSituacion(datos: Datos, id: string | undefined): Situacion | undefined {
  return datos.situaciones.find((x) => x.id === id) ?? datos.situacionesInfantiles.find((x) => x.id === id);
}

/** Puntúa las situaciones candidatas y elige una con el RNG. */
export function elegirSituacion(estado: Estado, datos: Datos): Estado {
  const s = clonar(estado);
  if (partidaTerminada(s)) { s.situacion = undefined; return s; } // no se abre nada tras el final
  const m = mes(s);
  const conf = conflictos(s, datos);
  const pool = situacionesDelModo(s, datos);
  const candidatas = pool.filter((x) => (s.usadas[x.id] ?? -Infinity) <= s.turno - ENFRIAMIENTO_SITUACION);
  const pesos = candidatas.map((x) => puntuarSituacion(x, s, datos, m, conf));
  const [i, rng] = elegirPonderado(pesos, s.rng);
  s.rng = rng;
  if (i < 0) return s;
  const elegida = candidatas[i];
  const zona = elegida.zona ?? zonaMasTensa(s);
  s.situacion = { id: elegida.id, zona };
  s.usadas[elegida.id] = s.turno;
  s.encadenadas = s.encadenadas.filter((id) => id !== elegida.id);
  return s;
}

function puntuarSituacion(x: Situacion, s: Estado, datos: Datos, m: string, conf: ReturnType<typeof conflictos>): number {
  let p = 1;
  if (s.encadenadas.includes(x.id)) p += 4;
  const temp = (x.temporada ?? "").toLowerCase();
  if (temp.includes(m)) p += 3;
  else if (temp && !temp.includes("todo") && !temp.includes(estacion(m))) p *= 0.4;
  const zona = x.zona ?? zonaMasTensa(s);
  const z = s.zonas[zona];
  if (z) p += malestarZona(z) / 25;
  const tema = `${x.tema ?? ""} ${x.titulo}`.toLowerCase();
  if (conf.some((c) => c.zona === zona) && /ruido|botell|ocio|noche|fiesta|terraza/.test(tema)) p += 2;
  if (!x.zona) p *= 0.5; // las genéricas, menos
  return p;
}

function estacion(m: string): string {
  if (["diciembre", "enero", "febrero"].includes(m)) return "invierno";
  if (["marzo", "abril", "mayo"].includes(m)) return "primavera";
  if (["junio", "julio", "agosto"].includes(m)) return "verano";
  return "otoño";
}

export function zonaMasTensa(s: Estado): string {
  return Object.entries(s.zonas).sort((a, b) => a[1].convivencia - b[1].convivencia)[0][0];
}

/**
 * El jugador elige una opción de la situación actual. Lanza si la partida ha terminado, si no hay situación,
 * si la opción no existe o no está disponible (ver `opcionDisponible`). Aplica la saturación de su tipo en la zona.
 */
export function decidir(estado: Estado, datos: Datos, opcionId: string): Estado {
  if (partidaTerminada(estado)) throw new Error(tm().errores.terminada);
  if (!estado.situacion) throw new Error(tm().errores.sinSituacion);
  const sit = buscarSituacion(datos, estado.situacion!.id);
  const op = sit?.opciones.find((o) => o.id === opcionId);
  if (!sit || !op) throw new Error(tm().errores.opcionNoEncontrada(opcionId));
  const disponible = opcionDisponible(estado, sit, op, datos);
  if (!disponible.ok) throw new Error(disponible.motivo ?? tm().errores.opcionNoDisponible(opcionId));
  const s = clonar(estado);
  const zona = s.situacion!.zona;
  const factor = saturacion(s, { tipo: op.tipo, zona }); // antes de anotar esta decisión
  const origen = `${sit.id}-${op.id}`;
  const { quedan, se_van, destino, motivo } = partirSancion(s, datos, sit, op, escalar(op.efectos, factor), zona, factor);
  programarEfectos(s, datos, quedan, op.retardo, zona, origen);
  cobrar(s, op.coste);
  s.historial.push({ turno: s.turno, clase: "situacion", id: sit.id, opcion: op.id, tipo: op.tipo, zona });
  for (const e of sit.encadena ?? []) if (!s.encadenadas.includes(e)) s.encadenadas.push(e);
  const mostrada = buscarSituacion(paraMostrar(datos), sit.id);
  const textoOpcion = mostrada?.opciones.find((o) => o.id === op.id)?.texto ?? op.texto;
  anotar(s, { clase: "decision", texto: tm().registro.decision(tituloDe(datos, sit), textoOpcion) });
  if (destino && motivo) {
    programarEfectos(s, datos, se_van, op.retardo, destino, origen);
    registrarDesplazamiento(s, datos, zona, destino, motivo, "sancion");
  }
  s.situacion = undefined;
  return s;
}

// ---------- Acciones ----------

/**
 * ¿Alcanza el presupuesto para este coste? El coste cero y el de ahorro siempre; las medidas gratuitas
 * (no intervenir) también. El modo infantil no tiene presupuesto.
 */
function saldoBasta(estado: Pick<Estado, "modo" | "presupuesto">, coste: string, gratuita = false): boolean {
  if (estado.modo === "infantil" || gratuita) return true;
  const puntos = COSTE_PUNTOS[coste] ?? 0;
  return puntos <= 0 || puntos <= estado.presupuesto;
}

/**
 * Resta el coste del presupuesto del modo adulto. Nunca lo deja por debajo de 0: si la medida cuesta más
 * de lo que queda (solo ocurre con el respaldo de una situación sin opciones asumibles), cobra lo que haya.
 */
function cobrar(s: Estado, coste: string): void {
  if (s.modo !== "adulto") return;
  s.presupuesto -= Math.min(COSTE_PUNTOS[coste] ?? 0, Math.max(0, s.presupuesto));
}

export function puedeActivar(estado: Estado, datos: Datos, accionId: string): { ok: boolean; motivo?: string } {
  const a = datos.acciones.find((x) => x.id === accionId);
  if (!a) return { ok: false, motivo: tm().motivos.noExiste };
  if (estado.bloqueadas.includes(a.id) && !estado.desbloqueadas.includes(a.id)) return { ok: false, motivo: tm().motivos.bloqueada };
  if (estado.activas.some((x) => x.id === a.id)) return { ok: false, motivo: tm().motivos.yaActiva };
  const falta = (a.requiere ?? []).filter((r) => !estado.activas.some((x) => x.id === r));
  if (falta.length) return { ok: false, motivo: tm().motivos.requiere(falta.join(", ")) };
  const choca = (a.incompatible ?? []).filter((r) => estado.activas.some((x) => x.id === r));
  if (choca.length) return { ok: false, motivo: tm().motivos.incompatible(choca.join(", ")) };
  if (!saldoBasta(estado, a.coste)) return { ok: false, motivo: tm().motivos.saldo };
  return { ok: true };
}

function duracionTurnos(a: Accion): number | undefined {
  const m = /(\d+)/.exec(a.duracion);
  return a.duracion.startsWith("permanente") || !m ? undefined : Number(m[1]);
}

/** Activa una acción. Sus efectos se aplican al activarla (con sus retardos y la saturación si se repite). */
export function activarAccion(estado: Estado, datos: Datos, accionId: string, zona?: string): Estado {
  const chequeo = puedeActivar(estado, datos, accionId);
  if (!chequeo.ok) throw new Error(chequeo.motivo);
  const a = datos.acciones.find((x) => x.id === accionId)!;
  const s = clonar(estado);
  const z = a.alcance === "zona" ? zona ?? zonaMasTensa(s) : undefined;
  const dur = duracionTurnos(a);
  const factor = saturacion(s, { accionId: a.id, zona: z }); // antes de anotar esta activación
  s.activas.push({ id: a.id, zona: z, desde: s.turno, hasta: dur ? s.turno + dur : undefined });
  cobrar(s, a.coste);
  programarEfectos(s, datos, escalar(a.efectos, factor), a.retardo, z, a.id);
  s.historial.push({ turno: s.turno, clase: "accion", id: a.id, tipo: a.tipo, zona: z });
  anotar(s, { clase: "accion", texto: tm().registro.activada(nombreAccion(datos, a.id), z) });
  return s;
}

/**
 * Desactivar devuelve la mitad del efecto: lo construido no se pierde del todo. Si otra medida activa
 * la requiere (`requiere` en acciones.json), se retira también, en cascada; queda anotado en el registro.
 */
export function desactivarAccion(estado: Estado, datos: Datos, accionId: string): Estado {
  const s = clonar(estado);
  retirarAccion(s, datos, accionId);
  return s;
}

/** `causa`: nombre (ya para mostrar) de la medida que se retira y arrastra a esta. */
function retirarAccion(s: Estado, datos: Datos, accionId: string, causa?: string): void {
  const act = s.activas.find((x) => x.id === accionId);
  const a = datos.acciones.find((x) => x.id === accionId);
  if (!act || !a) return;
  s.activas = s.activas.filter((x) => x.id !== accionId);
  aplicarEfectos(s, datos, a.efectos, act.zona, -0.5);
  const nombre = nombreAccion(datos, a.id);
  anotar(s, { clase: "accion", texto: causa ? tm().registro.cascada(nombre, causa) : tm().registro.desactivada(nombre) });
  retirarDependientes(s, datos, accionId, nombre);
}

/** Cascada: retira las medidas activas que requieren `accionId` (y, recursivamente, las que requieran esas). */
function retirarDependientes(s: Estado, datos: Datos, accionId: string, nombre: string): void {
  const dependientes = s.activas.filter((x) => datos.acciones.find((y) => y.id === x.id)?.requiere?.includes(accionId));
  for (const d of dependientes) retirarAccion(s, datos, d.id, nombre);
}

// ---------- Saturación ----------

/**
 * Rendimiento de una medida repetida en la misma zona: 1 / (1 + 0,5·n), donde n son los usos previos
 * del mismo tipo (opciones, con `tipo`) o de la misma acción (con `accionId`) en los últimos 6 turnos
 * y en esa zona. 1 = sin saturar. La interfaz avisa con «esta medida ya rinde un X %».
 */
export function saturacion(estado: Estado, q: { tipo?: string; accionId?: string; zona?: string }): number {
  if (!q.accionId && !q.tipo) return 1;
  const desde = estado.turno - (VENTANA_SATURACION - 1);
  const n = estado.historial.filter((h) =>
    h.turno >= desde &&
    h.zona === q.zona &&
    (q.accionId ? h.clase === "accion" && h.id === q.accionId : h.clase === "situacion" && h.tipo === q.tipo),
  ).length;
  return 1 / (1 + PESO_SATURACION * n);
}

/** Escala los efectos por un factor (saturación). Deltas fraccionarios. */
function escalar(efectos: Efectos, factor: number): Efectos {
  return Object.fromEntries(Object.entries(efectos).map(([k, d]): [string, number] => [k, d * factor]));
}

// ---------- Condiciones de opciones ----------

/** Minúsculas y sin tildes: así se comparan los textos de condición con los patrones. */
function normalizar(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Requisito de texto de la opción: si un patrón casa con su condición y ninguna de sus acciones
 * está activa (en la zona de la situación o en toda la ciudad), no se cumple.
 */
function condicionCumplida(estado: Estado, situacion: Situacion, opcion: Opcion, datos: Datos): Disponibilidad {
  if (!opcion.condicion) return { ok: true };
  const texto = normalizar(opcion.condicion);
  const enCurso = estado.situacion && estado.situacion.id === situacion.id ? estado.situacion.zona : undefined;
  const zona = enCurso ?? situacion.zona;
  for (const p of datos.condiciones) {
    if (!texto.includes(normalizar(p.contiene))) continue;
    const activa = estado.activas.some((a) => p.requiere_accion_alguna.includes(a.id) && (!a.zona || !zona || a.zona === zona));
    if (!activa) {
      const descripcion = paraMostrar(datos).condiciones.find((c) => c.contiene === p.contiene)?.descripcion ?? p.descripcion;
      return { ok: false, motivo: tm().motivos.noDisponible(descripcion.toLowerCase()), contiene: p.contiene };
    }
  }
  return { ok: true };
}

/** Si una opción se puede elegir. `motivo` va en el idioma actual; `contiene` es el patrón de condiciones.json que casó. */
export interface Disponibilidad {
  ok: boolean;
  motivo?: string;
  contiene?: string;
}

/**
 * ¿Se puede elegir esta opción ahora? Mira las condiciones de `docs/datos/condiciones.json` y, en modo adulto,
 * que el presupuesto alcance para su coste (la de no intervenir y las de coste cero siempre).
 * Si ninguna opción de la situación queda disponible, la de no intervenir (o la primera) sigue disponible,
 * para que la partida no se quede atascada. Ejemplo de motivo: «No disponible: hace falta educadores de calle activos».
 */
export function opcionDisponible(estado: Estado, situacion: Situacion, opcion: Opcion, datos: Datos = DATOS): Disponibilidad {
  const libre = (o: Opcion) => condicionCumplida(estado, situacion, o, datos).ok && saldoBasta(estado, o.coste, o.tipo === "no_intervenir");
  const respaldo = situacion.opciones.find((o) => o.tipo === "no_intervenir") ?? situacion.opciones[0];
  if (respaldo?.id === opcion.id && !situacion.opciones.some(libre)) return { ok: true };
  const chequeo = condicionCumplida(estado, situacion, opcion, datos);
  if (!chequeo.ok) return chequeo;
  if (!saldoBasta(estado, opcion.coste, opcion.tipo === "no_intervenir")) return { ok: false, motivo: tm().motivos.saldo };
  return { ok: true };
}

/** Opciones de la situación que se pueden elegir ahora. */
export function opcionesDisponibles(estado: Estado, situacion: Situacion, datos: Datos = DATOS): Opcion[] {
  return situacion.opciones.filter((o) => opcionDisponible(estado, situacion, o, datos).ok);
}

// ---------- Desplazamiento ----------

/** Malestar de una zona (0-100): cuanto más alto, peor. Decide a dónde se va un problema. */
function malestarZona(z: Valores): number {
  return (100 - z.convivencia + z.ruido + (100 - z.limpieza) + (100 - z.seguridad_noche)) / 4;
}

/** Consells vecinos de una zona, según docs/datos/mapa/vecindad.json. Copia: se puede modificar. */
export function vecinosDe(zona: string, datos: Datos = DATOS): string[] {
  return [...(datos.vecindad[zona] ?? [])];
}

/** Zonas destino: la vecina de menor malestar («vecina_mas_tranquila») o todas. Solo las que tienen datos. */
function destinosDesplazamiento(s: Estado, datos: Datos, origen: string, a: Desplaza["a"]): string[] {
  const vecinas = vecinosDe(origen, datos).filter((z) => s.zonas[z]);
  if (a === "todas_vecinas") return vecinas;
  const menor = [...vecinas].sort((x, y) => malestarZona(s.zonas[x]) - malestarZona(s.zonas[y]) || x.localeCompare(y))[0];
  return menor ? [menor] : [];
}

/**
 * Vecina a la que se va un problema que sale de `zona`: la de menor malestar. Es el criterio canónico de
 * desplazamiento (sanciones, reglas y visita guiada). Pura. Undefined si la zona no tiene vecinas con datos.
 */
export function vecinaDestino(estado: Estado, datos: Datos, zona: string): string | undefined {
  return destinosDesplazamiento(estado, datos, zona, "vecina_mas_tranquila")[0];
}

function nombreZona(datos: Datos, id: string): string {
  return paraMostrar(datos).zonas.find((z) => z.id === id)?.nombre ?? id;
}

/** Anota el desplazamiento (lista de la interfaz, últimos 20) y el mensaje del turno. */
function registrarDesplazamiento(s: Estado, datos: Datos, desde: string, a: string, motivo: string, clase: Desplazamiento["clase"]): void {
  const d: Desplazamiento = { turno: s.turno, desde, a, motivo, clase };
  s.desplazamientos = [...s.desplazamientos, d].slice(-MAX_DESPLAZAMIENTOS);
  anotar(s, { clase: "desplaza", texto: tm().registro.desplaza(nombreZona(datos, desde), nombreZona(datos, a)) });
}

/** Zona de la última decisión de tipo sanción del historial. */
function ultimaZonaSancion(s: Estado): string | undefined {
  return s.historial.filter((h) => h.clase === "situacion" && h.tipo === "sancion").at(-1)?.zona;
}

/**
 * Regla con `desplaza` (R003, R006): sus efectos recaen en la vecina, no en el origen.
 * Si la regla es global (sin zona, como R003), el origen es la zona de la última sanción.
 */
function desplazarRegla(s: Estado, datos: Datos, nombre: string, d: Desplaza, zona: string | undefined): void {
  const origen = zona ?? ultimaZonaSancion(s);
  if (!origen) return;
  for (const destino of destinosDesplazamiento(s, datos, origen, d.a)) {
    aplicarEfectos(s, datos, d.efectos, destino);
    registrarDesplazamiento(s, datos, origen, destino, nombre, "regla");
  }
}

/** Reparto de los efectos de una sanción: lo que se queda en la zona y lo que se va a la vecina. */
interface Reparto {
  quedan: Efectos;
  se_van: Efectos;
  destino?: string;
  motivo?: string;
}

/**
 * Sanción en botellón, ruido, ocio, fiesta, grafiti o patinete (tema de la situación): con probabilidad 0,5
 * (RNG del estado) el problema «se va» a la vecina más tranquila. Lo que se va es la mitad del efecto negativo
 * sobre ruido o convivencia («negativo» es ruido positivo y convivencia negativa). Si la sanción no tiene
 * efecto negativo sobre ellos, se va el problema de fondo (PROBLEMA_DE_FONDO). Lo demás se queda en la zona.
 * Devuelve lo que se queda y lo que se va.
 */
function partirSancion(s: Estado, datos: Datos, sit: Situacion, op: Opcion, efectos: Efectos, zona: string, factor: number): Reparto {
  const sinMover: Reparto = { quedan: efectos, se_van: {} };
  if (op.tipo !== "sancion" || !TEMA_DESPLAZA.test(normalizar(`${sit.tema ?? ""} ${sit.titulo}`))) return sinMover;
  const quedan: Efectos = { ...efectos };
  let seVan: Efectos = {};
  for (const k of ["ruido", "convivencia"]) {
    const d = efectos[k] ?? 0;
    const malo = k === "ruido" ? Math.max(0, d) : Math.min(0, d);
    if (malo !== 0) {
      quedan[k] = d - malo / 2;
      seVan[k] = malo / 2;
    }
  }
  if (!Object.keys(seVan).length) seVan = escalar(PROBLEMA_DE_FONDO, factor);
  const [r, rng] = siguiente(s.rng);
  s.rng = rng;
  if (r >= PROB_DESPLAZAMIENTO_SANCION) return sinMover;
  const destino = vecinaDestino(s, datos, zona);
  if (!destino) return sinMover;
  return { quedan, se_van: seVan, destino, motivo: tm().registro.sancion(tituloDe(datos, sit)) };
}

// ---------- Reglas ----------

const cacheAst = new Map<string, { resto: Nodo | null; minimo: number; zonal: boolean }>();
function compilar(expr: string) {
  let c = cacheAst.get(expr);
  if (!c) {
    const ast = analizar(expr);
    const { resto, minimo } = separarTurnos(ast);
    c = { resto, minimo, zonal: usaZona(ast) };
    cacheAst.set(expr, c);
  }
  return c;
}

function contexto(s: Estado, datos: Datos, zona: string | undefined): Contexto {
  const glob = indicadoresGlobales(s);
  return {
    variable(ruta) {
      const [a, b] = ruta;
      if (a === "zona") return b === "id" ? zona ?? "" : (zona ? s.zonas[zona][b] : glob[b]) ?? 0;
      if (a === "global") {
        if (b === "mantenimiento_total") return mantenimientoTotal(s, datos);
        if (b === "satisfaccion_media" || b === "satisfaccion_min") {
          const v = Object.values(satisfaccionPerfiles(s, datos));
          return b === "satisfaccion_media" ? v.reduce((x, y) => x + y, 0) / v.length : Math.min(...v);
        }
        return glob[b] ?? 0;
      }
      return 0;
    },
    funcion(nombre, args, nombrados): Valor {
      const ultimos = Number(nombrados.ultimos ?? 3);
      const recientes = s.historial.filter((h) => h.clase === "situacion" || h.clase === "accion").slice(-ultimos);
      switch (nombre) {
        case "accion.activa": return s.activas.some((x) => x.id === String(args[0]) && (!zona || !x.zona || x.zona === zona));
        case "evento.activo": return s.eventosActivos.includes(String(args[0]));
        case "historial.tipo": return recientes.filter((h) => h.tipo === String(args[0])).length;
        case "historial.accion_repetida": {
          const ids = recientes.map((h) => h.id);
          return ids.length ? Math.max(...ids.map((id) => ids.filter((x) => x === id).length)) : 0;
        }
        case "historial.zonas": return new Set(s.historial.filter((h) => h.id === String(args[0])).map((h) => h.zona)).size;
        default: return false; // función desconocida: la regla no dispara
      }
    },
  };
}

/** ¿La regla cambia algo? Sin efectos, desplazamiento, desbloqueos ni bloqueos es solo texto (p. ej. R005). */
function tieneEfecto(r: Regla): boolean {
  return Object.keys(r.efectos ?? {}).length > 0 || Boolean(r.desplaza || r.desbloquea?.length || r.bloquea?.length);
}

/** Evalúa todas las reglas y aplica las que disparan. Las reglas sin efecto solo explican y no disparan. */
export function evaluarReglas(estado: Estado, datos: Datos): Estado {
  const s = clonar(estado);
  for (const r of datos.reglas) {
    if (!tieneEfecto(r)) continue;
    if (r.una_vez && s.reglasUnaVez.includes(r.id)) continue;
    let c;
    try { c = compilar(r.si_expr); } catch { continue; }
    const zonas = c.zonal ? Object.keys(s.zonas) : [undefined];
    for (const z of zonas) {
      const clave = `${r.id}|${z ?? "ciudad"}`;
      const cumple = c.resto ? Boolean(evaluar(c.resto, contexto(s, datos, z))) : true;
      s.contadores[clave] = cumple ? (s.contadores[clave] ?? 0) + 1 : 0;
      // Un bloqueo de una regla repetible se levanta cuando deja de cumplirse (p. ej. R038 al bajar el mantenimiento).
      if (!cumple && !r.una_vez && r.bloquea?.length) s.bloqueadas = s.bloqueadas.filter((b) => !r.bloquea!.includes(b));
      if (!cumple || s.contadores[clave] < Math.max(1, c.minimo)) continue;
      if ((s.enfriamiento[clave] ?? -1) > s.turno) continue;
      // Dispara
      // Regla de zona: solo afecta a los vecinos que viven o pasan por ella.
      if (r.efectos) aplicarEfectos(s, datos, r.efectos, z, 1, z ? 0 : 0.5);
      // Nombre y texto de la regla en el idioma actual (la lógica usa los campos en castellano de `datos`).
      const mostrada = paraMostrar(datos).reglas.find((x) => x.id === r.id);
      const nombre = mostrada?.nombre ?? r.nombre;
      for (const d of r.desbloquea ?? []) {
        if (d.startsWith("FIN_")) { if (!s.finales.includes(d)) s.finales.push(d); }
        else if (!s.desbloqueadas.includes(d)) s.desbloqueadas.push(d);
      }
      for (const b of r.bloquea ?? []) if (!s.bloqueadas.includes(b)) s.bloqueadas.push(b);
      s.enfriamiento[clave] = s.turno + ENFRIAMIENTO_REGLA;
      s.historial.push({ turno: s.turno, clase: "regla", id: r.id, zona: z });
      anotar(s, { clase: "regla", texto: tm().registro.regla(nombre, z, mostrada?.entonces ?? r.entonces) });
      if (r.desplaza) desplazarRegla(s, datos, nombre, r.desplaza, z);
      if (r.una_vez) { s.reglasUnaVez.push(r.id); break; }
    }
  }
  return s;
}

// ---------- Eventos ----------

function lanzarEventos(s: Estado, datos: Datos): void {
  s.eventosActivos = [];
  const m = mes(s);
  const primeraSemanaDelMes = mes({ ...s, turno: s.turno - 1 }) !== m || s.turno === 0;
  for (const e of datos.eventos) {
    let ocurre = false;
    const cuando = e.cuando.toLowerCase();
    const ESTACIONES = ["primavera", "verano", "otoño", "invierno"];
    const tieneMes = MESES.some((x) => cuando.includes(x));
    const tieneEstacion = ESTACIONES.some((x) => cuando.includes(x));
    if (!tieneMes && !tieneEstacion && cuando !== "aleatorio") continue; // fecha sin fijar: no se lanza sola
    const enSuMes = tieneMes ? cuando.includes(m) : tieneEstacion ? cuando.includes(estacion(m)) : true;
    if (!enSuMes) continue;
    if (cuando === "aleatorio" || e.probabilidad !== undefined) {
      // Aleatorio, o probable dentro de su mes (p. ej. ola de calor en julio): tirada cada semana.
      const [r, n] = siguiente(s.rng);
      s.rng = n;
      ocurre = r < (e.probabilidad ?? 0.05);
    } else {
      // De calendario: la primera semana de su mes (o del primer mes de su estación).
      const primerMesEstacion = ["marzo", "junio", "septiembre", "diciembre"].includes(m);
      ocurre = primeraSemanaDelMes && (tieneMes || primerMesEstacion);
    }
    if (!ocurre) continue;
    s.eventosActivos.push(e.id);
    aplicarEfectos(s, datos, e.efectos, e.zona === "ciudad" ? undefined : e.zona);
    s.historial.push({ turno: s.turno, clase: "evento", id: e.id, zona: e.zona });
    const nombre = nombreEvento(datos, e.id);
    anotar(s, { clase: "evento", texto: tm().registro.evento(nombre), nombre });
  }
}

// ---------- Turno ----------

/**
 * Avanza una semana:
 * 1. pendientes y caducidad de acciones, 2. inercia, 3. eventos, 4. reglas,
 * 5. vecinos, 6. presupuesto, 7. nueva situación.
 */
export function avanzarTurno(estado: Estado, datos: Datos): Estado {
  if (partidaTerminada(estado)) { const fin = clonar(estado); fin.situacion = undefined; return fin; }
  let s = clonar(estado);
  s.turno += 1;
  s.registro = [];
  s.mensajes = [];

  // 1. Efectos retardados que vencen y acciones que caducan.
  const vencen = s.pendientes.filter((p) => p.turno <= s.turno);
  s.pendientes = s.pendientes.filter((p) => p.turno > s.turno);
  for (const p of vencen) aplicarEfectos(s, datos, { [p.clave]: p.delta }, p.zona);
  const caducan = s.activas.filter((x) => x.hasta !== undefined && x.hasta <= s.turno);
  s.activas = s.activas.filter((x) => x.hasta === undefined || x.hasta > s.turno);
  for (const a of caducan) {
    const nombre = nombreAccion(datos, a.id);
    anotar(s, { clase: "termina", texto: tm().registro.termina(nombre) });
    // Las medidas que requerían la que caduca se retiran en cascada, igual que al desactivarla a mano.
    retirarDependientes(s, datos, a.id, nombre);
  }

  // 2. Inercia: sin intervención, cada indicador vuelve un 8 % hacia su punto de equilibrio.
  for (const z of Object.values(s.zonas)) {
    for (const ind of INDICADORES_ZONA) {
      const eq = ind === "ruido" ? 40 : 55;
      z[ind] = limitar(z[ind] + (eq - z[ind]) * INERCIA);
    }
  }

  // 3-5.
  lanzarEventos(s, datos);
  s = evaluarReglas(s, datos);
  recalcularVecinos(s, datos);

  // 6. Presupuesto del modo adulto: ingreso semanal menos mantenimiento (el infantil no tiene presupuesto).
  // El saldo puede quedar en negativo por el mantenimiento. No se retira nada: se avisa al frente del registro
  // (partida.ts muestra solo los 4 primeros mensajes como avisos).
  if (s.modo === "adulto") {
    s.presupuesto += PRESUPUESTO_POR_TURNO - mantenimientoTotal(s, datos);
    if (s.presupuesto < 0) anotar(s, { clase: "saldo", texto: tm().registro.saldoNegativo }, true);
  }

  // 7. Acabada la partida (semana 52 o un final), no se abre otra situación.
  if (partidaTerminada(s)) { s.situacion = undefined; return s; }
  return elegirSituacion(s, datos);
}

export function partidaTerminada(s: Estado): boolean {
  return s.turno >= TURNOS_POR_PARTIDA || s.finales.length > 0;
}

// ---------- Visita guiada (demo) ----------

/** Efectos por defecto de un desplazamiento forzado: un poco más de ruido en la vecina y menos convivencia. */
const EFECTOS_DESPLAZAMIENTO_FORZADO: Efectos = { ruido: 1, convivencia: -1 };

/**
 * Fuerza la situación `id` (adulta o infantil) para la visita guiada. Sin `zona`, usa la de la propia
 * situación o, si no tiene, la más tensa. Marca la situación como usada. Lanza si el id o la zona no existen.
 */
export function forzarSituacion(estado: Estado, datos: Datos, id: string, zona?: string): Estado {
  if (partidaTerminada(estado)) throw new Error(tm().errores.terminada);
  const sit = buscarSituacion(datos, id);
  if (!sit) throw new Error(tm().errores.situacionNoEncontrada(id));
  const s = clonar(estado);
  const z = zona ?? sit.zona ?? zonaMasTensa(s);
  if (!s.zonas[z]) throw new Error(tm().errores.zonaNoEncontrada(z));
  s.situacion = { id: sit.id, zona: z };
  s.usadas[sit.id] = s.turno;
  return s;
}

/**
 * Fuerza un desplazamiento para la visita guiada: el problema se va de `desde` a su vecina más tranquila
 * (la misma elección que en las sanciones), esa zona recibe `efectos` y el desplazamiento queda anotado.
 * Lanza si `desde` no tiene vecinas con datos.
 */
export function forzarDesplazamiento(
  estado: Estado,
  datos: Datos,
  desde: string,
  motivo: string,
  efectos: Efectos = EFECTOS_DESPLAZAMIENTO_FORZADO,
): Estado {
  const s = clonar(estado);
  const destino = vecinaDestino(s, datos, desde);
  if (!destino) throw new Error(tm().errores.sinVecina(desde));
  aplicarEfectos(s, datos, efectos, destino);
  registrarDesplazamiento(s, datos, desde, destino, motivo, "visita");
  return s;
}
