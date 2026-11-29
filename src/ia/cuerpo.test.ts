import { describe, expect, it } from "vitest";
import { crearPartida, DATOS } from "@/motor";
import { MAX_PREGUNTA, validarCuerpo } from "./cuerpo";

/** Estado tal como llega del navegador: JSON, sin tipos. */
const estadoJson = () => JSON.parse(JSON.stringify(crearPartida(DATOS, 2026, "adulto")));
const estadoInfantilJson = () => JSON.parse(JSON.stringify(crearPartida(DATOS, 2026, "infantil")));
const idValido = () => DATOS.vecinos[0].id;

describe("validarCuerpo", () => {
  it("acepta cada tarea con su forma correcta", () => {
    const ids = DATOS.vecinos.slice(0, 3).map((v) => v.id);
    expect(validarCuerpo({ tarea: "cronica", estado: estadoJson() }).ok).toBe(true);
    expect(validarCuerpo({ tarea: "informe", estado: estadoJson() }).ok).toBe(true);
    expect(validarCuerpo({ tarea: "pensamientos", estado: estadoJson(), ids }).ok).toBe(true);
    expect(validarCuerpo({ tarea: "reacciones", estado: estadoJson(), ids, decision: "Obra: Banco", cambios: { [ids[0]]: -3 } }).ok).toBe(true);
    expect(validarCuerpo({ tarea: "conversacion", estado: estadoJson(), id: idValido(), pregunta: "¿Cómo estás?" }).ok).toBe(true);
  });

  it("no deja pasar un cuerpo que no es un objeto", () => {
    expect(validarCuerpo(null)).toEqual({ ok: false, error: "El cuerpo debe ser un objeto JSON" });
    expect(validarCuerpo([1, 2])).toEqual({ ok: false, error: "El cuerpo debe ser un objeto JSON" });
  });

  it("rechaza una tarea que no está permitida y lista las válidas", () => {
    const r = validarCuerpo({ tarea: "borrar_todo", estado: estadoJson() });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("Tareas permitidas: pensamientos, reacciones, cronica, informe, conversacion");
  });

  it("rechaza un estado sin la forma mínima, y dice qué falta", () => {
    const sinZonas = { ...estadoJson(), zonas: "no es un objeto" };
    const r = validarCuerpo({ tarea: "cronica", estado: sinZonas });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("zonas");
    const sinEstado = validarCuerpo({ tarea: "cronica" });
    expect(sinEstado.ok).toBe(false);
  });

  it("rechaza un modo que no es adulto ni infantil", () => {
    const r = validarCuerpo({ tarea: "cronica", estado: { ...estadoJson(), modo: "experto" } });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("modo");
  });

  it("limita el número de ids", () => {
    const muchos = Array.from({ length: 13 }, () => idValido());
    expect(validarCuerpo({ tarea: "pensamientos", estado: estadoJson(), ids: muchos }).ok).toBe(false);
    const ocho = Array.from({ length: 9 }, () => idValido());
    expect(validarCuerpo({ tarea: "reacciones", estado: estadoJson(), ids: ocho, decision: "x", cambios: {} }).ok).toBe(false);
  });

  it("rechaza ids que no son vecinos de la partida", () => {
    const r = validarCuerpo({ tarea: "pensamientos", estado: estadoJson(), ids: ["V999"] });
    expect(r.ok).toBe(false);
  });

  it("rechaza ids de vecinos que el estado no tiene", () => {
    const estado = estadoJson();
    delete estado.vecinos[idValido()];
    const r = validarCuerpo({ tarea: "pensamientos", estado, ids: [idValido()] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(idValido());
  });

  it("limita la longitud de la pregunta", () => {
    const largo = "a".repeat(MAX_PREGUNTA + 1);
    expect(validarCuerpo({ tarea: "conversacion", estado: estadoJson(), id: idValido(), pregunta: largo }).ok).toBe(false);
    expect(validarCuerpo({ tarea: "conversacion", estado: estadoJson(), id: idValido(), pregunta: "   " }).ok).toBe(false);
  });

  it("no permite conversación libre en modo infantil", () => {
    const r = validarCuerpo({ tarea: "conversacion", estado: estadoInfantilJson(), id: idValido(), pregunta: "Hola" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("modo infantil");
  });

  it("la respuesta de éxito trae el cuerpo ya validado (campos de estado que no son de Zod se conservan)", () => {
    const r = validarCuerpo({ tarea: "cronica", estado: { ...estadoJson(), semilla_extra: 7 } });
    expect(r.ok).toBe(true);
    if (r.ok) expect((r.cuerpo.estado as Record<string, unknown>).semilla_extra).toBe(7);
  });

  it("el idioma es ca, es o en; por defecto ca", () => {
    for (const idioma of ["ca", "es", "en"] as const) {
      const r = validarCuerpo({ tarea: "cronica", idioma, estado: estadoJson() });
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.cuerpo.idioma).toBe(idioma);
    }
    const sinIdioma = validarCuerpo({ tarea: "cronica", estado: estadoJson() });
    expect(sinIdioma.ok).toBe(true);
    if (sinIdioma.ok) expect(sinIdioma.cuerpo.idioma).toBe("ca");
  });

  it("un idioma no válido da un error que nombra el campo y los valores admitidos", () => {
    const r = validarCuerpo({ tarea: "cronica", idioma: "fr", estado: estadoJson() });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toContain("«idioma»");
      expect(r.error).toContain("ca, es, en");
    }
  });
});
