"use client";
// Piezas de interfaz reutilizables.

import type { CSSProperties, ReactNode } from "react";
import { ArrowDown, ArrowUp, Bot, Check, WifiOff, X, type LucideIcon } from "lucide-react";
import { useT } from "@/i18n/textos";
import { ui } from "@/i18n/textos/ui";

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
          <h2 className="flex items-center gap-2 text-cuerpo font-semibold">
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

/** Etiqueta de estado. «bien» y «mal» llevan icono y se leen con su palabra: el color no es lo único. */
export function Chip({ children, tono = "neutro", title }: { children: ReactNode; tono?: "bien" | "mal" | "neutro" | "info"; title?: string }) {
  const estilos: Record<string, string> = {
    bien: "bg-bien-suave text-bien-texto",
    mal: "bg-mal-suave text-mal-texto",
    neutro: "bg-hundido text-suave",
    info: "bg-info-suave text-info-texto",
  };
  const t = useT(ui);
  const Icono = tono === "bien" ? Check : tono === "mal" ? X : null;
  const favorable = tono === "bien" ? t.favorable : tono === "mal" ? t.desfavorable : "";
  return (
    <span title={title} className={`inline-flex items-center gap-1 rounded-full px-2 text-xs leading-5 ${estilos[tono]}`}>
      {Icono && <Icono aria-hidden className="size-3 shrink-0" />}
      {children}
      {favorable && <span className="sr-only">{favorable}</span>}
    </span>
  );
}

/** Pastilla de texto: una zona, una serie, una opción. Con `color` lleva un punto (o el relleno del consell si `relleno`). */
export function Pastilla({ children, color, relleno = false, className = "" }: { children: ReactNode; color?: string; relleno?: boolean; className?: string }) {
  if (relleno && color) {
    return (
      <span className={`fondo-consell inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 ${className}`} style={{ "--consell": color } as CSSProperties}>
        {children}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex min-h-6 items-center gap-1.5 rounded-full bg-papel px-2.5 py-0.5 text-xs font-medium leading-5 text-tinta ${color ? "border-2" : "border border-borde"} ${className}`}
      style={color ? { borderColor: color } : undefined}
    >
      {color && <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />}
      {children}
    </span>
  );
}

/** Tecla de atajo. Solo se muestra con teclado (desde sm). */
export function Tecla({ children }: { children: ReactNode }) {
  return (
    <kbd className="hidden h-5 min-w-5 items-center justify-center rounded border border-borde bg-hundido px-1 font-mono text-2xs text-suave sm:inline-flex">
      {children}
    </kbd>
  );
}

/** Barra de 0 a 100. Se anima con transform (no con width) y el texto la describe a los lectores de pantalla. */
export function Barra({ valor, color, alto = 8, etiqueta }: { valor: number; color: string; alto?: number; etiqueta?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(valor)));
  return (
    <div className="w-full overflow-hidden rounded-full bg-hundido" style={{ height: alto }} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={v} aria-label={etiqueta}>
      <div
        className="h-full w-full origin-left rounded-full transition-transform duration-500"
        style={{ transform: `scaleX(${v / 100})`, background: color }}
      />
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

/** Variación con flecha y color; para los lectores de pantalla, la frase completa («sube 3, mejora»). */
export function Delta({ valor, invertido = false, sufijo = "" }: { valor: number; invertido?: boolean; sufijo?: string }) {
  const t = useT(ui);
  const v = Math.round(valor);
  if (v === 0) {
    return (
      <span className="text-xs text-suave">
        <span aria-hidden>= {sufijo}</span>
        <span className="sr-only">{t.sinCambio}</span>
      </span>
    );
  }
  const bueno = invertido ? v < 0 : v > 0;
  const sube = v > 0;
  const cantidad = `${Math.abs(v)}${sufijo}`;
  return (
    <span className={`text-xs font-semibold ${bueno ? "text-bien-texto" : "text-mal-texto"}`}>
      {sube ? <ArrowUp aria-hidden className="-mt-0.5 inline size-3" /> : <ArrowDown aria-hidden className="-mt-0.5 inline size-3" />}{" "}
      <span aria-hidden>{cantidad}</span>
      <span className="sr-only">{` ${sube ? t.sube : t.baja} ${cantidad}, ${bueno ? t.mejora : t.empeora}`}</span>
    </span>
  );
}

/** Etiqueta pequeña de origen de un texto: si lo escribió la IA real o es el texto automático sin conexión. Sin dato, no pinta nada. */
export function OrigenTexto({ sinConexion }: { sinConexion?: boolean }) {
  const t = useT(ui);
  if (sinConexion === undefined) return null;
  const Icono = sinConexion ? WifiOff : Bot;
  return (
    <Chip tono="neutro" title={sinConexion ? t.avisoSinConexion : t.avisoConIa}>
      <Icono aria-hidden className="size-3 shrink-0" />{sinConexion ? t.sinConexion : t.conIa}
    </Chip>
  );
}

export function Esqueleto({ lineas = 3 }: { lineas?: number }) {
  return (
    <div className="space-y-2 animate-pulse" aria-hidden>
      {Array.from({ length: lineas }, (_, i) => (
        <div key={i} className="h-3 rounded bg-hundido" style={{ width: `${90 - i * 15}%` }} />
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
