import { describe, expect, it } from "vitest";
import { DATOS, crearPartida, type Situacion } from "@/motor";
import { resumenCiudad } from "./contexto";
import { cronicaOffline, informeOffline, pensamientosOffline, reaccionesOffline } from "./offline";
import { SISTEMA_CONVERSACION, SISTEMA_CRONICA, sistemaPara } from "./prompts";

describe("sistemaPara", () => {
  it("devuelve el prompt infantil o el adulto según el modo", () => {
    expect(sistemaPara("cronica", "infantil", "es")).toContain("El Diari dels Petits");
    expect(sistemaPara("informe", "infantil", "es")).toContain("Lo que ha pasado en tu barrio");
    expect(sistemaPara("cronica", "adulto", "es")).toContain(SISTEMA_CRONICA);
    expect(sistemaPara("conversacion", "adulto", "es")).toContain(SISTEMA_CONVERSACION);
  });

  it("pide la respuesta en el idioma elegido, como última instrucción", () => {
    expect(sistemaPara("cronica", "adulto", "es")).toContain("IDIOMA DE LA RESPUESTA: castellano");
    expect(sistemaPara("cronica", "adulto", "ca")).toContain("IDIOMA DE LA RESPUESTA: català estàndard");
    expect(sistemaPara("cronica", "adulto", "en")).toContain("IDIOMA DE LA RESPUESTA: inglés británico");
    expect(sistemaPara("cronica", "adulto", "ca")).not.toBe(sistemaPara("cronica", "adulto", "es"));
  });

  it("mantiene los nombres propios y las claves cerradas en cualquier idioma", () => {
    for (const idioma of ["ca", "es", "en"] as const) {
      const s = sistemaPara("cronica", "adulto", idioma);
      expect(s).toContain("La Veu del Barri");
      expect(s).toContain("El Diari dels Petits");
      expect(s).toContain("Centre Històric");
      expect(s).toContain("postura, animo_percibido");
    }
  });
});

describe("textos sin conexión en modo infantil", () => {
  it("pensamientos con lenguaje infantil", () => {
    const estado = crearPartida(DATOS, 1, "infantil");
    const ids = DATOS.vecinos.slice(0, 3).map((v) => v.id);
    for (const p of pensamientosOffline(estado, ids, "es").pensamientos) {
      expect(p.pensamiento).toContain("Me gustaría");
      expect(p.pensamiento).not.toContain("Lo que más echo en falta");
    }
  });

  it("reacciones usan las frases de la opción elegida cuando existen", () => {
    const estado = crearPartida(DATOS, 1, "infantil");
    const v = DATOS.vecinos[0];
    const situacion: Situacion = {
      id: "TEST_INFANTIL", titulo: "Prueba", franja: "tarde", perfiles: [v.perfil],
      descripcion: "Prueba", trade_off: "Prueba",
      opciones: [{ id: "A", texto: "Opción", coste: "cero", efectos: {}, reacciones: { [v.perfil]: "¡Qué chulo, gracias!" } }],
    };
    DATOS.situacionesInfantiles.push(situacion);
    try {
      const conHistorial = {
        ...estado,
        historial: [...estado.historial, { turno: 0, clase: "situacion" as const, id: situacion.id, opcion: "A" }],
      };
      const r = reaccionesOffline(conHistorial, [v.id], { [v.id]: 5 }, "es");
      expect(r.reacciones[0].frase).toBe("¡Qué chulo, gracias!");
      expect(r.reacciones[0].postura).toBe("a favor");
    } finally {
      DATOS.situacionesInfantiles.splice(DATOS.situacionesInfantiles.indexOf(situacion), 1);
    }
  });

  it("crónica e informe con titular y pregunta infantiles", () => {
    const estado = crearPartida(DATOS, 1, "infantil");
    expect(cronicaOffline(estado, "es").titular).toMatch(/^Semana 1: el barrio se fija en /);
    const informe = informeOffline(estado, "es");
    expect(informe.titulo).toBe("Lo que ha pasado en tu barrio");
    expect(informe.pregunta_final).toContain("clase");
  });

  it("pista, ganadores y desplazados infantiles sin «si seguimos así» ni «historial»", () => {
    const estado = crearPartida(DATOS, 1, "infantil");
    expect(cronicaOffline(estado, "es").pista).toMatch(/^La convivencia está en \d+ y la confianza en \d+\.$/);
    const informe = informeOffline(estado, "es");
    expect(informe.ganadores[0].por_que).toBe("Su ánimo ha sido de los más altos.");
    expect(informe.perdedores[0].por_que).toBe("Su ánimo ha sido de los más bajos.");
    expect(informe.desplazados).toContain("Las flechas rojas del mapa");
    expect(informe.desplazados).not.toContain("historial");
  });

  it("el resumen de la ciudad indica el modo", () => {
    expect(resumenCiudad(crearPartida(DATOS, 1, "infantil"), "es").modo).toBe("infantil");
  });
});

describe("textos sin conexión en modo adulto", () => {
  it("titular con el nombre legible del indicador más bajo, con su artículo", () => {
    const estado = crearPartida(DATOS, 1);
    for (const z of Object.keys(estado.zonas)) estado.zonas[z].confianza = 1;
    expect(cronicaOffline(estado, "es").titular).toBe("Semana 1: preocupa la confianza");
    for (const z of Object.keys(estado.zonas)) { estado.zonas[z].confianza = 55; estado.zonas[z].uso_espacio = 1; }
    expect(cronicaOffline(estado, "es").titular).toBe("Semana 1: preocupa el uso del espacio");
  });

  it("el título del informe sale de un nombre legible, con mayúscula inicial", () => {
    const estado = crearPartida(DATOS, 1);
    expect(informeOffline({ ...estado, finales: ["FIN_CONVIVIAL"] }, "es").titulo).toBe("Ciudad convivial");
    expect(informeOffline({ ...estado, finales: ["FIN_EQUILIBRIO"] }, "es").titulo).toBe("Equilibrio difícil");
    expect(informeOffline(estado, "es").titulo).toBe("Un año en Lleida");
  });

  it("el informe no remite a un historial inexistente y pregunta sin «estarías dispuesto»", () => {
    const informe = informeOffline(crearPartida(DATOS, 1), "es");
    expect(informe.desplazados).toBe("Las flechas rojas del mapa marcan los problemas que se han movido de un consell a otro.");
    expect(informe.pregunta_final).toBe("¿A quién dejarías de lado la próxima vez, y por qué?");
  });
});
