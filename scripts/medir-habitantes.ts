// Diagnóstico: genera habitantes de ejemplo y mide cuánto cuesta calcular sus estadísticas.
// Uso: npx tsx scripts/medir-habitantes.ts
import { DATOS, crearPartida, estadoHabitante, generarHabitante } from "../src/motor";
const estado = crearPartida(DATOS, 2026);
for (const [i, perfil, zona] of [[1, "P5", "Z01"], [2, "P2", "Z06"], [3, "P6", "Z12"]] as const) {
  const h = generarHabitante(DATOS, `H${i}`, i * 977, perfil, zona, ["Z02"]);
  console.log(h.nombre, h.edad, h.pronombres, "·", h.historia, "· Le preocupa:", h.preocupacion, "·", estadoHabitante(h, estado, DATOS));
}
const a = performance.now();
const hs = Array.from({ length: 1200 }, (_, i) => generarHabitante(DATOS, `H${i}`, i * 31 + 7, ["P1", "P2", "P5", "P6", "P13"][i % 5], "Z0" + (1 + (i % 9))));
const b = performance.now();
for (const h of hs) estadoHabitante(h, estado, DATOS);
console.log(`generar 1200: ${(b - a).toFixed(1)} ms · estadísticas 1200: ${(performance.now() - b).toFixed(1)} ms`);
