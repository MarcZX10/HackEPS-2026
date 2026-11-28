// RNG determinista (mulberry32). El estado vive en Estado.rng para que la partida sea reproducible.

export function siguiente(rng: number): [number, number] {
  let t = (rng + 0x6d2b79f5) | 0;
  let r = Math.imul(t ^ (t >>> 15), 1 | t);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  const valor = ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  t = t >>> 0;
  return [valor, t];
}

/** Elige un elemento según pesos. Devuelve [índice, nuevo estado del rng]. */
export function elegirPonderado(pesos: number[], rng: number): [number, number] {
  const total = pesos.reduce((a, b) => a + Math.max(0, b), 0);
  const [r, nuevo] = siguiente(rng);
  if (total <= 0) return [-1, nuevo];
  let objetivo = r * total;
  for (let i = 0; i < pesos.length; i++) {
    objetivo -= Math.max(0, pesos[i]);
    if (objetivo < 0) return [i, nuevo];
  }
  return [pesos.length - 1, nuevo];
}
