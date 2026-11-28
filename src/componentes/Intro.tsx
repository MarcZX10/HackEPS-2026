"use client";
// Introducción de 3 pasos la primera vez. Se recuerda en localStorage (si falla, se muestra igual).

import { useEffect, useState } from "react";
import { usePartida } from "@/estado/partida";

const CLAVE = "lleida-viva-intro";
const PASOS = [
  { icono: "🏛️", titulo: "Decides en la Paeria", texto: "Cada semana aparece una situación de convivencia en un consell de barri. Eliges qué hacer. No hay respuesta correcta: siempre gana alguien y pierde alguien." },
  { icono: "👥", titulo: "40 vecinos lo viven", texto: "Cada vecino tiene personalidad, necesidades, rutina y amistades. Tus decisiones cambian su ánimo, y el ánimo se contagia. Pulsa a cualquiera para ver su ficha y hablar con él o ella." },
  { icono: "🗺️", titulo: "Mira la ciudad entera o un barrio", texto: "«Overview» muestra la media de Lleida; las pestañas de colores y el mapa enseñan cada consell. Abajo, en «Explora», están los vecinos, las políticas, la evolución y la crónica." },
  { icono: "🧒", titulo: "Dos modos", texto: "Arriba puedes cambiar al modo infantil: el mismo barrio visto por niñas y niños, con frases sencillas y personajes. Ideal para clase." },
];

export function Intro() {
  const [paso, setPaso] = useState<number | null>(null);
  const irDemo = usePartida((p) => p.irDemo);
  const demo = usePartida((p) => p.demo);

  useEffect(() => {
    let visto = false;
    try { visto = localStorage.getItem(CLAVE) === "1"; } catch {}
    if (!visto) setPaso(0); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  const cerrar = () => {
    try { localStorage.setItem(CLAVE, "1"); } catch {}
    setPaso(null);
  };

  if (paso === null || demo !== null) return null;
  const p = PASOS[paso];
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="intro-titulo">
      <div className="tarjeta w-full max-w-md p-6 space-y-4 entrar">
        <div className="text-5xl" aria-hidden>{p.icono}</div>
        <h2 id="intro-titulo" className="text-xl font-bold">{p.titulo}</h2>
        <p className="leading-relaxed">{p.texto}</p>
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5" aria-label={`Paso ${paso + 1} de ${PASOS.length}`}>
            {PASOS.map((_, i) => <span key={i} className={`h-2 rounded-full transition-all ${i === paso ? "w-6 bg-acento" : "w-2 bg-borde"}`} />)}
          </div>
          <div className="flex gap-2">
            <button onClick={() => { cerrar(); irDemo(0); }} className="boton boton-secundario" title="Te enseñamos el juego en 3 minutos">▶ Visita guiada</button>
            <button onClick={cerrar} className="boton boton-secundario">Saltar</button>
            {paso < PASOS.length - 1
              ? <button onClick={() => setPaso(paso + 1)} className="boton boton-primario" autoFocus>Siguiente</button>
              : <button onClick={cerrar} className="boton boton-primario" autoFocus>Empezar</button>}
          </div>
        </div>
        <p className="text-xs text-suave">Atajos: <kbd>1</kbd>–<kbd>5</kbd> elegir opción · <kbd>N</kbd> siguiente semana · <kbd>←</kbd><kbd>→</kbd> cambiar de consell · <kbd>Esc</kbd> cerrar ficha</p>
      </div>
    </div>
  );
}
