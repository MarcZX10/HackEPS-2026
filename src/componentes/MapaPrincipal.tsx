"use client";
// Punto único para el mapa: mapa vivo con calles reales y vecinos caminando (OSM).
// Se carga solo en el navegador: usa <canvas> y Path2D, que no existen en el servidor.
// Si el mapa falla al pintarse, LimiteMapa lo cambia por un aviso y el resto del juego sigue.

import { memo } from "react";
import dynamic from "next/dynamic";
import { Esqueleto } from "./ui";
import { LimiteMapa } from "./LimiteMapa";

const MapaVivo = dynamic(() => import("./MapaVivo").then((m) => m.MapaVivo), {
  ssr: false,
  loading: () => <div className="tarjeta p-4"><Esqueleto lineas={6} /></div>,
});

/** Memo: el mapa no se vuelve a renderizar cuando cambia lo que hay alrededor (en infantil, cada `cargando`). */
export const MapaPrincipal = memo(function MapaPrincipal({ compacto = false }: { compacto?: boolean }) {
  return (
    <LimiteMapa>
      <MapaVivo compacto={compacto} />
    </LimiteMapa>
  );
});
