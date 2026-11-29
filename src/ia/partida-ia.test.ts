// La partida (src/estado/partida.ts) con la IA: modo infantil y respuestas de ids no pedidos.
// La ruta /api/ia se ejecuta de verdad en modo sin conexión; el fetch del navegador se simula con ella.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buscarSituacion, DATOS } from "@/motor";

vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/ia/route";
import { usePartida } from "@/estado/partida";

type Llamada = { tarea: string; cuerpo: Record<string, unknown> };
let llamadas: Llamada[] = [];

/** Espía el fetch: cada petición de la partida pasa por la ruta real (sin conexión) y queda anotada. */
function espiarRuta() {
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const cuerpo = JSON.parse(String(init.body));
    llamadas.push({ tarea: cuerpo.tarea, cuerpo });
    return POST(new Request(`http://localhost${url}`, init));
  }));
}

const tareas = () => llamadas.map((l) => l.tarea);

/** Partida nueva en el modo indicado (nueva() conserva el modo que haya en el store). */
function partidaEn(modo: "adulto" | "infantil") {
  usePartida.setState({ modo });
  usePartida.getState().nueva(2026);
}

beforeAll(() => {
  process.env.LLEIDA_VIVA_SIN_IA = "1";
});

beforeEach(() => {
  llamadas = [];
  espiarRuta();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("modo infantil: sin reacciones de la IA ni conversación libre", () => {
  it("decidir no pide reacciones en modo infantil, aunque haya cambios de memoria", async () => {
    partidaEn("infantil");
    const s = usePartida.getState();
    const sit = buscarSituacion(DATOS, s.estado.situacion?.id);
    expect(sit).toBeDefined();
    await s.decidir(sit!.opciones[0].id);

    const cambios = usePartida.getState().resultado?.cambios ?? {};
    expect(Object.keys(cambios).length).toBeGreaterThan(0);
    expect(tareas()).not.toContain("reacciones");
    expect(usePartida.getState().cargando).toBeNull();
  });

  it("en modo adulto sí se piden las reacciones tras una decisión", async () => {
    partidaEn("adulto");
    const s = usePartida.getState();
    const sit = buscarSituacion(DATOS, s.estado.situacion?.id);
    await s.decidir(sit!.opciones[0].id);

    const cambios = usePartida.getState().resultado?.cambios ?? {};
    expect(Object.keys(cambios).length).toBeGreaterThan(0);
    expect(tareas()).toContain("reacciones");
  });

  it("preguntar no hace nada en modo infantil", async () => {
    partidaEn("infantil");
    usePartida.getState().elegirVecino(DATOS.vecinos[0].id);
    await usePartida.getState().preguntar("¿Cómo estás?");
    expect(tareas()).not.toContain("conversacion");
    expect(usePartida.getState().conversaciones).toEqual({});
  });

  it("en modo adulto preguntar sí llama a la IA y guarda la respuesta del vecino", async () => {
    partidaEn("adulto");
    const id = DATOS.vecinos[0].id;
    usePartida.getState().elegirVecino(id);
    await usePartida.getState().preguntar("¿Cómo estás?");
    expect(tareas()).toContain("conversacion");
    expect(usePartida.getState().conversaciones[id]).toHaveLength(1);
  });

  it("el informe sigue pidiéndose al terminar la partida en modo infantil", async () => {
    partidaEn("infantil");
    await usePartida.getState().pedirInforme();
    expect(tareas()).toContain("informe");
    expect(usePartida.getState().informe?.titulo).toBe("Lo que ha pasado en tu barrio");
  });
});

describe("respuestas de ids no pedidos", () => {
  it("avanzar guarda los pensamientos solo de los vecinos pedidos", async () => {
    partidaEn("adulto");
    usePartida.setState((p) => ({ estado: { ...p.estado, situacion: undefined } }));
    const pedidos = DATOS.vecinos.filter((v) => v.demo).slice(0, 10).map((v) => v.id);
    const colado = DATOS.vecinos.find((v) => !pedidos.includes(v.id))!.id;

    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      const cuerpo = JSON.parse(String(init.body));
      if (cuerpo.tarea !== "pensamientos") return POST(new Request(`http://localhost${url}`, init));
      // Una respuesta que la ruta no filtraría: incluye un vecino que no se pidió.
      const datos = {
        pensamientos: [...cuerpo.ids.map((id: string) => ({ id, pensamiento: "Hola." })), { id: colado, pensamiento: "Colado." }],
      };
      return Response.json({ datos, traza: { tarea: "pensamientos", modelo: "m", ms: 0, sin_conexion: true } });
    }));

    await usePartida.getState().avanzar();
    const guardados = Object.keys(usePartida.getState().pensamientos).sort();
    expect(guardados).toEqual([...pedidos].sort());
    expect(guardados).not.toContain(colado);
  });
});
