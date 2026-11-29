// Números, euros y fechas en el idioma actual (Intl). Fuera de React usa el idioma actual;
// en un componente, pásale el idioma de useIdioma para que se repinte al cambiarlo.

import { bcp47, idiomaActual, type Idioma } from "./idioma";

const cache = new Map<string, Intl.NumberFormat>();
function formateador(idioma: Idioma, clave: string, opciones: Intl.NumberFormatOptions) {
  const k = `${idioma}|${clave}`;
  let f = cache.get(k);
  if (!f) cache.set(k, (f = new Intl.NumberFormat(bcp47(idioma), opciones)));
  return f;
}

/** 1240 → «1.240» (ca, es) o «1,240» (en). Con useGrouping "always" para que 4 cifras también lleven separador. */
export const numero = (n: number, idioma: Idioma = idiomaActual()) =>
  formateador(idioma, "n", { maximumFractionDigits: 0, useGrouping: "always" }).format(n);

/** 120 → «120 €» (ca, es) o «€120» (en). */
export const euros = (n: number, idioma: Idioma = idiomaActual()) =>
  formateador(idioma, "eur", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
