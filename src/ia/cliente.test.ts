// pedir(): trazas con tokens y filtro de salida. El SDK se sustituye por un doble: no hay llamadas de red.
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const { parse, parseBeta } = vi.hoisted(() => ({ parse: vi.fn(), parseBeta: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@anthropic-ai/sdk", () => {
  class APIError extends Error { status = 500; }
  class RateLimitError extends APIError {}
  class APIConnectionError extends Error {}
  class Anthropic {
    messages = { parse };
    beta = { messages: { parse: parseBeta } };
    static APIError = APIError;
    static RateLimitError = RateLimitError;
    static APIConnectionError = APIConnectionError;
  }
  return { default: Anthropic };
});

import { pedir } from "./cliente";

const Esquema = z.object({ frase: z.string() });
const respaldo = () => ({ frase: "texto sin conexión" });
const uso = { input_tokens: 1200, output_tokens: 80, cache_read_input_tokens: 900, cache_creation_input_tokens: 300 };
const peticion = { tarea: "prueba", tipo: "corto" as const, sistema: "sistema", contexto: {}, esquema: Esquema, respaldo };

beforeAll(() => {
  process.env.ANTHROPIC_API_KEY = "clave-de-prueba";
  delete process.env.LLEIDA_VIVA_SIN_IA;
});

afterEach(() => {
  parse.mockReset();
  parseBeta.mockReset();
});

describe("pedir: trazas", () => {
  it("guarda tokens de entrada, salida y caché (lectura y escritura) cuando la API los devuelve", async () => {
    parse.mockResolvedValue({ parsed_output: { frase: "Hola" }, usage: uso, stop_reason: "end_turn" });
    const r = await pedir(peticion);
    expect(r.datos).toEqual({ frase: "Hola" });
    expect(r.traza).toMatchObject({
      tarea: "prueba", modelo: "claude-haiku-5-5", sin_conexion: false,
      tokens_entrada: 1200, tokens_salida: 80, cache_leida: 900, cache_escrita: 300,
    });
  });

  it("pone a cero los campos de caché que vienen a null", async () => {
    parse.mockResolvedValue({
      parsed_output: { frase: "Hola" },
      usage: { input_tokens: 10, output_tokens: 2, cache_read_input_tokens: null, cache_creation_input_tokens: null },
      stop_reason: "end_turn",
    });
    const r = await pedir(peticion);
    expect(r.traza.cache_leida).toBe(0);
    expect(r.traza.cache_escrita).toBe(0);
  });

  it("sin clave no llama a la API y la traza no lleva tokens", async () => {
    const clave = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_AUTH_TOKEN;
    try {
      const r = await pedir(peticion);
      expect(parse).not.toHaveBeenCalled();
      expect(r.datos).toEqual(respaldo());
      expect(r.traza.sin_conexion).toBe(true);
      expect(r.traza.tokens_entrada).toBeUndefined();
    } finally {
      process.env.ANTHROPIC_API_KEY = clave;
    }
  });

  it("si la API falla, usa el texto sin conexión y conserva el motivo", async () => {
    parse.mockRejectedValue(new Error("Failed to parse structured output"));
    const r = await pedir(peticion);
    expect(r.datos).toEqual(respaldo());
    expect(r.traza).toMatchObject({ sin_conexion: true, error: "Failed to parse structured output" });
  });
});

describe("pedir: filtro de salida", () => {
  it("una salida con un insulto se descarta y se usa el texto sin conexión", async () => {
    parse.mockResolvedValue({ parsed_output: { frase: "Eres un gilipollas" }, usage: uso, stop_reason: "end_turn" });
    const r = await pedir(peticion);
    expect(r.datos).toEqual(respaldo());
    expect(r.traza.sin_conexion).toBe(true);
    expect(r.traza.error).toBe("La salida contenía términos no permitidos");
  });

  it("aun descartada, la traza conserva los tokens de la llamada real", async () => {
    parse.mockResolvedValue({ parsed_output: { frase: "Hijo de puta" }, usage: uso, stop_reason: "end_turn" });
    const r = await pedir(peticion);
    expect(r.traza).toMatchObject({ tokens_entrada: 1200, tokens_salida: 80, cache_escrita: 300 });
  });

  it("una salida de Opus también pasa por el filtro (llamada beta)", async () => {
    parseBeta.mockResolvedValue({ parsed_output: { frase: "Maricón" }, usage: uso, stop_reason: "end_turn" });
    const r = await pedir({ ...peticion, tipo: "largo" });
    expect(r.datos).toEqual(respaldo());
    expect(r.traza.modelo).toBe("claude-opus-5-5");
    expect(r.traza.error).toBe("La salida contenía términos no permitidos");
  });

  it("una salida limpia se devuelve tal cual", async () => {
    parse.mockResolvedValue({ parsed_output: { frase: "Esto no mejora, la verdad." }, usage: uso, stop_reason: "end_turn" });
    const r = await pedir(peticion);
    expect(r.datos).toEqual({ frase: "Esto no mejora, la verdad." });
    expect(r.traza.sin_conexion).toBe(false);
  });

  it("una negativa de la IA se trata como error y usa el texto sin conexión", async () => {
    parse.mockResolvedValue({ parsed_output: null, usage: uso, stop_reason: "refusal" });
    const r = await pedir(peticion);
    expect(r.datos).toEqual(respaldo());
    expect(r.traza.error).toBe("La IA ha rechazado la petición");
  });
});
