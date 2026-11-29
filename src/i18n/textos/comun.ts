// Textos que usan varias áreas. El resto de áreas tienen su archivo en esta carpeta.
import { definir } from "../textos";

export const comun = definir({
  es: {
    meses: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
    franjas: { manana: "Mañana", tarde: "Tarde", noche: "Noche", madrugada: "Madrugada" },
    cerrar: "Cerrar",
    listo: "Listo",
    todaLleida: "toda Lleida",
  },
  ca: {
    meses: ["gener", "febrer", "març", "abril", "maig", "juny", "juliol", "agost", "setembre", "octubre", "novembre", "desembre"],
    franjas: { manana: "Matí", tarde: "Tarda", noche: "Nit", madrugada: "Matinada" },
    cerrar: "Tanca",
    listo: "Fet",
    todaLleida: "tot Lleida",
  },
  en: {
    meses: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    franjas: { manana: "Morning", tarde: "Afternoon", noche: "Night", madrugada: "Small hours" },
    cerrar: "Close",
    listo: "Done",
    todaLleida: "all of Lleida",
  },
});
