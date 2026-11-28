import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lleida Viva",
  description: "Juego de convivencia en el espacio público de Lleida · HackEPS 2026",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
