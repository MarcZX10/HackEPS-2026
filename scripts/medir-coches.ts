// Diagnóstico: coches, conductores y estados tras 2 minutos simulados. Uso: npx tsx scripts/medir-coches.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import calles from "../docs/datos/mapa/calles.json";
import vec from "../docs/datos/vecinos.json";
import { crearGrafo } from "../src/lib/red-calles";
import { crearMundo, pasoMundo } from "../src/lib/peatones";
const C: any = calles, V: any = vec;
const g = crearGrafo(C.calles);
let m = crearMundo({ grafo: g, vecinos: V.vecinos, animos: Object.fromEntries(V.vecinos.map((v: any) => [v.id, v.animo])), franja: "tarde", semilla: 3, plazas: C.plazas, parques: C.parques, coches: 14 });
const coches = () => m.agentes.filter((a) => a.tipo === "coche");
console.log("coches", coches().length, coches().map((a) => `${a.conductor}:${a.estado}`).join(" "));
for (let i = 0; i < 120; i++) m = pasoMundo(m, g, 1);
console.log("tras 120 s", coches().map((a) => `${a.conductor}:${a.estado}`).join(" "));
