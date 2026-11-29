"use client";

import { useEffect } from "react";
import { useT } from "@/i18n/textos";
import { pagina } from "@/i18n/textos/pagina";

// Límite de error de la aplicación: si algo falla al pintar, se ve esto en vez de una pantalla en blanco.
export default function ErrorAplicacion({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT(pagina);
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-lg font-semibold">{t.errorTitulo}</h1>
      <p className="text-sm text-suave">{t.errorAyuda}</p>
      <button type="button" className="boton boton-primario" onClick={() => retry()}>
        {t.reintentar}
      </button>
    </main>
  );
}
