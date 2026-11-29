// «Explora»: el título de la sección, su lista de pestañas y el nombre de cada pestaña.
// «toda Lleida» sale de comun.ts.
import { definir } from "../textos";

export const explora = definir({
  es: {
    titulo: "Explora",
    secciones: "Secciones",
    pestanas: { barrio: "El barrio", vecinos: "Vecinos", politicas: "Políticas", evolucion: "Evolución", cronica: "Crónica" },
  },
  ca: {
    titulo: "Explora",
    secciones: "Seccions",
    pestanas: { barrio: "El barri", vecinos: "Veïns", politicas: "Polítiques", evolucion: "Evolució", cronica: "Crònica" },
  },
  en: {
    titulo: "Explore",
    secciones: "Sections",
    pestanas: { barrio: "Neighbourhood", vecinos: "Residents", politicas: "Policies", evolucion: "Over time", cronica: "Chronicle" },
  },
});
