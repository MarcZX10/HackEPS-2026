// Diagnóstico: cuánto tarda el mapa vivo en crear el mundo y en reaccionar a un cambio de situación.
// Uso: npx tsx scripts/medir-contexto.ts
import calles from "../docs/datos/mapa/calles.json";
import vecinos from "../docs/datos/vecinos.json";
import vecindad from "../docs/datos/mapa/vecindad.json";
import { crearGrafo } from "../src/lib/red-calles";
import { actualizarContexto, crearMundo, pasoMundo, puntoFoco } from "../src/lib/peatones";
/* eslint-disable @typescript-eslint/no-explicit-any */
const C = calles as any;
const g = crearGrafo(C.calles);
const vs = (vecinos as any).vecinos;
const animos = Object.fromEntries(vs.map((v: any) => [v.id, v.animo]));
const zonas = Object.fromEntries(Object.keys((vecindad as any).vecindad).map((z) => [z, { convivencia: 50, ruido: 50 }]));
const base = { zonas, vecindad: (vecindad as any).vecindad } as any;
const t = (et: string, f: () => void) => { const a = performance.now(); f(); console.log(et, (performance.now() - a).toFixed(1), "ms"); };
let m: any;
t("crearMundo", () => { m = crearMundo({ grafo: g, vecinos: vs, animos, franja: "tarde", semilla: 3, plazas: C.plazas, parques: C.parques, coches: 14, contexto: base }); });
t("puntoFoco", () => puntoFoco(g, C.plazas, "Z05"));
for (const z of ["Z05", "Z02", "Z08"]) {
  const ctx = { ...base, foco: { zona: z, titulo: "x", perfiles: ["jovenes", "vecinos_mayores", "comerciantes"] } };
  t(`actualizarContexto foco ${z}`, () => { m = actualizarContexto(m, g, ctx, C.plazas, C.parques); });
  t("60 pasos", () => { for (let i = 0; i < 60; i++) m = pasoMundo(m, g, 1 / 60); });
}
t("crearMundo (otra vez)", () => { m = crearMundo({ grafo: g, vecinos: vs, animos, franja: "noche", semilla: 10, plazas: C.plazas, parques: C.parques, coches: 14, contexto: base }); });
t("crearMundo (otra vez)", () => { m = crearMundo({ grafo: g, vecinos: vs, animos, franja: "tarde", semilla: 17, plazas: C.plazas, parques: C.parques, coches: 14, contexto: base }); });
