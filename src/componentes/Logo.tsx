import { useId } from "react";

/**
 * Símbolo de Lleida Viva: la Seu Vella sobre el turó, el Segre y tres personas con los colores de ánimo del mapa.
 * Fuente y uso: docs/marca/ (simbolo.svg es el original; si cambias uno, cambia el otro y vuelve a exportar).
 */
export function Logo({ className }: { className?: string }) {
  const marco = useId();
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <defs>
        <clipPath id={marco}><rect width="64" height="64" rx="15" /></clipPath>
      </defs>
      <g clipPath={`url(#${marco})`}>
        <rect width="64" height="64" fill="#b3261e" />
        <circle cx="48.5" cy="16.5" r="5.5" fill="#f2b84b" />
        <path d="M26.8 37V19.6h2.2v-6.4h1.6L32 7.2l1.4 6h1.6v6.4h2.2V37z" fill="#fffdf9" />
        <rect x="31.1" y="22.2" width="1.8" height="5.2" rx=".9" fill="#b3261e" />
        <path d="M-2 45C12 40 21 35.5 32 35.5S52 40 66 45v21H-2z" fill="#fffdf9" />
        <path d="M-2 56c10-4.5 18 3 30-.8s21-4.5 38-.2" fill="none" stroke="#b3261e" strokeWidth="3.6" strokeLinecap="round" />
        <circle cx="19.5" cy="42.2" r="1.9" fill="#4f9a3a" /><rect x="17.7" y="44.6" width="3.6" height="5.4" rx="1.8" fill="#4f9a3a" />
        <circle cx="32" cy="40.6" r="1.9" fill="#d29a22" /><rect x="30.2" y="43" width="3.6" height="5.4" rx="1.8" fill="#d29a22" />
        <circle cx="44.5" cy="42.2" r="1.9" fill="#c8463d" /><rect x="42.7" y="44.6" width="3.6" height="5.4" rx="1.8" fill="#c8463d" />
      </g>
    </svg>
  );
}
