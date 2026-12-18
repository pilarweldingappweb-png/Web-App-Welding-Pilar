"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Compu (rediseño 18/12): al entrar a Clientes se abre el primer cliente de la lista, así la pantalla no
 * queda vacía. En el celu no hace nada: ahí la lista es la pantalla.
 */
export function AbrirPrimero({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    if (window.matchMedia("(min-width: 64rem)").matches) router.replace(href, { scroll: false });
  }, [href, router]);
  return null;
}
