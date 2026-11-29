// La partida (src/estado/partida.ts) con la IA: modo infantil, respuestas de ids no pedidos, respuestas tardías,
// cargando, avisos y restaurarModo. La ruta /api/ia se ejecuta de verdad en modo sin conexión; el fetch del navegador se simula con ella.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AVISO_SALDO_NEGATIVO, buscarSituacion, DATOS } from "@/motor";

vi.mock("server-only", () => ({}));

import { POST } from "@/app/api/ia/route";
import { cargandoDe, usePartida } from "@/estado/partida";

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

/**
 * Retiene las peticiones de las tareas indicadas hasta que se suelte cada una (devuelve una función por tarea).
 * El resto de peticiones pasa por la ruta sin conexión, como en `espiarRuta`.
 */
function retener(...tareas: string[]) {
  const soltar: Record<string, () => void> = {};
  const esperas = new Map<string, Promise<void>>();
  for (const t of tareas) esperas.set(t, new Promise<void>((r) => { soltar[t] = r; }));
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const cuerpo = JSON.parse(String(init.body));
    const espera = esperas.get(cuerpo.tarea);
    if (espera) await espera;
    return POST(new Request(`http://localhost${url}`, init));
  }));
  return soltar;
}

const tareas = () => llamadas.map((l) => l.tarea);

/** Partida nueva en el modo indicado (nueva() conserva el modo que haya en el store). */
function partidaEn(modo: "adulto" | "infantil") {
  usePartida.setState({ modo });
  usePartida.getState().nueva(2026);
}

/** Deja la partida sin situación abierta, para poder avanzar la semana. */
function sinSituacion() {
  usePartida.setState((p) => ({ estado: { ...p.estado, situacion: undefined } }));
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

  it("en modo adulto preguntar sí llama a la IA y guarda la respuesta del vecino con su ánimo percibido", async () => {
    partidaEn("adulto");
    const id = DATOS.vecinos[0].id;
    usePartida.getState().elegirVecino(id);
    await usePartida.getState().preguntar("¿Cómo estás?");
    expect(tareas()).toContain("conversacion");
    const charlas = usePartida.getState().conversaciones[id];
    expect(charlas).toHaveLength(1);
    expect(["mejor", "igual", "peor"]).toContain(charlas[0].animo_percibido);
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

describe("respuestas tardías: no se cuelan en otra semana ni en otra partida", () => {
  it("una reacción que llega después de empezar otra partida se descarta", async () => {
    partidaEn("adulto");
    const sit = buscarSituacion(DATOS, usePartida.getState().estado.situacion?.id);
    const soltar = retener("reacciones");
    const pendiente = usePartida.getState().decidir(sit!.opciones[0].id);
    expect(usePartida.getState().cargando).toBe("reacciones");

    usePartida.getState().nueva(7);
    soltar.reacciones();
    await pendiente;

    expect(usePartida.getState().reacciones).toEqual([]);
    expect(usePartida.getState().cargando).toBeNull();
  });

  it("una reacción de la semana anterior no toca el «escribiendo» de la semana nueva", async () => {
    partidaEn("adulto");
    const sit = buscarSituacion(DATOS, usePartida.getState().estado.situacion?.id);
    const soltar = retener("reacciones", "cronica");
    const decision = usePartida.getState().decidir(sit!.opciones[0].id);
    const semana = usePartida.getState().avanzar();
    expect(usePartida.getState().cargando).toBe("cronica");

    soltar.reacciones();
    await decision;
    expect(usePartida.getState().cargando).toBe("cronica");
    expect(usePartida.getState().reacciones).toEqual([]);

    soltar.cronica();
    await semana;
    expect(usePartida.getState().cargando).toBeNull();
  });

  it("una crónica que llega tras cambiar de modo no se publica", async () => {
    partidaEn("adulto");
    sinSituacion();
    const soltar = retener("cronica");
    const pendiente = usePartida.getState().avanzar();
    expect(usePartida.getState().cargando).toBe("cronica");

    usePartida.getState().cambiarModo("infantil");
    soltar.cronica();
    await pendiente;

    expect(usePartida.getState().cronica).toBeNull();
    expect(usePartida.getState().cargando).toBeNull();
  });

  it("una respuesta de conversación que llega tras empezar otra partida no se guarda", async () => {
    partidaEn("adulto");
    const id = DATOS.vecinos[0].id;
    usePartida.getState().elegirVecino(id);
    const soltar = retener("conversacion");
    const pendiente = usePartida.getState().preguntar("¿Cómo estás?");

    usePartida.getState().nueva(8);
    soltar.conversacion();
    await pendiente;

    expect(usePartida.getState().conversaciones).toEqual({});
  });

  it("decidir anuncia la decisión aplicada en la región de la página", async () => {
    partidaEn("infantil");
    const sit = buscarSituacion(DATOS, usePartida.getState().estado.situacion?.id);
    await usePartida.getState().decidir(sit!.opciones[0].id);
    expect(usePartida.getState().anuncio).toBe("Decisión aplicada");
  });

  it("una partida nueva anuncia la semana y la situación abierta", () => {
    partidaEn("adulto");
    expect(usePartida.getState().anuncio).toMatch(/^Semana 1: .+ en .+$/);
  });
});

describe("cargando: la tarea de mayor prioridad, y terminar una no borra la que sigue", () => {
  it("cargandoDe elige por prioridad: crónica, informe, reacciones, conversación", () => {
    expect(cargandoDe([])).toBeNull();
    expect(cargandoDe(["conversacion"])).toBe("conversacion");
    expect(cargandoDe(["reacciones", "conversacion"])).toBe("reacciones");
    expect(cargandoDe(["conversacion", "informe"])).toBe("informe");
    expect(cargandoDe(["conversacion", "informe", "cronica"])).toBe("cronica");
  });

  it("al terminar la conversación, el indicador sigue mostrando la crónica que está en curso", async () => {
    partidaEn("adulto");
    usePartida.getState().elegirVecino(DATOS.vecinos[0].id);
    sinSituacion();
    const soltar = retener("cronica", "conversacion");
    const semana = usePartida.getState().avanzar();
    const charla = usePartida.getState().preguntar("¿Cómo estás?");
    expect(usePartida.getState().cargando).toBe("cronica");

    soltar.conversacion();
    await charla;
    expect(usePartida.getState().cargando).toBe("cronica");

    soltar.cronica();
    await semana;
    expect(usePartida.getState().cargando).toBeNull();
  });
});

describe("avisos", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const estaAviso = (id: number) => usePartida.getState().avisos.some((a) => a.id === id);
  const ultimoId = () => usePartida.getState().avisos.at(-1)!.id;

  it("un aviso de error no se cierra solo", () => {
    usePartida.getState().avisar("Algo ha fallado", "error");
    const id = ultimoId();
    vi.advanceTimersByTime(60_000);
    expect(estaAviso(id)).toBe(true);
    usePartida.getState().quitarAviso(id);
  });

  it("un aviso normal se cierra a los 5 segundos", () => {
    usePartida.getState().avisar("Hola");
    const id = ultimoId();
    vi.advanceTimersByTime(4_999);
    expect(estaAviso(id)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(estaAviso(id)).toBe(false);
  });

  it("pausar detiene el cierre y reanudar le deja el tiempo que le quedaba", () => {
    usePartida.getState().avisar("Pausable");
    const id = ultimoId();
    vi.advanceTimersByTime(2_000);
    usePartida.getState().pausarAviso(id);
    vi.advanceTimersByTime(10_000);
    expect(estaAviso(id)).toBe(true);
    usePartida.getState().reanudarAviso(id);
    vi.advanceTimersByTime(2_999);
    expect(estaAviso(id)).toBe(true);
    vi.advanceTimersByTime(1);
    expect(estaAviso(id)).toBe(false);
  });

  it("un aviso que se cierra con la pausa activa no deja los demás congelados", () => {
    usePartida.getState().avisar("Uno");
    const uno = ultimoId();
    usePartida.getState().avisar("Dos");
    const dos = ultimoId();
    usePartida.getState().pausarAviso(uno);
    usePartida.getState().quitarAviso(uno);
    vi.advanceTimersByTime(5_000);
    expect(estaAviso(dos)).toBe(false);
  });

  it("el saldo en negativo se muestra como aviso de error", async () => {
    partidaEn("adulto");
    sinSituacion();
    usePartida.setState((p) => ({ estado: { ...p.estado, presupuesto: -1_000 } }));
    await usePartida.getState().avanzar();
    const saldo = usePartida.getState().avisos.find((a) => a.texto === AVISO_SALDO_NEGATIVO);
    expect(saldo?.tipo).toBe("error");
  });
});

describe("restaurarModo y restaurarAtajos: leen localStorage una sola vez", () => {
  /** Simula localStorage con un Map (el entorno de pruebas es node, sin navegador). */
  function guardarLocal(valores: Record<string, string>) {
    const datos = new Map(Object.entries(valores));
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => { datos.set(k, v); },
    });
  }

  /** Carga un módulo de partida nuevo: cada uno tiene su propia marca de «ya restaurado». */
  async function partidaFresca() {
    vi.resetModules();
    return import("@/estado/partida");
  }

  it("aplica el modo guardado y no vuelve a leerlo", async () => {
    const m = await partidaFresca();
    guardarLocal({ "lleida-viva-modo": "infantil" });
    m.restaurarModo();
    expect(m.usePartida.getState().modo).toBe("infantil");

    guardarLocal({ "lleida-viva-modo": "adulto" });
    m.restaurarModo();
    expect(m.usePartida.getState().modo).toBe("infantil");
  });

  it("ignora un valor que no es un modo", async () => {
    const m = await partidaFresca();
    guardarLocal({ "lleida-viva-modo": "otro" });
    m.restaurarModo();
    expect(m.usePartida.getState().modo).toBe("adulto");
  });

  it("sin localStorage disponible queda el modo adulto", async () => {
    const m = await partidaFresca();
    m.restaurarModo();
    expect(m.usePartida.getState().modo).toBe("adulto");
  });

  it("los atajos están activados por defecto y se desactivan si se guardó «0»", async () => {
    const m = await partidaFresca();
    guardarLocal({ "lleida-viva-atajos": "0" });
    m.restaurarAtajos();
    expect(m.usePartida.getState().atajos).toBe(false);
  });

  it("restaurarAtajos sin preferencia guardada deja los atajos activados", async () => {
    const m = await partidaFresca();
    guardarLocal({});
    m.restaurarAtajos();
    expect(m.usePartida.getState().atajos).toBe(true);
  });
});
