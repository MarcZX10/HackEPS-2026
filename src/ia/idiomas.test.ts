// Modo sin conexión en catalán e inglés: las frases salen del idioma de la petición (nunca del global), cumplen
// los esquemas, y el contexto que se manda a la IA va con los nombres del idioma elegido.
import { afterEach, describe, expect, it } from "vitest";
import { DATOS, crearPartida } from "@/motor";
import { datosEn } from "@/i18n/datos";
import { fijarIdiomaActual } from "@/i18n/idioma";
import { ia } from "@/i18n/textos/ia";
import { comun } from "@/i18n/textos/comun";
import { tx } from "@/i18n/textos";
import { estadoDeAnimo, fichaVecino, resumenCiudad, resumenSemana } from "./contexto";
import { Cronica, Informe, Pensamientos, Reacciones, Respuesta } from "./esquemas";
import { cronicaOffline, informeOffline, pensamientosOffline, reaccionesOffline, respuestaOffline } from "./offline";

const ids = DATOS.vecinos.slice(0, 8).map((v) => v.id);
/** Mitad de los vecinos a favor (+4) y mitad en contra (-4): se ven las dos posturas. */
const cambios = Object.fromEntries(ids.map((id, i) => [id, i % 2 ? 4 : -4]));
const adulto = () => crearPartida(DATOS, 2026, "adulto");
const infantil = () => crearPartida(DATOS, 2026, "infantil");

afterEach(() => {
  fijarIdiomaActual("es");
});

describe("crónica e informe en catalán y en inglés", () => {
  it("catalán: titular, pista y entradilla por defecto", () => {
    const c = cronicaOffline(adulto(), "ca");
    expect(c.titular).toMatch(/^Setmana 1: preocupa /);
    expect(c.pista).toMatch(/^La convivència està en \d+ i la confiança en \d+\.$/);
    expect(c.entradilla).toBe("Una setmana tranquil·la a Lleida.");
  });

  it("inglés: titular, pista y entradilla por defecto", () => {
    const c = cronicaOffline(adulto(), "en");
    expect(c.titular).toMatch(/^Week 1: concern over /);
    expect(c.pista).toMatch(/^Coexistence stands at \d+ and trust at \d+\.$/);
    expect(c.entradilla).toBe("A quiet week in Lleida.");
  });

  it("catalán y inglés en modo infantil", () => {
    expect(cronicaOffline(infantil(), "ca").titular).toMatch(/^Setmana 1: el barri es fixa en /);
    expect(cronicaOffline(infantil(), "en").titular).toMatch(/^Week 1: the neighbourhood is looking at /);
    expect(informeOffline(infantil(), "ca").titulo).toBe("Què ha passat al teu barri");
    expect(informeOffline(infantil(), "en").titulo).toBe("What has happened in your neighbourhood");
  });

  it("el informe final sale en el idioma pedido, con su título de final", () => {
    const estado = { ...adulto(), finales: ["FIN_FRACTURA"] };
    expect(informeOffline(estado, "ca").titulo).toBe("Ciutat fracturada");
    expect(informeOffline(estado, "en").titulo).toBe("A divided city");
    expect(informeOffline(adulto(), "en").titulo).toBe("A year in Lleida");
    expect(informeOffline(adulto(), "ca").pregunta_final).toBe("A qui deixaries de banda la pròxima vegada, i per què?");
    expect(informeOffline(adulto(), "en").pregunta_final).toBe("Who would you leave out next time, and why?");
  });

  it("el indicador más bajo se nombra en el idioma pedido", () => {
    const estado = adulto();
    for (const z of Object.keys(estado.zonas)) { estado.zonas[z].confianza = 1; }
    expect(cronicaOffline(estado, "ca").titular).toBe("Setmana 1: preocupa la confiança");
    expect(cronicaOffline(estado, "en").titular).toBe("Week 1: concern over trust");
  });
});

describe("pensamientos, reacciones y respuestas en catalán y en inglés", () => {
  it("pensamientos adultos en catalán salen de las frases catalanas", () => {
    const t = ia.ca;
    const frases = [...t.tendencia.mejor, ...t.tendencia.peor, ...t.tendencia.igual];
    for (const p of pensamientosOffline(adulto(), ids, "ca").pensamientos) {
      expect(frases.some((f) => p.pensamiento.startsWith(f))).toBe(true);
    }
  });

  it("pensamientos adultos en inglés salen de las frases inglesas", () => {
    const t = ia.en;
    const frases = [...t.tendencia.mejor, ...t.tendencia.peor, ...t.tendencia.igual];
    for (const p of pensamientosOffline(adulto(), ids, "en").pensamientos) {
      expect(frases.some((f) => p.pensamiento.startsWith(f))).toBe(true);
    }
  });

  it("las reacciones en contra citan la preocupación del vecino en su idioma", () => {
    const enCa = reaccionesOffline(adulto(), ids, cambios, "ca").reacciones;
    const enEn = reaccionesOffline(adulto(), ids, cambios, "en").reacciones;
    const contraCa = enCa.filter((r) => r.postura === "en contra");
    const contraEn = enEn.filter((r) => r.postura === "en contra");
    expect(contraCa.length).toBeGreaterThan(0);
    for (const r of contraCa) expect(r.frase).toContain("Amb el que em preocupa, ");
    for (const r of contraEn) expect(r.frase).toContain("What worries me is ");
  });

  it("las posturas siguen siendo las claves del juego, sea cual sea el idioma", () => {
    for (const idioma of ["ca", "en"] as const) {
      for (const r of reaccionesOffline(adulto(), ids, cambios, idioma).reacciones) {
        expect(["a favor", "en contra", "dividida"]).toContain(r.postura);
      }
    }
  });

  it("reacciones infantiles en catalán e inglés", () => {
    const ca = reaccionesOffline(infantil(), ids, cambios, "ca").reacciones;
    const en = reaccionesOffline(infantil(), ids, cambios, "en").reacciones;
    expect(ia.ca.frasesInfantiles.aFavor.includes(ca.find((r) => r.postura === "a favor")!.frase)).toBe(true);
    expect(ia.en.frasesInfantiles.enContra.includes(en.find((r) => r.postura === "en contra")!.frase)).toBe(true);
  });

  it("respuestas del vecino en catalán e inglés, con su estado de ánimo", () => {
    const id = DATOS.vecinos[0].id;
    expect(respuestaOffline(adulto(), id, "ca").respuesta).toMatch(/^Ara mateix estic .+\. El que més em preocupa és .+\.$/);
    expect(respuestaOffline(adulto(), id, "en").respuesta).toMatch(/^Right now I'm .+\. What I need most is .+\.$/);
    expect(respuestaOffline(infantil(), id, "ca").respuesta).toMatch(/El que més m'agradaria és /);
    expect(respuestaOffline(infantil(), id, "en").respuesta).toMatch(/What I'd most like is /);
  });

  it.each([
    ["ca", "adulto"], ["en", "adulto"], ["ca", "infantil"], ["en", "infantil"],
  ] as const)("los textos %s/%s cumplen los esquemas y sus límites", (idioma, modo) => {
    const estado = modo === "adulto" ? adulto() : infantil();
    const id = DATOS.vecinos[0].id;
    expect(Pensamientos.safeParse(pensamientosOffline(estado, ids, idioma)).success).toBe(true);
    expect(Reacciones.safeParse(reaccionesOffline(estado, ids, cambios, idioma)).success).toBe(true);
    expect(Cronica.safeParse(cronicaOffline(estado, idioma)).success).toBe(true);
    expect(Informe.safeParse(informeOffline(estado, idioma)).success).toBe(true);
    expect(Respuesta.safeParse(respuestaOffline(estado, id, idioma)).success).toBe(true);
  });
});

describe("el idioma lo fija la petición, no el idioma global", () => {
  it("con el idioma global en inglés, una petición en catalán sale en catalán", () => {
    fijarIdiomaActual("en");
    expect(cronicaOffline(adulto(), "ca").titular).toMatch(/^Setmana 1/);
    expect(reaccionesOffline(adulto(), ids, cambios, "ca").reacciones.some((r) => r.frase.includes("Amb el que"))).toBe(true);
  });

  it("y una petición en inglés sale en inglés aunque el global esté en catalán", () => {
    fijarIdiomaActual("ca");
    expect(cronicaOffline(adulto(), "en").titular).toMatch(/^Week 1/);
  });
});

describe("contexto de la IA en el idioma elegido", () => {
  it("la ficha del vecino trae sus textos y su estado de ánimo en el idioma", () => {
    const id = DATOS.vecinos[0].id;
    const ficha = fichaVecino(adulto(), id, "en");
    expect(ficha.perfil).toBe(datosEn("en").perfiles.find((p) => p.id === DATOS.vecinos[0].perfil)?.nombre);
    expect(ficha.historia).toBe(datosEn("en").vecinos.find((v) => v.id === id)?.historia);
    expect(["overwhelmed", "fed up", "waiting to see", "content", "delighted"]).toContain(ficha.estado);
    expect(ficha.rutina.length).toBeGreaterThan(0);
    for (const linea of ficha.rutina) expect(linea).toMatch(/^(Morning|Afternoon|Night|Small hours): /);
  });

  it("la ciudad trae el mes y los indicadores con su nombre en catalán", () => {
    const r = resumenCiudad(adulto(), "ca");
    expect(comun.ca.meses).toContain(r.mes);
    expect(Object.keys(r.indicadores)).toContain("Convivència");
  });

  it("el estado de ánimo sigue los mismos tramos en los tres idiomas", () => {
    expect(estadoDeAnimo(10, "ca")).toBe("desbordada");
    expect(estadoDeAnimo(30, "ca")).toBe("farta");
    expect(estadoDeAnimo(50, "ca")).toBe("a l'expectativa");
    expect(estadoDeAnimo(70, "ca")).toBe("a gust");
    expect(estadoDeAnimo(90, "en")).toBe("delighted");
    expect(estadoDeAnimo(10, "es")).toBe("desbordada");
  });

  it("lo que pasó la semana se cuenta con los nombres traducidos, no con el registro del motor", () => {
    const base = adulto();
    const sit = DATOS.situaciones[0];
    const estado = {
      ...base,
      turno: 2,
      registro: ["Decisión en algo: texto del motor, en castellano"],
      historial: [{ turno: 1, clase: "situacion" as const, id: sit.id, opcion: sit.opciones[0].id }],
    };
    const ca = resumenSemana(estado, "ca");
    expect(ca).toHaveLength(1);
    expect(ca[0].startsWith("Decisió sobre ")).toBe(true);
    expect(ca[0]).not.toContain("texto del motor");
    expect(resumenSemana(estado, "es")).toEqual(estado.registro);
  });

  it("sin decisiones de la semana no hay resumen en catalán ni en inglés", () => {
    expect(resumenSemana(adulto(), "ca")).toEqual([]);
    expect(resumenSemana(adulto(), "en")).toEqual([]);
  });

  it("las frases de la interfaz de los tres idiomas tienen la misma forma", () => {
    expect(tx(ia, "ca").cierres).toHaveLength(tx(ia, "ca").cierres.length);
    expect(tx(ia, "en").cierres.every((c) => c.includes("{x}"))).toBe(true);
    expect(tx(ia, "ca").cierres.every((c) => c.includes("{x}"))).toBe(true);
  });
});
