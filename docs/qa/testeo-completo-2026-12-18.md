# Testeo completo de funcionalidad y UX/UI · 16 y 18/12/2026

Versión probada: `main` = ad7f975 (la que está en producción), con servidor local (`pnpm start -p 3100`) contra la base única, **solo con usuarios y datos de prueba** que se crean y se borran en cada corrida. No se tocaron los 107 clientes reales.

Cómo se probó:

- **Inventario de lo tocable** (`tests/e2e/recorrido-qa/inventario.qa.ts`): 34 pantallas del dueño y 13 del empleado, en celu 390×844 con toque y en compu 1280×800 con mouse y teclado. Mide tamaño, cursor, cambio con el mouse, efecto al apretar, foco con Tab, desactivados, consola y pedidos fallidos.
- **Revisión visual** (`recorrido.qa.ts` con `QA_TESTEO=1`): 320×568, 375×667, 390×844, 430×932, 768×1024, 1920×1080 y 390 con letra grande. Revisa desbordes, letra chica, tocables chicos, colores y axe. 14 de 14 en verde.
- **Doble toque** (`dobles.qa.ts`) en los botones que guardan, contando filas en la base.
- **Casos límite** (`flujos.qa.ts`): sin conexión, 3G lento, valores raros, recargar, volver atrás, sesión vencida, códigos raros y globito de avisos.
- **Flujos**: los recorre la suite e2e (`flujo`, `operacion`, `recorrido-completo`, `cuenta`, `cobros`, `avisos`). Los conteos de toques salen de esos caminos.

Los resultados crudos quedan fuera de git, en `.playwright-mcp/testeo/` (JSON por rol y tamaño, más capturas).

**Lo que no se pudo probar sin un celu real:** cámara de verdad y permiso denegado (el código lo maneja: "La cámara no tiene permiso. Escribí el número grabado"), GPS, el efecto al apretar con el dedo y el lector USB. Queda para la prueba con celular (docs/QA-ENTREGA.md §6).

---

## 1. Inventario de lo tocable (resumen por pantalla)

Carga: desde que se pide la página hasta que queda quieta, con el servidor local contra la base en la nube. Sirve para comparar pantallas, no como tiempo real en Vercel. Medida aparte, Avisos responde en 1,1 s.

| Pantalla | Rol | Tocables celu / compu | < 44 px | Sin cambio con el mouse (compu) | Observaciones |
|---|---|---|---|---|---|
| Hoy | dueño | 20 / 26 | — | logo, "Hoy", "Ver el recorrido" | Filas "Para hoy" sin efecto al tocar (F-03) |
| Hoy | empleado | 11 / 14 | — | logo | — |
| Escanear | ambos | 3 / 10 | — | barra de arriba tapada por el lector | Normal: el lector ocupa la pantalla |
| Tubos | dueño | 92 / 95 | — | logo, filtro activo | Filtros sin efecto al tocar (F-03) |
| Ficha del tubo | dueño | 13 / 16 | — | "Imprimir etiqueta nueva", "Ver los N movimientos más viejos", "Ver todos los tubos" | — |
| Tubo › acción | ambos | 6 / 13 | — | "Volver", "Ver hoja de vida" | — |
| Tubo nuevo | dueño | 11 / 18 | — | gas elegido | — |
| Clientes | ambos | 155 / 129 | — | filtro activo | Filas y filtros sin efecto al tocar (F-03) |
| Ficha del cliente | dueño | 78 / 201 | — | — | Filas de tubos: link entero (falso positivo del detector) |
| Cuenta corriente | dueño | 21 / 144 | — | — | **Texto partido a 320 y 375 (F-01)** |
| Editar / nuevo cliente | dueño | 11–12 / 18–19 | crédito "OpenStreetMap" 99×16 | "Volver", "Sacar la ubicación", "No, solo acarreo", "Más datos (opcional)" | Recargar borra lo escrito (F-06) |
| Cargar varios | dueño | 3 / 10 | — | "Volver" | — |
| Factura / pago | dueño | 3 / 10 | — | "Volver" | Importes sin tope (F-05) |
| Cobros (3 pestañas) | dueño | 13–25 / 14–26 | — | pestañas, "Ver cliente", "Recordarle por WhatsApp" | — |
| Avisos | dueño | 65 / 67 | — | "Ver los otros 19", "WhatsApp", "Más opciones" | — |
| Recorrido | dueño | 14 / 17 | crédito OSM | logo | — |
| Mapa | dueño | 21 / 23 | **pines 26×26** | pines | F-04 |
| Tandas / tanda nueva | dueño | 10–11 / 12–13 | — | tipo elegido | — |
| Camión, cargar, cerrar | ambos | 4–11 / 11–12 | — | lector tapa la barra | — |
| Remito | dueño | 5 / 12 | — | "Terminé, volver al inicio" | — |
| Configuración y secciones | dueño | 9–36 / 11–37 | — | "Ocultar" (Gases), "Configuración" | Registro de errores con 20 avisos de ServiceWorker (F-09) |

Sin problemas en ninguna pantalla:

- **Desactivados sin explicación:** ninguno a la vista. Los únicos están dentro de ventanas de confirmación cerradas, esperando datos.
- **Foco invisible con Tab (compu):** ninguno.
- **Cursor sin manito:** solo la casilla de Configuración › Avisos, que está dentro de una etiqueta de 48 px que sí la tiene.
- **Errores de consola y pedidos fallidos:** ninguno en las pantallas reales. El único 404 es de una ruta inventada por el test.

Nota sobre "efecto al apretar": el detector automático no miraba la propiedad `translate` de Tailwind v4. Comprobado aparte, los `Button` sí se hunden 2 px al apretar. El hallazgo real está en las filas y pestañas (F-03).

## 2. Flujos paso a paso (celu y compu)

Los toques no cuentan la firma (un trazo) ni lo que se escribe; los campos van aparte. "Teclado" = cuando la etiqueta no se lee y se escribe el número grabado: abrir teclado + 7 dígitos + "Buscar tubo" = **9 toques por tubo**.

| Flujo | Camino | Pasos | Toques | Escaneos | Campos | Confirmaciones | Final |
|---|---|---|---|---|---|---|---|
| F1 Entregar 3 tubos | Escanear con GPS | Escanear → tubo 1 → "Lo dejo en un cliente" → "Sí, es acá" → tubos 2 y 3 sin salir de la cámara → "Terminar y firmar" → firma + nombre → "Guardar" → remito → "Mandar remito por WhatsApp" | 6 | 3 | 1 (nombre; +1 teléfono si falta) | 0 | Remito con número, link público, Inicio y cliente actualizados |
| F1 | Escanear sin GPS | Igual, pero busca el cliente | 7 | 3 | 2 | 0 | Igual |
| F1 | Ficha del tubo | Tubos → buscar → fila → "Registrar un movimiento" → "Lo dejo en un cliente" → cliente → firma | 6 | 0 | 2 | 0 | Igual |
| F1 | Parada del recorrido | Recorrido → parada → escanear los que deja → firma → "Marcar como hecha" se cierra sola | 4 | N | 1 | 0 | Parada hecha |
| F1 | Prueba vencida | /accion no ofrece "Lo dejo en un cliente"; por vencer avisa y ofrece mandar a prueba | — | — | — | 1 (aviso) | Bloquea bien |
| F2 Retirar | Escanear | Tubo → "Lo retiro vacío" → "Sí, es acá" → firma → "Guardar" | 3 | 1 por tubo | 1 | 0 | Vuelve vacío al galpón, sale de la cuenta del cliente |
| F3 Camión | Cargar → recorrido → cerrar | Camión → "Cargar tubos al camión" → N escaneos → "Listo" … "Cerrar el día" → escanear lo que vuelve → "Terminar y cerrar el día" → "Cerrar igual" si falta | 5 | 1 por tubo y por acción física | 0 | 1 solo si falta alguno | Avisa el faltante; repetir un escaneo avisa "ya lo escaneaste" |
| F4 Tandas | Prueba o recarga | Tandas → nueva → "Armar y escanear" → N escaneos → "Listo, terminé" → "Salió la tanda" → **confirmar "Salió"** → "Llegó: escanear al recibir" → N escaneos → "Listo" | 7 | 2 por tubo (sale y vuelve) | 0–1 | 1 | Avisa cuál falta |
| F6 Alta | Censo | Escanear (censo) → tubo → "Darlo de alta" → gas → fecha de prueba → "Guardar y escanear otro" | 3 | 1 | 1 | 0 | Vuelve a la cámara; el tubo aparece en Tubos |
| F8 Recorrido | Agregar parada | "Agregar parada" → cliente → tipo → cuántos → "Sumar al recorrido" | 4 | 0 | 2 | 0 | Aparece en Inicio y Recorrido |
| F8 | Desde Avisos o Mapa | Aviso o pin → "Sumar al recorrido" | 2 | 0 | 0 | 0 | Igual |
| F10 Pago del empleado | Ficha → pago | "Cargar pago" → importe → "Seguir" → medio → "Seguir" → comprobante → "Guardar pago" → el dueño "Confirmar" en Cobros | 6 + 1 | 0 | 1 | 0 | Queda "a confirmar"; al confirmar baja la deuda |

Errores (F12), todos pasan:

- **Sin conexión al guardar un pago:** "Sin conexión. Lo que cargaste no se perdió: tocá Reintentar cuando vuelva la señal." Al reintentar se guarda **un solo** pago.
- **3G lento:** el "guardando" aparece antes de 500 ms; la ficha tarda 4 s y la pestaña Cuenta 2 s.
- **Volver atrás a mitad del pago:** pregunta "¿Salís sin guardar el pago?".
- **Código raro (letras, EAN de producto):** "Este tubo no está cargado · Darlo de alta" (ver F-08).
- **Globito de avisos:** se borra al entrar, no vuelve al recargar, en otro celu ni para el empleado.

## 3. Pasos que sobran

| Flujo | Camino | Toques | Escaneos | Escaneos necesarios | Pasos que sobran | Propuesta |
|---|---|---|---|---|---|---|
| F1 | Sin cámara (teclado) | 9 por tubo | 0 | — | Abrir el teclado otra vez en cada tubo | Si el último tubo fue por teclado, dejarlo abierto para el siguiente |
| F1 | Escanear | 6 | 3 | 3 | Ninguno | — |
| F2 | Varios en fila | 3 + firma | 1 por tubo | 1 por tubo | Ninguno si se retiran en la misma visita | — |
| F3 | Camión | 5 | 3 por tubo (carga, entrega, vuelta) | 3 (cada uno es un movimiento físico) | Ninguno | — |
| F4 | Tandas | 7 | 2 por tubo | 2 | Confirmar "Salió" (no es irreversible) | Sacar la confirmación y mostrar "Deshacer" unos segundos |
| F6 | Censo | 3 + fecha | 1 | 1 | Elegir el mismo gas y fecha en cada tubo | Dejar elegido el gas y la fecha del tubo anterior |
| F8 | Agregar parada | 4 + 2 campos | 0 | 0 | "¿Cuántos tubos?" cuando hay uno solo | Que arranque en 1 |

## 4. Hallazgos, por gravedad

| ID | Gravedad | Pantalla | Tamaño | Cómo reproducirlo | Qué pasa | Qué se esperaba | Captura |
|---|---|---|---|---|---|---|---|
| F-01 | **Alta** | Ficha del cliente › Cuenta corriente | 320×568 y 375×667 (también letra grande) | Abrir un cliente con facturas y pagos | Las tarjetas parten el texto letra por letra: "Efecti/vo", "Transferen/cia", "Vencida · parcial · debe $734.567" en columna. Causa: monto grande con `shrink-0` + ícono + flecha dejan ~25 px al texto (`app/(app)/clientes/[id]/CuentaCorriente.tsx:177-201`) | Monto debajo del título en pantallas angostas | `.playwright-mcp/testeo/visual/duenio-320x568-cliente-largo-cuenta-datos.png` |
| F-02 | Media | Cualquier formulario | todos | Dejar vencer la sesión y tocar Guardar | "No tenés permiso para hacer esto. Si hace falta, pedíselo al dueño." Causa: la base rechaza con 42501 y la app lo traduce como permiso (`lib/errores.ts:63`) | "Se cerró tu sesión. Entrá de nuevo; lo que cargaste no se pierde." | `flujos.json › sesionVencida` |
| F-03 | Media | Hoy, Tubos, Clientes, Cobros, Configuración | celu | Tocar una fila, filtro o pestaña | No cambia nada hasta que carga la otra pantalla. `ListRow`, `StatusRow`, `SegmentedTabs`, `SummaryTabs` y `StatTile` solo tienen `hover:`, que en el celu no existe | Oscurecerse al tocar (`active:bg-hover`), como los botones | — |
| F-04 | Media | Mapa | todos | Tocar un pin | Pines de 26×26 px, difícil con el dedo | Área de toque de 44 px aunque el dibujo siga chico | `duenio-celu390-mapa.png` |
| F-05 | Media | Cargar pago / factura | todos | Importe 99.999.999.999 o 1.000.000.000 | Pasa al paso 2 sin aviso | Preguntar "¿Seguro? Es mucho más de lo que debe" arriba de un umbral | `flujos.json › importesRaros` |
| F-06 | Baja | Cliente nuevo | todos | Escribir el nombre y recargar | Se pierde lo escrito, sin aviso (el pago sí avisa) | Avisar antes de salir, como en el pago | `flujos.json › recargarClienteNuevo` |
| F-07 | Baja | Varias (compu) | 1280 | Pasar el mouse | No cambian: logo, "Volver", "Ocultar" en Gases, "Sacar la ubicación", "Más datos (opcional)", "Imprimir etiqueta nueva", "Ver todos los tubos" | Subrayado o fondo al pasar | `inventario-duenio-compu1280.json` |
| F-08 | Baja | Escanear | todos | Escribir un código de producto (7791234567890) | Ofrece "Darlo de alta" | Avisar que no parece una etiqueta de tubo, y dejar dar de alta igual | `flujos.json › escaneoRaro` |
| F-09 | Baja | Configuración › registro de errores | — | Abrir Configuración | 20 errores "SecurityError: Failed to register a ServiceWorker", de pruebas con certificado propio | No mostrarle al dueño errores de prueba o del navegador | `duenio-compu1280-configuracion.png` |
| F-10 | Baja | Cargar pago (empleado) | 390 | Guardar con la base ocupada | Una vez tardó más de 5 s (con dos pruebas en paralelo). Muestra "guardando" y no duplica | Menos de 1 s; vigilar en Vercel | `testeo5.log` |

**Doble toque, sin duplicados:** Guardar cliente nuevo, Guardar pago (empleado), Sumar al recorrido y Armar tanda crean 1 fila cada uno.

## 5. Los 10 cambios que más rinden

| # | Cambio | Hallazgo | Esfuerzo |
|---|---|---|---|
| 1 | Movimientos de la cuenta corriente: monto debajo del título en pantallas angostas | F-01 | bajo |
| 2 | Sesión vencida: mensaje propio y volver a entrar sin perder lo cargado | F-02 | medio |
| 3 | Efecto al tocar en filas, filtros y pestañas (`active:bg-hover`) | F-03 | bajo |
| 4 | Pines del mapa con área de toque de 44 px | F-04 | bajo |
| 5 | Pedir confirmación en importes desproporcionados | F-05 | bajo |
| 6 | Teclado del número grabado que queda abierto para el tubo siguiente | §3 F1 | medio |
| 7 | Censo: recordar gas y fecha del tubo anterior | §3 F6 | bajo |
| 8 | Tanda: "Salió" sin confirmar, con "Deshacer" | §3 F4 | medio |
| 9 | Avisar antes de salir de Cliente nuevo con datos | F-06 | bajo |
| 10 | Hover en los links y botones que faltan, y limpiar el registro de errores de prueba | F-07, F-09 | bajo |

## 6. Datos de prueba creados y estado final

| Dato | Lo crea | Estado final |
|---|---|---|
| Clientes, tubos, remito, visita, tanda y pago a confirmar de la revisión (`crearDatosQA`) | proyecto `preparar` | Borrados por `limpiar` en cada corrida (6 corridas) |
| Cliente "QA Doble …", tanda "QA Doble …", parada y pago de $1.234 | `dobles.qa.ts` | Borrados al terminar |
| Pagos de $4.321 (sin conexión) y de valores raros; cliente con emojis | `flujos.qa.ts` | Borrados al terminar (no llegaron a guardarse o se borraron con la revisión) |
| Semilla de tubos `P8…`/`P9…` | semilla de los tests | Borrada |

Base al terminar, igual que al empezar: **107 clientes**, 1 tubo, 4 movimientos, 2 facturas, 3 pagos, 2 visitas, 1 remito, 1 día de camión, 0 paradas y 0 tandas.

Ese tubo (1908048WP), las facturas N° 111111111 y N° 1 (de $600.000 cada una) y los pagos **no son del testeo**: los cargó a mano un usuario el 15 y el 16/12. Parecen pruebas hechas en la base de producción. Además, el día del camión del 15/12 quedó abierto, por eso Camión dice "Quedó abierto un día anterior". No se tocaron.

---

## 7. Arreglos aplicados (18/12, a pedido de Ivana)

| # | Hallazgo | Qué se hizo |
|---|---|---|
| 1 | F-01 | El monto va debajo del texto en tarjetas angostas; en compu sigue al costado |
| 2 | F-02 | "Se cerró tu sesión. Entrá de nuevo con tu mail o usuario." cuando el pedido salió sin sesión |
| 3 | F-03 | `active:` en `ListRow`, `StatusRow`, `SegmentedTabs`, `SummaryTabs`, `StatTile`, `StatStrip` y la tarjeta de cada movimiento |
| 4 | F-04 | Pines con área de 44 px y el mismo dibujo |
| 5 | F-05 | Tope de $100.000.000 en pago y factura |
| 6 | §3 F1 | Teclado del número grabado que se vuelve a abrir con "Listo: …" en series y visitas |
| 7 | §3 F6 | Censo con gas, prueba y datos del tubo anterior |
| 8 | §3 F4 | **No se cambió**: el diálogo de "Salió la tanda" pide el día de salida (pedido del 13/12) |
| 9 | F-06 | **Falso positivo**: Cliente nuevo ya avisa al salir; Playwright no dispara ese aviso al recargar |
| 10 | F-07, F-08, F-09 | Hover en links, "Volver", logo, "Ocultar", "Sacar la ubicación" y "Más datos"; aviso de código de producto; el registro ya no guarda errores del ServiceWorker ni de `/dev/ui` (se borraron 52 de pruebas, 1 del ServiceWorker y 9 de un error del mapa ya arreglado el 15/12) |

Datos: los cargados a mano el 15 y 16/12 se borraron con resguardo. La base quedó en 107 clientes y nada más.
