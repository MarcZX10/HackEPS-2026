import { describe, expect, it } from "vitest";
import {
  DATOS, ESCALA_DELTA, TURNOS_POR_PARTIDA, activarAccion, analizar, avanzarTurno, buscarSituacion, crearPartida, decidir, desactivarAccion,
  elegirSituacion, evaluar, evaluarReglas, forzarDesplazamiento, forzarSituacion, indicadoresGlobales, opcionDisponible,
  opcionesDisponibles, puedeActivar, satisfaccionPerfiles, saturacion, vecinaDestino, vecinosDe,
} from "./index";
import { AVISO_SALDO_NEGATIVO, aplicarEfectos } from "./simulacion";
import type { Contexto } from "./reglas";
import type { Accion, Estado, FranjaSituacion, Opcion, Situacion } from "./tipos";
import { factorMemoriaNegativa, factorMemoriaPositiva, factorTension, recalcularVecinos } from "./vecinos";

describe("datos", () => {
  it("todas las reglas se pueden analizar", () => {
    for (const r of DATOS.reglas) expect(() => analizar(r.si_expr), r.id).not.toThrow();
  });
  it("hay 40 vecinos y todos los perfiles tienen alguno", () => {
    expect(DATOS.vecinos.length).toBe(40);
    for (const p of DATOS.perfiles) expect(DATOS.vecinos.some((v) => v.perfil === p.id), p.id).toBe(true);
  });
  it("todas las franjas de situación están en FranjaSituacion", () => {
    const validas: FranjaSituacion[] = ["manana", "tarde", "noche", "madrugada", "dia", "todo el dia"];
    for (const s of [...DATOS.situaciones, ...DATOS.situacionesInfantiles]) expect(validas, s.id).toContain(s.franja);
  });
});

describe("intérprete de reglas", () => {
  const ctx: Contexto = {
    variable: (r) => (r.join(".") === "zona.ruido" ? 80 : r.join(".") === "global.confianza" ? 20 : 0),
    funcion: (n, a) => (n === "accion.activa" ? a[0] === "A026" : 0),
  };
  it("compara y combina", () => {
    expect(evaluar(analizar("zona.ruido > 70 && global.confianza < 30"), ctx)).toBe(true);
    expect(evaluar(analizar("accion.activa(A026) && !accion.activa(A050)"), ctx)).toBe(true);
    expect(evaluar(analizar("zona.ruido <= 70 || global.confianza >= 30"), ctx)).toBe(false);
  });
});

describe("partida", () => {
  it("es determinista con la misma semilla", () => {
    const a = avanzarTurno(avanzarTurno(crearPartida(DATOS, 7), DATOS), DATOS);
    const b = avanzarTurno(avanzarTurno(crearPartida(DATOS, 7), DATOS), DATOS);
    expect(a).toEqual(b);
  });

  it("una decisión mueve indicadores de su zona y el ánimo de perfiles en sentidos distintos", () => {
    let s = elegirSituacion(crearPartida(DATOS, 1), DATOS);
    const sit = DATOS.situaciones.find((x) => x.id === s.situacion!.id)!;
    const op = opcionesDisponibles(s, sit)[0];
    const antes = structuredClone(s.zonas[s.situacion!.zona]);
    s = decidir(s, DATOS, op.id);
    const inmediatos = Object.entries(op.efectos).filter(([k]) => !op.retardo?.[k] && !k.startsWith("P"));
    for (const [k, d] of inmediatos) {
      const z = s.historial.at(-1)!.zona!;
      if (antes[k] > 5 && antes[k] < 95) expect(Math.sign(s.zonas[z][k] - antes[k])).toBe(Math.sign(d));
    }
    s = avanzarTurno(s, DATOS);
    expect(Object.keys(satisfaccionPerfiles(s, DATOS)).length).toBe(DATOS.perfiles.length);
  });

  it("las acciones respetan presupuesto, requisitos y se pueden desactivar", () => {
    let s = crearPartida(DATOS, 3);
    const libre = DATOS.acciones.find((a) => !a.requiere?.length && !s.bloqueadas.includes(a.id))!;
    expect(puedeActivar(s, DATOS, libre.id).ok).toBe(true);
    s = activarAccion(s, DATOS, libre.id, "Z01");
    expect(puedeActivar(s, DATOS, libre.id).ok).toBe(false);
    s = desactivarAccion(s, DATOS, libre.id);
    expect(s.activas.some((a) => a.id === libre.id)).toBe(false);
    const conRequisito = DATOS.acciones.find((a) => a.requiere?.length);
    if (conRequisito) expect(puedeActivar(crearPartida(DATOS), DATOS, conRequisito.id).ok).toBe(false);
  });

  it("una regla de umbral dispara y queda en el historial", () => {
    let s = crearPartida(DATOS, 5);
    for (const z of Object.keys(s.zonas)) s.zonas[z].confianza = 10;
    s = evaluarReglas(s, DATOS);
    expect(s.historial.some((h) => h.clase === "regla")).toBe(true);
  });

  it("un bloqueo por mantenimiento se levanta al dejar de cumplirse", () => {
    let s = crearPartida(DATOS, 9);
    s.bloqueadas.push("A026");
    s = evaluarReglas(s, DATOS); // sin acciones activas, el mantenimiento es 0: R038 no se cumple
    expect(s.bloqueadas).not.toContain("A026");
  });

  it("aguanta un año entero sin romperse y con valores en rango", () => {
    let s = crearPartida(DATOS, 42);
    for (let t = 0; t < 52; t++) {
      s = avanzarTurno(s, DATOS);
      if (s.situacion) {
        const sit = DATOS.situaciones.find((x) => x.id === s.situacion!.id)!;
        s = decidir(s, DATOS, opcionesDisponibles(s, sit)[t % opcionesDisponibles(s, sit).length].id);
      }
    }
    const g = indicadoresGlobales(s);
    for (const v of Object.values(g)) expect(v).toBeGreaterThanOrEqual(0);
    for (const v of Object.values(g)) expect(v).toBeLessThanOrEqual(100);
    for (const v of Object.values(s.vecinos)) expect(v.animo).toBeGreaterThanOrEqual(0);
    expect(s.desplazamientos.length).toBeLessThanOrEqual(20);
  });
});

describe("modo infantil", () => {
  const hayInfantiles = DATOS.situacionesInfantiles.length > 0;

  it("crearPartida guarda el modo", () => {
    expect(crearPartida(DATOS, 1, "infantil").modo).toBe("infantil");
    expect(crearPartida(DATOS, 1).modo).toBe("adulto");
  });

  it.skipIf(!hayInfantiles)("en modo infantil elige situaciones K", () => {
    const s = elegirSituacion(crearPartida(DATOS, 1, "infantil"), DATOS);
    expect(s.situacion).toBeDefined();
    expect(s.situacion!.id.startsWith("K")).toBe(true);
  });

  it.skipIf(!hayInfantiles)("decidir funciona con una situación infantil", () => {
    let s = elegirSituacion(crearPartida(DATOS, 1, "infantil"), DATOS);
    expect(s.situacion).toBeDefined();
    const id = s.situacion!.id;
    const sit = buscarSituacion(DATOS, id);
    expect(sit).toBeDefined();
    s = decidir(s, DATOS, opcionesDisponibles(s, sit!)[0].id);
    expect(s.situacion).toBeUndefined();
    expect(s.historial.at(-1)?.id).toBe(id);
  });

  it("el modo adulto nunca elige una situación K", () => {
    expect(elegirSituacion(crearPartida(DATOS, 11), DATOS).situacion?.id ?? "").not.toMatch(/^K/);
    let s = crearPartida(DATOS, 11);
    for (let t = 0; t < 52; t++) {
      s = avanzarTurno(s, DATOS);
      if (s.situacion) {
        expect(s.situacion.id.startsWith("K"), s.situacion.id).toBe(false);
        const sit = buscarSituacion(DATOS, s.situacion.id)!;
        s = decidir(s, DATOS, opcionesDisponibles(s, sit)[0].id);
      }
    }
  });

  it("un año entero en modo infantil no rompe y deja valores en 0..100", () => {
    let s = crearPartida(DATOS, 42, "infantil");
    for (let t = 0; t < 52; t++) {
      s = avanzarTurno(s, DATOS);
      if (s.situacion) {
        const sit = buscarSituacion(DATOS, s.situacion.id)!;
        const disp = opcionesDisponibles(s, sit);
        s = decidir(s, DATOS, disp[t % disp.length].id);
      }
    }
    expect(s.modo).toBe("infantil");
    for (const z of Object.values(s.zonas)) {
      for (const v of Object.values(z)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
    for (const v of Object.values(indicadoresGlobales(s))) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    for (const v of Object.values(s.vecinos)) expect(v.animo).toBeGreaterThanOrEqual(0);
  });
});

describe("visita guiada (demo)", () => {
  const guion = DATOS.demo;
  const opcion = (id: string, opid: string) => {
    const sit = buscarSituacion(DATOS, id)!;
    return { sit, op: sit.opciones.find((o) => o.id === opid)! };
  };

  it("forzarSituacion pone la situación y la zona, y no toca el estado original", () => {
    const base = crearPartida(DATOS, 2026);
    const s = forzarSituacion(base, DATOS, guion.botellon.situacion, "Z05");
    expect(s.situacion).toEqual({ id: guion.botellon.situacion, zona: "Z05" });
    expect(s.usadas[guion.botellon.situacion]).toBe(s.turno);
    expect(base.situacion).toBeUndefined();
    // Sin zona explícita usa la de la propia situación.
    const sinZona = forzarSituacion(base, DATOS, guion.botellon.situacion);
    expect(sinZona.situacion!.zona).toBe(buscarSituacion(DATOS, guion.botellon.situacion)!.zona);
    expect(() => forzarSituacion(base, DATOS, "S999")).toThrow();
    expect(() => forzarSituacion(base, DATOS, guion.botellon.situacion, "Z99")).toThrow();
  });

  it("forzarDesplazamiento añade una entrada hacia una vecina real y le aplica los efectos", () => {
    const base = crearPartida(DATOS, 2026);
    const s = forzarDesplazamiento(base, DATOS, "Z02", "Prueba de visita");
    expect(s.desplazamientos).toHaveLength(1);
    const d = s.desplazamientos.at(-1)!;
    expect(d.desde).toBe("Z02");
    expect(vecinosDe("Z02")).toContain(d.a);
    expect(d.motivo).toBe("Prueba de visita");
    expect(s.registro.some((m) => m.startsWith("El problema se desplaza de"))).toBe(true);
    // Por defecto {ruido: 1, convivencia: −1}: +5 de ruido y −5 de convivencia en la vecina, nada en el origen.
    expect(s.zonas[d.a].ruido - base.zonas[d.a].ruido).toBeCloseTo(5);
    expect(s.zonas[d.a].convivencia - base.zonas[d.a].convivencia).toBeCloseTo(-5);
    expect(s.zonas.Z02.ruido).toBe(base.zonas.Z02.ruido);
    expect(base.desplazamientos).toHaveLength(0);
  });

  it("el guion es consistente: ids existentes, opciones de su tipo y otro consell en la segunda", () => {
    expect(buscarSituacion(DATOS, guion.botellon.situacion)).toBeDefined();
    expect(buscarSituacion(DATOS, guion.segunda.situacion)).toBeDefined();
    expect(buscarSituacion(DATOS, guion.infantil.situacion)).toBeDefined();
    expect(guion.segunda.situacion).not.toBe(guion.botellon.situacion);
    expect(guion.segunda.zona).not.toBe(guion.botellon.zona);
    expect(opcion(guion.botellon.situacion, guion.botellon.opcionSancion).op.tipo).toBe("sancion");
    expect(opcion(guion.botellon.situacion, guion.botellon.opcionMediacion).op.tipo).toBe("mediacion");
    expect(opcion(guion.segunda.situacion, guion.segunda.opcionMediacion).op.tipo).toBe("mediacion");
    expect(opcion(guion.infantil.situacion, guion.infantil.opcion).op).toBeDefined();
  });

  it("el guion adulto es jugable de punta a punta con la semilla de la demo", () => {
    let s = crearPartida(DATOS, guion.semilla);
    s = forzarSituacion(s, DATOS, guion.botellon.situacion, guion.botellon.zona);
    const sanc = opcion(guion.botellon.situacion, guion.botellon.opcionSancion);
    expect(opcionDisponible(s, sanc.sit, sanc.op, DATOS).ok).toBe(true);
    s = decidir(s, DATOS, guion.botellon.opcionSancion);
    expect(s.situacion).toBeUndefined();

    s = forzarDesplazamiento(s, DATOS, guion.botellon.zona, "Visita guiada: botellón");
    expect(s.desplazamientos.some((d) => d.motivo === "Visita guiada: botellón")).toBe(true);
    s = avanzarTurno(s, DATOS);

    s = forzarSituacion(s, DATOS, guion.segunda.situacion, guion.segunda.zona);
    const med = opcion(guion.segunda.situacion, guion.segunda.opcionMediacion);
    expect(opcionDisponible(s, med.sit, med.op, DATOS).ok).toBe(true);
    s = decidir(s, DATOS, guion.segunda.opcionMediacion);
    expect(s.historial.at(-1)).toMatchObject({ clase: "situacion", id: guion.segunda.situacion, opcion: guion.segunda.opcionMediacion, tipo: "mediacion" });
  });

  it("el guion infantil funciona: crearPartida en modo infantil, forzar y decidir", () => {
    let s = crearPartida(DATOS, guion.semilla, "infantil");
    s = forzarSituacion(s, DATOS, guion.infantil.situacion);
    expect(s.situacion!.id).toBe(guion.infantil.situacion);
    const { sit, op } = opcion(guion.infantil.situacion, guion.infantil.opcion);
    expect(opcionDisponible(s, sit, op, DATOS).ok).toBe(true);
    s = decidir(s, DATOS, guion.infantil.opcion);
    expect(s.situacion).toBeUndefined();
    expect(s.historial.at(-1)?.id).toBe(guion.infantil.situacion);
  });
});

describe("vecindad", () => {
  it("vecinosDe devuelve los consells vecinos y la relación es simétrica", () => {
    expect(vecinosDe("Z01")).toEqual(DATOS.vecindad.Z01);
    expect(vecinosDe("Z99")).toEqual([]);
    for (const z of Object.keys(DATOS.vecindad)) {
      expect(vecinosDe(z).length, z).toBeGreaterThan(0);
      for (const v of vecinosDe(z)) expect(vecinosDe(v), `${z}-${v}`).toContain(z);
    }
  });
});

describe("desplazamiento, saturación y condiciones", () => {
  it("R006 lleva sus efectos a la vecina más tranquila, no a la zona de origen, y lo anota", () => {
    const soloR006 = { ...DATOS, reglas: DATOS.reglas.filter((r) => r.id === "R006") };
    let s = crearPartida(DATOS, 9);
    s = activarAccion(s, DATOS, "A026", "Z01");
    for (const z of Object.keys(s.zonas)) Object.assign(s.zonas[z], { ruido: 40, seguridad_noche: 50 });
    s.zonas.Z01.seguridad_noche = 90;
    const antes = structuredClone(s.zonas);
    s = evaluarReglas(s, soloR006);
    const d = s.desplazamientos.at(-1)!;
    expect(d.desde).toBe("Z01");
    expect(vecinosDe("Z01")).toContain(d.a);
    expect(s.zonas[d.a].ruido - antes[d.a].ruido).toBe(5);
    expect(s.zonas[d.a].seguridad_noche - antes[d.a].seguridad_noche).toBe(-5);
    expect(s.zonas.Z01.ruido).toBe(antes.Z01.ruido);
    expect(s.registro.some((m) => m.startsWith("El problema se desplaza de"))).toBe(true);
  });

  it("R003 es global: el origen es la zona de la última sanción del historial", () => {
    const soloR003 = { ...DATOS, reglas: DATOS.reglas.filter((r) => r.id === "R003") };
    let s = crearPartida(DATOS, 2);
    for (const z of Object.keys(s.zonas)) s.zonas[z].ruido = 40;
    for (const zona of ["Z03", "Z03", "Z07"]) {
      s.historial.push({ turno: s.turno, clase: "situacion", id: "S117", opcion: "A", tipo: "sancion", zona });
    }
    const antes = structuredClone(s.zonas);
    s = evaluarReglas(s, soloR003);
    const d = s.desplazamientos.at(-1)!;
    expect(d.desde).toBe("Z07");
    expect(vecinosDe("Z07")).toContain(d.a);
    expect(s.zonas[d.a].ruido - antes[d.a].ruido).toBe(5);
    expect(s.zonas.Z07.ruido).toBe(antes.Z07.ruido);
  });

  it("una sanción en un tema de fiesta se va en parte a la vecina con la tirada a favor (semilla 1)", () => {
    // S212-D: «Punto violeta en la fiesta de barrio», sanción con convivencia −1.
    let s = crearPartida(DATOS, 1);
    for (const z of Object.keys(s.zonas)) s.zonas[z].convivencia = 50;
    s.situacion = { id: "S212", zona: "Z07" };
    s = decidir(s, DATOS, "D");
    const d = s.desplazamientos.at(-1)!;
    expect(d.desde).toBe("Z07");
    expect(vecinosDe("Z07")).toContain(d.a);
    expect(d.motivo).toContain("fiesta");
    // La mitad del efecto negativo (−1 × 5 = −5) se va: −2,5 en origen y −2,5 en la vecina.
    expect(s.zonas.Z07.convivencia - 50).toBeCloseTo(-2.5);
    expect(s.zonas[d.a].convivencia - 50).toBeCloseTo(-2.5);
    expect(s.registro.some((m) => m.startsWith("El problema se desplaza de"))).toBe(true);
  });

  it("la misma sanción con tirada desfavorable (semilla 2) no desplaza nada", () => {
    let s = crearPartida(DATOS, 2);
    for (const z of Object.keys(s.zonas)) s.zonas[z].convivencia = 50;
    s.situacion = { id: "S212", zona: "Z07" };
    s = decidir(s, DATOS, "D");
    expect(s.desplazamientos).toHaveLength(0);
    expect(s.zonas.Z07.convivencia - 50).toBeCloseTo(-5);
  });

  it("saturación: repetir la misma sanción en la misma zona rinde 2/3 y luego la mitad", () => {
    // S117-A: sanción con ruido −2 (bueno): no hay efecto negativo que desplazar.
    const sit = buscarSituacion(DATOS, "S117")!;
    const op = sit.opciones.find((o) => o.id === "A")!;
    let s = crearPartida(DATOS, 3);
    expect(saturacion(s, { tipo: "sancion", zona: "Z03" })).toBe(1);
    const cambios: number[] = [];
    for (let i = 0; i < 3; i++) {
      s.zonas.Z03.ruido = 50;
      s.situacion = { id: sit.id, zona: "Z03" };
      s = decidir(s, DATOS, op.id);
      cambios.push(s.zonas.Z03.ruido - 50);
    }
    const base = op.efectos.ruido * ESCALA_DELTA; // −10
    expect(cambios[0]).toBeCloseTo(base); // 1ª: sin saturar
    expect(cambios[1]).toBeCloseTo(base * (2 / 3)); // 2ª: n = 1 → 1 / 1,5
    expect(cambios[2]).toBeCloseTo(base * 0.5); // 3ª: n = 2 → 1 / 2 («rinde un 50 %»)
    expect(saturacion(s, { tipo: "sancion", zona: "Z03" })).toBeCloseTo(0.4); // n = 3
    expect(saturacion(s, { tipo: "sancion", zona: "Z01" })).toBe(1); // otra zona, sin saturar
  });

  it("saturación: repetir la misma acción en la misma zona también rinde menos", () => {
    // A030 (comercios refugio): confianza +1 sin retardo.
    let s = crearPartida(DATOS, 4);
    const cambios: number[] = [];
    for (let i = 0; i < 2; i++) {
      s.zonas.Z01.confianza = 50;
      s = activarAccion(s, DATOS, "A030", "Z01");
      cambios.push(s.zonas.Z01.confianza - 50);
      s.activas = s.activas.filter((x) => x.id !== "A030"); // la quito a mano para poder volver a activarla
    }
    expect(cambios[0]).toBeCloseTo(5);
    expect(cambios[1]).toBeCloseTo(5 * (2 / 3));
    expect(saturacion(s, { accionId: "A030", zona: "Z01" })).toBeCloseTo(0.5); // n = 2
  });

  it("condición: la opción que requiere educadores no está disponible sin la acción y sí tras activarla", () => {
    const sit = buscarSituacion(DATOS, "S100")!; // «Vasos y música en la plaza», Z01
    const op = sit.opciones.find((o) => o.id === "B")!; // «Requiere educadores de calle disponibles»
    let s = crearPartida(DATOS, 1);
    s.situacion = { id: sit.id, zona: "Z01" };
    expect(opcionDisponible(s, sit, op).ok).toBe(false);
    expect(opcionDisponible(s, sit, op).motivo).toContain("educadores");
    expect(opcionesDisponibles(s, sit).map((o) => o.id)).not.toContain("B");
    s = activarAccion(s, DATOS, "A021", "Z01");
    expect(opcionDisponible(s, sit, op).ok).toBe(true);
    expect(opcionesDisponibles(s, sit).map((o) => o.id)).toContain("B");
  });

  it("condición: unos educadores activos en otra zona no cuentan", () => {
    const sit = buscarSituacion(DATOS, "S100")!;
    const op = sit.opciones.find((o) => o.id === "B")!;
    let s = crearPartida(DATOS, 1);
    s = activarAccion(s, DATOS, "A021", "Z02");
    s.situacion = { id: sit.id, zona: "Z01" };
    expect(opcionDisponible(s, sit, op).ok).toBe(false);
  });

  it("decidir lanza si la opción no está disponible", () => {
    const sit = buscarSituacion(DATOS, "S100")!;
    const s = crearPartida(DATOS, 1);
    s.situacion = { id: sit.id, zona: "Z01" };
    expect(() => decidir(s, DATOS, "B")).toThrow(/educadores/);
    expect(() => decidir(s, DATOS, "A")).not.toThrow();
  });

  it("si ninguna opción está disponible, la de no intervenir (o la primera) queda siempre", () => {
    const base = buscarSituacion(DATOS, "S100")!;
    const sit = { ...base, opciones: base.opciones.map((o) => ({ ...o, condicion: "Requiere educadores" })) };
    const s = crearPartida(DATOS, 1);
    const respaldo = sit.opciones.find((o) => o.tipo === "no_intervenir") ?? sit.opciones[0];
    expect(opcionesDisponibles(s, sit).map((o) => o.id)).toEqual([respaldo.id]);
  });

  it("un año con sanciones repetidas y desplazamientos sigue con valores en rango", () => {
    for (const semilla of [7, 42, 1234]) {
      let s = crearPartida(DATOS, semilla);
      for (let t = 0; t < 52 && !s.finales.length; t++) {
        s = avanzarTurno(s, DATOS);
        if (!s.situacion) continue;
        const sit = buscarSituacion(DATOS, s.situacion.id)!;
        const disp = opcionesDisponibles(s, sit);
        s = decidir(s, DATOS, (disp.find((o) => o.tipo === "sancion") ?? disp[t % disp.length]).id);
      }
      expect(s.desplazamientos.length).toBeLessThanOrEqual(20);
      for (const d of s.desplazamientos) {
        expect(s.zonas[d.desde], d.desde).toBeDefined();
        expect(s.zonas[d.a], d.a).toBeDefined();
      }
      for (const z of Object.values(s.zonas)) {
        for (const v of Object.values(z)) {
          expect(Number.isFinite(v), `semilla ${semilla}`).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(100);
        }
      }
    }
  });
});

/** Situación de prueba con opciones de coste conocido y sin condiciones: alta (alto), gratis (cero) y barata (bajo). */
function situacionDePrueba(opciones: Opcion[]): Situacion {
  return { id: "T1", titulo: "Prueba de saldo", franja: "tarde", zona: "Z01", perfiles: [], descripcion: "", trade_off: "", opciones };
}
const conSituacion = (sit: Situacion) => ({ ...DATOS, situaciones: [...DATOS.situaciones.filter((x) => x.id !== sit.id), sit] });

describe("saldo del presupuesto (modo adulto)", () => {
  const cara: Opcion = { id: "C", texto: "Cara", tipo: "mediacion", coste: "alto", efectos: {} };
  const gratis: Opcion = { id: "N", texto: "No intervenir", tipo: "no_intervenir", coste: "cero", efectos: {} };
  const barata: Opcion = { id: "B", texto: "Barata", tipo: "mediacion", coste: "bajo", efectos: {} };

  it("una opción que cuesta más que el saldo no se puede elegir; la de coste cero sí", () => {
    const sit = situacionDePrueba([cara, gratis, barata]);
    const datos = conSituacion(sit);
    const s = crearPartida(DATOS, 1);
    s.presupuesto = 1;
    s.situacion = { id: sit.id, zona: "Z01" };
    expect(opcionDisponible(s, sit, cara, datos)).toEqual({ ok: false, motivo: "No hay presupuesto suficiente" });
    expect(opcionesDisponibles(s, sit, datos).map((o) => o.id)).toEqual(["N", "B"]); // bajo (1) sí cabe en 1
    expect(() => decidir(s, datos, "C")).toThrow(/presupuesto/);
    expect(s.presupuesto).toBe(1);
  });

  it("decidir cobra el coste y nunca deja el saldo por debajo de 0", () => {
    const sit = situacionDePrueba([cara, gratis, barata]);
    const datos = conSituacion(sit);
    let s = crearPartida(DATOS, 1);
    s.presupuesto = 1;
    s.situacion = { id: sit.id, zona: "Z01" };
    s = decidir(s, datos, "B");
    expect(s.presupuesto).toBe(0);
    expect(s.presupuesto).toBeGreaterThanOrEqual(0);
  });

  it("con saldo 0 solo quedan la de no intervenir y las de coste cero", () => {
    const sit = situacionDePrueba([cara, gratis, barata]);
    const datos = conSituacion(sit);
    const s = crearPartida(DATOS, 1);
    s.presupuesto = 0;
    s.situacion = { id: sit.id, zona: "Z01" };
    expect(opcionesDisponibles(s, sit, datos).map((o) => o.id)).toEqual(["N"]);
  });

  it("si ninguna opción es asumible, la de respaldo sigue disponible y cobra lo que queda", () => {
    // Sin no intervenir (como 17 situaciones adultas): la primera opción es el respaldo.
    const sit = situacionDePrueba([cara, barata]);
    const datos = conSituacion(sit);
    let s = crearPartida(DATOS, 1);
    s.presupuesto = 1;
    s.situacion = { id: sit.id, zona: "Z01" };
    expect(opcionesDisponibles(s, sit, datos).map((o) => o.id)).toEqual(["B"]); // B cabe: hay salida, C (4) no cabe ni es respaldo
    s = decidir(s, datos, "B");
    expect(s.presupuesto).toBe(0);
    const sinSalida = situacionDePrueba([cara, { ...barata, coste: "medio-alto" }]);
    const d2 = conSituacion(sinSalida);
    let t = crearPartida(DATOS, 1);
    t.presupuesto = 1;
    t.situacion = { id: sinSalida.id, zona: "Z01" };
    expect(opcionesDisponibles(t, sinSalida, d2).map((o) => o.id)).toEqual(["C"]);
    t = decidir(t, d2, "C");
    expect(t.presupuesto).toBe(0);
  });

  it("una acción cara no se puede activar sin saldo; una de coste cero sí", () => {
    const s = crearPartida(DATOS, 3);
    const alta = DATOS.acciones.find((a) => a.coste === "alto" && !a.requiere?.length && !s.bloqueadas.includes(a.id))!;
    const datos = { ...DATOS, acciones: [...DATOS.acciones, { ...alta, id: "AGRATIS", nombre: "Prueba gratuita", coste: "cero" as const, requiere: undefined }] };
    s.presupuesto = 1;
    expect(puedeActivar(s, DATOS, alta.id)).toEqual({ ok: false, motivo: "No hay presupuesto suficiente" });
    expect(() => activarAccion(s, DATOS, alta.id, "Z01")).toThrow(/presupuesto/);
    expect(puedeActivar(s, datos, "AGRATIS").ok).toBe(true);
    s.presupuesto = 0;
    const t = activarAccion(s, datos, "AGRATIS", "Z01");
    expect(t.presupuesto).toBe(0);
  });

  it("en modo infantil no hay presupuesto: no se comprueba ni se cobra", () => {
    const sit = situacionDePrueba([cara, gratis, barata]);
    const datos = conSituacion(sit);
    let s = crearPartida(DATOS, 1, "infantil");
    s.presupuesto = 0;
    s.situacion = { id: sit.id, zona: "Z01" };
    expect(opcionDisponible(s, sit, cara, datos).ok).toBe(true);
    s = decidir(s, datos, "C");
    expect(s.presupuesto).toBe(0);
  });
});

describe("retirada en cascada", () => {
  it("al retirar una medida se retiran las que la requieren (recursivo) y queda en el registro", () => {
    // A005 requiere A004; añado AX5, que requiere A005: una cadena de dos niveles.
    const cadena = { ...DATOS.acciones.find((a) => a.id === "A005")!, id: "AX5", nombre: "Prueba encadenada", requiere: ["A005"] };
    const datos = { ...DATOS, acciones: [...DATOS.acciones, cadena] };
    let s = crearPartida(DATOS, 3);
    s.presupuesto = 99;
    s = activarAccion(s, datos, "A004", "Z01");
    s = activarAccion(s, datos, "A005");
    s = activarAccion(s, datos, "AX5");
    s = desactivarAccion(s, datos, "A004");
    expect(s.activas.map((a) => a.id)).toEqual([]);
    expect(s.registro.some((m) => m.startsWith("Desactivada en cascada") && m.includes("Prueba encadenada"))).toBe(true);
    expect(s.registro.some((m) => m.startsWith("Desactivada: "))).toBe(true);
  });

  it("retirar una medida sin dependientes solo la retira a ella", () => {
    let s = crearPartida(DATOS, 3);
    s.presupuesto = 99;
    s = activarAccion(s, DATOS, "A004", "Z01");
    s = activarAccion(s, DATOS, "A005");
    s = desactivarAccion(s, DATOS, "A005");
    expect(s.activas.map((a) => a.id)).toEqual(["A004"]);
    expect(s.registro.some((m) => m.includes("en cascada"))).toBe(false);
  });
});

describe("caducidad en cascada", () => {
  // Medida temporal de 2 semanas y otra permanente que la requiere (clones de A004, de coste cero).
  const base = DATOS.acciones.find((a) => a.id === "A004")!;
  const temporal: Accion = { ...base, id: "AT1", nombre: "Prueba temporal", duracion: "2 semanas", coste: "cero", coste_mantenimiento: "cero", requiere: undefined };
  const dependiente: Accion = { ...base, id: "AT2", nombre: "Prueba dependiente", duracion: "permanente", coste: "cero", coste_mantenimiento: "cero", requiere: ["AT1"] };
  const datos = { ...DATOS, acciones: [...DATOS.acciones, temporal, dependiente] };

  it("al caducar una medida se retiran en cascada las que la requieren y queda en el registro", () => {
    let s = crearPartida(DATOS, 3);
    s.presupuesto = 99;
    s = activarAccion(s, datos, "AT1", "Z01");
    s = activarAccion(s, datos, "AT2", "Z01");
    s = avanzarTurno(s, datos);
    expect(s.activas.map((a) => a.id)).toEqual(["AT1", "AT2"]); // la temporal aún dura una semana
    s = avanzarTurno(s, datos);
    expect(s.activas.map((a) => a.id)).toEqual([]);
    expect(s.registro).toContain("Termina: Prueba temporal");
    expect(s.registro).toContain("Desactivada en cascada: Prueba dependiente (requería Prueba temporal)");
  });

  it("una medida que caduca sin dependientes no provoca retiradas en cascada", () => {
    let s = crearPartida(DATOS, 3);
    s.presupuesto = 99;
    s = activarAccion(s, datos, "AT1", "Z01");
    s = avanzarTurno(s, datos);
    s = avanzarTurno(s, datos);
    expect(s.registro).toContain("Termina: Prueba temporal");
    expect(s.registro.some((m) => m.includes("en cascada"))).toBe(false);
  });
});

describe("saldo negativo tras el mantenimiento", () => {
  // Medida de mantenimiento alto (3 puntos) sin coste de activación.
  const base = DATOS.acciones.find((a) => a.id === "A004")!;
  const cara: Accion = { ...base, id: "AM1", nombre: "Prueba cara", duracion: "permanente", coste: "cero", coste_mantenimiento: "alto", requiere: undefined };
  const datos = { ...DATOS, acciones: [...DATOS.acciones, cara] };

  it("si el mantenimiento deja el saldo en negativo, no retira nada y avisa al frente del registro", () => {
    let s = crearPartida(DATOS, 3);
    s.presupuesto = 99;
    s = activarAccion(s, datos, "AM1", "Z01");
    s.presupuesto = 0;
    s = avanzarTurno(s, datos); // 0 + 2 de ingreso − 3 de mantenimiento = −1
    expect(s.presupuesto).toBe(-1);
    expect(s.activas.map((a) => a.id)).toEqual(["AM1"]);
    expect(s.registro[0]).toBe(AVISO_SALDO_NEGATIVO);
    expect(AVISO_SALDO_NEGATIVO).toContain("Presupuesto en negativo");
  });

  it("con el saldo en negativo no se puede activar una medida con coste", () => {
    let s = crearPartida(DATOS, 3);
    s.presupuesto = 99;
    s = activarAccion(s, datos, "AM1", "Z01");
    s.presupuesto = 0;
    s = avanzarTurno(s, datos);
    expect(puedeActivar(s, datos, "A004")).toEqual({ ok: false, motivo: "No hay presupuesto suficiente" });
  });

  it("con saldo no negativo no hay aviso", () => {
    const s = avanzarTurno(crearPartida(DATOS, 3), DATOS);
    expect(s.presupuesto).toBeGreaterThanOrEqual(0);
    expect(s.registro).not.toContain(AVISO_SALDO_NEGATIVO);
  });
});

describe("rasgos con efecto (constantes de diseño)", () => {
  it("paciencia amplifica la memoria negativa y confianza institucional la positiva", () => {
    const v = DATOS.vecinos.find((x) => x.perfil === "P5")!;
    const memoria = (rasgos: Record<string, number>, delta: number) => {
      const datos = { ...DATOS, vecinos: DATOS.vecinos.map((x) => (x.id === v.id ? { ...x, rasgos: { ...x.rasgos, ...rasgos } } : x)) };
      const s = crearPartida(DATOS, 1);
      aplicarEfectos(s, datos, { P5: delta }, v.zona_casa);
      return s.vecinos[v.id].memoria;
    };
    // Base: −1 de perfil = −5 puntos, con aversión ×2 = −10.
    expect(memoria({ paciencia: 0 }, -1)).toBeCloseTo(-15); // ×1,5
    expect(memoria({ paciencia: 50 }, -1)).toBeCloseTo(-10); // ×1
    expect(memoria({ paciencia: 100 }, -1)).toBeCloseTo(-5); // ×0,5
    expect(memoria({ confianza_institucional: 0 }, 1)).toBeCloseTo(7.5); // +5 ×1,5
    expect(memoria({ confianza_institucional: 100 }, 1)).toBeCloseTo(2.5); // +5 ×0,5
    expect(factorMemoriaNegativa({ paciencia: 0 })).toBeCloseTo(1.5);
    expect(factorMemoriaPositiva({ confianza_institucional: 100 })).toBeCloseTo(0.5);
  });

  it("apertura suaviza el tirón negativo de las relaciones de tensión (×1 con 0, ×0,5 con 100)", () => {
    const [a, b] = DATOS.vecinos;
    const animoDe = (apertura: number) => {
      const datos = {
        ...DATOS,
        vecinos: [
          { ...a, rasgos: { ...a.rasgos, apertura }, relaciones: [{ con: b.id, tipo: "tension", intensidad: 1 }] },
          { ...b, relaciones: [] },
        ],
      };
      const s = crearPartida(DATOS, 1);
      s.vecinos[a.id].memoria = -40; // a está peor que b: la tensión tira de a hacia abajo
      s.vecinos[b.id].memoria = 40;
      recalcularVecinos(s, datos);
      return s.vecinos[a.id].animo;
    };
    expect(animoDe(0)).toBeLessThan(animoDe(100));
    expect(factorTension({ apertura: 0 })).toBe(1);
    expect(factorTension({ apertura: 100 })).toBe(0.5);
  });
});

describe("sanciones que desplazan", () => {
  const primeraSemilla = (haz: (semilla: number) => Estado | undefined): { s: Estado; semilla: number } | undefined => {
    for (let semilla = 1; semilla <= 50; semilla++) {
      const s = haz(semilla);
      if (s) return { s, semilla };
    }
    return undefined;
  };

  it("una sanción en tema de fiesta sin efecto negativo sobre ruido o convivencia también puede desplazar el problema", () => {
    // S117-A: sanción «Verbena de la Festa Major» con ruido −2 (bueno): no hay negativo que partir.
    const hallada = primeraSemilla((semilla) => {
      let s = crearPartida(DATOS, semilla);
      for (const z of Object.keys(s.zonas)) s.zonas[z].ruido = 50;
      s.situacion = { id: "S117", zona: "Z03" };
      s = decidir(s, DATOS, "A");
      return s.desplazamientos.length ? s : undefined;
    });
    expect(hallada).toBeDefined();
    const { s } = hallada!;
    const d = s.desplazamientos.at(-1)!;
    expect(d.desde).toBe("Z03");
    expect(vecinosDe("Z03")).toContain(d.a);
    expect(d.motivo).toContain("Sanción");
    expect(s.zonas.Z03.ruido - 50).toBeCloseTo(-10); // la zona se queda con todo el efecto
    expect(s.zonas[d.a].ruido - 50).toBeCloseTo(5); // la vecina recibe el problema de fondo (ruido +1)
  });

  it("una sanción fuera de los temas de ruido u ocio no desplaza nada (S103, residuos de mercados)", () => {
    const hallada = primeraSemilla((semilla) => {
      let s = crearPartida(DATOS, semilla);
      s.situacion = { id: "S103", zona: "Z04" };
      s = decidir(s, DATOS, "A");
      return s.desplazamientos.length ? s : undefined;
    });
    expect(hallada).toBeUndefined();
  });

  it("una medida que no es sanción no desplaza aunque el tema sea de fiesta (S117-B, mediación)", () => {
    const hallada = primeraSemilla((semilla) => {
      let s = crearPartida(DATOS, semilla);
      s.situacion = { id: "S117", zona: "Z03" };
      s = decidir(s, DATOS, "B");
      return s.desplazamientos.length ? s : undefined;
    });
    expect(hallada).toBeUndefined();
  });

  it("vecinaDestino es pura y elige la vecina de menor malestar", () => {
    const s = crearPartida(DATOS, 2026);
    const copia = structuredClone(s);
    const destino = vecinaDestino(s, DATOS, "Z02");
    expect(destino).toBeDefined();
    expect(vecinosDe("Z02")).toContain(destino);
    expect(s).toEqual(copia);
    expect(vecinaDestino(s, DATOS, "Z99")).toBeUndefined();
  });
});

describe("fin de partida", () => {
  it("con la partida terminada no se decide, no se fuerza y no se abre situación", () => {
    const s = crearPartida(DATOS, 5);
    s.turno = TURNOS_POR_PARTIDA;
    s.situacion = { id: "S117", zona: "Z03" };
    expect(() => decidir(s, DATOS, "A")).toThrow(/terminado/);
    expect(() => forzarSituacion(s, DATOS, "S117")).toThrow(/terminado/);
    const despues = avanzarTurno(s, DATOS);
    expect(despues.turno).toBe(TURNOS_POR_PARTIDA);
    expect(despues.situacion).toBeUndefined();
    expect(elegirSituacion(s, DATOS).situacion).toBeUndefined();
  });

  it("un final desbloqueado también termina la partida antes de la semana 52", () => {
    const s = crearPartida(DATOS, 5);
    s.finales.push("FIN_PRUEBA");
    s.situacion = { id: "S117", zona: "Z03" };
    expect(() => decidir(s, DATOS, "A")).toThrow(/terminado/);
    expect(avanzarTurno(s, DATOS).situacion).toBeUndefined();
  });
});

describe("reglas sin efecto", () => {
  it("R005 (saturación) es solo texto: con tres repeticiones no dispara ni anota nada", () => {
    const soloR005 = { ...DATOS, reglas: DATOS.reglas.filter((r) => r.id === "R005") };
    const s = crearPartida(DATOS, 4);
    for (let i = 0; i < 3; i++) s.historial.push({ turno: s.turno, clase: "accion", id: "A030", zona: "Z01" });
    const t = evaluarReglas(s, soloR005);
    expect(t.historial.some((h) => h.clase === "regla")).toBe(false);
    expect(t.registro).toEqual([]);
  });
});
