// POST /api/ia: validación de la entrada y respuesta. Sin clave ni red: todo sale del modo sin conexión.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { crearPartida, DATOS } from "@/motor";

vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/ia/route";

const peticion = (cuerpo: unknown) =>
  new Request("http://localhost/api/ia", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
const estadoJson = (modo: "adulto" | "infantil" = "adulto") => JSON.parse(JSON.stringify(crearPartida(DATOS, 2026, modo)));

beforeAll(() => {
  process.env.LLEIDA_VIVA_SIN_IA = "1";
});

describe("POST /api/ia: entrada", () => {
  it("un cuerpo que no es JSON devuelve 400 con un mensaje claro", async () => {
    const r = await POST(new Request("http://localhost/api/ia", { method: "POST", body: "{no es json" }));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toBe("El cuerpo no es JSON válido");
  });

  it("una tarea no permitida devuelve 400", async () => {
    const r = await POST(peticion({ tarea: "hackear", estado: estadoJson() }));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toContain("Tarea no válida");
  });

  it("un estado sin forma devuelve 400 y nombra el campo", async () => {
    const r = await POST(peticion({ tarea: "cronica", estado: { modo: "adulto" } }));
    expect(r.status).toBe(400);
    expect((await r.json()).error).toContain("«");
  });

  it("un id que no es de la partida devuelve 400", async () => {
    const r = await POST(peticion({ tarea: "pensamientos", estado: estadoJson(), ids: ["V999"] }));
    expect(r.status).toBe(400);
  });

  it("una pregunta demasiado larga devuelve 400 y no llama a la IA", async () => {
    const v = DATOS.vecinos[0].id;
    const r = await POST(peticion({ tarea: "conversacion", estado: estadoJson(), id: v, pregunta: "a".repeat(401) }));
    expect(r.status).toBe(400);
  });

  it("la conversación libre no se atiende en modo infantil", async () => {
    const v = DATOS.vecinos[0].id;
    const r = await POST(peticion({ tarea: "conversacion", estado: estadoJson("infantil"), id: v, pregunta: "Hola" }));
    expect(r.status).toBe(400);
  });

  it("acepta el idioma en ca, es y en", async () => {
    for (const idioma of ["ca", "es", "en"]) {
      const r = await POST(peticion({ tarea: "cronica", idioma, estado: estadoJson() }));
      expect(r.status).toBe(200);
    }
  });

  it("rechaza un idioma que no es ca, es ni en, y lo dice", async () => {
    for (const idioma of ["fr", "CA", "", 3, null]) {
      const r = await POST(peticion({ tarea: "cronica", idioma, estado: estadoJson() }));
      expect(r.status).toBe(400);
      expect((await r.json()).error).toContain("idioma");
    }
  });
});

describe("POST /api/ia: respuestas sin conexión", () => {
  it("pensamientos devuelve solo los ids pedidos, con su traza", async () => {
    const ids = DATOS.vecinos.slice(0, 3).map((v) => v.id);
    const r = await POST(peticion({ tarea: "pensamientos", idioma: "es", estado: estadoJson(), ids }));
    expect(r.status).toBe(200);
    const cuerpo = await r.json();
    expect(cuerpo.datos.pensamientos.map((p: { id: string }) => p.id)).toEqual(ids);
    expect(cuerpo.traza).toMatchObject({ tarea: "pensamientos", sin_conexion: true });
  });

  it("reacciones devuelve una postura coherente con el signo del cambio", async () => {
    const [a, b] = DATOS.vecinos.slice(0, 2).map((v) => v.id);
    const r = await POST(peticion({
      tarea: "reacciones", idioma: "es", estado: estadoJson(), ids: [a, b], decision: "Prueba: opción", cambios: { [a]: -4, [b]: 4 },
    }));
    const { datos } = await r.json();
    const pos = Object.fromEntries(datos.reacciones.map((x: { id: string; postura: string }) => [x.id, x.postura]));
    expect(pos[a]).not.toBe("a favor");
    expect(pos[b]).not.toBe("en contra");
  });

  it("crónica e informe responden con datos y traza", async () => {
    const c = await (await POST(peticion({ tarea: "cronica", idioma: "es", estado: estadoJson() }))).json();
    expect(c.datos.titular).toMatch(/^Semana 1:/);
    expect(c.traza.sin_conexion).toBe(true);
    const i = await (await POST(peticion({ tarea: "informe", idioma: "es", estado: estadoJson("infantil") }))).json();
    expect(i.datos.titulo).toBe("Lo que ha pasado en tu barrio");
  });

  it("sin idioma responde en catalán (el idioma por defecto)", async () => {
    const c = await (await POST(peticion({ tarea: "cronica", estado: estadoJson() }))).json();
    expect(c.datos.titular).toMatch(/^Setmana 1: preocupa /);
    expect(c.datos.pista).toMatch(/^La convivència està en /);
  });

  it("con idioma en responde en inglés", async () => {
    const c = await (await POST(peticion({ tarea: "cronica", idioma: "en", estado: estadoJson() }))).json();
    expect(c.datos.titular).toMatch(/^Week 1: concern over /);
    expect(c.datos.pista).toMatch(/^Coexistence stands at /);
  });
});
