// Simula partidas completas sin interfaz para revisar el equilibrio.
// Uso: npx tsx scripts/simular.ts [semilla] [estrategia: primera|ultima|mediacion|sancion|azar]
import { DATOS, avanzarTurno, crearPartida, decidir, indicadoresGlobales, opcionesDisponibles, satisfaccionPerfiles } from "../src/motor";

const semilla = Number(process.argv[2] ?? 2026);
const estrategia = process.argv[3] ?? "azar";
let s = crearPartida(DATOS, semilla);
const reglas = new Map<string, number>();
for (let t = 0; t < 52 && !s.finales.length; t++) {
  s = avanzarTurno(s, DATOS);
  for (const h of s.historial.filter((h) => h.turno === s.turno && h.clase === "regla")) reglas.set(h.id, (reglas.get(h.id) ?? 0) + 1);
  if (!s.situacion) continue;
  const sit = DATOS.situaciones.find((x) => x.id === s.situacion!.id)!;
  const ops = opcionesDisponibles(s, sit); // solo las que se pueden elegir (condiciones)
  const op =
    estrategia === "primera" ? ops[0] :
    estrategia === "ultima" ? ops.at(-1)! :
    estrategia === "mediacion" || estrategia === "sancion" ? ops.find((o) => o.tipo === estrategia) ?? ops[0] :
    ops[(t * 7 + semilla) % ops.length];
  s = decidir(s, DATOS, op.id);
}
console.log({ estrategia, semilla, turno: s.turno, finales: s.finales, presupuesto: Math.round(s.presupuesto) });
console.log("Indicadores", indicadoresGlobales(s));
const sat = satisfaccionPerfiles(s, DATOS);
console.log("Satisfacción por perfil", sat);
console.log("Reglas", JSON.stringify(Object.fromEntries(reglas)));
