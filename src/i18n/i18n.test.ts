import { describe, expect, it } from "vitest";
import { DATOS } from "@/motor";
import { datosEn, superponer } from "./datos";
import { euros, numero } from "./formato";
import { definir, tx } from "./textos";

describe("superponer", () => {
  const base = {
    lista: [
      { id: "S1", titulo: "Hola", efectos: { P1: 2 }, opciones: [{ id: "A", texto: "Sí", coste: "bajo" }] },
      { id: "S2", titulo: "Adiós", efectos: {}, opciones: [] },
    ],
    etiquetas: ["uno", "dos"],
    rutina: [{ zona: "Z01", lugar: "plaza" }],
  };

  it("cambia solo los textos que trae la capa, casando por id o por posición", () => {
    const r = superponer(base, {
      lista: { S1: { titulo: "Hola (ca)", opciones: { A: { texto: "Sí (ca)" } } } },
      etiquetas: ["u", "d"],
      rutina: [{ lugar: "plaça" }],
    });
    expect(r.lista[0].titulo).toBe("Hola (ca)");
    expect(r.lista[0].opciones[0]).toEqual({ id: "A", texto: "Sí (ca)", coste: "bajo" });
    expect(r.lista[0].efectos).toEqual({ P1: 2 });
    expect(r.lista[1].titulo).toBe("Adiós");
    expect(r.etiquetas).toEqual(["u", "d"]);
    expect(r.rutina[0]).toEqual({ zona: "Z01", lugar: "plaça" });
    expect(base.lista[0].titulo).toBe("Hola"); // no muta la base
  });

  it("ignora textos vacíos, claves que no existen y listas de otro largo", () => {
    const r = superponer(base, { lista: { S1: { titulo: "  ", inventado: "x" } }, etiquetas: ["solo uno"] });
    expect(r.lista[0].titulo).toBe("Hola");
    expect("inventado" in r.lista[0]).toBe(false);
    expect(r.etiquetas).toEqual(["uno", "dos"]);
  });
});

describe("datos traducidos", () => {
  it("en castellano son los mismos DATOS", () => {
    expect(datosEn("es")).toBe(DATOS);
  });

  it.each(["ca", "en"] as const)("en %s conservan ids, efectos y valores del motor", (idioma) => {
    const d = datosEn(idioma);
    expect(d.situaciones.map((s) => s.id)).toEqual(DATOS.situaciones.map((s) => s.id));
    d.situaciones.forEach((s, i) => {
      const o = DATOS.situaciones[i];
      expect(s.franja).toBe(o.franja);
      expect(s.opciones.map((x) => [x.id, x.coste, x.efectos])).toEqual(o.opciones.map((x) => [x.id, x.coste, x.efectos]));
    });
    expect(d.acciones.map((a) => [a.id, a.alcance, a.coste, a.efectos])).toEqual(DATOS.acciones.map((a) => [a.id, a.alcance, a.coste, a.efectos]));
    expect(d.eventos.map((e) => [e.id, e.cuando])).toEqual(DATOS.eventos.map((e) => [e.id, e.cuando]));
    expect(d.condiciones.map((c) => c.contiene)).toEqual(DATOS.condiciones.map((c) => c.contiene));
  });
});

describe("textos y formatos", () => {
  const d = definir({ es: { hola: (n: string) => `Hola, ${n}` }, ca: { hola: (n) => `Hola, ${n}` }, en: { hola: (n) => `Hi, ${n}` } });
  it("tx usa el idioma pedido", () => {
    expect(tx(d, "en").hola("Núria")).toBe("Hi, Núria");
    expect(tx(d).hola("Núria")).toBe("Hola, Núria"); // los tests corren en castellano
  });
  it("formatea números y euros por idioma", () => {
    expect(numero(1240, "ca")).toBe("1.240");
    expect(numero(1240, "en")).toBe("1,240");
    expect(euros(120, "en")).toBe("€120");
    expect(euros(120, "es")).toMatch(/^120\s€$/);
  });
});
