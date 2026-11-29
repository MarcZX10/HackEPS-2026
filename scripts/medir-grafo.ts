// Diagnóstico: cuánto tarda en construirse el grafo de calles (se hace al cargar el mapa).
// Uso: npx tsx scripts/medir-grafo.ts
import calles from "../docs/datos/mapa/calles.json";
import { crearGrafo } from "../src/lib/red-calles";
/* eslint-disable @typescript-eslint/no-explicit-any */
const C = (calles as any).calles;
for (let i = 0; i < 4; i++) {
  const a = performance.now();
  const g = crearGrafo(C);
  console.log(`crearGrafo ${(performance.now() - a).toFixed(1)} ms · ${g.nodos.length} nodos`);
}
