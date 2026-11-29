"use client";

import { useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  Ban, Bike, BookOpen, Brush, ChevronDown, CircleCheck, Construction, FolderOpen, Handshake, Heart, Landmark, Megaphone, Search, Shield, Trees, Vote, type LucideIcon,
} from "lucide-react";
import { DATOS, mantenimientoTotal, puedeActivar, saturacion, zonaMasTensa, type Datos } from "@/motor";
import { MANTENIMIENTO_PUNTOS } from "@/motor/datos";
import { IconoIndicador } from "./iconos";
import { usePartida } from "@/estado/partida";
import { colorConsell, estiloConsell, subirEsBueno } from "@/lib/consells";
import { Chip, Pastilla, Tarjeta, Vacio } from "./ui";
import { porId, useDatos } from "@/i18n/datos";
import { useT } from "@/i18n/textos";
import { acciones } from "@/i18n/textos/acciones";

type Textos = typeof acciones.es;
type ClaveAmbito = keyof Textos["ambitos"];
type ClaveEscala = keyof Textos["escala"];

/** Icono de cada ámbito de políticas (el nombre sale de los textos). */
const ICONO_AMBITO: Record<string, LucideIcon> = {
  educativo: BookOpen,
  espacio_publico: Trees,
  buen_trato: Heart,
  mediacion: Handshake,
  seguridad: Shield,
  movilidad: Bike,
  limpieza: Brush,
  participacion: Vote,
  comunicacion: Megaphone,
  urbanismo: Construction,
};

/** Nombre de un perfil o de un indicador (efectos de una política), en el idioma de los datos. */
const nombreDe = (d: Datos, k: string) => porId(d.indicadores, k)?.nombre ?? porId(d.perfiles, k)?.nombre ?? k;
/** Nombre corto de un consell (sin «i entorns» ni el tramo tras la coma). */
const cortoDe = (d: Datos, zona: string) => (porId(d.zonas, zona)?.nombre ?? zona).split(",")[0].replace(/-.*$/, "").trim();
/** Lista de ids de políticas («A001, A002») en sus nombres. */
const nombresAcciones = (d: Datos, ids: string) => ids.split(", ").map((id) => porId(d.acciones, id)?.nombre ?? id).join(", ");

/**
 * Motivo de no poder activar una política (puedeActivar, en castellano): se traduce por su texto.
 * Requiere e incompatible traen ids de políticas, que se muestran con su nombre.
 */
function motivoAccion(motivo: string, d: Datos, t: Textos): string {
  if (motivo === "No existe") return t.motivos.noExiste;
  if (motivo === "Bloqueada") return t.motivos.bloqueada;
  if (motivo === "Ya está activa") return t.motivos.yaActiva;
  if (motivo === "No hay presupuesto suficiente") return t.motivos.sinPresupuesto;
  const requiere = /^Requiere (.+)$/.exec(motivo);
  if (requiere) return t.motivos.requiere(nombresAcciones(d, requiere[1]));
  const incompatible = /^Incompatible con (.+)$/.exec(motivo);
  if (incompatible) return t.motivos.incompatible(nombresAcciones(d, incompatible[1]));
  return motivo;
}

export function Acciones() {
  const { estado, activar, desactivar, zona } = usePartida(useShallow((p) => ({
    estado: p.estado, activar: p.activar, desactivar: p.desactivar, zona: p.zona,
  })));
  const t = useT(acciones);
  const d = useDatos();
  const [ambito, setAmbito] = useState<string>("activas");
  const [busca, setBusca] = useState("");
  const [soloDisponibles, setSoloDisponibles] = useState(false);
  const ambitos = useMemo(() => [...new Set(DATOS.acciones.map((a) => a.ambito))], []);
  const destino = useMemo(() => zona ?? zonaMasTensa(estado), [zona, estado]);

  // Filtro y comprobaciones de cada política (si puede activarse, cuánto rinde): solo al cambiar el estado o el filtro.
  // La búsqueda mira el nombre y la descripción en el idioma elegido.
  const filas = useMemo(() => DATOS.acciones
    .filter((a) => {
      const activa = estado.activas.some((x) => x.id === a.id);
      if (ambito === "activas" && !activa) return false;
      if (ambito === "pacte" && !a.real) return false;
      if (!["activas", "pacte", "todas"].includes(ambito) && a.ambito !== ambito) return false;
      if (soloDisponibles && !activa && !puedeActivar(estado, DATOS, a.id).ok) return false;
      const q = busca.trim().toLowerCase();
      if (!q) return true;
      const aT = porId(d.acciones, a.id) ?? a;
      return aT.nombre.toLowerCase().includes(q) || aT.descripcion.toLowerCase().includes(q);
    })
    .map((a) => {
      const activa = estado.activas.find((x) => x.id === a.id);
      const ok = puedeActivar(estado, DATOS, a.id);
      // La saturación solo hace falta si se puede activar y aún no está activa.
      const sat = !activa && ok.ok ? saturacion(estado, { accionId: a.id, zona: a.alcance === "zona" ? destino : undefined }) : 1;
      return { a, activa, ok, sat };
    }), [estado, ambito, busca, soloDisponibles, destino, d]);

  const pestañas: { id: string; nombre: string; icono?: LucideIcon }[] = [
    { id: "activas", nombre: t.pestanas.activas(estado.activas.length), icono: CircleCheck },
    { id: "pacte", nombre: t.pestanas.pacte, icono: Landmark },
    { id: "todas", nombre: t.pestanas.todas },
    ...ambitos.map((a) => ({ id: a, nombre: a in t.ambitos ? t.ambitos[a as ClaveAmbito] : a, icono: ICONO_AMBITO[a] })),
  ];

  return (
    <Tarjeta titulo={t.titulo} icono={Landmark} color={colorConsell(zona)}
      acciones={mantenimientoTotal(estado, DATOS) > 0 ? <span className="text-xs text-suave">{t.mantenimientoTotal(mantenimientoTotal(estado, DATOS))}</span> : undefined}>
      <div className="flex gap-1 overflow-x-auto sin-barra pb-2 -mx-1 px-1">
        {pestañas.map((p) => {
          const I = p.icono;
          const activo = ambito === p.id;
          return (
            // El botón da el área de toque (36 px en móvil); la pastilla, el aspecto.
            <button key={p.id} type="button" onClick={() => setAmbito(p.id)} aria-pressed={activo}
              className="shrink-0 inline-flex min-h-9 items-center rounded-full sm:min-h-0">
              <Pastilla className={activo ? "bg-tinta! border-tinta! text-papel!" : "hover:bg-hundido"}>
                {I && <I className="size-3.5 shrink-0" aria-hidden />}
                {p.nombre}
              </Pastilla>
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <input type="search" name="buscar-politica" autoComplete="off" value={busca} onChange={(e) => setBusca(e.target.value)}
          placeholder={t.buscar} aria-label={t.buscarAria}
          className="min-w-36 flex-1 rounded-lg border border-borde-control bg-papel px-3 py-1.5 text-base sm:text-sm focus-visible:border-acento" />
        <label className="flex items-center gap-1.5 text-xs">
          <input type="checkbox" name="solo-disponibles" checked={soloDisponibles} onChange={(e) => setSoloDisponibles(e.target.checked)} className="accent-[var(--acento)]" />
          {t.soloDisponibles}
        </label>
      </div>
      {filas.length === 0 ? (
        <Vacio icono={ambito === "activas" ? FolderOpen : Search}>{ambito === "activas" ? t.vacioActivas : t.vacioFiltro}</Vacio>
      ) : (
        <ul className="space-y-2 lg:max-h-[520px] lg:overflow-auto pr-1">
          {filas.map(({ a, activa, ok, sat }) => {
            // Textos de la política en el idioma elegido, por id.
            const aT = porId(d.acciones, a.id) ?? a;
            // Consell de destino (solo para las de barrio) y, si no puede activarse, el motivo: los lee el botón.
            const donde = a.alcance === "zona" ? t.aplicaEn(cortoDe(d, destino), !zona) : "";
            const motivo = ok.ok ? "" : motivoAccion(ok.motivo ?? "", d, t);
            const idAyuda = `politica-${a.id}-ayuda`;
            const ayuda = [donde, motivo].filter(Boolean).join(". ");
            return (
              <li key={a.id} className={`rounded-xl border p-3 text-sm ${activa ? "border-bien bg-bien-suave/40" : "border-borde"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold leading-snug">{aT.nombre}</div>
                    {a.real && (
                      <div className="mt-1"><Chip tono="info" title={t.pacteAyuda}>{t.pacte2026}</Chip></div>
                    )}
                    <div className="text-xs text-suave mt-0.5">
                      {a.alcance === "zona" ? t.alcance.zona : t.alcance.ciudad} · {t.costeMantenimiento(t.escala[a.coste as ClaveEscala] ?? a.coste, MANTENIMIENTO_PUNTOS[a.coste_mantenimiento] ?? 0)} · {aT.duracion}
                    </div>
                  </div>
                  {activa ? (
                    <button onClick={() => desactivar(a.id)} aria-label={t.retirarDe(aT.nombre)} className="boton boton-secundario text-xs py-1 shrink-0">{t.retirar}</button>
                  ) : (
                    <button onClick={() => activar(a.id)} disabled={!ok.ok} aria-label={t.activarDe(aT.nombre)}
                      aria-describedby={ayuda ? idAyuda : undefined} className="boton boton-primario text-xs py-1 shrink-0">{t.activar}</button>
                  )}
                </div>
                {!activa && ayuda && <span id={idAyuda} className="sr-only">{ayuda}</span>}
                <p className="text-xs text-suave mt-2 line-clamp-2" title={aT.descripcion}>{aT.descripcion}</p>
                <div className="flex flex-wrap gap-1 mt-2">
                  {Object.entries(a.efectos).map(([k, v]) => {
                    const bueno = /^P\d+$/.test(k) ? v > 0 : subirEsBueno(k) ? v > 0 : v < 0;
                    return <Chip key={k} tono={bueno ? "bien" : "mal"}><IconoIndicador clave={k} />{nombreDe(d, k)} {v > 0 ? "+" : ""}{v}</Chip>;
                  })}
                </div>
                {activa?.zona && (
                  <p className="texto-consell text-xs mt-1" style={estiloConsell(activa.zona)}>
                    {t.activaEn(cortoDe(d, activa.zona), activa.desde + 1, activa.hasta)}
                  </p>
                )}
                {!activa && !ok.ok && (
                  <p className="flex items-center gap-1 text-xs text-mal-texto mt-1"><Ban className="size-3.5 shrink-0" aria-hidden />{motivo}</p>
                )}
                {!activa && ok.ok && sat < 0.99 && (
                  <p className="flex items-center gap-1 text-xs text-info-texto mt-1"><ChevronDown className="size-3.5 shrink-0" aria-hidden />{t.yaUsada(Math.round(sat * 100))}</p>
                )}
                <details className="text-xs mt-1"><summary className="cursor-pointer text-suave">{t.quePuedeSalirMal}</summary><p className="mt-1">{aT.efectos_secundarios}</p></details>
              </li>
            );
          })}
        </ul>
      )}
    </Tarjeta>
  );
}
