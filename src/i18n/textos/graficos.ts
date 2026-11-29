// Textos de Graficos (ánimo por perfil y evolución) y de GraficaLineas (resumen, tooltip y tabla oculta).
// Los nombres de los indicadores y de los perfiles salen de useDatos().
import { definir } from "../textos";

export const graficos = definir({
  es: {
    animoPorPerfil: "Ánimo por perfil",
    sinVecinos: "No hay vecinos en esta zona.",
    verMenos: (n: number) => `Ver solo los ${n} con menos ánimo`,
    verTodos: (n: number) => `Ver los ${n} perfiles`,
    animoDe: (nombre: string) => `Ánimo de ${nombre}`,
    evolucion: "Evolución",
    sinGrafica: "La gráfica aparece al pasar la primera semana.",
    resumen: (series: number, semanas: number) =>
      `Evolución de ${series} ${series === 1 ? "indicador" : "indicadores"} durante ${semanas} ${semanas === 1 ? "semana" : "semanas"}`,
    valoresSemana: "Valores por semana",
    semana: (n: number) => `Semana ${n}`,
    columnaSemana: "Semana",
  },
  ca: {
    animoPorPerfil: "Ànim per perfil",
    sinVecinos: "No hi ha veïns en aquesta zona.",
    verMenos: (n: number) => `Veure només els ${n} amb menys ànim`,
    verTodos: (n: number) => `Veure els ${n} perfils`,
    animoDe: (nombre: string) => `Ànim de ${nombre}`,
    evolucion: "Evolució",
    sinGrafica: "El gràfic apareix en passar la primera setmana.",
    resumen: (series: number, semanas: number) =>
      `Evolució de ${series} ${series === 1 ? "indicador" : "indicadors"} durant ${semanas} ${semanas === 1 ? "setmana" : "setmanes"}`,
    valoresSemana: "Valors per setmana",
    semana: (n: number) => `Setmana ${n}`,
    columnaSemana: "Setmana",
  },
  en: {
    animoPorPerfil: "Mood by profile",
    sinVecinos: "No residents in this neighbourhood.",
    verMenos: (n: number) => `Show only the ${n} with the lowest mood`,
    verTodos: (n: number) => `Show all ${n} profiles`,
    animoDe: (nombre: string) => `Mood of ${nombre}`,
    evolucion: "Over time",
    sinGrafica: "The chart appears after the first week.",
    resumen: (series: number, semanas: number) =>
      `Over time: ${series} ${series === 1 ? "indicator" : "indicators"} across ${semanas} ${semanas === 1 ? "week" : "weeks"}`,
    valoresSemana: "Values by week",
    semana: (n: number) => `Week ${n}`,
    columnaSemana: "Week",
  },
});
