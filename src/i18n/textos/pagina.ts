// Página principal: el enlace «Saltar al juego» y la pantalla de error de la aplicación (error.tsx).
import { definir } from "../textos";

export const pagina = definir({
  es: {
    saltar: "Saltar al juego",
    errorTitulo: "Algo ha fallado",
    errorAyuda: "No hemos podido mostrar esta parte del juego. Vuelve a intentarlo.",
    reintentar: "Reintentar",
  },
  ca: {
    saltar: "Salta al joc",
    errorTitulo: "Alguna cosa ha fallat",
    errorAyuda: "No hem pogut mostrar aquesta part del joc. Torna-ho a intentar.",
    reintentar: "Torna-ho a intentar",
  },
  en: {
    saltar: "Skip to the game",
    errorTitulo: "Something went wrong",
    errorAyuda: "We couldn't show this part of the game. Please try again.",
    reintentar: "Try again",
  },
});
