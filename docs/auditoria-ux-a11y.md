# Auditoría de UX y accesibilidad · 14/12/2026

## Cómo se hizo

- **web-design-guidelines** (Vercel, `vercel-labs/agent-skills`): revisión del código de `app/` y `components/` (133 archivos) contra las reglas de Web Interface Guidelines.
- **AccessLint** (`@accesslint/core` 0.21, WCAG 2.2 A y AA), en vivo contra el servidor local, nunca contra producción.
  - Se probó como dueño y como empleado, a 375 × 667, 390 × 844 y 1280 × 800, y a 375 con Letra grande.
  - El barrido quedó como test: `tests/e2e/a11y-accesslint.spec.ts`. Falla si aparece una violación crítica o seria. Lo de prueba lleva marca y se borra al final.
  - La herramienta en vivo del plugin (`audit_live`) confirmó Login sin violaciones.
- **Pantallas:**
  - Login, Clave y la pantalla de error.
  - Inicio, Escanear (con el teclado numérico, vacío y con un número), ¿Qué hacés con este tubo?, Elegir cliente, Visita, Firma y Listo.
  - Hoja de vida, Tubos, Clientes, Ficha del cliente (Tubos y Cuenta corriente), Cliente nuevo y Cargar varios.
  - Cargar factura, Cargar pago y Cobros (Este mes, Te deben y A confirmar).
  - Avisos, Recorrido, Agregar parada, Mapa, Tandas, Camión, Configuración (la lista y sus 6 secciones) y Usuarios.
- **Contraste:** se midieron todas las combinaciones de texto y fondo de la paleta (tabla al final).

**Resultado final:** 0 críticas y 0 serias en todas las pantallas, usuarios y medidas. Quedan 4 avisos moderados (ver abajo).

## Hallazgos

| Pantalla | Problema | Gravedad | Regla | Estado |
|---|---|---|---|---|
| Inicio (todas las medidas) | El título "Para hoy" se dibujaba dos veces (celu y compu) con el mismo `id`, así que la sección quedaba mal nombrada. | Crítica | WCAG 4.1.2 · `duplicate-id-aria` | Corregido: un `id` por versión. |
| Hoja de vida | La línea que une los pasos de la ronda era un `<span>` dentro de la `<ol>`. | Seria | WCAG 1.3.1 · `list-children` | Corregido: la línea va en el contenedor. |
| Recorrido, Agregar parada, Inicio del empleado | Las paradas hechas tenían opacidad del 70 %, y el texto bajaba a 4,48:1. | Seria | WCAG 1.4.3 | Corregido: sin opacidad. "Hecha" y el tachado ya lo indican. |
| Ficha · Cuenta corriente | Los pagos borrados o rechazados tenían la misma opacidad del 70 %. | Seria | WCAG 1.4.3 | Corregido: sin opacidad. La etiqueta "Borrado" / "Rechazado" lo indica. |
| Recorrido, Agregar parada | El botón de cada parada se llamaba "Opciones de X", pero mostraba más texto (alquiler, qué hacer, Hecha). | Seria | WCAG 2.5.3 · `label-content-mismatch` | Corregido: el nombre es el texto visible, con "Opciones de" solo para el lector de pantalla. |
| Avisos de atención (todas) | El ícono ámbar sobre el fondo ámbar daba 2,94:1. | Seria | WCAG 1.4.11 | Corregido: `--color-alerta` pasó de #B07A00 a #A87300 (mismo tono): 3,24:1. |
| Links y textos naranjas sobre crema | `--color-accion` sobre papel daba 4,44:1. | Seria | WCAG 1.4.3 | Corregido: pasó de #C2410C a #BE400C (mismo tono): 4,58:1. Blanco sobre naranja queda en 5,35:1. |
| Escanear · teclado numérico | AccessLint marcaba contraste bajo en la hoja. Se medía a mitad de la animación de subida, y "Buscar tubo" está desactivado mientras no hay número. | — | WCAG 1.4.3 | Falso positivo. El test espera a que termine la animación y no cuenta los controles desactivados, que WCAG exime. Con un número escrito, el botón activo pasa. |
| Mapa, Recorrido, Cliente nuevo | El mapa (Leaflet) se puede enfocar para moverlo con las flechas, pero no tenía rol ni nombre. | Moderada | WCAG 4.1.2 · `focus-order` | Corregido: región "Mapa: movelo con las flechas y acercá con + y −". |
| Todas (compu) | No había forma de saltar el menú con el teclado. | Seria | WCAG 2.4.1 | Corregido: "Saltar al contenido" con el primer Tab, con su test. |
| Todas (celu) | Botones y links tenían la demora del doble toque para zoom. | Menor | Guideline · `touch-action` | Corregido: `touch-action: manipulation`. Se puede seguir agrandando con dos dedos. |
| Todas | Dos menús se llaman "Menú principal": el de arriba de la compu y el de abajo del celu. Siempre se ve uno solo, porque el otro está oculto. | Moderada | `landmark-unique` (buena práctica) | Queda. Lo que llega al lector es uno solo, y los tests usan ese nombre. |
| Inicio | "Para hoy", "Últimos movimientos" y "Más pantallas" están en el celu y en la compu con el mismo nombre (una de las dos versiones está oculta). | Moderada | `landmark-unique` (buena práctica) | Queda, por la misma razón. |
| Logo, firma, comprobante y vista previa | Las `<img>` tienen el alto fijo por CSS, pero no `width`/`height` en el HTML. | Menor | Guideline · imágenes | Queda: el lugar ya está reservado por el alto. |
| Formularios (Cliente nuevo, Cargar factura, Cargar pago) | No avisaban si salías con datos sin guardar. | Menor | Guideline · cambios sin guardar | Corregido (lo pediste): "¿Salís sin guardar?" al tocar un link, con Volver y al recargar. Tiene su test. |
| Tubos (lista larga) | La lista no se virtualiza con más de 50 tubos. | Menor | Guideline · rendimiento | Queda. Con la cantidad real de tubos anda bien; se revisa si crece mucho. |

### Cumple, sin cambios

- Foco visible de 3 px en todo, sin `outline: none` suelto (el buscador de la compu lo muestra en el formulario).
- `prefers-reduced-motion` respetado en toda la app.
- Todos los campos tienen etiqueta, y los errores van debajo del campo con `role="alert"` y asociados.
- Los avisos (toast) usan `aria-live="polite"`.
- Pestañas y filtros en la dirección de la página (`?ver=`), y `aria-current` en el menú.
- No hay `div` con click, no se bloquea el zoom ni el pegado, y no hay `transition: all`.
- `autoFocus` hay uno solo, justificado: en Escanear, cuando se elige escribir con letras, el teclado del celu es lo que se pidió.
- Áreas de toque de 44 px o más y textos de 14 px o más (el mínimo de la paleta es 0,875 rem = 14 px). Ningún barrido marcó lo contrario.

## web-design-guidelines, por pantalla

Se revisaron todas las reglas de la guía. Lo que no aparece abajo cumple.

### Todas las pantallas

- `components/ui/Campo.tsx`: los campos sin `autoComplete` lo tienen ahora en "off" por defecto, para que el gestor de contraseñas no aparezca fuera del login. **Corregido.**
- `components/ui/BottomSheet.tsx`: la hoja de abajo no tenía `overscroll-behavior: contain`, y al llegar al final movía la pantalla de atrás. **Corregido.**
- `components/layout/AppShell.tsx`: no tenía "Saltar al contenido". **Corregido.**
- `app/globals.css`: faltaba `touch-action: manipulation`. **Corregido.**
- Placeholders: la guía pide que terminen en "…" ("Nombre o dirección…"). **Queda (menor):** es un detalle de texto.
- Mayúsculas al estilo inglés en títulos y botones: no se aplica, porque la app está en castellano.

### Escanear

- `components/features/escaneo/EntradaManual.tsx:72`: `autoFocus` solo cuando se elige escribir con letras. Es justificado. **Cumple.**
- El campo del código y el CUIT de Cliente nuevo no tienen `spellCheck={false}`. **Queda (menor):** el corrector casi no actúa sobre números.

### Configuración · Tu negocio

- `Secciones.tsx:118`: el teléfono no era `type="tel"` ni tenía `autoComplete="tel"`; el nombre ahora tiene `organization`. **Corregido.**

### Cargar factura y Cargar pago (archivo)

- `FileUpload.tsx:90`: el tamaño salía como "1.2 MB", con punto. Ahora sale "1,2 MB", con `Intl.NumberFormat` es-AR. **Corregido.**

### Tubos y Clientes

- Las listas no se virtualizan. **Queda (menor):** con la cantidad real de tubos andan bien.

### Login

- Usuario con `autoComplete="username"`, `spellCheck={false}` y `autoCapitalize="none"`; contraseña con `current-password`. **Cumple.**

### Acciones que borran

- Todas piden confirmación: borrar pago, desactivar cliente o usuario, dar de baja, quitar del recorrido y borrar tanda. **Cumple.**

## Contraste de la paleta (después de los ajustes)

| Texto o ícono | Fondo | Contraste | Mínimo |
|---|---|---|---|
| Tinta | Papel (crema) | 14,55 | 4,5 ✓ |
| Texto secundario (tinta media) | Papel | 9,48 | 4,5 ✓ |
| Texto suave | Papel / tarjeta / hover / divisor | 5,94 / 6,82 / 5,69 / 5,23 | 4,5 ✓ |
| Texto ámbar | Badge ámbar | 9,39 | 4,5 ✓ |
| Texto rojo | Badge rojo | 7,38 | 4,5 ✓ |
| Texto verde | Badge verde | 8,16 | 4,5 ✓ |
| Texto azul | Badge azul | 8,78 | 4,5 ✓ |
| Texto violeta (retiro) | Badge violeta | 7,22 | 4,5 ✓ |
| Ícono ámbar / rojo / verde / azul | Su badge | 3,24 / 5,41 / 5,34 / 5,86 | 3 ✓ |
| Blanco | Naranja (botón principal) | 5,35 | 4,5 ✓ |
| Blanco | Naranja al pasar el mouse | 6,49 | 4,5 ✓ |
| Blanco | Azul marino | 11,17 | 4,5 ✓ |
| Gris claro | Azul marino | 7,37 | 4,5 ✓ |
| Foco naranja claro | Azul marino | 3,12 | 3 ✓ |
| Link azul | Papel / tarjeta | 4,52 / 5,19 | 4,5 ✓ |
| Link naranja | Papel / tarjeta | 4,58 / 5,26 | 4,5 ✓ |
| Borde de los campos (tinta) | Tarjeta | 16,7 | 3 ✓ |
| Borde de las tarjetas | Tarjeta | 1,49 | — (decorativo: la tarjeta no es un control) |

## NECESITO DE VOS

- **Colores:** el naranja y el ámbar cambiaron apenas para llegar al contraste mínimo (#C2410C → #BE400C y #B07A00 → #A87300). A la vista es casi igual. Si preferís los originales, el contraste queda por debajo de WCAG AA.
