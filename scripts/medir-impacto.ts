// Diagnóstico: cuánto mueven las decisiones el ánimo y los indicadores.
// Uso: npx tsx scripts/medir-impacto.ts [semilla]
import { DATOS, avanzarTurno, buscarSituacion, crearPartida, decidir, elegirSituacion, opcionesDisponibles, type Estado } from "../src/motor";
const semilla = Number(process.argv[2] ?? 2026);
const media = (s: Estado) => Object.values(s.vecinos).reduce((a, v) => a + v.animo, 0) / Object.keys(s.vecinos).length;
const indZona = (s: Estado, z: string) => Object.entries(s.zonas[z]).filter(([k]) => k !== "ruido").reduce((a, [, v]) => a + v, 0) / (Object.keys(s.zonas[z]).length - 1);
/** Suma de efectos de una opción (perfiles e indicadores; el ruido cuenta al revés). */
const valor = (ef: Record<string, number>) => Object.entries(ef).reduce((a, [k, d]) => a + (k === "ruido" ? -d : d), 0);

function partida(estrategia: "peor" | "mejor" | "nada") {
  let s = elegirSituacion(crearPartida(DATOS, semilla), DATOS);
  const serie: number[] = [Math.round(media(s))];
  for (let t = 0; t < 52; t++) {
    if (s.situacion) {
      const sit = buscarSituacion(DATOS, s.situacion.id)!;
      const ops = opcionesDisponibles(s, sit);
      const ord = [...ops].sort((a, b) => valor(a.efectos) - valor(b.efectos));
      const op = estrategia === "peor" ? ord[0] : estrategia === "mejor" ? ord[ord.length - 1] : (ops.find((o) => o.tipo === "no_intervenir") ?? ord[Math.floor(ord.length / 2)]);
      s = decidir(s, DATOS, op.id);
    }
    s = avanzarTurno(s, DATOS);
    serie.push(Math.round(media(s)));
  }
  const animos = Object.values(s.vecinos).map((v) => v.animo).sort((a, b) => a - b);
  return { serie: serie.filter((_, i) => i % 4 === 0).join(" "), final: Math.round(media(s)), min: animos[0], max: animos[animos.length - 1], mal: animos.filter((a) => a < 35).length };
}
for (const e of ["peor", "nada", "mejor"] as const) console.log(e.padEnd(6), partida(e));

// Una sola decisión: la peor opción de la primera situación. Antes/después para los afectados.
let s = elegirSituacion(crearPartida(DATOS, semilla), DATOS);
const sit = buscarSituacion(DATOS, s.situacion!.id)!;
const peor = [...opcionesDisponibles(s, sit)].sort((a, b) => valor(a.efectos) - valor(b.efectos))[0];
const z = s.situacion!.zona;
const antes = structuredClone(s);
s = decidir(s, DATOS, peor.id);
const tras = avanzarTurno(s, DATOS);
console.log(`\nUna decisión: «${peor.texto}» en ${z}. Efectos:`, peor.efectos);
console.log(`Indicadores de la zona (media): ${indZona(antes, z).toFixed(1)} → ${indZona(tras, z).toFixed(1)}`);
const perjudicados = Object.entries(peor.efectos).filter(([k, d]) => k.startsWith("P") && d < 0).map(([k]) => k);
for (const v of DATOS.vecinos.filter((x) => perjudicados.includes(x.perfil)).slice(0, 6)) {
  console.log(`  ${v.nombre} (${v.perfil}, vive en ${v.zona_casa}): ánimo ${antes.vecinos[v.id].animo} → ${tras.vecinos[v.id].animo}`);
}
console.log(`Ánimo medio de la ciudad: ${media(antes).toFixed(1)} → ${media(tras).toFixed(1)}`);
