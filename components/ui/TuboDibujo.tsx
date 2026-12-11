import { cn } from "@/lib/cn";

/**
 * Dibujo del tubo para la tarjeta del tubo y la hoja de vida (§9).
 * Es neutro a propósito: el color del tubo no indica el gas (§1), así que el gas va siempre escrito.
 */
export function TuboDibujo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 120" aria-hidden className={cn("h-28 w-auto shrink-0", className)}>
      <rect x="18" y="2" width="12" height="10" rx="2" className="fill-tinta-suave" />
      <path d="M6 34c0-12 8-20 18-20s18 8 18 20v78a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6Z" className="fill-papel" />
      <path d="M6 34c0-12 8-20 18-20s18 8 18 20v6H6Z" className="fill-tinta-suave" />
      <rect x="13" y="60" width="22" height="26" rx="2" className="fill-tarjeta" />
      <path
        d="M16 66h2v14h-2zm4 0h1v14h-1zm3 0h3v14h-3zm5 0h1v14h-1zm3 0h2v14h-2z"
        className="fill-tinta"
      />
    </svg>
  );
}
