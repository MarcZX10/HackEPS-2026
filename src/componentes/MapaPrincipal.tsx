"use client";
// Punto único para el mapa: mapa real (límites aproximados de los consells, OSM).
// El esquemático (MapaZonas) queda como alternativa si algún día falla el GeoJSON.

import { MapaReal } from "./MapaReal";

export function MapaPrincipal({ compacto = false }: { compacto?: boolean }) {
  return <MapaReal compacto={compacto} />;
}
