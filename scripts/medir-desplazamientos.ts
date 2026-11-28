// Diagnóstico: cuántos desplazamientos produce una estrategia de sanciones. Uso: npx tsx scripts/medir-desplazamientos.ts [semilla]
import { DATOS, avanzarTurno, buscarSituacion, crearPartida, decidir, elegirSituacion, opcionesDisponibles } from "../src/motor";
let s = elegirSituacion(crearPartida(DATOS, Number(process.argv[2] ?? 2026)), DATOS);
for (let t = 0; t < 26; t++) {
  if (s.situacion) {
    const sit = buscarSituacion(DATOS, s.situacion.id)!;
    const ops = opcionesDisponibles(s, sit);
    s = decidir(s, DATOS, (ops.find((o) => o.tipo === "sancion") ?? ops[0]).id);
  }
  s = avanzarTurno(s, DATOS);
}
console.log(s.desplazamientos.map((d) => `sem ${d.turno + 1}: ${d.desde}→${d.a} (${d.motivo})`).join("\n") || "ninguno");
