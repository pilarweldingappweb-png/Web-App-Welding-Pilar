# QA completa con el MCP de Playwright · 14/12/2026

## Resumen

Recorrido manual asistido (MCP de Playwright, navegador real) contra el servidor local (`pnpm build && pnpm start`), nunca contra producción. Antes de empezar se hizo un resguardo JSON de todas las tablas fuera del repo (`C:/Users/Lenovo/resguardos-welding/resguardo-2026-12-14T17-58-34-900Z`).

Resultado: la app funciona de punta a punta en los flujos probados. Se encontraron y corrigieron 7 problemas de funcionamiento (inglés en el mapa, botones del mapa de 30 px, letra de 12 px, doble punto, "0 MB", hover ilegible en compu, teléfono sin formato en el remito) y 12 de diseño (botones que se podían tocar dos veces mientras se recargaba, textos partidos, grillas apretadas, formularios estirados en compu). Ninguno cambia reglas de negocio ni el sistema de diseño (§5).

## Cómo se hizo

- **Barrido de pantallas** (34 rutas del dueño, 16 rutas prohibidas y 8 permitidas del empleado): por cada una, captura de página entera y control automático de scroll horizontal, texto menor a 14 px, áreas de toque menores a 44 px, textos raros (`undefined`, `null`, `NaN`, `[object Object]`, `Lorem`, `TODO`), texto que se sale de su caja y errores o avisos en la consola.
- **Tamaños**: flujos y capturas a 390 × 844 y 1280 × 800; solo capturas a 375 × 667, 768 × 1024 y 390 con letra grande.
- **Datos nuevos** con la marca `PRUEBA` (ver al final). No se borró nada.
- Capturas en `docs/qa/completo/` (213 archivos, quedan en la compu, fuera de git como las demás capturas de QA).

## Barrido de pantallas

| Tamaño | Rutas | Scroll horizontal | Letra < 14 px | Toques < 44 px | Textos raros | Consola |
|---|---|---|---|---|---|---|
| 390 dueño | 34 | 0 | atribución del mapa (corregido) | zoom del mapa (corregido) | 0 | solo el 404 esperado |
| 1280 dueño | 34 | 0 | ídem | ídem | 0 | ídem |
| 375 dueño | 34 | 0 | 0 | 0 | 0 | ídem |
| 768 dueño | 34 | 0 | 0 | 0 | 0 | ídem |
| 390 letra grande | 34 | 0 | 0 | 0 | 0 | ídem |
| 390 empleado | 24 | 0 | 0 | 0 | 0 | 0 |

(375, 768 y letra grande se corrieron después del arreglo del mapa.)

## Flujos probados

| Flujo | Resultado |
|---|---|
| Login dueño → crear clave → Inicio | Pasa |
| Cliente nuevo vacío → "Escribí el nombre del cliente." al lado del campo | Pasa |
| Cliente nuevo con nombre largo, teléfono, dirección y paga alquiler | Pasa; el nombre largo no rompe la ficha, la lista, Cobros ni el remito |
| Dos facturas con PDF, guardando con doble toque | Pasa: una sola factura cada vez |
| Pago parcial $15.000 por transferencia (FIFO) | Pasa: la más vieja ($10.000) queda Pagada y la otra Parcial, debe $15.000 |
| Borrar pago: sin motivo avisa "Escribí el motivo para seguir."; con motivo queda tachado "Borrado" y las facturas vuelven a Impaga | Pasa |
| Pago de más ($35.000 con deuda de $30.000) | Pasa: pide confirmar y deja $5.000 de saldo a favor |
| Entregar un tubo: acción → cliente (búsqueda, el GPS no borra lo escrito) → visita → firma | Pasa |
| Guardar remito sin firma → "Falta la firma de quien recibe." | Pasa |
| Remito con doble toque → un solo remito (000182); PDF con logo, datos, tabla, firma, aclaración y "Documento no válido como factura" | Pasa |
| Link de WhatsApp con el texto del remito y link público `/r/…` que abre el PDF sin entrar | Pasa |
| Empleado: login → clave → su Inicio (escanear, entregas de hoy, cargar pago), menú sin Mapa ni Cobros | Pasa |
| Empleado por URL directa a 16 rutas del dueño (cobros, cuenta corriente, factura, configuración, tandas, alta de cliente y tubo, mapa, recorrido…) | Pasa: vuelve al Inicio o muestra la ficha sin montos |
| Empleado carga un pago → "Lo confirma Rubén." → aparece en Cobros › A confirmar con "lo cargó César Prueba" | Pasa |
| Dueño rechaza el pago con motivo → queda "Rechazado" y no cambia el saldo | Pasa |
| Sin conexión al guardar una factura: aviso, lo cargado queda (número, importe, período y PDF) y Reintentar la guarda al volver la red | Pasa |
| Monto grande ($1.234.567) en la cuenta corriente | Pasa |

## Errores encontrados y corregidos

1. **Botones del mapa en inglés** ("Zoom in" / "Zoom out"), los oye el lector de pantalla y aparecen al pasar el mouse. `components/ui/MapaLeaflet.tsx`: el zoom se arma aparte con "Acercar" y "Alejar".
2. **Botones del mapa de 30 × 30 px y atribución de 12 px.** `app/globals.css`: zoom de 44 × 44 px y atribución de 14 px.
3. **Doble punto** en "quedó en PRUEBA … S.R.L.." cuando el nombre del cliente termina en punto. `app/(flujo)/remitos/[id]/Listo.tsx`: no se agrega el punto si ya lo tiene.
4. **"Ver PDF" ilegible al pasar el mouse en la compu**: en la pantalla verde de Listo el hover pintaba fondo crema bajo letra blanca. `app/globals.css`: en superficies oscuras el hover es un blanco translúcido. En el celu no pasaba (Tailwind solo aplica hover con mouse).
5. **Tamaño "0 MB"** para archivos chicos al cargar una factura. Nuevo `lib/tamanio-archivo.ts` ("1 KB", "300 KB", "2,4 MB") con test en `tests/unit/tamanio-archivo.test.ts`.
6. **Teléfono del negocio en el remito** salía "+5491153038409". `lib/remito-pdf.ts`: ahora "11 5303-8409". Los remitos ya generados conservan su PDF.
7. Casilla "No dejar entregar tubos con la prueba vencida" se achicaba a 17 px de ancho (la tocaba igual toda la fila de 48 px). `app/(app)/configuracion/Secciones.tsx`: `shrink-0`.

## Revisión de diseño (tipografía, botones, campos, márgenes)

Script propio (`.playwright-mcp/diseno.js`, fuera de git) que recorre 33 pantallas del dueño y 12 del empleado y mide, contra §5 del PROMPT:

- botones con el texto partido en dos renglones (cuenta renglones reales, no alto);
- radio y letra de cada tamaño de botón (L, M, S);
- campos: etiqueta, letra ≥ 16 px, alto ≥ 48 px, mismo alto, borde y radio en toda la pantalla;
- letra mono solo en códigos y cifras; ninguna fuente fuera de las del sistema; un solo naranja;
- margen lateral de 20 px, íconos de 16 a 32 px con trazo de 1,75 a 2,5, tarjetas con borde de 1,5 px y radio 20, links de 48 px.

Tamaños: 320 × 640, 375 × 667, 390 × 844, 390 con letra grande, 768 × 1024, 1024 × 768, 1280 × 800 y 1440 × 900. Además se miraron las capturas de cada pantalla a 390 y 1280 (`docs/qa/completo/final/hojas`).

Corregido:

8. **Botones que se podían tocar dos veces** mientras la pantalla se recargaba (borrar tanda, salió la tanda, confirmar o rechazar un pago, anular un pago, mandar a prueba, posponer aviso, prueba hidráulica y baja en la hoja de vida, cambiar condiciones de alquiler). Nuevo `lib/use-refrescar.ts`: el botón queda "trabajando" hasta que llegan los datos nuevos. Era la causa del test intermitente de tandas.
9. **Cargar pago** decía el nombre del cliente en el "Volver" (largo y raro arriba de todo): ahora "Volver", como las demás.
10. **"Cargar factura / Cargar pago"** en la cuenta del cliente, ubicación en Cliente nuevo y "Cliente nuevo / Cargar varios": a 390 quedaban apretados lado a lado; ahora se apilan cuando no entran y ocupan todo el ancho.
11. **Opciones** ("¿Cómo pagó?", gas del tubo nuevo): usaban letra M en un botón de opción; ahora la de opción (S), como el resto.
12. **Grillas de dos opciones** ("¿Cómo está ahora?", "¿A dónde van?", "¿Paga alquiler?", "¿Qué precio cambiás?", condiciones de alquiler) partían el texto a 320 y con letra grande: ahora se apilan si no entran.
13. **Precios y Alquiler** (Configuración): los dos campos lado a lado tenían etiquetas de 3 renglones y quedaban desparejos; ahora van uno debajo del otro (Alquiler) o se apilan si no entran (Precios).
14. **Botones de dos renglones** (solo a 320 px o con letra grande): el texto se reparte parejo (`text-wrap: balance`), sin una palabra sola abajo.
15. **Íconos dentro de botones** se achicaban con textos largos (11 px en "Llegó: fotografiar certificado y escanear"): ahora mantienen su tamaño.
16. **"Ver el recorrido"** en Inicio (compu) era un link de 44 px con subrayado fino: ahora usa `LinkText` del sistema (48 px, subrayado de 2 px).
17. **Paradas del recorrido** a 390: las flechas subir/bajar una al lado de la otra dejaban ~140 px para el nombre ("Cervecería / Sur"); ahora van una arriba de la otra.
18. **Formularios en compu** (cliente nuevo, factura, pago, tubo nuevo, tanda nueva, cargar varios, escanear, visita): se estiraban a 1150 px; ahora columna de 640 px centrada. Usuarios quedó con el mismo ancho que las demás secciones de Configuración.
19. **Casilla de Avisos**: 24 px (la etiqueta que la envuelve da 297 × 48 de toque).

Aceptado sin cambio:

- "Escribir el número grabado" y "Mandar remito por WhatsApp" (botón L, textos del PROMPT) van en dos renglones parejos a 390; para que entren en uno habría que achicar el botón del sistema de diseño.
- Buscador de la barra de compu de 44 px sin borde propio (va dentro de la barra, que sí mide 56).
- "Mi camión" de 44 px en Inicio (decisión 158, Inicio sin scroll) y el teclado de la clave de 72 px.
- Con letra grande todo escala 1,15 (radios, letras, íconos de hasta 37 px y margen de 23 px): es lo que pide §5.7.

## Observaciones (sin cambio)

- **Dos `#contenido` en el DOM**: Next deja oculto (`display: none`) el layout anterior al pasar de una sección a un flujo. "Saltar al contenido" funciona igual (el visible queda primero, verificado con teclado) y el oculto no lo ve el lector de pantalla.
- **El servidor local se cerró una vez** con el código de Windows 0xC0000409 (falla nativa de Node en `next start`), justo después de guardar una factura. Se reinició y la factura estaba guardada. No pasa en Vercel (Linux); si se repite en local, conviene actualizar Node.
- En local el link público del remito usa `NEXT_PUBLIC_APP_URL` de `.env.local` (localhost:3000). En producción toma la variable de Vercel.
- "Visita en curso" no tiene botón de volver: es lo que pide §7 del PROMPT (el movimiento ya quedó guardado y se sale firmando).

## Tests

- Unidad: 91 de 91 (2 nuevos). RLS: 85 de 85. Typecheck y lint sin errores.
- E2E (celu 390 y compu 1440, 2 a la vez): 111 pasaron, 0 fallaron, 65 salteados a propósito (pruebas de un solo tamaño), 22 minutos.

## Datos de prueba que quedaron

- Cliente **PRUEBA Metalúrgica y Tornería Hermanos Fernández S.R.L.** (`d6a29f01-fd40-49dd-b133-2e9889cc7e39`), con 3 facturas `PRUEBA-0001-0000010x`, un pago de $35.000, uno borrado y uno rechazado.
- Remito 000182 (P1110087WP entregado a ese cliente, firma de "PRUEBA Juan Pérez"). El tubo semilla P1110087WP quedó en ese cliente.
- Claves de este navegador para "Rubén Prueba" y "César Prueba".

Todo esto lo borra `supabase/limpiar-datos-prueba.sql` antes de la entrega (los PDF y firmas de Storage se vacían desde el panel, como dice el script).

## Falta (solo con celular real)

Sigue igual que en `docs/QA-ENTREGA.md` §6: escaneo de etiquetas reales en Android y iPhone, linterna, GPS en la calle, firma con el dedo, abrir WhatsApp, instalar en la pantalla de inicio y leer al sol.
