"use client";
// Piezas de interfaz reutilizables.

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Bot, WifiOff, type LucideIcon } from "lucide-react";

export function Tarjeta({
  titulo, icono: IconoTitulo, acciones, children, className = "", id, color,
}: {
  titulo?: ReactNode; icono?: LucideIcon; acciones?: ReactNode; children: ReactNode;
  className?: string; id?: string; color?: string;
}) {
  return (
    <section id={id} className={`tarjeta ${className}`} style={color ? { borderTopColor: color, borderTopWidth: 4 } : undefined}>
      {(titulo || acciones) && (
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2">
          <h2 className="font-semibold text-[15px] flex items-center gap-2">
            {IconoTitulo && <IconoTitulo aria-hidden className="size-4 shrink-0 text-suave" />}
            {titulo}
          </h2>
          {acciones}
        </header>
      )}
      <div className="px-4 pb-4">{children}</div>
    </section>
  );
}

export function Chip({ children, tono = "neutro", title }: { children: ReactNode; tono?: "bien" | "mal" | "neutro" | "info"; title?: string }) {
  const estilos: Record<string, string> = {
    bien: "bg-[var(--bien-suave)] text-[var(--bien-texto)]",
    mal: "bg-[var(--mal-suave)] text-[var(--mal-texto)]",
    neutro: "bg-[var(--hundido)] text-suave",
    info: "bg-[var(--info-suave)] text-[var(--info-texto)]",
  };
  return <span title={title} className={`inline-flex items-center gap-1 text-[11px] leading-5 rounded-full px-2 ${estilos[tono]}`}>{children}</span>;
}

export function Barra({ valor, color, alto = 8, etiqueta }: { valor: number; color: string; alto?: number; etiqueta?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(valor)));
  return (
    <div className="w-full rounded-full bg-[var(--hundido)] overflow-hidden" style={{ height: alto }} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={etiqueta}>
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${v}%`, background: color }} />
    </div>
  );
}

/** Minigráfico de línea en SVG. */
export function Sparkline({ datos, color, alto = 28, ancho = 96 }: { datos: number[]; color: string; alto?: number; ancho?: number }) {
  if (datos.length < 2) return <svg width={ancho} height={alto} aria-hidden />;
  const min = Math.min(...datos), max = Math.max(...datos);
  const rango = Math.max(4, max - min);
  const pts = datos.map((d, i) => `${(i / (datos.length - 1)) * ancho},${alto - 3 - ((d - min) / rango) * (alto - 6)}`).join(" ");
  return (
    <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden className="overflow-visible">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function Delta({ valor, invertido = false, sufijo = "" }: { valor: number; invertido?: boolean; sufijo?: string }) {
  const v = Math.round(valor);
  if (v === 0) return <span className="text-suave text-xs">= {sufijo}</span>;
  const bueno = invertido ? v < 0 : v > 0;
  return (
    <span className={`text-xs font-semibold ${bueno ? "text-[var(--bien-texto)]" : "text-[var(--mal-texto)]"}`}>
      {v > 0 ? <ArrowUp aria-hidden className="inline size-3 -mt-0.5" /> : <ArrowDown aria-hidden className="inline size-3 -mt-0.5" />} {Math.abs(v)}{sufijo}
    </span>
  );
}

/** Etiqueta pequeña de origen de un texto: si lo escribió la IA real o es el texto automático sin conexión. Sin dato, no pinta nada. */
export function OrigenTexto({ sinConexion }: { sinConexion?: boolean }) {
  if (sinConexion === undefined) return null;
  const Icono = sinConexion ? WifiOff : Bot;
  return (
    <Chip tono="neutro" title={sinConexion ? "Este texto no lo ha escrito la IA: es el modo sin conexión" : "Texto escrito por Claude, a partir del estado de la partida"}>
      <Icono aria-hidden className="size-3 shrink-0" />{sinConexion ? "Texto automático sin conexión" : "Escrito por IA (Claude)"}
    </Chip>
  );
}

export function Esqueleto({ lineas = 3 }: { lineas?: number }) {
  return (
    <div className="space-y-2 animate-pulse" aria-hidden>
      {Array.from({ length: lineas }, (_, i) => (
        <div key={i} className="h-3 rounded bg-[var(--hundido)]" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function Vacio({ icono: IconoVacio, children }: { icono: LucideIcon; children: ReactNode }) {
  return (
    <div className="text-center text-sm text-suave py-6">
      <IconoVacio aria-hidden className="mx-auto mb-2 size-7 opacity-70" strokeWidth={1.5} />
      {children}
    </div>
  );
}
