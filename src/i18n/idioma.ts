// Idiomas de la interfaz. El catalán es el idioma por defecto; el castellano es el de los datos fuente
// (docs/datos/*.json), que es lo que usa el motor para sus cálculos: traducir nunca cambia un resultado.
// Cómo se traduce cada cosa: docs/juego/idiomas.md.

export type Idioma = "ca" | "es" | "en";

export const IDIOMA_INICIAL: Idioma = "ca";

/** En su propio idioma, como se muestran en el selector. `bcp47` es para Intl y el atributo lang. */
export const IDIOMAS: { id: Idioma; nombre: string; bcp47: string }[] = [
  { id: "ca", nombre: "Català", bcp47: "ca-ES" },
  { id: "es", nombre: "Castellano", bcp47: "es-ES" },
  { id: "en", nombre: "English", bcp47: "en-GB" },
];

export const esIdioma = (x: unknown): x is Idioma => x === "ca" || x === "es" || x === "en";

export const bcp47 = (i: Idioma) => IDIOMAS.find((x) => x.id === i)!.bcp47;

// Idioma actual para el código que no es React (textos que arman el motor, la IA sin conexión o el mapa).
// Lo fija el store de src/i18n/estado.ts; los tests lo fijan en src/i18n/preparar-tests.ts.
let actual: Idioma = IDIOMA_INICIAL;
export const idiomaActual = (): Idioma => actual;
export function fijarIdiomaActual(i: Idioma) {
  actual = i;
}
