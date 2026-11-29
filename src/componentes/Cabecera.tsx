"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { MESES, TURNOS_POR_PARTIDA, mes, type Estado } from "@/motor";
import { usePartida, type Instantanea } from "@/estado/partida";
import { useIdioma } from "@/i18n/estado";
import { euros } from "@/i18n/formato";
import { useT } from "@/i18n/textos";
import { cabecera } from "@/i18n/textos/cabecera";
import { comun } from "@/i18n/textos/comun";
import { Clapperboard, Download, Ellipsis, Play, Shuffle } from "lucide-react";
import { BotonAjustes } from "./Ajustes";
import { Logo } from "./Logo";
import { SelectorModo } from "./SelectorModo";
import { exportacionPartida } from "./ayudas";

/** Descarga la partida como JSON: estado, historia y decisiones. Enlace temporal (object URL) que se libera enseguida. */
function descargarPartida(estado: Estado, historia: Instantanea[]) {
  const datos = exportacionPartida(estado, historia, new Date().toISOString());
  const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = `lleida-viva-semana-${estado.turno + 1}.json`;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const OPCION = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-hundido";

/**
 * Menú ⋯ de la partida. Es un menú de botones (no role=menu): Esc y clic fuera lo cierran, y Esc devuelve el foco
 * al botón que lo abre. Al abrir, el foco va al primer botón.
 */
function MenuPartida() {
  const t = useT(cabecera);
  const { nueva } = usePartida(useShallow((p) => ({
    nueva: p.nueva,
  })));
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  const disparador = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const cerrar = (devolverFoco: boolean) => {
    setAbierto(false);
    if (devolverFoco) disparador.current?.focus();
  };

  useEffect(() => {
    if (!abierto) return;
    panel.current?.querySelector<HTMLElement>("button, input")?.focus();
    const alPulsar = (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Node && (panel.current?.contains(t) || disparador.current?.contains(t))) return;
      setAbierto(false);
    };
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      setAbierto(false);
      disparador.current?.focus();
    };
    document.addEventListener("pointerdown", alPulsar);
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("pointerdown", alPulsar);
      document.removeEventListener("keydown", alTeclear);
    };
  }, [abierto]);

  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAbierto(false); }}>
      <button ref={disparador} type="button" onClick={() => (abierto ? cerrar(true) : setAbierto(true))}
        className="boton boton-secundario px-2.5" aria-expanded={abierto} aria-controls={abierto ? id : undefined} aria-label={t.menu}>
        <Ellipsis aria-hidden className="size-4" />
      </button>
      {abierto && (
        <div id={id} ref={panel} className="absolute right-0 z-40 mt-2 w-64 tarjeta p-1 entrar">
          <button type="button" className={OPCION} onClick={() => { nueva(2026); cerrar(true); }}>
            <Clapperboard aria-hidden className="size-4 shrink-0" />{t.ejemplo}
          </button>
          <button type="button" className={OPCION} onClick={() => { nueva(); cerrar(true); }}>
            <Shuffle aria-hidden className="size-4 shrink-0" />{t.aleatoria}
          </button>
          <button type="button" className={OPCION} onClick={() => { const { estado, historia } = usePartida.getState(); descargarPartida(estado, historia); cerrar(true); }}>
            <Download aria-hidden className="size-4 shrink-0" />{t.descargar}
          </button>
        </div>
      )}
    </div>
  );
}

export function Cabecera() {
  // Solo se suscribe a lo que se ve: semana, presupuesto, mes, modo y la visita. El resto no re-renderiza la cabecera.
  const { turno, presupuesto, mesActual, modo, irDemo, demo } = usePartida(useShallow((p) => ({
    turno: p.estado.turno, presupuesto: p.estado.presupuesto, mesActual: mes(p.estado), modo: p.modo, irDemo: p.irDemo, demo: p.demo,
  })));
  const nino = modo === "infantil";
  const t = useT(cabecera);
  const tc = useT(comun);
  const idioma = useIdioma((s) => s.idioma);
  // mes() devuelve el nombre del mes en castellano (MESES); su posición da el nombre en el idioma elegido.
  const mesTexto = tc.meses[MESES.indexOf(mesActual)] ?? mesActual;

  return (
    <header className="sticky top-0 z-30 border-b border-borde bg-[color-mix(in_srgb,var(--fondo)_88%,transparent)] backdrop-blur">
      {/* En 360 px, con el selector de modo, la fila no cabe: el selector pasa a la línea siguiente (flex-wrap). */}
      <div className="mx-auto max-w-juego px-3 sm:px-5 py-2 flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-3">
        <div className="flex min-w-0 items-center gap-2">
          <Logo className="size-8 sm:size-9 shrink-0" />
          <div className="min-w-[7rem]">
            <h1 className="font-bold leading-tight truncate">Lleida Viva</h1>
            <p className="text-xs text-suave leading-tight truncate">
              {t.semana(Math.min(turno + 1, TURNOS_POR_PARTIDA), TURNOS_POR_PARTIDA)} · <span className="capitalize">{mesTexto}</span>
            </p>
          </div>
        </div>

        <SelectorModo />

        <div className="ml-auto flex items-center gap-2">
          {demo === null && (
            <button type="button" onClick={() => irDemo(0)} className="boton boton-secundario px-2.5 sm:px-3"
              title={t.visitaAyuda} aria-label={t.visita}>
              <Play aria-hidden className="size-4 shrink-0" /><span className="hidden md:inline">{t.visita}</span>
            </button>
          )}
          {!nino && (
            <span className="whitespace-nowrap text-sm font-semibold tabular-nums">
              <span className="sr-only">{t.presupuesto}</span>{euros(Math.round(presupuesto), idioma)}
            </span>
          )}
          <BotonAjustes />
          <MenuPartida />
        </div>
      </div>
    </header>
  );
}
