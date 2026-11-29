"use client";

import { catchError, type ErrorInfo } from "next/error";

// Si el mapa falla al pintarse, solo cae su zona: el resto del juego sigue funcionando.
function FallbackMapa(_props: object, { retry }: ErrorInfo) {
  return (
    <div role="alert" className="tarjeta flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="font-semibold">El mapa no se ha podido dibujar.</p>
      <p className="text-sm text-suave">El resto del juego sigue disponible.</p>
      <button type="button" className="boton boton-secundario" onClick={() => retry()}>
        Reintentar el mapa
      </button>
    </div>
  );
}

export const LimiteMapa = catchError(FallbackMapa);
