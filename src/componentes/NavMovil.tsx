"use client";
// Navegación inferior en móvil y tableta: una sección cada vez. En escritorio todo se ve a la vez.

import { usePartida, type Vista } from "@/estado/partida";

const SECCIONES: { id: Vista; icono: string; nombre: string }[] = [
  { id: "decidir", icono: "⚖️", nombre: "Decidir" },
  { id: "ciudad", icono: "🗺️", nombre: "Ciudad" },
  { id: "vecinos", icono: "👥", nombre: "Vecinos" },
  { id: "politicas", icono: "🏛️", nombre: "Políticas" },
  { id: "cronica", icono: "📰", nombre: "Crónica" },
];

export function NavMovil() {
  const { vista, elegirVista, estado } = usePartida();
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-borde bg-[color-mix(in_srgb,var(--papel)_92%,transparent)] backdrop-blur pb-[env(safe-area-inset-bottom)]" aria-label="Secciones">
      <ul className="grid grid-cols-5">
        {SECCIONES.map((s) => (
          <li key={s.id}>
            <button onClick={() => { elegirVista(s.id); window.scrollTo({ top: 0 }); }} aria-current={vista === s.id ? "page" : undefined}
              className={`relative w-full flex flex-col items-center gap-0.5 py-2 text-[11px] ${vista === s.id ? "text-acento font-semibold" : "text-suave"}`}>
              <span className="text-xl leading-none" aria-hidden>{s.icono}</span>
              {s.nombre}
              {s.id === "decidir" && estado.situacion && <span className="absolute top-1.5 right-[30%] size-2 rounded-full bg-acento" aria-label="Hay una situación pendiente" />}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
