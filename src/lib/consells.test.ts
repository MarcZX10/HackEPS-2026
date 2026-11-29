import { describe, expect, it } from "vitest";
import { destinoSancion, nombreZona, nombresZonas } from "./consells";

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
