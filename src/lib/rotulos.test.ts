import { describe, expect, it } from "vitest";
import { ZOOM_ROTULO_PEATONAL, elegirRotulos, ordenarRotulosCalle, puedeRotularCalle } from "./rotulos";

describe("puedeRotularCalle", () => {
  it("las vías importantes llevan nombre con cualquier zoom", () => {
    for (const tipo of ["trunk", "primary", "secondary"]) expect(puedeRotularCalle(tipo, 1)).toBe(true);
  });

  it("las peatonales solo a partir de zoom 9, y el resto de tipos nunca", () => {
    expect(puedeRotularCalle("pedestrian", ZOOM_ROTULO_PEATONAL - 0.1)).toBe(false);
    expect(puedeRotularCalle("pedestrian", ZOOM_ROTULO_PEATONAL)).toBe(true);
    for (const tipo of ["residential", "living_street", "tertiary", "unclassified"]) expect(puedeRotularCalle(tipo, 14)).toBe(false);
  });
});

describe("ordenarRotulosCalle", () => {
  it("trunk antes que primary, primary antes que secondary; dentro del tipo, la más larga primero", () => {
    const calles = [
      { n: "Peatonal", tipo: "pedestrian", largo: 900 },
      { n: "Secundaria corta", tipo: "secondary", largo: 100 },
      { n: "Vía larga", tipo: "trunk", largo: 500 },
      { n: "Primaria", tipo: "primary", largo: 300 },
      { n: "Otra trunk", tipo: "trunk", largo: 700 },
      { n: "Residencial", tipo: "residential", largo: 2000 },
    ];
    const orden = ordenarRotulosCalle(calles).map((c) => c.n);
    expect(orden).toEqual(["Otra trunk", "Vía larga", "Primaria", "Secundaria corta", "Peatonal"]);
  });
});

describe("elegirRotulos", () => {
  const p = (x: number, y: number, clave: string) => ({ x, y, clave });

  it("no pisa un rótulo ya escrito: horizontal < 180 px y vertical < 28 px", () => {
    const elegidos = elegirRotulos([p(0, 0, "A"), p(100, 0, "B"), p(200, 0, "C"), p(0, 20, "D"), p(0, 28, "E")], 10);
    expect(elegidos.map((c) => c.clave)).toEqual(["A", "C", "E"]);
  });

  it("como mucho `max` rótulos, aunque quepan más", () => {
    const muchos = Array.from({ length: 30 }, (_, i) => p(i * 500, 0, `N${i}`));
    expect(elegirRotulos(muchos, 12)).toHaveLength(12);
    expect(elegirRotulos(muchos, 8)).toHaveLength(8);
  });

  it("gana el primero de la lista (la prioridad va en el orden de entrada)", () => {
    const elegidos = elegirRotulos([p(10, 10, "Trunk"), p(12, 12, "Secundaria")], 5);
    expect(elegidos.map((c) => c.clave)).toEqual(["Trunk"]);
  });

  it("un nombre no se escribe dos veces", () => {
    const elegidos = elegirRotulos([p(0, 0, "Gran Via"), p(900, 0, "Gran Via"), p(1800, 0, "Carrer Major")], 5);
    expect(elegidos.map((c) => c.clave)).toEqual(["Gran Via", "Carrer Major"]);
  });

  it("los ocupados de fuera (plazas) cuentan para las calles, y se amplían con lo elegido", () => {
    const ocupados = [{ x: 50, y: 50 }];
    const elegidos = elegirRotulos([p(60, 60, "Calle que choca"), p(400, 60, "Calle libre")], 5, ocupados);
    expect(elegidos.map((c) => c.clave)).toEqual(["Calle libre"]);
    expect(ocupados).toHaveLength(2);
  });
});
