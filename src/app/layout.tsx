import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SCRIPT_AJUSTES } from "@/lib/ajustes";

export const metadata: Metadata = {
  // Para que la imagen al compartir (opengraph-image) lleve su dirección completa.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITIO ?? "http://localhost:3000"),
  title: "Lleida Viva",
  description: "Joc de convivència a l'espai públic de Lleida · HackEPS 2026",
  // Manifest estático (public/): rutas relativas, valen con o sin la ruta base de GitHub Pages (next.config.ts).
  manifest: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/manifest.webmanifest`,
};

// Los mismos valores que --fondo en globals.css, claro y oscuro.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#171513" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Los atributos de tema, movimiento y texto los pone SCRIPT_AJUSTES antes de pintar: no coinciden con el HTML del servidor.
    <html lang="ca-ES" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_AJUSTES }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
