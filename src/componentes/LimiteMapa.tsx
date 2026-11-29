"use client";

import { catchError, type ErrorInfo } from "next/error";
import { useT } from "@/i18n/textos";
import { ui } from "@/i18n/textos/ui";

// Si el mapa falla al pintarse, solo cae su zona: el resto del juego sigue funcionando.
function FallbackMapa(_props: object, { retry }: ErrorInfo) {
  const t = useT(ui).mapa;
  return (
    <div role="alert" className="tarjeta flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="font-semibold">{t.error}</p>
      <p className="text-sm text-suave">{t.resto}</p>
      <button type="button" className="boton boton-secundario" onClick={() => retry()}>
        {t.reintentar}
      </button>
    </div>
  );
}

export const LimiteMapa = catchError(FallbackMapa);
