import { describe, expect, it } from "vitest";
import {
  DATOS, ESCALA_DELTA, activarAccion, analizar, avanzarTurno, buscarSituacion, crearPartida, decidir, desactivarAccion,
  elegirSituacion, evaluar, evaluarReglas, forzarDesplazamiento, forzarSituacion, indicadoresGlobales, opcionDisponible,
  opcionesDisponibles, puedeActivar, satisfaccionPerfiles, saturacion, vecinosDe,
} from "./index";
import type { Contexto } from "./reglas";

describe("datos", () => {
  it("todas las reglas se pueden analizar", () => {
    for (const r of DATOS.reglas) expect(() => analizar(r.si_expr), r.id).not.toThrow();
  });
  it("hay 40 vecinos y todos los perfiles tienen alguno", () => {
    expect(DATOS.vecinos.length).toBe(40);
    for (const p of DATOS.perfiles) expect(DATOS.vecinos.some((v) => v.perfil === p.id), p.id).toBe(true);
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
