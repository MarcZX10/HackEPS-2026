// Filtro de salida: si la IA devuelve un insulto o una expresión discriminatoria, la salida se descarta
// y se usa el texto sin conexión. La lista es corta y solo tiene términos claramente ofensivos o de odio.
// No es un moderador completo: es una red de seguridad para el juego, no sustituye a las normas del prompt.

/** Pasa a minúsculas y quita tildes: «Maricón» y «maricon» cuentan igual. */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/**
 * Expresiones en forma normalizada (sin tildes), en regex sin límites de palabra. Los espacios valen por
 * cualquier cantidad de espacios. Castellano y catalán.
 */
const EXPRESIONES = [
  // Insultos
  "hijos? de puta", "hijoputas?", "gilipollas", "subnormales?", "imbeciles?", "idiotas?",
  // Insultos y expresiones discriminatorias (orientación sexual, origen, discapacidad)
  "maricon(?:es)?", "sudacas?", "negratas?", "mongolos?", "retrasado mental",
  "(?:moros?|gitanos?|negros?|chinos?|panchitos?|judios?) de mierda",
  // Catalán
  "fills? de puta", "cabrons?", "cabro", "maricons?", "(?:moros?|gitanos?|negres?|xinos?|jueus?) de merda",
].map((e) => e.replace(/ /g, "\\s+"));

const PATRON = new RegExp(`\\b(?:${EXPRESIONES.join("|")})\\b`);

/** True si el texto contiene alguna de las expresiones de la lista. */
export function contieneTerminoOfensivo(texto: string): boolean {
  return PATRON.test(normalizar(texto));
}

/** Todas las cadenas de un valor (sueltas, o dentro de objetos y listas, a cualquier profundidad). */
export function textosDe(valor: unknown): string[] {
  if (typeof valor === "string") return [valor];
  if (Array.isArray(valor)) return valor.flatMap(textosDe);
  if (valor && typeof valor === "object") return Object.values(valor).flatMap(textosDe);
  return [];
}

/** True si algún texto de la salida de la IA contiene una expresión de la lista. */
export function salidaOfensiva(valor: unknown): boolean {
  return textosDe(valor).some(contieneTerminoOfensivo);
}
