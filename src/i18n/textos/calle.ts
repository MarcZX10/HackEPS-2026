// Frases de «Qué pasa en la calle ahora» (lib/peatones.ts, resumenCalle) y motivos que se ven en el globo del mapa.
// Los nombres de calles, plazas y consells no se traducen: llegan tal cual. Los motivos se guardan en castellano
// (los leen resumenCalle y los tests); aquí solo se traduce lo que se muestra (traducirMotivo).
import { definir } from "../textos";

export const calle = definir({
  es: {
    unir: (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`),
    varios: (primero: string, otros: number) => `${primero} y ${otros} más`,
    grupo: (n: number, nombre: string) => `${n} ${nombre}`,
    personas: "personas",
    perfiles: {
      P1: "vecinos", P2: "jóvenes", P3: "comerciantes", P4: "personas que vuelven de noche", P5: "personas mayores",
      P6: "familias", P7: "personas en bici", P8: "personas en situación de calle", P9: "personas recién llegadas",
      P10: "niños y niñas", P11: "personas con perro", P12: "repartidores", P13: "estudiantes", P14: "turistas",
      P15: "entidades vecinales", P16: "vecinos de l'Horta", P17: "conductores",
    },
    enLugar: (nombre?: string) => (nombre ? `en ${nombre}` : "en la calle"),
    sinLugar: (nombre?: string) => nombre ?? "la calle",
    reune: (sujeto: string, plural: boolean, lugar: string) => `${sujeto} ${plural ? "se juntan" : "se junta"} ${lugar}`,
    mixto: (lugar: string, perfiles: string) => `Grupo mixto ${lugar}: ${perfiles} hablan con la mediadora`,
    dispersa: (sujeto: string, plural: boolean, destino: string) => `Tras la sanción, ${sujeto} ${plural ? "se van a" : "se va a"} ${destino}`,
    evita: (sujeto: string, plural: boolean, lugar: string) => `${sujeto} ${plural ? "evitan" : "evita"} ${lugar}`,
    evitaNoche: (sujeto: string, plural: boolean, zona: string, seguridad: number) =>
      `${sujeto} ${plural ? "evitan" : "evita"} ${zona} de noche: seguridad ${seguridad}`,
    usa: (sujeto: string, plural: boolean, lugar: string) => `${sujeto} ${plural ? "estrenan" : "estrena"} la mejora ${lugar}`,
    calma: (n: number) => `Calma en la calle: ${n} ${n === 1 ? "persona anda" : "personas andan"} sin novedades`,
    motivo: {
      mediacion: "Hablando en la mediación",
      uso: "Estrenan la mejora",
      evitanPlaza: "Evitan la plaza",
      situacion: (titulo: string) => `Por la situación: ${titulo}`,
      sancion: (destino: string) => `Se van a ${destino} tras la sanción`,
      quedanEn: (destino: string) => `Ahora quedan en ${destino}`,
      evitaNoche: (zona: string) => `Evita ${zona} de noche`,
    },
  },
  ca: {
    unir: (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} i ${xs[xs.length - 1]}`),
    varios: (primero: string, otros: number) => `${primero} i ${otros} més`,
    grupo: (n: number, nombre: string) => `${n} ${nombre}`,
    personas: "persones",
    perfiles: {
      P1: "veïns", P2: "joves", P3: "comerciants", P4: "persones que tornen de nit", P5: "persones grans",
      P6: "famílies", P7: "persones en bici", P8: "persones en situació de carrer", P9: "persones recent arribades",
      P10: "nens i nenes", P11: "persones amb gos", P12: "repartidors", P13: "estudiants", P14: "turistes",
      P15: "entitats veïnals", P16: "veïns de l'Horta", P17: "conductors",
    },
    enLugar: (nombre?: string) => (nombre ? `a ${nombre}` : "al carrer"),
    sinLugar: (nombre?: string) => nombre ?? "el carrer",
    reune: (sujeto: string, plural: boolean, lugar: string) => `${sujeto} ${plural ? "s'ajunten" : "s'ajunta"} ${lugar}`,
    mixto: (lugar: string, perfiles: string) => `Grup mixt ${lugar}: ${perfiles} parlen amb la mediadora`,
    dispersa: (sujeto: string, plural: boolean, destino: string) =>
      `Després de la sanció, ${sujeto} ${plural ? "se'n van cap a" : "se'n va cap a"} ${destino}`,
    evita: (sujeto: string, plural: boolean, lugar: string) => `${sujeto} ${plural ? "eviten" : "evita"} ${lugar}`,
    evitaNoche: (sujeto: string, plural: boolean, zona: string, seguridad: number) =>
      `${sujeto} ${plural ? "eviten" : "evita"} ${zona} de nit: seguretat ${seguridad}`,
    usa: (sujeto: string, plural: boolean, lugar: string) => `${sujeto} ${plural ? "estrenen" : "estrena"} la millora ${lugar}`,
    calma: (n: number) => `Calma al carrer: ${n} ${n === 1 ? "persona camina" : "persones caminen"} sense novetats`,
    motivo: {
      mediacion: "Participant en la mediació",
      uso: "Estrenen la millora",
      evitanPlaza: "Eviten la plaça",
      situacion: (titulo: string) => `Per la situació: ${titulo}`,
      sancion: (destino: string) => `Se'n van cap a ${destino} després de la sanció`,
      quedanEn: (destino: string) => `Ara queden a ${destino}`,
      evitaNoche: (zona: string) => `Evita ${zona} de nit`,
    },
  },
  en: {
    unir: (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`),
    varios: (primero: string, otros: number) => `${primero} and ${otros} others`,
    grupo: (n: number, nombre: string) => `${n} ${nombre}`,
    personas: "people",
    perfiles: {
      P1: "neighbours", P2: "young people", P3: "shopkeepers", P4: "people coming home at night", P5: "older people",
      P6: "families", P7: "people on bikes", P8: "people sleeping rough", P9: "newcomers",
      P10: "children", P11: "people with dogs", P12: "delivery riders", P13: "students", P14: "tourists",
      P15: "neighbourhood groups", P16: "neighbours from l'Horta", P17: "drivers",
    },
    enLugar: (nombre?: string) => (nombre ? `at ${nombre}` : "in the street"),
    sinLugar: (nombre?: string) => nombre ?? "the street",
    reune: (sujeto: string, plural: boolean, lugar: string) => `${sujeto} ${plural ? "gather" : "gathers"} ${lugar}`,
    mixto: (lugar: string, perfiles: string) => `Mixed group ${lugar}: ${perfiles} talk with the mediator`,
    dispersa: (sujeto: string, plural: boolean, destino: string) => `After the penalty, ${sujeto} ${plural ? "head" : "heads"} to ${destino}`,
    evita: (sujeto: string, plural: boolean, lugar: string) => `${sujeto} ${plural ? "avoid" : "avoids"} ${lugar}`,
    evitaNoche: (sujeto: string, plural: boolean, zona: string, seguridad: number) =>
      `${sujeto} ${plural ? "avoid" : "avoids"} ${zona} at night: safety ${seguridad}`,
    usa: (sujeto: string, plural: boolean, lugar: string) => `${sujeto} ${plural ? "try" : "tries"} out the improvement ${lugar}`,
    calma: (n: number) => `Calm on the street: ${n} ${n === 1 ? "person is" : "people are"} going about without incident`,
    motivo: {
      mediacion: "Taking part in the mediation",
      uso: "Trying out the improvement",
      evitanPlaza: "Avoiding the square",
      situacion: (titulo: string) => `Due to the situation: ${titulo}`,
      sancion: (destino: string) => `Heading to ${destino} after the penalty`,
      quedanEn: (destino: string) => `Now meeting at ${destino}`,
      evitaNoche: (zona: string) => `Avoids ${zona} at night`,
    },
  },
});
