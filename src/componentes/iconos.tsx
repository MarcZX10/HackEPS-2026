// Iconos de la interfaz: SVG de Lucide (lucide-react), nunca emojis.
// - En el código, importa el icono directamente: `import { MapPin } from "lucide-react"`.
// - Los datos (docs/datos/situaciones-infantiles.json) guardan el nombre del icono en «icono»
//   (p. ej. "Handshake"); <Icono nombre="Handshake" /> lo pinta. Si añades un nombre nuevo a los
//   datos, añádelo también a ICONOS_DATOS (el validador de datos lo comprueba).
// - Las caras de ánimo van con <CaraAnimo animo={…} />.

import {
  Angry, Armchair, Backpack, Ban, Bike, BrickWall, Brush, Car, Carrot, CircleHelp, ClipboardList, Clock, Clock3,
  Compass, Construction, Dog, Droplets, Euro, Eye, Footprints, Frown, Hand, Handshake, House, Laugh, Lock, LockOpen,
  Meh, MessageCircle, Megaphone, Moon, Music, NotebookPen, Palette, PartyPopper, PawPrint, PersonStanding, Puzzle,
  Smile, Sparkles, Store, Sun, TrafficCone, TreeDeciduous, Truck, Turtle, Users, Volleyball, VolumeX, Wrench,
  AlarmClock, Annoyed, Accessibility, Landmark, Volume2, User, type LucideIcon, type LucideProps,
} from "lucide-react";

/** Iconos que pueden aparecer en los datos, por nombre. */
export const ICONOS_DATOS: Record<string, LucideIcon> = {
  AlarmClock, Armchair, Backpack, Ban, Bike, BrickWall, Brush, Car, Carrot, CircleHelp, ClipboardList, Clock, Clock3,
  Compass, Construction, Dog, Droplets, Euro, Eye, Footprints, Hand, Handshake, House, Lock, LockOpen, MessageCircle,
  Megaphone, Moon, Music, NotebookPen, Palette, PartyPopper, PawPrint, PersonStanding, Puzzle, Sparkles, Store, Sun,
  TrafficCone, TreeDeciduous, Truck, Turtle, Users, Volleyball, VolumeX, Wrench,
};

/** Icono por nombre (para los que vienen de los datos). Si el nombre no existe, un círculo de ayuda. */
export function Icono({ nombre, ...props }: { nombre?: string } & LucideProps) {
  const I = (nombre && ICONOS_DATOS[nombre]) || CircleHelp;
  return <I aria-hidden {...props} />;
}

/** Caras de peor a mejor ánimo. */
const CARAS: LucideIcon[] = [Angry, Frown, Annoyed, Meh, Smile, Laugh];
const nivelAnimo = (animo: number) => (animo < 20 ? 0 : animo < 40 ? 1 : animo < 55 ? 2 : animo < 75 ? 3 : animo < 90 ? 4 : 5);
/** Cara según el ánimo (0-100). */
export function iconoAnimo(animo: number): LucideIcon {
  return CARAS[nivelAnimo(animo)];
}
/** Color de la cara según el ánimo (mismos umbrales que los puntos del mapa). */
export function colorAnimo(animo: number): string {
  return animo < 35 ? "var(--mal)" : animo < 55 ? "var(--regular)" : "var(--bien)";
}
export function CaraAnimo({ animo, className = "size-4", ...props }: { animo: number } & LucideProps) {
  const I = CARAS[nivelAnimo(animo)];
  return <I aria-hidden className={className} style={{ color: colorAnimo(animo) }} {...props} />;
}

/** Icono de cada indicador del barrio. */
export const ICONO_INDICADOR: Record<string, LucideIcon> = {
  convivencia: Handshake, seguridad_dia: Sun, seguridad_noche: Moon, inclusion: Accessibility, actividad: PartyPopper,
  ruido: Volume2, limpieza: Brush, uso_espacio: Compass, confianza: Landmark,
};
/** Icono de un indicador (o de un perfil de vecino, que se pinta como persona). */
export function IconoIndicador({ clave, className = "size-3.5 shrink-0", ...props }: { clave: string } & LucideProps) {
  const I = ICONO_INDICADOR[clave] ?? User;
  return <I aria-hidden className={className} {...props} />;
}
