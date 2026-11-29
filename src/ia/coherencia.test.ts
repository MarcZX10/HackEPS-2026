import { describe, expect, it } from "vitest";
import { ajustarReacciones, soloPedidos } from "./coherencia";

describe("soloPedidos", () => {
  it("descarta ids no pedidos y repetidos, y respeta el orden pedido", () => {
    const lista = [{ id: "V01", x: 1 }, { id: "V99", x: 2 }, { id: "V02", x: 3 }, { id: "V01", x: 4 }];
    expect(soloPedidos(lista, ["V02", "V01"])).toEqual([{ id: "V02", x: 3 }, { id: "V01", x: 1 }]);
  });

  it("sin ids pedidos no devuelve nada", () => {
    expect(soloPedidos([{ id: "V01" }], [])).toEqual([]);
  });
});

describe("ajustarReacciones", () => {
  const r = (id: string, postura: "a favor" | "en contra" | "dividida") => ({ id, frase: `frase ${id}`, postura });

  it("corrige «a favor» con cambio negativo a «en contra»", () => {
    expect(ajustarReacciones([r("V01", "a favor")], ["V01"], { V01: -3 })).toEqual([r("V01", "en contra")]);
  });

  it("corrige «en contra» con cambio positivo a «a favor»", () => {
    expect(ajustarReacciones([r("V01", "en contra")], ["V01"], { V01: 2 })).toEqual([r("V01", "a favor")]);
  });

  it("no toca posturas coherentes, «dividida» ni cambios cero o ausentes", () => {
    const entrada = [r("V01", "a favor"), r("V02", "en contra"), r("V03", "dividida"), r("V04", "a favor")];
    const salida = ajustarReacciones(entrada, ["V01", "V02", "V03", "V04"], { V01: 2, V02: -2, V03: -5, V04: 0 });
    expect(salida).toEqual(entrada);
  });

  it("descarta las reacciones de ids no pedidos y deja la frase intacta", () => {
    const salida = ajustarReacciones([r("V01", "a favor"), r("V77", "en contra")], ["V01"], { V01: 1, V77: 1 });
    expect(salida).toEqual([r("V01", "a favor")]);
  });

  it("con frases en catalán e inglés, la postura se corrige igual (las claves son las del esquema)", () => {
    const ca = { id: "V01", frase: "Ja veurem, tinc els meus dubtes.", postura: "a favor" as const };
    const en = { id: "V02", frase: "What worries me is the noise…", postura: "en contra" as const };
    expect(ajustarReacciones([ca], ["V01"], { V01: -3 })).toEqual([{ ...ca, postura: "en contra" }]);
    expect(ajustarReacciones([en], ["V02"], { V02: 2 })).toEqual([{ ...en, postura: "a favor" }]);
  });
});
