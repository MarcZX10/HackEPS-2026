import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SCRIPT_AJUSTES } from "@/lib/ajustes";

export const metadata: Metadata = {
  title: "Lleida Viva",
  description: "Juego de convivencia en el espacio público de Lleida · HackEPS 2026",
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
    <html lang="es" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_AJUSTES }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
