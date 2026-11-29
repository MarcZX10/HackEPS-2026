"use client";

import { useEffect } from "react";

// Límite de error de la aplicación: si algo falla al pintar, se ve esto en vez de una pantalla en blanco.
export default function ErrorAplicacion({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-lg font-semibold">Algo ha fallado</h1>
      <p className="text-sm text-suave">No hemos podido mostrar esta parte del juego. Vuelve a intentarlo.</p>
      <button type="button" className="boton boton-primario" onClick={() => retry()}>
        Reintentar
      </button>
    </main>
  );
}
