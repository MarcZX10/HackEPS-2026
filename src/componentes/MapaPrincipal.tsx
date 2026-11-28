"use client";
// Punto único para el mapa: cuando el mapa real esté listo se cambia aquí.

import { MapaZonas } from "./MapaZonas";

export function MapaPrincipal({ compacto = false }: { compacto?: boolean }) {
  void compacto;
  return <MapaZonas />;
}
