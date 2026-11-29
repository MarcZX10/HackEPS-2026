import { describe, expect, it } from "vitest";
import { DATOS, conflictos, crearPartida, avanzarTurno, type Estado } from "@/motor";
import {
  animoMedioPorSemana, choquesDe, exportacionPartida, formatoTokens, listaNombres, nombreFranja, totalesTrazas, ultimaTraza,
} from "./ayudas";
import type { Traza } from "@/ia/cliente";

const traza = (t: Partial<Traza> & Pick<Traza, "tarea">): Traza => ({ modelo: "claude-haiku-5-5", ms: 10, sin_conexion: false, ...t });

describe("formatoTokens", () => {
  it("deja los números pequeños tal cual y abrevia los grandes con coma decimal", () => {
    expect(formatoTokens(0)).toBe("0");
    expect(formatoTokens(812)).toBe("812");
    expect(formatoTokens(1000)).toBe("1 k");
    expect(formatoTokens(1200)).toBe("1,2 k");
    expect(formatoTokens(34500)).toBe("34,5 k");
    expect(formatoTokens(35000)).toBe("35 k");
  });
  it("no se rompe con valores no numéricos", () => {
    expect(formatoTokens(Number.NaN)).toBe("0");
  });
  it("en catalán usa coma y en inglés punto, con la unidad de cada idioma", () => {
    expect(formatoTokens(1200, "ca")).toBe("1,2 k");
    expect(formatoTokens(1200, "en")).toBe("1.2k");
    expect(formatoTokens(812, "en")).toBe("812");
  });
});

describe("nombreFranja", () => {
  it("da la franja en cada idioma y deja pasar lo que no conoce", () => {
    expect(nombreFranja("manana")).toBe("Mañana");
    expect(nombreFranja("madrugada", "ca")).toBe("Matinada");
    expect(nombreFranja("tarde", "en")).toBe("Afternoon");
    expect(nombreFranja("otra")).toBe("otra");
  });
});

describe("totalesTrazas", () => {
  it("suma entrada, salida y caché, y cuenta las llamadas", () => {
    const t = totalesTrazas([
      traza({ tarea: "cronica", tokens_entrada: 1000, tokens_salida: 200, cache_leida: 800 }),
      traza({ tarea: "reacciones", tokens_entrada: 500, tokens_salida: 50, cache_leida: 0 }),
    ]);
    expect(t).toEqual({ llamadas: 2, entrada: 1500, salida: 250, cache: 800 });
  });
  it("las trazas sin conexión no traen tokens y suman 0", () => {
    const t = totalesTrazas([traza({ tarea: "informe", sin_conexion: true }), traza({ tarea: "cronica", tokens_entrada: 10, tokens_salida: 5 })]);
    expect(t).toEqual({ llamadas: 2, entrada: 10, salida: 5, cache: 0 });
  });
  it("sin trazas, todo a cero", () => {
    expect(totalesTrazas([])).toEqual({ llamadas: 0, entrada: 0, salida: 0, cache: 0 });
  });
});

describe("ultimaTraza", () => {
  it("devuelve la más reciente de una tarea (las trazas van de la más nueva a la más antigua)", () => {
    const trazas = [
      traza({ tarea: "cronica", sin_conexion: true }),
      traza({ tarea: "informe" }),
      traza({ tarea: "cronica", sin_conexion: false }),
    ];
    expect(ultimaTraza(trazas, "cronica")?.sin_conexion).toBe(true);
    expect(ultimaTraza(trazas, "informe")?.tarea).toBe("informe");
    expect(ultimaTraza(trazas, "conversacion")).toBeUndefined();
  });
});

describe("animoMedioPorSemana", () => {
  it("calcula la media de los protagonistas en cada entrada del historial", () => {
    const medias = animoMedioPorSemana([
      { animo: { V01: 40, V02: 60 } },
      { animo: { V01: 50, V02: 70, V03: 90 } },
      { animo: {} },
    ]);
    expect(medias).toEqual([50, 70, 0]);
  });
  it("sin historia, no hay medias", () => {
    expect(animoMedioPorSemana([])).toEqual([]);
  });
});

describe("listaNombres", () => {
  it("enumera hasta el máximo y resume el resto", () => {
    expect(listaNombres([])).toBe("");
    expect(listaNombres(["Ana", "Luis"])).toBe("Ana, Luis");
    expect(listaNombres(["Ana", "Luis", "Eva"])).toBe("Ana, Luis, Eva");
    expect(listaNombres(["Ana", "Luis", "Eva", "Pau", "Mar"], 3)).toBe("Ana, Luis, Eva y 2 más");
  });
  it("traduce el enlace y el resumen al idioma pedido", () => {
    expect(listaNombres(["Ana", "Luis", "Eva", "Pau"], 3, "ca")).toBe("Ana, Luis, Eva i 1 més");
    expect(listaNombres(["Ana", "Luis", "Eva", "Pau", "Mar"], 3, "en")).toBe("Ana, Luis, Eva and 2 more");
  });
});

describe("choquesDe", () => {
  // Partida real con una semana jugada: el resultado del motor, no una lista inventada.
  const estado: Estado = avanzarTurno(crearPartida(DATOS, 2026), DATOS);
  const todos = conflictos(estado, DATOS);

  it("sin zona, lista los choques de toda la ciudad, de más gente a menos", () => {
    const lista = choquesDe(estado, DATOS, null);
    expect(lista).toHaveLength(todos.length);
    const tamanos = lista.map((c) => c.quiere_vida.length + c.quiere_calma.length);
    expect(tamanos).toEqual([...tamanos].sort((a, b) => b - a));
  });

  it("con un consell, solo los de ese consell", () => {
    for (const zona of DATOS.zonas.map((z) => z.id)) {
      const lista = choquesDe(estado, DATOS, zona);
      expect(lista.every((c) => c.zona === zona)).toBe(true);
    }
  });

  it("no inventa choques: cada uno sale de conflictos() y tiene a alguien en cada lado", () => {
    for (const c of choquesDe(estado, DATOS, null)) {
      expect(todos).toContainEqual(c);
      expect(c.quiere_vida.length).toBeGreaterThan(0);
      expect(c.quiere_calma.length).toBeGreaterThan(0);
    }
  });
});

describe("exportacionPartida", () => {
  const estado: Estado = avanzarTurno(crearPartida(DATOS, 2026), DATOS);
  const historia = [{ semana: 1, global: {}, zonas: {}, animo: { V01: 50 } }];

  it("lleva estado, historia y solo las decisiones (situaciones y políticas)", () => {
    const e = exportacionPartida(estado, historia, "2026-11-29T10:00:00.000Z");
    expect(e.formato).toBe("lleida-viva/partida");
    expect(e.version).toBe(1);
    expect(e.modo).toBe(estado.modo);
    expect(e.estado).toBe(estado);
    expect(e.historia).toBe(historia);
    expect(e.decisiones.every((d) => d.clase === "situacion" || d.clase === "accion")).toBe(true);
  });

  it("se puede guardar como JSON y volver a leer igual", () => {
    const e = exportacionPartida(estado, historia, "2026-11-29T10:00:00.000Z");
    const ida = JSON.parse(JSON.stringify(e));
    expect(ida.estado.turno).toBe(estado.turno);
    expect(ida.historia).toEqual(historia);
    expect(ida.decisiones).toEqual(e.decisiones);
  });
});
