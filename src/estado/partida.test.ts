// Restauración del modo al cargar la página (sin parpadeo): `modoListo` y `animarModo` del store.
import { afterEach, describe, expect, it, vi } from "vitest";

/** Simula localStorage con un Map (el entorno de pruebas es node, sin navegador). */
function guardarLocal(valores: Record<string, string>) {
  const datos = new Map(Object.entries(valores));
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => { datos.set(k, v); },
  });
  return datos;
}

/** Módulo de partida nuevo: cada uno parte de cero (modo adulto, sin restaurar). */
async function partidaFresca() {
  vi.resetModules();
  return import("./partida");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("modo al cargar: modoListo y animarModo", () => {
  it("actualiza el anuncio accesible al idioma actual", async () => {
    const m = await partidaFresca();
    const { useIdioma } = await import("@/i18n/estado");
    m.usePartida.getState().nueva(2026);
    expect(m.usePartida.getState().anuncio).toMatch(/^Setmana/);
    useIdioma.getState().elegirIdioma("en");
    m.actualizarAnuncioIdioma();
    expect(m.usePartida.getState().anuncio).toMatch(/^Week/);
  });
  it("antes de restaurar, el modo no está listo y no hay animación pendiente", async () => {
    const m = await partidaFresca();
    expect(m.usePartida.getState().modoListo).toBe(false);
    expect(m.usePartida.getState().animarModo).toBe(false);
  });

  it("restaura el modo guardado, queda listo y la restauración no anima", async () => {
    const m = await partidaFresca();
    guardarLocal({ "lleida-viva-modo": "infantil" });
    m.restaurarModo();
    const s = m.usePartida.getState();
    expect(s.modo).toBe("infantil");
    expect(s.modoListo).toBe(true);
    expect(s.animarModo).toBe(false);
  });

  it("sin modo guardado queda adulto, listo y sin animación", async () => {
    const m = await partidaFresca();
    guardarLocal({});
    m.restaurarModo();
    const s = m.usePartida.getState();
    expect(s.modo).toBe("adulto");
    expect(s.modoListo).toBe(true);
    expect(s.animarModo).toBe(false);
  });

  it("si el modo guardado es el que ya hay, no empieza otra partida y queda listo", async () => {
    const m = await partidaFresca();
    guardarLocal({ "lleida-viva-modo": "adulto" });
    const antes = m.usePartida.getState().estado;
    m.restaurarModo();
    expect(m.usePartida.getState().estado).toBe(antes);
    expect(m.usePartida.getState().modoListo).toBe(true);
    expect(m.usePartida.getState().animarModo).toBe(false);
  });

  it("sin localStorage disponible queda adulto, listo y sin animación", async () => {
    const m = await partidaFresca();
    m.restaurarModo();
    const s = m.usePartida.getState();
    expect(s.modo).toBe("adulto");
    expect(s.modoListo).toBe(true);
    expect(s.animarModo).toBe(false);
  });

  it("un cambio de modo hecho por la persona sí anima y guarda la elección", async () => {
    const m = await partidaFresca();
    const datos = guardarLocal({});
    m.restaurarModo();
    m.usePartida.getState().cambiarModo("infantil");
    const s = m.usePartida.getState();
    expect(s.modo).toBe("infantil");
    expect(s.animarModo).toBe(true);
    expect(datos.get("lleida-viva-modo")).toBe("infantil");
  });

  it("una restauración posterior no pisa un cambio hecho por la persona", async () => {
    const m = await partidaFresca();
    guardarLocal({ "lleida-viva-modo": "adulto" });
    m.usePartida.getState().cambiarModo("infantil"); // la persona cambia antes de que se lea nada
    m.restaurarModo(); // lee lo guardado ("infantil" tras el cambio): mismo modo, no se empieza otra partida
    expect(m.usePartida.getState().modo).toBe("infantil");
    expect(m.usePartida.getState().animarModo).toBe(true);
    expect(m.usePartida.getState().modoListo).toBe(true);
  });
});
