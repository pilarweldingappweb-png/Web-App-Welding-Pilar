/** "850 KB", "2,4 MB": un archivo chico no puede decir "0 MB". */
export function tamanioArchivo(bytes: number): string {
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))}\u00a0KB`;
  return `${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(kb / 1024)}\u00a0MB`;
}
