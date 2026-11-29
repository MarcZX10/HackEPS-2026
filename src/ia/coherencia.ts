// Coherencia de las respuestas de la IA con lo que pidió la interfaz y con los números del motor.
// Pura: la usa la ruta /api/ia y los tests. Sin red ni React.

import type { Reacciones } from "./esquemas";

/** Solo se aceptan respuestas de los ids pedidos, una vez por id y en el orden pedido. */
export function soloPedidos<T extends { id: string }>(lista: readonly T[], ids: readonly string[]): T[] {
  const vistos = new Set<string>();
  const salida: T[] = [];
  for (const id of ids) {
    const x = lista.find((e) => e.id === id);
    if (x && !vistos.has(id)) {
      vistos.add(id);
      salida.push(x);
    }
  }
  return salida;
}

/**
 * Reacciones pedidas y con postura coherente con el cambio de memoria del vecino:
 * «a favor» con cambio negativo pasa a «en contra», y «en contra» con cambio positivo pasa a «a favor».
 * El resto de casos (dividida, o cambio cero o ausente) no se toca.
 */
export function ajustarReacciones(
  reacciones: readonly Reacciones["reacciones"][number][],
  ids: readonly string[],
  cambios: Record<string, number>,
): Reacciones["reacciones"] {
  return soloPedidos(reacciones, ids).map((r) => {
    const d = cambios[r.id] ?? 0;
    if (r.postura === "a favor" && d < 0) return { ...r, postura: "en contra" };
    if (r.postura === "en contra" && d > 0) return { ...r, postura: "a favor" };
    return r;
  });
}
