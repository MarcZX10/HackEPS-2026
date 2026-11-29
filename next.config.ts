import type { NextConfig } from "next";

// Versión estática para GitHub Pages (workflow .github/workflows/pages.yml): con PAGES=1 se exporta a out/
// y se sirve en /HackEPS-2026. Allí no hay servidor: sin /api/ia, la IA va en modo sin conexión en el
// navegador (NEXT_PUBLIC_SIN_SERVIDOR, src/ia/local.ts). Sin PAGES, la build normal con servidor.
const PAGES = process.env.PAGES === "1";
const BASE = PAGES ? "/HackEPS-2026" : "";

const nextConfig: NextConfig = {
  // La exportación estática no admite cacheComponents ni PPR: solo se activan en la build con servidor.
  ...(PAGES
    ? { output: "export" as const, basePath: BASE, trailingSlash: true, images: { unoptimized: true } }
    : { cacheComponents: true, partialPrefetching: true }),
  env: {
    NEXT_PUBLIC_BASE_PATH: BASE,
    NEXT_PUBLIC_SIN_SERVIDOR: PAGES ? "1" : "",
    NEXT_PUBLIC_SITIO: PAGES ? "https://marczx10.github.io" : "http://localhost:3000",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
