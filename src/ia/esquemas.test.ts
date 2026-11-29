import { describe, expect, it } from "vitest";
import { Cronica, Informe, LIMITES, Pensamientos, Reacciones, Respuesta } from "./esquemas";

const palabras = (n: number) => Array.from({ length: n }, () => "casa").join(" ");

describe("límites de longitud de los esquemas", () => {
  it("acepta un texto del tamaño que pide el prompt (25 palabras de pensamiento)", () => {
    expect(Pensamientos.safeParse({ pensamientos: [{ id: "V01", pensamiento: palabras(25) }] }).success).toBe(true);
  });

  it("rechaza un pensamiento desmesurado", () => {
    const largo = "a".repeat(LIMITES.pensamiento + 1);
    expect(Pensamientos.safeParse({ pensamientos: [{ id: "V01", pensamiento: largo }] }).success).toBe(false);
  });

  it("rechaza textos vacíos", () => {
    expect(Reacciones.safeParse({ reacciones: [{ id: "V01", frase: "", postura: "dividida" }] }).success).toBe(false);
  });

  it("limita la frase de reacción (30 palabras) y la respuesta de conversación (60 palabras)", () => {
    expect(Reacciones.safeParse({ reacciones: [{ id: "V01", frase: palabras(30), postura: "a favor" }] }).success).toBe(true);
    expect(Reacciones.safeParse({ reacciones: [{ id: "V01", frase: "a".repeat(LIMITES.frase + 1), postura: "a favor" }] }).success).toBe(false);
    expect(Respuesta.safeParse({ respuesta: palabras(60), animo_percibido: "igual" }).success).toBe(true);
    expect(Respuesta.safeParse({ respuesta: "a".repeat(LIMITES.respuesta + 1), animo_percibido: "igual" }).success).toBe(false);
  });

  it("limita el titular de la crónica y sus citas, y mantiene el máximo de tres voces", () => {
    const base = { entradilla: "Una semana.", pista: "Sigue igual." };
    expect(Cronica.safeParse({ ...base, titular: palabras(12), voces: [] }).success).toBe(true);
    expect(Cronica.safeParse({ ...base, titular: "a".repeat(LIMITES.titular + 1), voces: [] }).success).toBe(false);
    const cuatro = [1, 2, 3, 4].map((i) => ({ id: `V0${i}`, cita: "Hola." }));
    expect(Cronica.safeParse({ ...base, titular: "Titular", voces: cuatro }).success).toBe(false);
  });

  it("limita los textos del informe", () => {
    const base = {
      titulo: "Ciudad convivial", retrato: "Un retrato.", ganadores: [], perdedores: [],
      desplazados: "Nada.", pregunta_final: "¿Y ahora qué?",
    };
    expect(Informe.safeParse(base).success).toBe(true);
    expect(Informe.safeParse({ ...base, retrato: "a".repeat(LIMITES.retrato + 1) }).success).toBe(false);
    expect(Informe.safeParse({ ...base, ganadores: [{ perfil: "Familias", por_que: "a".repeat(LIMITES.porQue + 1) }] }).success).toBe(false);
  });

  it("el id de un vecino tiene un máximo razonable", () => {
    expect(Pensamientos.safeParse({ pensamientos: [{ id: "x".repeat(LIMITES.id + 1), pensamiento: "Hola." }] }).success).toBe(false);
  });
});
