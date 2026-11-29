import { describe, expect, it } from "vitest";
import {
  CAPAS, COLOR_CONSELL, COLOR_OVERVIEW, COSTE, NOMBRE_INDICADOR, aclarar, colorCalidad, colorCalidadTexto,
  contraste, costeTexto, destinoSancion, estiloConsell, nombreIndicador, nombreZona, nombresZonas, oscurecer, textoSobre,
} from "./consells";

const PAPEL_CLARO = "#fffdf9";
const PAPEL_OSCURO = "#211e1b";

const registro = [
  { turno: 4, desde: "Z01", a: "Z02", motivo: "Ruido en la plaza" },
  { turno: 5, desde: "Z01", a: "Z03", motivo: "Sanción: Botellón en la plaza" },
  { turno: 5, desde: "Z04", a: "Z05", motivo: "Sanción: Grafiti" },
  { turno: 6, desde: "Z01", a: "Z04", motivo: "Sanción: Patinete" },
];

describe("destinoSancion", () => {
  it("devuelve el destino que anotó el motor para esa zona y ese turno", () => {
    expect(destinoSancion(registro, 5, "Z01")).toBe("Z03");
    expect(destinoSancion(registro, 6, "Z01")).toBe("Z04");
  });

  it("no inventa destino: sin sanción registrada en ese turno, no hay", () => {
    expect(destinoSancion(registro, 7, "Z01")).toBeUndefined();
    expect(destinoSancion(registro, 5, "Z09")).toBeUndefined();
  });

  it("un desplazamiento de otro origen o que no es de sanción no cuenta", () => {
    expect(destinoSancion(registro, 4, "Z01")).toBeUndefined(); // «Ruido…» no es una sanción
    expect(destinoSancion([], 5, "Z01")).toBeUndefined();
  });
});

describe("nombres de consell", () => {
  it("nombreZona da el nombre del consell, no su id", () => {
    expect(nombreZona("Z13")).toBe("L'Horta");
    expect(nombreZona("Z05")).not.toBe("Z05");
  });

  it("nombresZonas cubre los 15 consells con su nombre", () => {
    const nombres = nombresZonas();
    expect(Object.keys(nombres)).toHaveLength(15);
    expect(nombres.Z13).toBe("L'Horta");
    for (const [id, nombre] of Object.entries(nombres)) expect(nombre).not.toBe(id);
  });
});

describe("contraste y mezclas de color", () => {
  it("negro sobre blanco da 21:1", () => {
    expect(contraste("#000000", "#ffffff")).toBeCloseTo(21, 5);
  });

  it("oscurecer y aclarar reproducen color-mix en sRGB", () => {
    expect(oscurecer("#ffffff", 0.6)).toBe("#999999"); // 255 × 0,6
    expect(aclarar("#000000", 0.7)).toBe("#4d4d4d"); // 255 × 0,3 = 76,5 → 77
  });

  it("textoSobre elige tinta o blanco, el que da más contraste", () => {
    expect(textoSobre("#ffffff")).toBe("#26211d");
    expect(textoSobre("#000000")).toBe("#ffffff");
    expect(textoSobre("#ffff00")).toBe("#26211d");
  });
});

describe("color de los consells como fondo y como texto", () => {
  it("el texto sobre el fondo oscurecido de cada consell cumple 4,5:1", () => {
    for (const [zona, color] of Object.entries(COLOR_CONSELL)) {
      const fondo = oscurecer(color); // lo que pinta .fondo-consell (texto blanco)
      expect(textoSobre(fondo), zona).toBe("#ffffff");
      expect(contraste(textoSobre(fondo), fondo), zona).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("el color de cada consell como texto sobre papel cumple 4,5:1 en claro y en oscuro", () => {
    for (const [zona, color] of Object.entries(COLOR_CONSELL)) {
      expect(contraste(oscurecer(color), PAPEL_CLARO), `${zona} claro`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(aclarar(color), PAPEL_OSCURO), `${zona} oscuro`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("el color puro de Z02 no llega a 4,5:1 con blanco: por eso el fondo va oscurecido", () => {
    expect(contraste(COLOR_CONSELL.Z02, "#ffffff")).toBeLessThan(4.5);
  });

  it("estiloConsell pone la variable --consell de la zona, o la neutra sin zona", () => {
    expect(estiloConsell("Z01")).toEqual({ "--consell": COLOR_CONSELL.Z01 });
    expect(estiloConsell(null)).toEqual({ "--consell": COLOR_OVERVIEW });
  });
});

describe("colores de calidad", () => {
  it("colorCalidadTexto usa los tokens de texto con los mismos umbrales que colorCalidad", () => {
    expect(colorCalidadTexto(10)).toBe("var(--mal-texto)");
    expect(colorCalidadTexto(34)).toBe("var(--mal-texto)");
    expect(colorCalidadTexto(35)).toBe("var(--regular-texto)");
    expect(colorCalidadTexto(54)).toBe("var(--regular-texto)");
    expect(colorCalidadTexto(55)).toBe("var(--bien-texto)");
    expect(colorCalidad(34)).toBe("var(--mal)");
    expect(colorCalidad(35)).toBe("var(--regular)");
    expect(colorCalidad(55)).toBe("var(--bien)");
  });
});

describe("CAPAS, NOMBRE_INDICADOR y COSTE", () => {
  it("CAPAS son los 9 indicadores pintables, con seguridad de día y uso del espacio", () => {
    expect(CAPAS).toHaveLength(9);
    expect(new Set(CAPAS).size).toBe(9);
    expect(CAPAS).toContain("seguridad_dia");
    expect(CAPAS).toContain("uso_espacio");
    for (const capa of CAPAS) expect(NOMBRE_INDICADOR[capa], capa).toBeDefined();
  });

  it("COSTE tiene la escala en euros para los seis costes", () => {
    expect(Object.keys(COSTE).sort()).toEqual(["ahorro", "alto", "bajo", "cero", "medio", "medio-alto"]);
    expect(COSTE.cero).toBe("Gratis");
    expect(COSTE.medio).toBe("€€");
    expect(COSTE.alto).toBe("€€€€");
  });

  it("nombres de indicadores y costes en catalán e inglés; en castellano, los de siempre", () => {
    expect(nombreIndicador("ruido", "es")).toBe("Ruido");
    expect(nombreIndicador("ruido", "ca")).toBe("Soroll");
    expect(nombreIndicador("ruido", "en")).toBe("Noise");
    for (const capa of CAPAS) expect(nombreIndicador(capa, "es"), capa).toBe(NOMBRE_INDICADOR[capa]);
    expect(costeTexto("cero", "ca")).toBe("Gratuït");
    expect(costeTexto("ahorro", "en")).toBe("Saves money");
    expect(costeTexto("medio", "en")).toBe(COSTE.medio);
  });

  it("nombreZona(null) dice Lleida en cada idioma", () => {
    expect(nombreZona(null, "es")).toBe("Lleida (media)");
    expect(nombreZona(null, "ca")).toBe("Lleida (mitjana)");
    expect(nombreZona(null, "en")).toBe("Lleida (average)");
  });
});
