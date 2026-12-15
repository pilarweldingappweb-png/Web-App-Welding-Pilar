import Image from "next/image";

/**
 * Pantallas de entrada: franja superior azul marino con el logo original (§9.1) y el contenido
 * en una columna angosta, también en la compu.
 */
export default function LayoutAuth({ children }: LayoutProps<"/">) {
  return (
    // Taller claro (patrón F): franja azul marino arriba con el logo original y el resto sobre papel.
    <div className="flex min-h-dvh flex-col bg-papel text-tinta">
      <header className="superficie-oscura bg-marca-oscuro pt-seguro text-blanco">
        <div className="mx-auto flex max-w-[30rem] items-center justify-center px-5 pt-6 pb-6 [@media(max-height:760px)]:pt-3 [@media(max-height:760px)]:pb-3">
          <Image
            src="/marca/logo-welding-pilar-fondo-oscuro.png"
            alt="Welding Pilar"
            width={600}
            height={164}
            priority
            className="h-12 w-auto [@media(max-height:760px)]:h-9"
          />
        </div>
      </header>
      <main
        id="contenido"
        className="mx-auto flex w-full max-w-[30rem] flex-1 flex-col gap-5 px-5 pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] [@media(max-height:760px)]:gap-3 [@media(max-height:760px)]:pt-3 [@media(max-height:760px)]:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        {children}
      </main>
    </div>
  );
}
