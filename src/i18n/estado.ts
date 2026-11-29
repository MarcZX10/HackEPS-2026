"use client";
// Idioma elegido (panel de Ajustes). Los componentes leen los textos con useT (src/i18n/textos.ts).

import { create } from "zustand";
import { IDIOMA_INICIAL, bcp47, fijarIdiomaActual, type Idioma } from "./idioma";

type EstadoIdioma = { idioma: Idioma; elegirIdioma: (i: Idioma) => void };

export const useIdioma = create<EstadoIdioma>((set) => ({
  idioma: IDIOMA_INICIAL,
  elegirIdioma: (idioma) => {
    fijarIdiomaActual(idioma);
    if (typeof document !== "undefined") document.documentElement.lang = bcp47(idioma);
    set({ idioma });
  },
}));
