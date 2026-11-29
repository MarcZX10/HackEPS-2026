// responderLocal (versión estática): la misma respuesta que la ruta sin conexión, sin llamar a la API.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { crearPartida, DATOS } from "@/motor";

vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/ia/route";
import { responderLocal } from "./local";

const estadoJson = () => JSON.parse(JSON.stringify(crearPartida(DATOS, 2026, "adulto")));

beforeAll(() => {
  process.env.LLEIDA_VIVA_SIN_IA = "1";
});

describe("responderLocal", () => {
  it("una crónica en catalán sale del texto sin conexión, con su traza", async () => {
    const r = await responderLocal({ tarea: "cronica", idioma: "ca", estado: estadoJson() });
    expect(r.datos).toMatchObject({ titular: expect.stringMatching(/^Setmana 1: preocupa /) });
    expect(r.traza).toEqual({ tarea: "cronica", modelo: "claude-opus-5-5", ms: 0, sin_conexion: true });
  });

  it("unas reacciones en catalán: postura coherente con el cambio y frase en catalán", async () => {
    const [a, b] = DATOS.vecinos.slice(0, 2).map((v) => v.id);
    const r = await responderLocal({
      tarea: "reacciones", idioma: "ca", estado: estadoJson(), ids: [a, b], decision: "Prova: opció", cambios: { [a]: -4, [b]: 4 },
    });
    const reacciones = (r.datos as { reacciones: { id: string; frase: string; postura: string }[] }).reacciones;
    const pos = Object.fromEntries(reacciones.map((x) => [x.id, x]));
    expect(pos[a].postura).toBe("en contra");
    expect(pos[a].frase).toContain("Amb el que em preocupa, ");
    expect(pos[b].postura).toBe("a favor");
    expect(r.traza).toEqual({ tarea: "reacciones", modelo: "claude-haiku-5-5", ms: 0, sin_conexion: true });
  });

  it("un cuerpo que no es válido lanza el motivo de la validación", async () => {
    await expect(responderLocal({ tarea: "hackear", estado: estadoJson() })).rejects.toThrow("Tarea no válida");
    await expect(responderLocal({ tarea: "cronica", idioma: "fr", estado: estadoJson() })).rejects.toThrow("idioma");
  });

  it("da la misma respuesta que la ruta /api/ia sin conexión", async () => {
    const cuerpo = { tarea: "cronica", idioma: "en", estado: estadoJson() };
    const viaRuta = await (await POST(new Request("http://localhost/api/ia", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo),
    }))).json();
    expect(await responderLocal(cuerpo)).toEqual(viaRuta);
  });
});
