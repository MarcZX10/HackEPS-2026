// Tipos del motor. Los datos vienen de docs/datos/*.json (fuente única).

export type Efectos = Record<string, number>;
export type Coste = "cero" | "bajo" | "medio" | "medio-alto" | "alto" | "ahorro";
export type Franja = "manana" | "tarde" | "noche" | "madrugada";
/** Franja de una situación: además de las de la rutina, «dia» y «todo el dia» (docs/datos/situaciones.json). */
export type FranjaSituacion = Franja | "dia" | "todo el dia";

export interface Perfil {
  id: string;
  nombre: string;
  demo?: boolean;
  valora?: string[];
  le_molesta?: string[];
  indicadores_clave: string[];
  nota?: string;
}

export interface Indicador {
  id: string;
  nombre: string;
  rango?: [number, number];
  mejor: "alto" | "bajo";
  por_perfil?: boolean;
}

export interface Zona {
  id: string;
  consell: number;
  nombre: string;
  espacios: { nombre: string; tipo: string; verificado: boolean; nota?: string }[];
}

export interface Opcion {
  id: string;
  texto: string;
  tipo?: string;
  coste: Coste;
  efectos: Efectos;
  retardo?: Record<string, number>;
  condicion?: string;
  nota?: string;
  consecuencia_larga?: string;
  /** Modo infantil: icono de la opción (nombre de Lucide, ver componentes/iconos.tsx) y frase de cada personaje (id de perfil -> frase). */
  icono?: string;
  reacciones?: Record<string, string>;
}

export interface Situacion {
  id: string;
  titulo: string;
  tema?: string;
  zona?: string;
  lugar?: string;
  franja: FranjaSituacion;
  temporada?: string;
  perfiles: string[];
  descripcion: string;
  opciones: Opcion[];
  trade_off: string;
  evento?: string;
  encadena?: string[];
  pacte?: string;
  validado?: boolean;
  demo?: boolean;
  /** Modo infantil: pregunta en voz de niño o niña. */
  pregunta?: string;
}

export interface Accion {
  id: string;
  nombre: string;
  ambito: string;
  tipo: string;
  descripcion: string;
  real: boolean;
  alcance: "zona" | "ciudad";
  coste: Coste;
  coste_mantenimiento: "cero" | "bajo" | "medio" | "alto";
  duracion: string; // "permanente" | "N turnos"
  efectos: Efectos;
  retardo?: Record<string, number>;
  efectos_secundarios: string;
  requiere?: string[];
  incompatible?: string[];
  pacte?: string;
}

export interface Evento {
  id: string;
  nombre: string;
  tipo: "calendario" | "clima" | "social" | "aleatorio";
  cuando: string; // mes en castellano o "aleatorio"
  fecha_verificada: boolean;
  zona: string; // "Zxx" | "ciudad"
  probabilidad?: number;
  descripcion: string;
  efectos: Efectos;
  modifica?: string;
}

/** Desplazamiento de un problema a una zona vecina: los efectos recaen allí, no en la zona de origen. */
export interface Desplaza {
  efectos: Efectos;
  /** vecina_mas_tranquila: la de menor malestar. todas_vecinas: cada una recibe los efectos. */
  a: "vecina_mas_tranquila" | "todas_vecinas";
}

export interface Regla {
  id: string;
  nombre: string;
  si: string;
  si_expr: string;
  entonces: string;
  efectos?: Efectos;
  desplaza?: Desplaza;
  desbloquea?: string[];
  bloquea?: string[];
  una_vez: boolean;
}

export interface Rasgo {
  id: string;
  nombre: string;
  bajo: string;
  alto: string;
}

export interface Necesidad {
  id: string;
  nombre: string;
  fuentes: Record<string, number>;
  modulador?: string;
  franjas?: string[];
}

export interface Vecino {
  id: string;
  nombre: string;
  edad: number;
  pronombres: string;
  perfil: string;
  zona_casa: string;
  rasgos: Record<string, number>;
  pesos_necesidades: Record<string, number>;
  necesidades: Record<string, number>;
  animo: number;
  rutina: { franja: Franja; zona: string; lugar: string; actividad: string }[];
  relaciones: { con: string; tipo: string; intensidad: number }[];
  historia: string;
  voz: string;
  preocupacion: string;
  demo: boolean;
}

export type Modo = "adulto" | "infantil";

/** Personaje del modo infantil: una cara conocida que representa a un perfil. */
export interface Personaje {
  id: string;
  nombre: string;
  /** Nombre del icono de Lucide (ver componentes/iconos.tsx). */
  icono: string;
  perfil: string;
  descripcion: string;
}

/** Requisito de una opción según su texto de condición (docs/datos/condiciones.json). */
export interface PatronCondicion {
  /** Texto a buscar en la condición, en minúsculas y sin tildes. */
  contiene: string;
  /** Basta con que una de estas acciones esté activa (en la zona de la situación o en toda la ciudad). */
  requiere_accion_alguna: string[];
  descripcion: string;
}

/** Guion de la visita guiada de 3 minutos (docs/datos/demo.json): situaciones reales y opciones fijas. */
export interface GuionDemo {
  semilla: number;
  botellon: { situacion: string; zona: string; opcionSancion: string; opcionMediacion: string };
  segunda: { situacion: string; zona: string; opcionMediacion: string };
  infantil: { situacion: string; opcion: string };
}

export interface Datos {
  /** Vecindad real entre consells (docs/datos/mapa/vecindad.json). */
  vecindad: Record<string, string[]>;
  /** Guion de la visita guiada (docs/datos/demo.json). */
  demo: GuionDemo;
  /** Requisitos de opciones según su texto de condición. */
  condiciones: PatronCondicion[];
  situacionesInfantiles: Situacion[];
  personajes: Personaje[];
  perfiles: Perfil[];
  indicadores: Indicador[];
  zonas: Zona[];
  situaciones: Situacion[];
  acciones: Accion[];
  eventos: Evento[];
  reglas: Regla[];
  rasgos: Rasgo[];
  necesidades: Necesidad[];
  vecinos: Vecino[];
}

// ---------- Estado de la partida ----------

export type Valores = Record<string, number>; // indicador -> 0..100

export interface VecinoEstado {
  necesidades: Record<string, number>;
  animo: number;
  memoria: number; // efecto acumulado de las decisiones; decae cada turno
  ultimoCambio: number; // variación del ánimo en el último turno
}

export interface AccionActiva {
  id: string;
  zona?: string;
  desde: number;
  hasta?: number; // turno en que expira (excluido)
}

export interface Pendiente {
  turno: number;
  zona?: string; // sin zona = toda la ciudad
  clave: string;
  delta: number;
  origen: string;
}

export interface EntradaHistorial {
  turno: number;
  clase: "situacion" | "accion" | "evento" | "regla";
  id: string;
  opcion?: string;
  tipo?: string; // tipo de medida (sancion, mediacion...)
  zona?: string;
}

/** Un problema que se va de una zona a otra. Lo dibuja la interfaz como flecha. */
export interface Desplazamiento {
  turno: number;
  desde: string; // zona de origen (Zxx)
  a: string; // zona de destino (Zxx)
  /** Texto para mostrar, en el idioma en que se produjo. Para clasificarlo usar `clase`, no el texto. */
  motivo: string;
  /** Qué lo causó: una sanción, una regla o una visita guiada. No depende del idioma. */
  clase: "sancion" | "regla" | "visita";
}

/** Clase de una línea del registro semanal. La interfaz decide por ella (aviso, color), nunca por el texto. */
export type ClaseMensaje = "evento" | "termina" | "saldo" | "regla" | "accion" | "decision" | "desplaza";

/** Una línea del registro: su clase y su texto para mostrar. `nombre` (solo eventos) es el nombre del evento sin prefijo. */
export interface Mensaje {
  clase: ClaseMensaje;
  texto: string;
  nombre?: string;
}

export interface Estado {
  modo: Modo;
  turno: number; // 0 = primera semana de enero
  semilla: number;
  rng: number;
  zonas: Record<string, Valores>;
  vecinos: Record<string, VecinoEstado>;
  activas: AccionActiva[];
  bloqueadas: string[];
  desbloqueadas: string[];
  eventosActivos: string[];
  pendientes: Pendiente[];
  historial: EntradaHistorial[];
  contadores: Record<string, number>; // reglas con "turnos >= N", clave regla|zona
  enfriamiento: Record<string, number>; // regla|zona -> turno desde el que puede volver a disparar
  reglasUnaVez: string[];
  finales: string[];
  presupuesto: number;
  situacion?: { id: string; zona: string };
  usadas: Record<string, number>; // situacion -> último turno en que salió
  encadenadas: string[]; // situaciones desbloqueadas por decisiones previas
  registro: string[]; // mensajes legibles del último turno (para la UI y la IA): el texto de `mensajes`
  mensajes: Mensaje[]; // el mismo registro con la clase de cada línea (la interfaz lo usa para los avisos)
  desplazamientos: Desplazamiento[]; // últimos 20
}
