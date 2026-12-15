import { cn } from "@/lib/cn";

/** Iniciales del cliente: hasta 2 letras ("Cervecería Sur" → "CS"). */
export function iniciales(nombre: string): string {
  const palabras = nombre.replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter((p) => p.length > 1 || /\p{N}/u.test(p));
  const letras = (palabras.length > 1 ? [palabras[0]![0], palabras[1]![0]] : [nombre.trim()[0], nombre.trim()[1]]).filter(Boolean);
  return letras.join("").toUpperCase();
}

/** Círculo azul marino con las iniciales en blanco (52 px; 40 px en listas). */
export function ClientAvatar({ nombre, chico = false, className }: { nombre: string; chico?: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-marca-oscuro font-extrabold text-blanco",
        chico ? "size-10 text-secundario" : "size-13 text-cuerpo-l",
        className,
      )}
    >
      {iniciales(nombre)}
    </span>
  );
}
