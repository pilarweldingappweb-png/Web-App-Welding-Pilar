import Image from "next/image";

/**
 * Pantallas de entrada (login, clave, recuperar), rediseño 18/12.
 * Compu: pantalla dividida, a la izquierda el panel con una foto real de tubos bajo un velo azul (logo grande y
 * frase arriba); a la derecha el formulario en una tarjeta, centrado en vertical. La foto reemplaza a los tubos
 * dibujados (Ivana 18/12: "muy de mentira"). Es de Wikimedia Commons, CC BY-SA 4.0: el crédito va abajo.
 * Celu: la franja azul con el logo y la frase, y el formulario en una tarjeta que se monta sobre la franja.
 */
export default function LayoutAuth({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col bg-papel text-tinta compu:grid compu:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <header className="superficie-oscura relative overflow-hidden bg-marca-oscuro pt-seguro text-blanco compu:flex compu:flex-col compu:justify-between compu:px-14 compu:py-12">
        {/* Foto real (solo compu), con velo azul de arriba hacia abajo para que el logo y la frase se lean. */}
        <Image
          src="/marca/login-tubos.jpg"
          alt=""
          fill
          priority
          sizes="45vw"
          className="hidden object-cover object-[50%_70%] compu:block"
        />
        <div aria-hidden className="absolute inset-0 hidden bg-linear-to-b from-marca-oscuro from-25% via-marca-oscuro/60 via-45% to-marca-oscuro/15 compu:block" />
        <div className="relative mx-auto flex max-w-[30rem] flex-col items-center gap-3 px-5 pt-7 pb-14 text-center compu:mx-0 compu:max-w-[34rem] compu:items-start compu:gap-6 compu:p-0 compu:text-left [@media(max-height:760px)]:gap-1.5 [@media(max-height:760px)]:pt-3 [@media(max-height:760px)]:pb-10">
          <Image
            src="/marca/logo-welding-pilar-fondo-oscuro.png"
            alt="Welding Pilar"
            width={600}
            height={164}
            priority
            className="h-14 w-auto compu:h-24 [@media(max-height:760px)]:h-10"
          />
          <p className="text-cuerpo-l font-bold text-sobre-oscuro-suave compu:text-h1-compu compu:leading-tight compu:text-blanco [@media(max-height:760px)]:text-cuerpo">
            Tus tubos, tus clientes y tus cobros, en un solo lugar.
          </p>
        </div>
        <p className="relative hidden self-start rounded-boton-s bg-marca-oscuro/85 px-2.5 py-1 text-minimo text-sobre-oscuro-suave compu:block">
          Foto: Ildar Sagdejev,{" "}
          <a href="https://commons.wikimedia.org/wiki/File:2008-07-24_Bundle_of_compressed_gas_bottles.jpg" className="underline underline-offset-2">
            Wikimedia Commons
          </a>
          , CC BY-SA 4.0
        </p>
      </header>
      <main id="contenido" className="flex flex-1 flex-col items-center px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] compu:justify-center compu:px-10 compu:py-12">
        <div className="relative z-10 -mt-8 flex w-full max-w-[28rem] flex-col gap-5 rounded-tarjeta border border-divisor bg-tarjeta p-5 compu:mt-0 compu:p-8 [@media(max-height:760px)]:-mt-6 [@media(max-height:760px)]:gap-3 [@media(max-height:760px)]:p-4">
          {children}
        </div>
      </main>
    </div>
  );
}
