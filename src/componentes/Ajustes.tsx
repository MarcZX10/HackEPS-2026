"use client";
// Panel de ajustes (botón con engranaje en la cabecera): idioma, tema, tamaño del texto, movimiento y atajos de teclado.
// Idioma, tema, texto y movimiento: src/lib/ajustes.ts (localStorage + atributos de <html>). Atajos: estado de la partida.
// Textos: src/i18n/textos/ajustes.ts (ejemplo de cómo se traduce un componente).

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { Keyboard, Languages, Monitor, Moon, RotateCcw, Settings, Sun, Type, Wind, X, type LucideIcon } from "lucide-react";
import { useIdioma } from "@/i18n/estado";
import { IDIOMAS, type Idioma } from "@/i18n/idioma";
import { useT } from "@/i18n/textos";
import { ajustes as textosAjustes } from "@/i18n/textos/ajustes";
import { usePartida } from "@/estado/partida";
import {
  AJUSTES_INICIALES, guardarAjustes, leerAjustes, seguirSistema,
  type Ajustes as TAjustes, type Movimiento, type TamanoTexto, type Tema,
} from "@/lib/ajustes";

type Opcion<T extends string> = { valor: T; nombre: string; icono?: LucideIcon; lang?: string };

const ICONOS_TEMA: Record<Tema, LucideIcon> = { sistema: Monitor, claro: Sun, oscuro: Moon };
const TEMAS: Tema[] = ["sistema", "claro", "oscuro"];
const TEXTOS: TamanoTexto[] = ["normal", "grande"];
const MOVIMIENTOS: Movimiento[] = ["sistema", "reducido", "completo"];
// Los idiomas se nombran en su propio idioma (no se traducen) y llevan su lang para los lectores de pantalla.
const OPCIONES_IDIOMA: Opcion<Idioma>[] = IDIOMAS.map((i) => ({ valor: i.id, nombre: i.nombre, lang: i.bcp47 }));

/** Grupo de opciones con radios nativos: Tab entra en el grupo y las flechas cambian de opción. */
function Grupo<T extends string>({ titulo, icono: I, ayuda, nombre, opciones, valor, cambiar }: {
  titulo: string; icono: LucideIcon; ayuda?: ReactNode; nombre: string;
  opciones: Opcion<T>[]; valor: T; cambiar: (v: T) => void;
}) {
  const idAyuda = useId();
  return (
    <fieldset className="space-y-2" aria-describedby={ayuda ? idAyuda : undefined}>
      <legend className="flex items-center gap-2 font-semibold"><I aria-hidden className="size-4 text-suave" />{titulo}</legend>
      <div className="grid gap-1 rounded-xl border border-borde bg-hundido p-1" style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}>
        {opciones.map((o) => {
          const O = o.icono;
          return (
            <label key={o.valor} lang={o.lang}
              className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-2 text-sm font-semibold text-suave transition hover:text-tinta has-[:checked]:bg-papel has-[:checked]:text-tinta has-[:checked]:shadow-tarjeta has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-[var(--foco)]">
              <input type="radio" name={nombre} value={o.valor} checked={valor === o.valor} onChange={() => cambiar(o.valor)} className="sr-only" />
              {O && <O aria-hidden className="size-4" />}{o.nombre}
            </label>
          );
        })}
      </div>
      {ayuda && <p id={idAyuda} className="text-xs text-suave">{ayuda}</p>}
    </fieldset>
  );
}

function Panel({ cerrar }: { cerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const [ajustes, setAjustes] = useState<TAjustes>(leerAjustes);
  const { atajos, elegirAtajos } = usePartida(useShallow((p) => ({ atajos: p.atajos, elegirAtajos: p.elegirAtajos })));
  const elegirIdioma = useIdioma((s) => s.elegirIdioma);
  const t = useT(textosAjustes);

  // Modal de verdad al abrir; al cerrar, el foco vuelve al botón de ajustes.
  useEffect(() => {
    const dlg = dialogo.current;
    const previo = document.activeElement;
    if (dlg && !dlg.open) dlg.showModal();
    return () => { if (previo instanceof HTMLElement) previo.focus(); };
  }, []);

  const cambiar = (parte: Partial<TAjustes>) => {
    const nuevos = { ...ajustes, ...parte };
    setAjustes(nuevos);
    guardarAjustes(nuevos);
    if (nuevos.idioma !== ajustes.idioma) elegirIdioma(nuevos.idioma);
  };
  const porDefecto = ajustes.idioma === AJUSTES_INICIALES.idioma && ajustes.tema === "sistema" && ajustes.movimiento === "sistema" && ajustes.texto === "normal" && atajos;
  const opciones = <T extends string>(valores: T[], nombres: Record<T, string>, iconos?: Record<T, LucideIcon>): Opcion<T>[] =>
    valores.map((v) => ({ valor: v, nombre: nombres[v], icono: iconos?.[v] }));

  return (
    <dialog ref={dialogo} aria-labelledby={idTitulo} onClose={cerrar}
      onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}
      className="m-auto w-[min(28rem,calc(100%-2rem))] max-h-[90dvh] overflow-auto rounded-2xl border border-borde bg-papel p-0 text-tinta shadow-tarjeta backdrop:bg-black/40">
      <div className="entrar space-y-5 p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id={idTitulo} className="flex items-center gap-2 text-lg font-bold"><Settings aria-hidden className="size-5" />{t.titulo}</h2>
          <button type="button" onClick={cerrar} className="boton boton-secundario px-2.5" aria-label={t.cerrar}><X aria-hidden className="size-4" /></button>
        </div>

        <Grupo titulo={t.idioma} icono={Languages} nombre="idioma" opciones={OPCIONES_IDIOMA} valor={ajustes.idioma} cambiar={(idioma) => cambiar({ idioma })} />
        <Grupo titulo={t.tema} icono={Sun} nombre="tema" opciones={opciones(TEMAS, t.temas, ICONOS_TEMA)} valor={ajustes.tema} cambiar={(tema) => cambiar({ tema })}
          ayuda={t.temaAyuda} />
        <Grupo titulo={t.texto} icono={Type} nombre="texto" opciones={opciones(TEXTOS, t.textos)} valor={ajustes.texto} cambiar={(texto) => cambiar({ texto })} />
        <Grupo titulo={t.movimiento} icono={Wind} nombre="movimiento" opciones={opciones(MOVIMIENTOS, t.movimientos)} valor={ajustes.movimiento} cambiar={(movimiento) => cambiar({ movimiento })}
          ayuda={t.movimientoAyuda} />

        <fieldset className="space-y-2">
          <legend className="flex items-center gap-2 font-semibold"><Keyboard aria-hidden className="size-4 text-suave" />{t.teclado}</legend>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-borde p-3">
            <input type="checkbox" checked={atajos} onChange={(e) => elegirAtajos(e.target.checked)} className="mt-0.5 size-4 accent-[var(--acento)]" />
            <span>
              <span className="block text-sm font-semibold">{t.atajos}</span>
              <span className="block text-xs text-suave">{t.atajosAyuda}</span>
            </span>
          </label>
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borde pt-4">
          <button type="button" disabled={porDefecto} onClick={() => { cambiar(AJUSTES_INICIALES); elegirAtajos(true); }}
            className="boton boton-secundario inline-flex items-center gap-2 disabled:opacity-50">
            <RotateCcw aria-hidden className="size-4" />{t.restablecer}
          </button>
          <button type="button" onClick={cerrar} className="boton boton-primario">{t.listo}</button>
        </div>
      </div>
    </dialog>
  );
}

/** Botón de la cabecera. El panel solo se monta abierto. Mientras la página está abierta sigue los cambios del sistema. */
export function BotonAjustes() {
  const [abierto, setAbierto] = useState(false);
  const t = useT(textosAjustes);
  useEffect(() => seguirSistema(), []);
  return (
    <>
      <button type="button" onClick={() => setAbierto(true)} className="boton boton-secundario px-2.5" aria-label={t.titulo} title={t.titulo}>
        <Settings aria-hidden className="size-4" />
      </button>
      {abierto && <Panel cerrar={() => setAbierto(false)} />}
    </>
  );
}
