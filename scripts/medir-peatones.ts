// Diagnóstico: cuánto se mueve la gente en la simulación del mapa vivo (6 minutos simulados).
// Uso: npx tsx scripts/medir-peatones.ts
import calles from "../docs/datos/mapa/calles.json";
import vecinos from "../docs/datos/vecinos.json";
import { crearGrafo, aMetros } from "../src/lib/red-calles";
import { crearMundo, pasoMundo, posicionAgente } from "../src/lib/peatones";
/* eslint-disable @typescript-eslint/no-explicit-any */
const C = calles as any;
const g = crearGrafo(C.calles);
const animos = Object.fromEntries((vecinos as any).vecinos.map((v: any) => [v.id, v.animo]));
let m = crearMundo({ grafo: g, vecinos: (vecinos as any).vecinos, animos, franja: "tarde", semilla: 3, plazas: C.plazas, parques: C.parques, coches: 36 });
const pos = () => Object.fromEntries(m.agentes.map((a) => [a.id, aMetros(g.origen, posicionAgente(a, g).p)]));
const p0 = pos();
const est0 = m.agentes.filter(a=>a.tipo==="persona").map(a=>a.estado);
for (let i = 0; i < 60; i++) m = pasoMundo(m, g, 6);
const p1 = pos();
const d = m.agentes.map((a) => ({ id: a.id, tipo: a.tipo, d: Math.round(Math.hypot(p1[a.id][0]-p0[a.id][0], p1[a.id][1]-p0[a.id][1])), est: a.estado, v: a.velocidadBase.toFixed(2), ruta: a.ruta.length, destino: a.destino }));
console.log("parados al inicio", est0.filter(e=>e==="parado").length, "de", est0.length);
console.log(d.filter(x=>x.tipo==="persona").map(x=>`${x.id}:${x.d}m ${x.est} v${x.v} r${x.ruta} ${x.destino}`).join("\n"));
console.log("coches", d.filter(x=>x.tipo==="coche").map(x=>x.d).join(","));
