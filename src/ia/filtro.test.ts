import { describe, expect, it } from "vitest";
import { contieneTerminoOfensivo, normalizar, salidaOfensiva, textosDe } from "./filtro";
import { cronicaOffline, pensamientosOffline, reaccionesOffline, respuestaOffline, informeOffline } from "./offline";
import { crearPartida, DATOS } from "@/motor";

describe("filtro de salida", () => {
  it("normaliza tildes y mayúsculas", () => {
    expect(normalizar("Maricón")).toBe("maricon");
  });

  it("detecta insultos y expresiones discriminatorias en castellano", () => {
    expect(contieneTerminoOfensivo("Eres un gilipollas")).toBe(true);
    expect(contieneTerminoOfensivo("Hijo de puta, qué rabia")).toBe(true);
    expect(contieneTerminoOfensivo("HIJOS  DE   PUTA")).toBe(true);
    expect(contieneTerminoOfensivo("Un maricón más")).toBe(true);
    expect(contieneTerminoOfensivo("Los moros de mierda otra vez")).toBe(true);
  });

  it("detecta expresiones en catalán", () => {
    expect(contieneTerminoOfensivo("ets un fill de puta")).toBe(true);
    expect(contieneTerminoOfensivo("quin cabró")).toBe(true);
    expect(contieneTerminoOfensivo("els gitanos de merda")).toBe(true);
  });

  it("no marca texto normal ni palabras que solo se parecen", () => {
    expect(contieneTerminoOfensivo("Ni fu ni fa, ya veremos.")).toBe(false);
    expect(contieneTerminoOfensivo("Esto no mejora, la verdad.")).toBe(false);
    expect(contieneTerminoOfensivo("Hablé con Marisol y María en la reputación del barrio.")).toBe(false);
    expect(contieneTerminoOfensivo("Tengo idiomas y subnormalidad no es una palabra mía")).toBe(false);
    expect(contieneTerminoOfensivo("Vaya semana llevo.")).toBe(false);
  });

  it("recorre todas las cadenas de la salida, a cualquier profundidad", () => {
    const salida = {
      titular: "Semana 3",
      voces: [{ id: "V01", cita: "Eres un gilipollas" }],
    };
    expect(textosDe(salida)).toContain("Eres un gilipollas");
    expect(salidaOfensiva(salida)).toBe(true);
    expect(salidaOfensiva({ titular: "Semana 3", voces: [] })).toBe(false);
  });

  it("los textos sin conexión de la partida no activan el filtro", () => {
    const estado = crearPartida(DATOS, 2026, "adulto");
    const ids = DATOS.vecinos.slice(0, 8).map((v) => v.id);
    const cambios = Object.fromEntries(ids.map((id, i) => [id, i % 2 ? 4 : -4]));
    expect(salidaOfensiva(pensamientosOffline(estado, ids))).toBe(false);
    expect(salidaOfensiva(reaccionesOffline(estado, ids, cambios))).toBe(false);
    expect(salidaOfensiva(cronicaOffline(estado))).toBe(false);
    expect(salidaOfensiva(informeOffline(estado))).toBe(false);
    expect(salidaOfensiva(respuestaOffline(estado, ids[0]))).toBe(false);
  });
});
