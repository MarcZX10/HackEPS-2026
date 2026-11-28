"use client";
// Punto único para el mapa: mapa vivo con calles reales y vecinos caminando (OSM).
// Se carga solo en el navegador: usa <canvas> y Path2D, que no existen en el servidor.

import dynamic from "next/dynamic";
import { Esqueleto } from "./ui";

const MapaVivo = dynamic(() => import("./MapaVivo").then((m) => m.MapaVivo), {
  ssr: false,
  loading: () => <div className="tarjeta p-4"><Esqueleto lineas={6} /></div>,
});

export function MapaPrincipal({ compacto = false }: { compacto?: boolean }) {
  return <MapaVivo compacto={compacto} />;
}
