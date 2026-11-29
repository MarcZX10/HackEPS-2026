"use client";
// Visita guiada de ~3 minutos: maneja el juego real paso a paso (situaciones del guion
// docs/datos/demo.json) y resalta cada pieza con <Recorrido>. Se abre desde la cabecera, la
// introducción o con ?demo=1 en la dirección. Siempre hay «Hazlo por mí» para no atascarse.

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { DATOS, buscarSituacion, forzarDesplazamiento, forzarSituacion } from "@/motor";
import { usePartida } from "@/estado/partida";
import { nombreZona } from "@/lib/consells";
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

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function VisitaGuiada() {
  // Sin el estado del juego: la visita solo necesita el paso, el resultado y su acción (no se re-renderiza en cada semana).
  const { demo, irDemo, resultado } = usePartida(useShallow((p) => ({ demo: p.demo, irDemo: p.irDemo, resultado: p.resultado })));
  const entrado = useRef<number | null>(null);

  const sitBotellon = buscarSituacion(DATOS, G.botellon.situacion);
  const sitSegunda = buscarSituacion(DATOS, G.segunda.situacion);
  const sitInfantil = buscarSituacion(DATOS, G.infantil.situacion);
  const opSancion = sitBotellon?.opciones.find((o) => o.id === G.botellon.opcionSancion);
  const opMediacion = sitSegunda?.opciones.find((o) => o.id === G.segunda.opcionMediacion);
  const opInfantil = sitInfantil?.opciones.find((o) => o.id === G.infantil.opcion);

  // Prepara la partida de la demo (modo adulto, semilla fija, sin intro).
  const preparar = useCallback(() => {
    const st = usePartida.getState();
    try { localStorage.setItem("lleida-viva-intro", "1"); } catch {}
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

  const pasos = useMemo<(PasoRecorrido & { alEntrar?: () => void | Promise<void>; esperaResultado?: string })[]>(() => [
    {
      id: "bienvenida", icono: Hand, titulo: "Lleida Viva en 3 minutos",
      texto: "Decides en la Paeria y 40 vecinos de los 15 consells de barri lo viven, cada uno a su manera. Te enseñamos cómo funciona con una partida real.",
      pista: "Usa «Siguiente», las flechas del teclado o pulsa Esc para salir cuando quieras.",
      alEntrar: preparar,
    },
    {
      id: "mapa", objetivo: "mapa", icono: MapaIcono, titulo: "Esta es Lleida, en vivo",
      texto: "Calles reales y vecinos caminando según su rutina. El color de cada punto es su ánimo: verde a gusto, ámbar regular, rojo mal. Los barrios se colorean según el indicador elegido.",
      pista: "Puedes acercarte con la rueda o pellizcando.",
      alEntrar: () => usePartida.getState().elegirZona(null),
    },
    {
      id: "situacion", objetivo: "situacion", icono: CircleAlert, titulo: "Algo pasa en un barrio",
      texto: `${sitBotellon?.titulo ?? "Una situación"} en ${nombreZona(G.botellon.zona)}. Fíjate en el mapa: los vecinos implicados se juntan en una plaza.`,
      alEntrar: () => conEstado((s) => forzarSituacion(s, DATOS, G.botellon.situacion, G.botellon.zona), { zona: G.botellon.zona }),
    },
    {
      id: "opciones", objetivo: "opciones", icono: Scale, titulo: "No hay respuesta correcta",
      texto: "Cada opción dice quién gana, quién pierde y qué cambia en el barrio. Siempre hay alguien que sale perdiendo: de eso trata convivir.",
    },
    {
      id: "sancion", objetivo: `opcion-${G.botellon.opcionSancion}`, icono: Siren, titulo: "Probemos a sancionar",
      texto: `Elige «${opSancion?.texto ?? "la sanción"}». Es rápido y contundente… pero mira qué pasa después.`,
      pista: "Pulsa la opción resaltada o «Hazlo por mí».",
      accion: { etiqueta: "Hazlo por mí", alPulsar: () => void decidirSancion(), principal: true },
      bloqueaSiguiente: true, esperaResultado: G.botellon.situacion,
    },
    {
      id: "dispersion", objetivo: "mapa", icono: ArrowUpRight, titulo: "El problema se mueve",
      texto: "La gente perjudicada se dispersa y el problema se desplaza al barrio vecino más tranquilo: lo marca la flecha roja. Sancionar no lo resuelve: lo cambia de sitio.",
      alEntrar: () => {
        const st = usePartida.getState();
        const ya = st.estado.desplazamientos?.some((d) => d.turno === st.estado.turno && d.desde === G.botellon.zona);
        if (!ya) conEstado((s) => forzarDesplazamiento(s, DATOS, G.botellon.zona, `Sanción: ${sitBotellon?.titulo ?? ""}`), { zona: null });
        else st.elegirZona(null);
      },
    },
    {
      id: "resultado", objetivo: "resultado", icono: MessageCircle, titulo: "Cada vecino lo vive distinto",
      texto: "Aquí ves cómo cambia el barrio y qué dice cada vecino afectado. Pulsa a cualquiera para conocer su vida, su rutina y hablar con él o ella.",
    },
    {
      id: "mediacion", objetivo: `opcion-${G.segunda.opcionMediacion}`, icono: Handshake, titulo: "Otra semana, otra forma de hacer",
      texto: `Ahora en ${nombreZona(G.segunda.zona)}: ${sitSegunda?.titulo ?? "una nueva situación"}. Esta vez prueba a «${opMediacion?.texto ?? "mediar"}».`,
      pista: "Pulsa la opción resaltada o «Hazlo por mí».",
      accion: { etiqueta: "Hazlo por mí", alPulsar: () => void decidirMediacion(), principal: true },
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
      id: "calle", objetivo: "calle", icono: Users, titulo: "La calle responde",
      texto: "Con la mediación se forma un grupo mixto: vecinos y jóvenes hablan en la plaza. Este panel cuenta en tiempo real lo que pasa en la calle.",
    },
    {
      id: "informe", objetivo: "informe", icono: ClipboardList, titulo: "El balance de tus decisiones",
      texto: "Al final, el informe cuenta quién ha ganado y quién ha perdido con tus decisiones, qué problemas se han movido de sitio y una pregunta para pensar.",
      alEntrar: () => {
        const st = usePartida.getState();
        st.elegirPestana("cronica");
        if (!st.informe) void st.pedirInforme();
      },
    },
    {
      id: "infantil", objetivo: "infantil-opciones", icono: PersonStanding, titulo: "Y visto por niñas y niños",
      texto: `El modo infantil cuenta el barrio con personajes y palabras sencillas. ${sitInfantil?.pregunta ?? sitInfantil?.titulo ?? ""}`,
      pista: "Elige una opción o pulsa «Hazlo por mí».",
      accion: { etiqueta: "Hazlo por mí", alPulsar: () => void decidirInfantil(), principal: true },
      bloqueaSiguiente: true, esperaResultado: G.infantil.situacion,
      alEntrar: async () => {
        const st = usePartida.getState();
        if (st.modo !== "infantil") st.cambiarModo("infantil");
        await esperar(100);
        conEstado((s) => forzarSituacion(s, DATOS, G.infantil.situacion));
      },
    },
    {
      id: "sienten", objetivo: "infantil-sienten", icono: Smile, titulo: "¿Cómo se sienten?",
      texto: `Has elegido «${opInfantil?.texto ?? "una opción"}». Cada personaje dice cómo le afecta: casi nunca todo el mundo está contento. Ideal para debatir en clase.`,
    },
    {
      id: "fin", icono: PartyPopper, titulo: "¡Ya lo tienes!",
      texto: "Ahora juega tú: un año entero, 15 barrios y 40 vecinos. Puedes cambiar de modo arriba y volver a ver esta visita cuando quieras.",
    },
  ], [preparar, decidirSancion, decidirMediacion, decidirInfantil, sitBotellon, sitSegunda, sitInfantil, opSancion, opMediacion, opInfantil]);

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
    st.avisar("¡A jugar! Partida nueva en modo adulto", "info");
  };


  return (
    <Recorrido
      pasos={pasos}
      indice={demo}
      onSiguiente={() => (demo >= pasos.length - 1 ? terminar() : irDemo(demo + 1))}
      onAtras={() => irDemo(Math.max(0, demo - 1))}
      onSalir={salir}
      etiquetaFinal="Jugar libremente"
    />
  );
}
