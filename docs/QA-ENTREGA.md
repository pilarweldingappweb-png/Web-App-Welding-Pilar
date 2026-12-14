# Revisión antes de la entrega

Guía: `docs/prompt-qa-entrega.md`. Fecha: 11/12/2026.

## Cuarta vuelta · 13/12/2026 (segunda tanda de la dueña)

Detalle en `docs/decisiones.md` (2026-12-13, segunda tanda).

- **Avisos:** el globito cuenta solo lo nuevo. Un parado ya en el recorrido no suma. Hay "Mandar a prueba", "Posponer 7 días" y "Ya lo sé".
- **Funcionamiento:** "Llevar llenos" se controla contra los llenos que hay. Un tubo vencido muestra el botón de prueba primero y el estado en rojo. Las tandas vacías se pueden borrar. El camión avisa si quedó algo de otro día. La cuenta corriente suma la línea "Pendiente de facturar".
- **Recorrido:** dice qué hacer en cada parada, no repite clientes y el "Listo" sale a tiempo.
- **Pantallas:** el Inicio del celu suma lo de abajo y en tablet usa el de la compu. En celus chicos no hay "…" y los recuadros van 2 × 2. Los filtros de Tubos se deslizan.

## Tercera vuelta · 13/12/2026 (recorrido como dueña)

Lo que se corrigió y por qué está en `docs/decisiones.md` (2026-12-13).

- **Datos que no cierran:**
  - Los recuadros de "Tus tubos" y el camión suman el total. Un lleno con la prueba vencida no cuenta como lleno.
  - "Alquiler generado" en la ficha del tubo.
  - "$X a facturar" en vez de "Nadie te debe".
  - Los clientes de prueba que se vieron eran de un test que estaba corriendo: el test los borra al terminar.
- **Recorrido:** la parada se puede marcar hecha, cambiar de cantidad o quitar. Un retiro no pide más tubos de los que hay (también en la base). Los errores van al lado del campo y la cantidad solo acepta números.
- **Navegación:**
  - Tubos, Cobros, Recorrido y Tandas en el Menú, y "‹ Hoy" en las pantallas sin barra.
  - La ficha del tubo vuelve a donde estabas.
  - Los recuadros y los avisos de "Para hoy" llevan filtrado.
- **Cliente:** Editar, Desactivar y ubicación con dirección, GPS o tocando el mapa. WhatsApp con saludo y tubos.
- **Escanear:** botón fijo, teclado físico y lector USB, y aviso para tocar «Permitir».
- **Movimiento:** "Pasarlo a otro cliente" y "Lo retiro lleno".
- **No se cambió:**
  - El alquiler no genera deuda solo, porque las facturas se cargan a mano (§8.3).
  - El contador de Avisos es el total para atender (§8.4).
  - Los dos formatos de código son reales (§2).

## Segunda vuelta · 12/12/2026

Pedido: cero errores en toda la app, mapa que deje ver la ubicación, encabezado sin blur, Inicio completo con la barra del navegador y cargar muchos clientes de una vez.

1. **Causa de "This page couldn't load":**
   - Con `cacheComponents`, Next 16 no desmonta la pantalla del mapa al salir: la esconde y, al volver, vuelve a correr sus efectos.
   - react-leaflet borraba el mapa al esconderlo y, al volver, usaba el mapa borrado. Daba `Cannot read properties of undefined (reading '_leaflet_pos')` y "Map container is being reused by another instance".
   - Se reprodujo con Playwright: falló en la primera vuelta de entrar y salir del mapa.
   - **Arreglo:** Leaflet directo, con una instancia nueva por montaje y limpieza completa al salir. El test hace 20 entradas y salidas, toca los pines, abre y cierra la tarjeta, usa Volver y Adelante, cambia de tamaño y prueba un cliente sin ubicación. Pasa.
2. **Red de seguridad en castellano:**
   - `app/error.tsx`, `app/(app)/error.tsx` y `app/global-error.tsx`: "Algo no anduvo", "No se perdió nada de lo que cargaste.", con Reintentar e Ir al inicio.
   - El mapa tiene su propio límite: si falla, dice "No se pudo cargar el mapa" y la lista de clientes sigue andando.
   - Los errores se guardan en `errores_app`, sin datos personales, y el dueño los ve al final de Configuración.
3. **Mapa:**
   - La tarjeta del cliente va fuera del mapa: debajo en el celu, a la derecha en la compu. El pin elegido se agranda y el mapa se centra en él. Hay un botón "Ver todos".
   - Color y forma dicen el alquiler: círculo verde sin alquiler, cuadrado azul paga. La prueba hidráulica va aparte, con un "!" ámbar (por vencer) o rojo (vencida).
   - Las mismas marcas en la leyenda, la lista, la tarjeta y el recorrido.
4. **Encabezado del celu:** sólido, con una línea de 1 px recién al hacer scroll. La zona del notch es sólida y ya no queda nada semitransparente en barras.
5. **Inicio:** entra completo arriba del menú y del botón Escanear a 390 × 664 y a 375 × 667. Lo cubre un test.
6. **Cargar varios clientes:**
   - Planilla modelo, subir .xlsx o .csv y vista previa con "Nuevo", "Ya existe" y "Revisar", con corrección y filas para desmarcar.
   - La carga es una sola transacción en la base: 200 filas en menos de 10 s.
   - Cliente rápido desde la entrega y "Elegir de mis contactos" en Android.
7. **Barrido:**
   - El recorrido de QA (dueño y empleado, 5 tamaños, red normal, lenta y cortada) terminó con **0 filas nuevas en `errores_app`**.
   - Encontró un aviso nuevo en la consola: el CSS de la fuente de `global-error` se precargaba en todas las pantallas sin usarse. Se corrigió con una sola instancia de las fuentes.
   - Quedan solo los 404 esperados de la página que no existe y un `ERR_FAILED` pasajero en Escanear a 1024 px, que no se repitió en 3 intentos.
   - Test nuevo: ninguna ruta del dueño ni del empleado muestra la pantalla de error de Next ni deja errores o avisos en la consola.

## 1. Resumen

1. **Lista para entregar en lo que se puede probar sin un celular real.** Falta lo de la sección 5: escaneo con etiquetas reales, GPS en la calle, firma con el dedo, WhatsApp, instalar el ícono y leer al sol.
2. **Encontré y corregí 9 errores de la app y 2 de los tests.** Los más graves:
   - Sin señal, se perdía lo cargado.
   - El nombre del cliente quedaba aplastado a 320 px.
   - La página 404 salía en inglés.

   Cada uno tiene un test que lo cubre, salvo los de diseño.
3. **Recorrido automático:**
   - Cubre 33 pantallas × 5 tamaños × 2 roles (230 pantallas revisadas por script y 265 capturas), más los estados cargando, vacío, error, sin conexión y red lenta.
   - El último recorrido, ya con los arreglos, no encontró ningún desborde, texto chico, tocable chico, texto en inglés, error de axe ni error de consola.
4. **Lighthouse (celu):**

   | Pantalla | Accesibilidad | Buenas prácticas | Rendimiento |
   | --- | --- | --- | --- |
   | Inicio | 100 | 100 | 91 |
   | Escanear | 100 | 100 | 93 |
   | Cliente | 100 | 100 | 80 (justo en el mínimo) |

5. **Suite completa en verde:** typecheck, lint, unidad, RLS y e2e. Los números finales están en `docs/avances.md`.

Cómo repetir la revisión: `pnpm qa:recorrido` (deja las capturas en `docs/qa/*.png`) y `pnpm qa:hojas` (arma grillas en `docs/qa/hojas/`). Las imágenes no se suben al repositorio porque pesan unos 60 MB; los resultados por pantalla están en `docs/qa/resultados/*.json`.

## 2. Checklist

### 3.1 Que no parezca hecha con IA
- [x] Sin gradientes, brillos ni emojis. Los íconos son todos lucide, del mismo trazo.
- [x] Sin textos de relleno, ni `undefined`, `null`, `NaN`, `[object Object]` o `TODO` en ninguna pantalla (revisado por script en las 230).
- [x] Ningún texto en inglés visible. La 404 salía en inglés y se corrigió.
  - Nota: el formato de los campos de fecha (dd/mm/aaaa o mm/dd/yyyy) lo pone el navegador según su idioma. El navegador de prueba estaba en inglés; en un celu en castellano sale dd/mm/aaaa. Se confirma con el celular real.
- [x] Voseo; nunca "flota".
- [x] Montos con punto de miles y sin decimales; fechas como 11/12/2026 (revisado por script).
- [x] **Una sola acción naranja por pantalla.** Se corrigieron Configuración, Tandas, Pagos a confirmar y la ficha del tubo en la compu. El botón central de escanear del menú queda naranja, igual que en la maqueta.
- [x] Marca: el isotipo y el logo van sobre azul marino; las superficies oscuras son azul marino.
- [x] Las pantallas que no estaban en la maqueta (cuenta corriente, cobros, configuración, empleado) usan los mismos componentes y el mismo ritmo.

### 3.2 Consistencia
- [x] Botones: solo los tamaños L, M y S (60, 52 y 44 px) y las variantes del sistema.
- [x] El mismo "Volver" (`BackLink`) arriba a la izquierda en todas las pantallas de flujo.
- [x] Los estados usan `StatusBadge`, siempre con ícono y palabra.
- [x] Atkinson Hyperlegible Next en todo el texto. La Mono aparece solo en códigos de tubo, números de remito y factura y montos (revisado por script).

### 3.3 Apta para una persona grande
- [x] Ningún texto menor a 14 px (revisado por script en los 5 tamaños).
- [x] Todo lo tocable mide 44 × 44 px o más. Se corrigieron "Ver el recorrido" y el nombre del cliente en "Te deben".
- [x] axe sin problemas graves en ninguna pantalla, a 390 y a 1440 px. Lighthouse da 100 en accesibilidad.
- [x] Los estados se entienden sin color: siempre ícono + palabra.
- [x] No hay gestos ocultos: ordenar el recorrido es con los botones Subir y Bajar.
- [x] Toda pantalla de flujo tiene Volver o Cerrar.
- [x] Baja, borrar pago, rechazar pago y desactivar usuario piden confirmación con motivo (tests e2e y de unidad).
- [x] Errores en castellano y sin palabras técnicas (test de unidad, y revisado en los formularios).
- [x] Con letra grande todo entra (test 9.15 y recorrido a 390 con letra grande).
- [x] El Inicio entra en 844 px de alto sin scroll (test).

### 3.4 Todo entra y nada se rompe
- [x] Ningún desborde ni texto aplastado en 25 rutas × 4 anchos. El test se amplió a todas las rutas y ahora detecta también el texto aplastado.
- [x] Sin scroll horizontal en el celu.
- [x] Probado con el nombre "Metalúrgica y Tornería Hermanos Fernández S.R.L.", un monto de $1.234.567 y 60 tubos en un mismo cliente.
- [x] El menú de abajo no tapa contenido: la página reserva el alto del menú.
- [x] En la compu, las tablas se desplazan dentro de su caja.

### 3.5 Carga, espera y respuesta
- [x] Esqueletos al cargar: se ven en las capturas `*-cargando`.
- [x] Nunca una pantalla en blanco, ni con red 3G lenta.
- [x] Mientras guarda, el botón queda deshabilitado con el indicador de carga; al terminar aparece "Listo: …".
- [x] **Sin conexión:** avisa, conserva lo cargado y "Reintentar" guarda una sola vez (test e2e 10.1). Antes se colgaba y al volver la señal la página se recargaba y borraba todo.
- [x] Con "reducir movimiento" activado, la animación del mapa no se mueve.

## 3. Checklist funcional

### 4.1 Cada botón y cada link
- **Dueño:** 339 links pedidos, 0 rotos; 102 botones, de los que se tocaron 66. Los otros 36 guardan o cierran algo y los cubren los e2e.
- **Empleado:** 71 links, 0 rotos; 16 botones, 15 tocados.
- **Consola del navegador:** 0 errores en todo el recorrido.
- **Botones que el script marcó "sin respuesta":** revisados a mano, ninguno está roto.
  - Son opciones que ya estaban elegidas, como "Efectivo" o "Todos".
  - "Agregar parada" y la lista del mapa abren su hoja; se comprobó una por una.

### 4.2 a 4.5
- [x] **Dueño:** cubierto por los e2e de acceso, flujo, operación, cobros, cuenta, avisos y compu, y por los tests de base de los casos A–H. Diciembre da $139.160 y noviembre $64.680 (tests 5.7 y 5.8).
- [x] **Empleado:**
  - Por URL directa a 13 rutas del dueño, vuelve al inicio sin mostrar montos.
  - Tests de base: no ve facturas, pagos, saldos, estadías ni auditoría; no puede modificar movimientos, y su pago queda a confirmar.
- [x] **Errores y bordes:**
  - Doble toque (2.16).
  - Formularios vacíos, con el mensaje al lado del campo.
  - Archivo grande o de otro tipo (10.3).
  - Cliente sin teléfono (3.15).
  - Sin cámara: deja escribir el número.
  - Página que no existe: 404 en castellano.
- [x] **Técnico:**
  - Consola sin errores y servidor sin errores.
  - axe y Lighthouse en verde.
  - La secret key no aparece en lo que baja el navegador (revisado el build).
  - Sin `console.log` ni `TODO`.
  - En producción, `/dev/ui` da 404 y `/api/salud` pide `CRON_SECRET`.
- [ ] **Sesión vencida en medio de una acción:** no está probada a propósito. La app vuelve a pedir la clave a los 10 minutos (test 1.5), pero no se probó con un formulario a medio cargar.
- [ ] **Instalar la PWA con su ícono:** queda para el celular real (1.7).

## 4. Plan de pruebas (1.1 a 10.15)

| Estado | Pruebas |
| --- | --- |
| Pasa en tests automáticos | 1.1–1.6, 1.8, 1.9, 1.11, 1.12 · 2.5–2.18 · 3.1–3.10, 3.12–3.15 · 4.1–4.14 · 5.2–5.4, 5.6–5.8, 5.10–5.17 · 6.1–6.8, 6.10–6.13, 6.15 · 7.1 · 8.1–8.16 · 9.1–9.5, 9.10, 9.12, 9.15 · 10.1, 10.5, 10.6 |
| Pasa en tests sin el número en el título | 1.10 (letra grande) · 5.1 (alta de cliente) · 6.9 (cheque con fecha de cobro) · 7.2–7.11 (empleado: tests de base y e2e de acceso y cobros) · 10.3, 10.4, 10.7 (tests de storage, errores y auditoría) |
| Revisado en esta revisión | 5.5 (el link de Llamar tiene formato `tel:` correcto) · 6.14 (link de WhatsApp correcto) · 9.6–9.9, 9.11, 9.14 (capturas, script y Lighthouse) |
| Regla de base, sin pantalla propia | 5.9 (recambio, por la regla de estadías) |
| Con celular real | 1.7 · 2.1–2.4 · 3.11 (WhatsApp desde la compu) · 5.18 (cliente rápido con GPS y contactos del Android; la parte de pantalla ya pasa en e2e) · 9.13 (al sol) · 10.2 (cortar la red a mitad de subir una factura) |
| Entrega | 10.8 (revisar mañana el registro del cron en Vercel) · 10.9 (restaurar una copia en un proyecto de prueba) · 10.10–10.15 |

## 5. Errores encontrados y corregidos

| # | Qué | Dónde | Arreglo | Test |
| --- | --- | --- | --- | --- |
| 1 | Sin señal, "Guardar pago" giraba para siempre y no avisaba | `lib/supabase/navegador.ts` | Sin red falla al toque; con red mala corta a los 25 s, salvo las subidas de archivos | unidad (`acceso.test.ts`) |
| 2 | Al volver la señal, la página se recargaba y borraba lo cargado, firma incluida | `app/layout.tsx` (serwist) | `reloadOnOnline={false}` | e2e 10.1 |
| 3 | El aviso decía "tocá Reintentar" pero no había ningún botón Reintentar | pago, factura, firma, cliente nuevo, alta de tubo | El botón de guardar dice "Reintentar" cuando el error es falta de señal | e2e 10.1 |
| 4 | Lista de clientes a 320 px: el nombre quedaba con una letra por renglón. En Tubos pasaba con nombres de cliente largos, y también en Cobros | `components/ui/ListRow.tsx`, `cobros/page.tsx`, `Recorrido.tsx` | El cartel ocupa como mucho el 45 % del ancho, y en filas angostas va debajo del texto | e2e 9.5, que ahora detecta texto aplastado |
| 5 | La página que no existe salía en inglés | `app/not-found.tsx` | 404 en castellano con "Volver al inicio" | recorrido QA |
| 6 | "Imprimir etiqueta nueva" daba 404 en los tubos del seed | `api/tubos/[id]/etiqueta`, `api/remitos/[id]/pdf` | Acepta cualquier id con formato de UUID | e2e (pulido) |
| 7 | Más de un botón naranja por pantalla | Configuración, Tandas, Pagos a confirmar, ficha de tubo en la compu | Los secundarios pasaron a negro | recorrido QA |
| 8 | Links de menos de 44 px y nombre accesible de Avisos distinto del texto visible (WCAG 2.5.3) | Inicio en la compu, Te deben, menú | `min-h-11`; "4 Avisos sin ver" | e2e avisos y Lighthouse |
| 9 | Al arreglar el 4, el cartel quedó dibujado dos veces (una oculta): los tests lo encontraban dos veces | `ListRow.tsx` | Se dibuja una sola vez y se acomoda con `flex-wrap` | e2e 1.8 |
| 10 | La limpieza de esta revisión dejaba abierto el día de camión del empleado de prueba, y el siguiente test de base mandaba el retiro al camión | `tests/e2e/recorrido-qa/datos-qa.ts` | Borra los días abiertos por cargas de tubos de la revisión | RLS 2.11 |
| 11 | El test de permisos suponía que el empleado no ve ninguna parada, pero ve las de hoy (Fase 6) | `tests/rls/permisos.test.ts` | Se corrigió el test, no la base | RLS |
| 12 | "This page couldn't load" al volver al mapa o al recorrido | `components/ui/MapaLeaflet.tsx` | Leaflet directo, con una instancia por montaje y limpieza al salir (sin react-leaflet) | e2e `mapa-estabilidad` |
| 13 | Pantalla de error de Next en inglés si algo se escapaba | `app/error.tsx`, `app/(app)/error.tsx`, `app/global-error.tsx`, `MapView.tsx` | Pantallas propias en castellano y límite propio del mapa | e2e `revision` |
| 14 | La tarjeta del mapa tapaba el punto | `app/(app)/mapa/Mapa.tsx` | Tarjeta fija fuera del mapa y pin elegido centrado | e2e 8.14–8.16 y `mapa-estabilidad` |
| 15 | Las tres marcas del mapa casi negras: solo cambiaba la forma | `MarcaMapa.tsx`, `globals.css` | Color y forma para el alquiler; anillo y "!" para la prueba | capturas |
| 16 | Tarjetas de "Tus tubos" tapadas por el menú con la barra del navegador | `app/(app)/page.tsx` | Inicio más compacto, con "Para hoy" de 4 filas como máximo | e2e (pulido) a 390 × 664 y 375 × 667 |
| 17 | Aviso en la consola de CSS precargado sin usar | `app/global-error.tsx` | Una sola instancia de las fuentes (`lib/fuentes.ts`) | e2e `revision` |
| 18 | De tarde, "Buenas tardes, Rubén." partía en dos renglones y el Inicio hacía scroll a 390 × 664 | `app/(app)/page.tsx` | Saludo con letras más juntas y tres recortes de 4 px; el test mide con el saludo más largo | e2e (pulido) |
| 19 | Un pedido de retiro de una prueba manual quedó sin cerrar en el cliente del seed y tapaba el pedido del test 8.9 | base de prueba | Se borró el pedido suelto | e2e 8.9 |
| 20 | El test 8.14–8.16 buscaba la tarjeta del mapa como diálogo, y ahora va fuera del mapa | `tests/e2e/avisos.spec.ts` | Se corrigió el test | e2e 8.14–8.16 |
| 21 | "Mandar a prueba" sumaba tubos a una tanda que ya había salido (12/12) | `registrar_movimiento`, Tandas | Tandas con estado (armando, afuera, volvió) y botón "Salió la tanda" | RLS "tandas" y e2e 4.6–4.8 |
| 22 | Tubo con la prueba por vencer en 18 días se entregaba sin aviso | `registrar_movimiento`, `AccionesTubo.tsx` | Aviso amarillo, "Lo mando a prueba" primero y confirmación al entregar o cargar | RLS "prueba por vencer" |
| 23 | Avisos vistos solo en el navegador: en otro celu volvían como nuevos | `avisos_vistos`, `BottomNavAvisos.tsx` | Vistos en la base, por usuario; limpieza en el cron | RLS y e2e de avisos y cron |
| 24 | "Welding Pilar" se partía en dos renglones a 320 px y con letra grande | `EncabezadoCelu.tsx` | Nombre en un renglón; si no entra, solo el ícono | e2e (pulido) 320 a 1280 px |
| 25 | Los tests 2.15 y 8.5 dependían de un tubo de la semilla y de tandas sin estado | `tests/rls` | Cada test arma sus datos | RLS |
| 26 | P1088765WP y P1140210WP "en prueba" sin tanda ni movimiento: la limpieza de un test borró la tanda de la QA | `tests/limpieza.ts`, datos | Vuelven al galpón con un ajuste; los tests borran solo lo suyo; chequeo de integridad | RLS `integridad` y e2e `recorrido-completo` |
| 27 | La lista de tubos decía "desde hoy" y la ficha "desde el 13/12" | `ListaTubos.tsx`, `lib/fechas.ts` | Día de Argentina, no de UTC | unidad `fechaAr` |
| 28 | P1120455WP (73 días en GLO) no salía en Avisos | datos | Se borró el "Ya lo sé" | e2e `recorrido-completo` |
| 29 | "Ver tubo" en Avisos llevaba al empleado a la hoja de vida, que tiene bloqueada | `avisos/page.tsx` | Va a "¿Qué hacés con este tubo?" | e2e `recorrido-completo` |
| 30 | El empleado no podía cargar un cliente nuevo desde la entrega | `crear_cliente_rapido`, `/visita/cliente/nuevo` | Cliente rápido para los dos | RLS `cliente-rapido` y e2e `recorrido-completo` |
| 31 | /clientes/cargar daba 404 al empleado en vez de mandarlo al Inicio | `lib/acceso.ts` | Lista de lo que puede abrir; el resto, al Inicio | unidad `acceso` y e2e |
| 32 | Dueño y empleado podían ver estados distintos de un tubo (pantalla vieja) | tests | Test que compara todos los tubos por rol | RLS `integridad` |

## 6. Para probar con celular real (Ivana)

- [ ] **Escaneo:** 10 etiquetas reales en Android y en iPhone, cada una en menos de 3 segundos, con vibración.
- [ ] **Poca luz:** con la linterna; con una etiqueta sucia, que a los 10 segundos ofrezca escribir el número.
- [ ] **GPS en la calle:** en la puerta del cliente sugiere "Parece que es …"; lejos de todos, no sugiere nada.
- [ ] **Firma con el dedo:** "Borrar" la limpia y la firma sale en el PDF del remito.
- [ ] **WhatsApp:** "Mandar remito por WhatsApp" abre el chat con el texto, en el celu y en la compu.
- [ ] **Instalar en la pantalla de inicio** (Android y iPhone): nombre y logo correctos, y se abre a pantalla completa.
- [ ] **Al sol:** leer la app con el brillo al máximo.
- [ ] **Modo avión en medio de una entrega con firma:** avisa, no se pierde la firma y "Reintentar" guarda.
- [ ] **Campos de fecha:** confirmar que salen como dd/mm/aaaa.
- [ ] **Mapa:** entrar y salir del mapa varias veces, tocar pines y usar Volver; nunca tiene que aparecer una pantalla en inglés.
- [ ] **Cliente rápido (5.18):** entregar a un cliente nuevo con solo el nombre y revisar en la ficha que quedaron la ubicación y la dirección.
- [ ] **Compartir hacia la app (6.16):** en un Android con la app instalada, compartir el PDF desde el Facturador Móvil → abre Cargar factura con el PDF adjunto. Probar también sin sesión y con dos PDF. En iPhone la app no tiene que aparecer en Compartir.
- [ ] **Elegir de mis contactos** en un Android con Chrome. En iPhone el botón no tiene que aparecer.
- [ ] **Lector USB o Bluetooth:** en Escanear (compu o celu con lector), leer una etiqueta abre el tubo sin tocar nada.
- [ ] **Ubicación del cliente:** en Editar cliente, "Buscar la dirección" con una dirección real de Pilar y "Estoy en el cliente" parado en la puerta.
- [ ] **Lo retiro lleno:** retirar un tubo sin usar y ver que queda en "Llenos".
- [ ] **iPhone:** el encabezado se ve sólido, sin borroso, y la zona de la cámara no deja ver el contenido.

## 7. NECESITO DE VOS

Nada para cerrar esta revisión. Para la entrega (sigue pendiente de antes):

- **`CRON_SECRET` en Vercel:** todavía está la clave vieja, la que quedó en el chat. Cargá la nueva de `.env.local` y hacé Redeploy.
- **Token `sbp_…`:** revocalo en Supabase › Account › Access Tokens.
- **Dirección pública de recuperación:** agregá `https://webapp-weldingpilar.vercel.app/auth/confirmar` en Supabase › Authentication › URL Configuration.
