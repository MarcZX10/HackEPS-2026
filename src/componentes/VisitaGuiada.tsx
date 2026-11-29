"use client";
// Visita guiada paso a paso: maneja el juego real paso a paso (situaciones del guion
// docs/datos/demo.json) y resalta cada pieza con <Recorrido>. Se abre desde la cabecera o con
// ?demo=1 en la dirección. Siempre hay «Hazlo por mí» para no atascarse.
// Los textos salen de visita.ts; los nombres de situaciones, opciones y zonas que citan los pasos, de useDatos().
// El motor sigue recibiendo DATOS (en castellano): lo que calcula no depende del idioma.

import { useCallback, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, buscarSituacion, forzarDesplazamiento, forzarSituacion } from "@/motor";
import { usePartida } from "@/estado/partida";
import { porId, useDatos } from "@/i18n/datos";
import { useIdioma } from "@/i18n/estado";
import { numero } from "@/i18n/formato";
import { useT } from "@/i18n/textos";
import { visita as textosVisita } from "@/i18n/textos/visita";
import {
  ArrowUpRight, CircleAlert, ClipboardList, Handshake, Hand, Map as MapaIcono, MessageCircle, PartyPopper,
  PersonStanding, Scale, Siren, Smile, Users,
} from "lucide-react";
import { Recorrido, type PasoRecorrido } from "./Recorrido";

const G = DATOS.demo;

type Partida = ReturnType<typeof usePartida.getState>;
/** Ejecuta una función sobre el estado del juego sin pasar por la interfaz; `extra` va en el mismo cambio (un solo render). */
function conEstado(f: (s: Partida["estado"]) => Partida["estado"], extra: Partial<Partida> = {}) {
  usePartida.setState((p) => ({ ...extra, estado: f(p.estado) }));
}

/** Un texto con [ca]…[/ca] alrededor de lo que es catalán en otro idioma: se marca con lang="ca" para los lectores de pantalla. */
function conCatalan(texto: string): ReactNode {
  return texto.split(/\[ca\]([\s\S]*?)\[\/ca\]/).map((parte, i) => (i % 2 ? <span key={i} lang="ca">{parte}</span> : parte));
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function VisitaGuiada() {
  // Sin el estado del juego: la visita solo necesita el paso, el resultado y su acción (no se re-renderiza en cada semana).
  const { demo, irDemo, resultado } = usePartida(useShallow((p) => ({ demo: p.demo, irDemo: p.irDemo, resultado: p.resultado })));
  const entrado = useRef<number | null>(null);
  const t = useT(textosVisita);
  const P = t.pasos;
  const idioma = useIdioma((s) => s.idioma);
  const datos = useDatos();

  const sitBotellon = buscarSituacion(datos, G.botellon.situacion);
  const sitSegunda = buscarSituacion(datos, G.segunda.situacion);
  const sitInfantil = buscarSituacion(datos, G.infantil.situacion);
  const opSancion = sitBotellon?.opciones.find((o) => o.id === G.botellon.opcionSancion);
  const opMediacion = sitSegunda?.opciones.find((o) => o.id === G.segunda.opcionMediacion);
  const opInfantil = sitInfantil?.opciones.find((o) => o.id === G.infantil.opcion);

  // Prepara la partida de la demo (modo adulto, semilla fija).
  const preparar = useCallback(() => {
    const st = usePartida.getState();
    if (st.modo !== "adulto") st.cambiarModo("adulto");
    st.nueva(G.semilla);
    st.elegirZona(null);
    st.elegirVecino(null);
    st.elegirPestana("barrio");
  }, []);

  const decidirSancion = useCallback(async () => {
    const st = usePartida.getState();
    await st.decidir(G.botellon.opcionSancion);
  }, []);
  const decidirMediacion = useCallback(async () => {
    await usePartida.getState().decidir(G.segunda.opcionMediacion);
  }, []);
  const decidirInfantil = useCallback(async () => {
    await usePartida.getState().decidir(G.infantil.opcion);
  }, []);

  const pasos = useMemo<(PasoRecorrido & { alEntrar?: () => void | Promise<void>; esperaResultado?: string })[]>(() => {
    const zona = (id: string) => porId(datos.zonas, id)?.nombre ?? id;
    return [
      {
        id: "bienvenida", icono: Hand, titulo: P.bienvenida.titulo,
        texto: conCatalan(P.bienvenida.texto(numero(1240, idioma))), pista: P.bienvenida.pista,
        alEntrar: preparar,
      },
      {
        id: "mapa", objetivo: "mapa", icono: MapaIcono, titulo: P.mapa.titulo,
        texto: conCatalan(P.mapa.texto), pista: P.mapa.pista,
        alEntrar: () => usePartida.getState().elegirZona(null),
      },
      {
        id: "situacion", objetivo: "situacion", icono: CircleAlert, titulo: P.situacion.titulo,
        texto: conCatalan(P.situacion.texto(sitBotellon?.titulo ?? t.unaSituacion, zona(G.botellon.zona))),
        alEntrar: () => conEstado((s) => forzarSituacion(s, DATOS, G.botellon.situacion, G.botellon.zona), { zona: G.botellon.zona }),
      },
      {
        id: "opciones", objetivo: "opciones", icono: Scale, titulo: P.opciones.titulo,
        texto: conCatalan(P.opciones.texto),
      },
      {
        id: "sancion", objetivo: `opcion-${G.botellon.opcionSancion}`, icono: Siren, titulo: P.sancion.titulo,
        texto: conCatalan(P.sancion.texto(opSancion?.texto ?? t.laSancion)), pista: t.pistaElegir,
        accion: { etiqueta: t.hazloPorMi, alPulsar: () => void decidirSancion(), principal: true },
        bloqueaSiguiente: true, esperaResultado: G.botellon.situacion,
      },
      {
        id: "dispersion", objetivo: "mapa", icono: ArrowUpRight, titulo: P.dispersion.titulo,
        texto: conCatalan(P.dispersion.texto),
        alEntrar: () => {
          const st = usePartida.getState();
          const ya = st.estado.desplazamientos?.some((d) => d.turno === st.estado.turno && d.desde === G.botellon.zona);
          if (!ya) conEstado((s) => forzarDesplazamiento(s, DATOS, G.botellon.zona, `${t.motivoSancion} ${sitBotellon?.titulo ?? ""}`), { zona: null });
          else st.elegirZona(null);
        },
      },
      {
        id: "resultado", objetivo: "resultado", icono: MessageCircle, titulo: P.resultado.titulo,
        texto: conCatalan(P.resultado.texto),
      },
      {
        id: "mediacion", objetivo: `opcion-${G.segunda.opcionMediacion}`, icono: Handshake, titulo: P.mediacion.titulo,
        texto: conCatalan(P.mediacion.texto(zona(G.segunda.zona), sitSegunda?.titulo ?? t.unaSituacionNueva, opMediacion?.texto ?? t.mediar)),
        pista: t.pistaElegir,
        accion: { etiqueta: t.hazloPorMi, alPulsar: () => void decidirMediacion(), principal: true },
        bloqueaSiguiente: true, esperaResultado: G.segunda.situacion,
        alEntrar: async () => {
          const st = usePartida.getState();
          if (st.estado.situacion) return; // ya preparado
          await st.avanzar();
          await esperar(150);
          conEstado((s) => forzarSituacion(s, DATOS, G.segunda.situacion, G.segunda.zona), { zona: G.segunda.zona });
        },
      },
      {
        id: "calle", objetivo: "calle", icono: Users, titulo: P.calle.titulo,
        texto: conCatalan(P.calle.texto),
      },
      {
        id: "informe", objetivo: "informe", icono: ClipboardList, titulo: P.informe.titulo,
        texto: conCatalan(P.informe.texto),
        alEntrar: () => {
          const st = usePartida.getState();
          st.elegirPestana("cronica");
          if (!st.informe) void st.pedirInforme();
        },
      },
      {
        id: "infantil", objetivo: "infantil-opciones", icono: PersonStanding, titulo: P.infantil.titulo,
        texto: conCatalan(P.infantil.texto(sitInfantil?.pregunta ?? sitInfantil?.titulo ?? "")), pista: P.infantil.pista,
        accion: { etiqueta: t.hazloPorMi, alPulsar: () => void decidirInfantil(), principal: true },
        bloqueaSiguiente: true, esperaResultado: G.infantil.situacion,
        alEntrar: async () => {
          const st = usePartida.getState();
          if (st.modo !== "infantil") st.cambiarModo("infantil");
          await esperar(100);
          conEstado((s) => forzarSituacion(s, DATOS, G.infantil.situacion));
        },
      },
      {
        id: "sienten", objetivo: "infantil-sienten", icono: Smile, titulo: P.sienten.titulo,
        texto: conCatalan(P.sienten.texto(opInfantil?.texto ?? t.unaOpcion)),
      },
      {
        id: "fin", icono: PartyPopper, titulo: P.fin.titulo,
        texto: conCatalan(P.fin.texto),
      },
    ];
  }, [t, P, datos, idioma, preparar, decidirSancion, decidirMediacion, decidirInfantil, sitBotellon, sitSegunda, sitInfantil, opSancion, opMediacion, opInfantil]);

  // Abrir con ?demo=1.
  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demo") === "1") irDemo(0);
  }, [irDemo]);

  // Al entrar en un paso, ejecuta su preparación una sola vez.
  useEffect(() => {
    if (demo === null) { entrado.current = null; return; }
    if (entrado.current === demo) return;
    // Primero se pinta la tarjeta del paso nuevo; la preparación (que cambia media página) va después.
    // Se marca como hecha solo al ejecutarse: si el efecto se cancela antes, el siguiente la vuelve a programar.
    let id = 0;
    const raf = requestAnimationFrame(() => {
      id = window.setTimeout(() => { entrado.current = demo; void pasos[demo]?.alEntrar?.(); }, 0);
    });
    return () => { cancelAnimationFrame(raf); clearTimeout(id); };
  }, [demo, pasos]);

  // Pasos que esperan a que el usuario decida: avanzan solos al ver el resultado.
  useEffect(() => {
    if (demo === null) return;
    const p = pasos[demo];
    if (!p?.esperaResultado || resultado?.situacionId !== p.esperaResultado) return;
    const id = setTimeout(() => irDemo(demo + 1), 900);
    return () => clearTimeout(id);
  }, [demo, resultado, pasos, irDemo]);

  if (demo === null) return null;

  const salir = () => irDemo(null);
  const terminar = () => {
    irDemo(null);
    const st = usePartida.getState();
    if (st.modo !== "adulto") st.cambiarModo("adulto");
    else st.nueva(G.semilla);
    st.avisar(t.aJugar, "info");
  };


  return (
    <Recorrido
      pasos={pasos}
      indice={demo}
      onSiguiente={() => (demo >= pasos.length - 1 ? terminar() : irDemo(demo + 1))}
      onAtras={() => irDemo(Math.max(0, demo - 1))}
      onSalir={salir}
      etiquetaFinal={t.jugarLibremente}
    />
  );
}
