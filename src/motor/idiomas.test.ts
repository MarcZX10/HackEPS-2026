import { afterEach, describe, expect, it } from "vitest";
import { DATOS, avanzarTurno, crearPartida, decidir, elegirSituacion, etiquetaAnimo, generarHabitante, opcionesDisponibles, poblacion, puedeActivar, buscarSituacion } from "./index";
import { datosEn } from "@/i18n/datos";
import { fijarIdiomaActual, type Idioma } from "@/i18n/idioma";
import { tx } from "@/i18n/textos";
import { motor } from "@/i18n/textos/motor";

// Los tests del motor corren en castellano (preparar-tests.ts). Aquí cambiamos el idioma a mano y lo devolvemos.
afterEach(() => fijarIdiomaActual("es"));

/** Una partida de `semanas` semanas decidiendo siempre la primera opción disponible. Devuelve lo que la interfaz lee. */
function jugar(idioma: Idioma, semanas: number) {
  fijarIdiomaActual(idioma);
  let s = elegirSituacion(crearPartida(DATOS, 2026), DATOS);
  const mensajes: string[][] = [];
  const clases: string[][] = [];
  for (let t = 0; t < semanas; t++) {
    if (s.situacion) {
      const sit = buscarSituacion(DATOS, s.situacion.id)!;
      s = decidir(s, DATOS, opcionesDisponibles(s, sit, DATOS)[0].id);
      // La decisión se anota antes de avanzar la semana (avanzarTurno vacía el registro): se recoge aparte.
      mensajes.push(s.registro);
      clases.push(s.mensajes.map((m) => m.clase));
    }
    s = avanzarTurno(s, DATOS);
    mensajes.push(s.registro);
    clases.push(s.mensajes.map((m) => m.clase));
  }
  // Solo números y ids: nada de texto.
  const numeros = {
    turno: s.turno,
    presupuesto: s.presupuesto,
    zonas: s.zonas,
    animos: Object.values(s.vecinos).map((v) => v.animo),
    memoria: Object.values(s.vecinos).map((v) => Math.round(v.memoria * 1000)),
    historial: s.historial,
    desplazamientos: s.desplazamientos.map((d) => ({ turno: d.turno, desde: d.desde, a: d.a, clase: d.clase })),
  };
  return { s, numeros, mensajes, clases };
}

describe("mismos números en los tres idiomas", () => {
  it("la misma partida y la misma semilla dan los mismos indicadores en ca, es y en", () => {
    const es = jugar("es", 20);
    const ca = jugar("ca", 20);
    const en = jugar("en", 20);
    expect(ca.numeros).toEqual(es.numeros);
    expect(en.numeros).toEqual(es.numeros);
  });

  it("las clases de los mensajes son las mismas en todos los idiomas (lo que decide los avisos)", () => {
    const es = jugar("es", 20);
    expect(jugar("ca", 20).clases).toEqual(es.clases);
    expect(jugar("en", 20).clases).toEqual(es.clases);
  });

  it("el texto del registro sí cambia con el idioma, y en castellano es el de siempre", () => {
    const es = jugar("es", 20);
    const ca = jugar("ca", 20);
    const en = jugar("en", 20);
    const lineas = (r: string[][]) => r.flat();
    expect(lineas(ca.mensajes)).not.toEqual(lineas(es.mensajes));
    expect(lineas(en.mensajes)).not.toEqual(lineas(es.mensajes));
    expect(lineas(es.mensajes).some((m) => m.startsWith("Decisión en "))).toBe(true);
    expect(lineas(ca.mensajes).some((m) => m.startsWith("Decisió en "))).toBe(true);
    expect(lineas(en.mensajes).some((m) => m.startsWith("Decision on "))).toBe(true);
  });

  it("mensajes y registro son el mismo contenido en cada idioma", () => {
    for (const idioma of ["es", "ca", "en"] as const) {
      const { s } = jugar(idioma, 8);
      expect(s.registro).toEqual(s.mensajes.map((m) => m.texto));
    }
  });
});

describe("aviso de saldo negativo", () => {
  it.each(["es", "ca", "en"] as const)("en %s se reconoce por su clase, no por el texto", (idioma) => {
    fijarIdiomaActual(idioma);
    const base = crearPartida(DATOS, 5);
    const s = avanzarTurno({ ...base, presupuesto: -10, situacion: undefined }, DATOS);
    const saldo = s.mensajes.find((m) => m.clase === "saldo");
    expect(saldo?.texto).toBe(tx(motor, idioma).registro.saldoNegativo);
    expect(s.registro[0]).toBe(saldo?.texto);
  });
});

describe("textos del motor", () => {
  it("motivos de no poder activar, en el idioma actual", () => {
    const s = crearPartida(DATOS, 2026);
    fijarIdiomaActual("en");
    expect(puedeActivar(s, DATOS, "NO_EXISTE").motivo).toBe("Doesn't exist");
    fijarIdiomaActual("ca");
    expect(puedeActivar(s, DATOS, "NO_EXISTE").motivo).toBe("No existeix");
  });

  it("los errores de la partida salen en el idioma actual", () => {
    const s = crearPartida(DATOS, 2026);
    fijarIdiomaActual("en");
    expect(() => decidir(s, DATOS, "A")).toThrow("There is no open situation");
    fijarIdiomaActual("ca");
    expect(() => decidir(s, DATOS, "A")).toThrow("No hi ha cap situació oberta");
  });

  it("las etiquetas de ánimo cambian de palabra y no de tramo", () => {
    expect(etiquetaAnimo(50, "es")).toBe("a la expectativa");
    expect(etiquetaAnimo(50, "ca")).toBe("a l'expectativa");
    expect(etiquetaAnimo(50, "en")).toBe("wait-and-see");
    expect(etiquetaAnimo(90, "en")).toBe("delighted");
    expect(etiquetaAnimo(10, "ca")).toBe("desbordada");
  });
});

describe("residentes por idioma", () => {
  it("los números de cada residente son los mismos en los tres idiomas; los textos, no", () => {
    const es = poblacion(DATOS, "es");
    const ca = poblacion(DATOS, "ca");
    const en = poblacion(DATOS, "en");
    expect(ca).toHaveLength(es.length);
    expect(en).toHaveLength(es.length);
    for (let i = 0; i < es.length; i++) {
      for (const otro of [ca[i], en[i]]) {
        expect(otro.id).toBe(es[i].id);
        expect(otro.nombre).toBe(es[i].nombre);
        expect(otro.edad).toBe(es[i].edad);
        expect(otro.perfil).toBe(es[i].perfil);
        expect(otro.zona_casa).toBe(es[i].zona_casa);
        expect(otro.rasgos).toEqual(es[i].rasgos);
        expect(otro.pesos_necesidades).toEqual(es[i].pesos_necesidades);
        expect(otro.rutina.map((r) => r.zona)).toEqual(es[i].rutina.map((r) => r.zona));
      }
    }
    const distintos = es.filter((v, i) => v.historia !== ca[i].historia).length;
    expect(distintos).toBeGreaterThan(es.length * 0.9);
    expect(ca[0].historia).toContain(" anys i viu a ");
    expect(en[0].historia).toContain(" years old and lives in ");
    expect(es[0].historia).toContain(" años y vive en ");
  });

  it("los textos de la ficha cambian con el idioma y los pronombres también", () => {
    const h = (idioma: Idioma) => generarHabitante(datosEn(idioma), "H9", 99, "P2", "Z01", ["Z05"], idioma);
    const es = h("es");
    const ca = h("ca");
    const en = h("en");
    expect(ca.pronombres).toMatch(/^(ella|ell)$/);
    expect(en.pronombres).toMatch(/^(she|he)$/);
    expect(ca.rutina[0].actividad).toBe(tx(motor, "ca").habitantes.actividad.P2.manana);
    expect(en.rutina[0].actividad).toBe("goes to class");
    expect(es.rutina[0].actividad).toBe("va a clase");
    expect([es.edad, ca.edad, en.edad]).toEqual([es.edad, es.edad, es.edad]);
  });
});
