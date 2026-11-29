// Diccionarios de la interfaz. Cada área tiene el suyo en src/i18n/textos/<area>.ts, con los tres idiomas:
//
//   export const cabecera = definir({
//     es: { semana: (n: number, total: number) => `Semana ${n} de ${total}`, ajustes: "Ajustes" },
//     ca: { semana: (n, total) => `Setmana ${n} de ${total}`, ajustes: "Configuració" },
//     en: { semana: (n, total) => `Week ${n} of ${total}`, ajustes: "Settings" },
//   });
//
// El castellano define la forma; TypeScript obliga a que ca y en tengan las mismas claves y firmas.
// En un componente:  const t = useT(cabecera);  ...  {t.semana(3, 52)}
// Fuera de React (motor, IA sin conexión, mapa):  tx(cabecera).semana(3, 52)  (idioma actual).

import { idiomaActual, type Idioma } from "./idioma";
import { useIdioma } from "./estado";

/** Valores de un diccionario: textos o funciones que devuelven texto (para números, nombres y plurales). */
type Valor = string | readonly string[] | ((...args: never[]) => string) | { readonly [k: string]: Valor };
export type Diccionario<T> = { es: T; ca: T; en: T };

/** Comprueba en tiempo de compilación que los tres idiomas tienen la misma forma que el castellano. */
export function definir<T extends { readonly [k: string]: Valor }>(d: { es: T; ca: NoInfer<T>; en: NoInfer<T> }): Diccionario<T> {
  return d;
}

/** Textos de un área en el idioma elegido; el componente se vuelve a pintar al cambiar de idioma. */
export function useT<T>(d: Diccionario<T>): T {
  return d[useIdioma((s) => s.idioma)];
}

/** Lo mismo fuera de React, con el idioma actual. */
export function tx<T>(d: Diccionario<T>, idioma: Idioma = idiomaActual()): T {
  return d[idioma];
}
