/**
 * Nombre de cliente para mostrar (rediseño 18/12): los que se cargaron TODO EN MAYÚSCULAS se ven en formato
 * título ("ACOSTA HNOS SILAJES S.R.L." → "Acosta Hnos Silajes S.R.L."). El dato guardado no cambia.
 * Si el nombre ya tiene minúsculas, se respeta como está.
 */
const SIGLAS = new Set(["SA", "SRL", "SAS", "SH", "SAIC", "SACI", "SACIF", "SAICF", "SC", "SCA", "SE", "SAU", "UTE", "YPF", "II", "III", "IV", "CUIT", "GNC", "GLP"]);
const MENORES = new Set(["DE", "DEL", "LA", "LAS", "LOS", "EL", "Y", "E", "EN"]);

export function nombreParaMostrar(nombre: string): string {
  if (!nombre || /\p{Ll}/u.test(nombre) || !/\p{Lu}/u.test(nombre)) return nombre;
  let primera = true;
  return nombre.replace(/[\p{L}\p{N}.'’&-]+/gu, (palabra) => {
    const limpia = palabra.replace(/[^\p{L}]/gu, "");
    let r: string;
    if (palabra.includes(".") || SIGLAS.has(limpia) || (limpia.length === 1 && !MENORES.has(limpia)) || (limpia.length <= 3 && !/[AEIOUÁÉÍÓÚ]/.test(limpia) && limpia.length > 1)) r = palabra;
    else if (!primera && MENORES.has(palabra)) r = palabra.toLowerCase();
    else r = palabra.toLowerCase().replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, l: string) => sep + l.toUpperCase());
    primera = false;
    return r;
  });
}
