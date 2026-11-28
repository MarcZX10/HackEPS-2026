// Solo re-exporta los tipos `Calle` y `Punto`, que ahora viven en red-calles.ts.
// Se conserva porque MapaVivo.tsx los importa desde aquí. Sin lógica.

export type { Calle, Punto } from "./red-calles";
