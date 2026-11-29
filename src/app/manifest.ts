import type { MetadataRoute } from "next";

// Iconos: los genera scripts/marca/exportar.py a partir de docs/marca/simbolo.svg.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lleida Viva",
    short_name: "Lleida Viva",
    description: "Juego de convivencia en el espacio público de Lleida",
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#f4efe6",
    theme_color: "#b3261e",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
