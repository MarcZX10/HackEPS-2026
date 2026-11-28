import { describe, expect, it } from "vitest";
import {
  DATOS, activarAccion, analizar, avanzarTurno, buscarSituacion, crearPartida, decidir, desactivarAccion,
  elegirSituacion, evaluar, evaluarReglas, indicadoresGlobales, puedeActivar, satisfaccionPerfiles,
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
    const op = sit.opciones[0];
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
        s = decidir(s, DATOS, sit.opciones[t % sit.opciones.length].id);
      }
    }
    const g = indicadoresGlobales(s);
    for (const v of Object.values(g)) expect(v).toBeGreaterThanOrEqual(0);
    for (const v of Object.values(g)) expect(v).toBeLessThanOrEqual(100);
    for (const v of Object.values(s.vecinos)) expect(v.animo).toBeGreaterThanOrEqual(0);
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
    s = decidir(s, DATOS, sit!.opciones[0].id);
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
        s = decidir(s, DATOS, buscarSituacion(DATOS, s.situacion.id)!.opciones[0].id);
      }
    }
  });

  it("un año entero en modo infantil no rompe y deja valores en 0..100", () => {
    let s = crearPartida(DATOS, 42, "infantil");
    for (let t = 0; t < 52; t++) {
      s = avanzarTurno(s, DATOS);
      if (s.situacion) {
        const sit = buscarSituacion(DATOS, s.situacion.id)!;
        s = decidir(s, DATOS, sit.opciones[t % sit.opciones.length].id);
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
