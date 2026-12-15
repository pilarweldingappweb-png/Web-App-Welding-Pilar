# Prompt para Claude Code · Sistema de tubos y cobranzas (Opción 1)

> **Cómo usar este prompt.** Pegalo completo en Claude Code (Cursor). Pedile que primero lea todo, te devuelva un plan por fases y la lista de dudas, y que recién después arranque por la **Fase 0**. Al terminar cada fase tiene que correr los tests y decirte qué pruebas del *Plan de pruebas* ya se pueden tildar.
> Lo que está entre `[COMPLETAR: …]` lo completás vos antes de pegarlo, o se lo pasás cuando lo pida.

---

## 0. Rol y reglas de trabajo

Actuá como desarrollador fullstack senior y diseñador UX/UI. Vas a construir una **app web responsive (PWA)** para un proveedor de gases que alquila tubos. Prioridad absoluta: **que un hombre grande, poco acostumbrado a la tecnología, la use sin ayuda, parado al sol y con una mano**.

Reglas:

1. **No inventes alcance.** Si algo no está en este documento, preguntá. Si una regla de negocio está marcada `[CONFIRMAR]`, implementala como se indica pero dejala configurable y anotala en `docs/decisiones.md`.
2. **Mobile-first siempre.** Cada pantalla se diseña primero a 390 × 844 y se prueba también a 320 px y a 1440 px.
3. **La lógica sensible vive en la base de datos** (funciones de Postgres + RLS), no solo en el front. La UI nunca es la única barrera de seguridad.
4. **Textos en castellano rioplatense con voseo** ("Escaneá", "Tocá", "Tenés"). Términos fijos: *tubo, galpón, recorrido, remito, cuenta corriente, mes de alquiler, acarreo, prueba hidráulica, recarga*. Prohibido: "flota", textos en inglés, jerga técnica en errores.
5. **Commits chicos por funcionalidad**, con mensaje en castellano. Tests en verde antes de pasar de fase.
6. TypeScript estricto, sin `any`. Validación con zod en cada entrada.
7. No uses servicios pagos. Todo tiene que funcionar en **Supabase plan gratis + Vercel**.

---

## 1. Contexto del negocio

- **Cliente:** **Welding Pilar**, proveedor de gases industriales. Gases: **argón, Mix20, CO₂, nitrógeno, oxígeno y acetileno**. Entrega tubos a talleres, metalúrgicas y otros comercios.
- **Cómo cobra hoy:**
  - **Acarreo:** $6.440 por tubo entregado.
  - **Alquiler:** $22.680 por tubo por mes, el mismo precio para todos los gases.
  - **La mayoría de los clientes NO paga alquiler.** Solo algunos sí; el resto paga únicamente acarreo (y el gas, que factura aparte). El alquiler es una opción por cliente, apagada por defecto.
- **Quién usa la app:**
  - **Dueño** (rol `duenio`): reparte con su camión, factura con el *Facturador Móvil* de ARCA y lleva las cobranzas. Usa el celular el 90 % del tiempo y a veces la compu.
  - **Empleado** (rol `empleado`): solo registra entregas, retiros y remitos, y carga los pagos que recibe. **No ve historiales, saldos, facturas ni el cobro del mes.**
- **Problemas que resuelve:**
  1. Saber dónde está cada tubo, desde cuándo y con quién.
  2. Calcular solo el acarreo y el alquiler (cada 30 días cumplidos de un tubo en un cliente que paga alquiler).
  3. Controlar la prueba hidráulica (vence cada 5 años).
  4. **Ordenar facturas y pagos.** Hoy manda todo por WhatsApp y se le pierden mensajes, así que no sabe qué facturas están pagas e impagas.
- **Los tubos ya tienen etiqueta con código de barras** (Code 128). Es una etiqueta blanca chica (~5 × 2,5 cm) pegada en la parte curva del tubo, con tres líneas: gas y variante ("NITROGENO PRO"), "WELDING PILAR" y el código con el texto debajo (`P1130291WP`).
- El patrón observado es **`P` + número grabado + `WP`**: el `1130291` está **grabado en una chapita del metal**, así que se puede escribir a mano si la etiqueta está rota o sucia.
  - Entrada manual: si escribe solo números, buscá por `numero_grabado` y también por `codigo = 'P' || numero || 'WP'`.
  - Al dar de alta escaneando, completá `numero_grabado` solo a partir del código si cumple el patrón, y dejalo editable.
  - No asumas que todos los tubos lo cumplen: buscá siempre por `codigo` y por `numero_grabado`.
- Los tubos tienen marcas a mano ("WP", "PHA") y pintura gastada: la app no depende de nada de eso.
- **El color del tubo NO indica el gas** (hay tubos verdes de nitrógeno). El gas siempre se muestra escrito.

---

## 2. Alcance

### Incluye
- Acceso con mail y contraseña la primera vez y después **clave de 4 números** por dispositivo.
- Escaneo de etiquetas con la cámara (con linterna) y entrada manual del número grabado.
- Alta de tubos en **modo censo** (escanear y completar, en serie).
- Movimientos: entregar, retirar vacío, enviar y recibir de recarga, enviar y recibir de prueba hidráulica, cargar al camión, dar de baja.
- Visitas con varios tubos, **firma en pantalla** y **remito en PDF** con número correlativo.
- **WhatsApp manual:** se abre el chat del cliente con el mensaje armado y el link al remito, o con un recordatorio de pago. Él solo toca Enviar.
- Ubicación GPS en cada entrega y **sugerencia del cliente por cercanía**.
- Hoja de vida del tubo.
- Clientes marcados como "paga alquiler" o no, y **alquiler calculado solo** por cada 30 días cumplidos.
- **Acarreo** contado solo por cada tubo entregado.
- **Cobro del mes** (acarreos + alquiler por cliente), exportable a Excel.
- **Cuenta corriente por cliente:** facturas (PDF o foto subida desde el Facturador Móvil), pagos (efectivo, transferencia, cheque, parciales) con foto del comprobante, aplicación automática a la factura más vieja y saldo.
- Pantalla de **deudores** y aviso de deuda vencida.
- **Pagos cargados por el empleado quedan "a confirmar"** hasta que los confirma el dueño.
- Avisos: prueba por vencer o vencida, tubos parados, tubos sin movimiento, tandas incompletas, faltantes del camión, deuda vencida, pagos a confirmar.
- Recorrido del día (paradas ordenables, se abre en Google Maps) y mapa de clientes.
- Tandas a recarga y a prueba hidráulica, con control de faltantes y foto del certificado.
- **Tu camión:** qué lleva arriba y cierre del día con control de faltantes.
- Versión compu (≥ 1024 px) con encabezado y vistas de dos columnas.
- Usuario de empleado con permisos limitados.
- PWA instalable (ícono en pantalla de inicio).

### NO incluye (no lo construyas)
- Trabajo sin conexión con sincronización posterior. Sí hay que manejar bien los errores de red (ver §11).
- Emisión de facturas por ARCA. Él sigue con el Facturador Móvil y **sube** el PDF o una foto.
- WhatsApp automático (API de Meta) y QR para clientes.
- Lectura automática de certificados con IA.
- Conciliación bancaria automática.
- Publicación en Play Store o App Store.

---

## 3. Stack

| Capa | Elección | Nota |
| --- | --- | --- |
| Framework | **Next.js, última versión estable (App Router) + TypeScript** | Server Components donde sume; las pantallas interactivas son Client Components |
| Estilos | **Tailwind CSS v4** con tokens en `@theme` | Nada de colores sueltos en las clases: solo tokens |
| Base de datos y auth | **Supabase** (Postgres, Auth, Storage, RLS) | Plan gratis. Migraciones SQL versionadas en `supabase/migrations` |
| Cliente de datos | `@supabase/ssr` + `@supabase/supabase-js` | Tipos generados con `supabase gen types` |
| Formularios | `react-hook-form` + `zod` | |
| Escaneo | `barcode-detector` (ponyfill con zxing-wasm) | Usa el `BarcodeDetector` nativo si existe y si no el wasm (necesario en iPhone). Formatos: `code_128`, `code_39`, `ean_13`, `qr_code` |
| Firma | `signature_pad` | |
| PDF | `pdf-lib` en una Route Handler del servidor | El remito se genera del lado servidor y se guarda en Storage |
| Imágenes | `browser-image-compression` | Fotos a máx. 1600 px, JPEG 0,72 |
| Mapa | `leaflet` + `react-leaflet` + tiles de OpenStreetMap | Sin claves pagas |
| Excel | `exceljs` | |
| Fechas | `date-fns` + `date-fns-tz`, locale `es` | Zona fija `America/Argentina/Buenos_Aires` |
| Teléfonos | `libphonenumber-js` | Normalizar a E.164 de Argentina (`549…`) |
| PWA | `@serwist/next` | Solo cachea el *shell*, nunca datos |
| Tests | **Vitest** (unidad), **Playwright** (e2e a 390×844 y 1440×900), tests de RLS con dos usuarios reales de Supabase local | |
| Deploy | **Vercel** | Variables en el panel, nunca en el repo |

---

## 4. Estructura del proyecto

```
app/
  (auth)/login/            → mail y contraseña
  (auth)/clave/            → crear o ingresar la clave de 4 números
  (app)/                   → layout con guardas de sesión, clave y rol
    page.tsx               → Inicio (Hoy)
    escanear/
    tubos/                 → lista (compu) y modo censo
    tubos/nuevo/
    tubos/[id]/            → hoja de vida
    tubos/[id]/accion/     → ¿Qué hacés con este tubo?
    visita/cliente/        → ¿Dónde lo dejás? (GPS + buscador)
    visita/[id]/           → visita en curso: tubos, firma, terminar
    remitos/[id]/          → Listo: remito, PDF, WhatsApp
    camion/
    clientes/
    clientes/nuevo/
    clientes/[id]/         → pestañas: Tubos · Cuenta corriente
    clientes/[id]/factura/nueva/
    clientes/[id]/pago/nuevo/
    cobros/                → pestañas: Alquiler del mes · Te deben · Pagos a confirmar
    avisos/
    recorrido/             → paradas del día + mapa
    mapa/                  → mapa de clientes (compu)
    tandas/ y tandas/[id]/
    configuracion/         → negocio, precios, alquiler, usuarios
  r/[token]/route.ts       → link público del remito (solo ese PDF)
  api/salud/route.ts       → keep-alive diario
components/ui/             → sistema de diseño (§5)
components/features/       → piezas por dominio
lib/                       → supabase, fechas, dinero, teléfono, escaneo, pin, whatsapp
supabase/migrations/       → SQL
supabase/seed.sql          → datos de prueba (§12)
tests/unit · tests/e2e · tests/rls
docs/decisiones.md · docs/manual-dueno.md
```

---

## 5. Sistema de diseño

Replicá la maqueta de diseño ya aprobada, con la marca de Welding Pilar integrada (§5.0). Dirección: **utilitaria cálida**. Fondo crema, superficies oscuras en el azul marino de la marca, tinta casi negra para el texto y un solo naranja para la acción principal. Tipografía hiperlegible. Nada de gradientes, sombras difusas por todos lados, emojis ni íconos de relleno.

### 5.0 Marca del cliente (Welding Pilar)

Archivos en `public/marca/` (te los paso aparte):

| Archivo | Uso |
| --- | --- |
| `logo-welding-pilar-fondo-oscuro.png` | Logo original: "WELDING" y la bajada son **blancos**, así que **solo va sobre fondo oscuro** (azul marino o tinta): `TopNav` de compu y franja superior del login |
| `logo-welding-pilar-fondo-claro.png` | Misma pieza con el blanco pasado a tinta: remito PDF y cualquier fondo claro |
| `isotipo-welding-pilar.png` | El cuadrado azul con la chispa: encabezado del celu (al lado de "Welding Pilar" en texto, 32 px de alto), favicon |
| `icon-192.png`, `icon-512.png` | Ícono de la PWA (isotipo sobre azul marino, ya con margen para *maskable*) |

Reglas:
- Nunca poner el logo original sobre crema o blanco: desaparece la mitad.
- El logo no se deforma ni se recolorea; mínimo 120 px de ancho para el logo completo. Si se ve pixelado en pantallas grandes, pedí una versión en alta o vectorial `[COMPLETAR]`.
- Los colores de marca salen del logo: azul `#0A6FB8`, azul marino `#0F3D66` (derivado, para superficies) y la chispa `#F8B030`.
- **Por qué el botón principal sigue naranja:** el naranja es el complementario del azul marino, se ve al sol y conversa con la chispa del logo. Un botón azul se confundiría con el azul "En recarga" y con los links.

### 5.1 Tokens de color (`@theme`)

| Token | Hex | Uso |
| --- | --- | --- |
| `--color-papel` | `#F2EDE3` | Fondo de la app |
| `--color-tarjeta` | `#FFFDF8` | Tarjetas, menú inferior, inputs |
| `--color-tinta` | `#1B1D1A` | Texto principal, botón `dark`, toasts |
| `--color-marca-oscuro` | `#0F3D66` | **Superficies oscuras:** `TopNav`, `CardDark`, `StatTile` principal, tarjeta del tubo, franja del login, "Llenos arriba" |
| `--color-marca` | `#0A6FB8` | Detalles de marca: subrayado del ítem activo del menú, ícono del encabezado. No para texto chico sobre crema |
| `--color-chispa` | `#F8B030` | Solo acentos chicos: línea de escaneo, punto de "nuevo". Nunca texto sobre crema (no contrasta) |
| `--color-tinta-suave` | `#5B5A52` | Texto secundario (contraste 6,5:1 sobre papel) |
| `--color-tinta-media` | `#3D3C36` | Bajadas de título |
| `--color-borde` | `#D9D1C1` | Bordes de tarjeta (1,5 px) |
| `--color-divisor` | `#E6DFD0` | Separadores dentro de listas |
| `--color-hover` | `#EFE8DA` | Hover de filas y botones claros |
| `--color-accion` | `#C2410C` | Botón principal, foco, links de acción |
| `--color-accion-hover` | `#A8380A` | |
| `--color-accion-sombra` | `#8A2E08` | Sombra sólida de 4 px bajo el botón principal |
| `--color-accion-oscuro` | `#E8590C` | Naranja sobre fondo oscuro |
| `--color-ok` / `-bg` / `-texto` | `#2E6B45` / `#E3EEE6` / `#1E4D31` | Sin cargo, al día, listo |
| `--color-alerta` / `-bg` / `-texto` | `#B07A00` / `#F6E3B4` / `#4A3300` | Prueba por vencer, atención |
| `--color-peligro` / `-bg` / `-texto` | `#B42318` / `#FBE4E1` / `#8F1C12` | Cobrando, vencido, deuda, faltante |
| `--color-info` / `-bg` / `-texto` | `#2C5A80` / `#DDE8F1` / `#1F3F5C` | En recarga, facturada |
| `--color-retiro` / `-bg` | `#4B3F7A` / `#E7E2F0` | Acción de retirar vacío |
| `--color-mapa` | `#E4DED0` | Fondo del mapa y de los placeholders |

**Los estados nunca se comunican solo con color.** Siempre van ícono + palabra; en el mapa, además, la forma: círculo = sin alquiler, cuadrado = paga alquiler, rombo = prueba por vencer.

### 5.2 Tipografía

- **Atkinson Hyperlegible Next** (400–800), diseñada para baja visión, para toda la interfaz. Cargala con `next/font/google`, o con `@fontsource-variable/atkinson-hyperlegible-next` si no está disponible.
- **Atkinson Hyperlegible Mono** (500–800) **solo para códigos de tubo y números de remito**, con `font-variant-numeric: slashed-zero`.
- Títulos y cifras: peso 800, `letter-spacing: -0.015em`, `font-variant-numeric: tabular-nums`.

| Estilo | Tamaño / interlineado | Uso |
| --- | --- | --- |
| `display` | 28 px / 1.1, 800 | Saludo, título de pantalla en celu ("Buen día, Rubén.", con el nombre de `profiles`). Nunca se parte una palabra |
| `display-cliente` | 26 px / 1.15 | Nombre del cliente en su ficha |
| `h1-compu` | 36 px / 1.1 | Títulos en la compu |
| `h2` | 19 px / 1.2 | Títulos de sección |
| `monto-hero` | 40 px | El saldo o el total de la pantalla (cuenta corriente) |
| `monto` | 22 px | Montos a la derecha de una fila |
| `cifra` | 24 px | Contadores (StatStrip) |
| `cuerpo-l` | 18 px / 1.35 | Texto de filas importantes |
| `cuerpo` | 16–17 px / 1.4 | Texto común |
| `secundario` | 15 px / 1.35 | Bajadas, detalles |
| `mínimo` | **14 px** | Etiquetas de menú y leyendas. Nunca menos |

### 5.3 Botones (un único sistema)

| Tamaño | Alto | Texto | Radio | Uso |
| --- | --- | --- | --- | --- |
| `L` | 60 px | 19 px / 700 | 16 px | Acción principal de la pantalla, ancho completo |
| `M` | 52 px | 17 px / 700 | 14 px | Acciones en tarjetas y en la compu |
| `S` | 44 px | 16 px / 700 | 12 px | Acciones dentro de listas |

Variantes:
- `primary`: naranja con sombra sólida `0 4px 0 accion-sombra`; en `:active` baja 2 px y la sombra queda en 2 px.
- `dark`: tinta.
- `outline`: borde de 2 px en `currentColor`.
- `light`: tarjeta, para fondos oscuros o verdes.

Además:
- `LinkText`: subrayado de 2 px, 17 px, 700, alto mínimo 48 px.
- `BackLink`: chevron + "Volver", 17 px, alto 48 px.
- **Una sola acción `primary` por pantalla.**
- Foco visible en todos los elementos: `outline: 3px solid accion; outline-offset: 3px`.
- Área táctil mínima de 44 × 44 px.

### 5.4 Componentes base (`components/ui`)

- `Button`, `LinkText`, `BackLink`.
- `Card` (radio 20, borde 1,5 px) y `CardDark` (fondo `marca-oscuro`, texto blanco).
- `StatTile`: cifra + etiqueta; variante oscura para la principal.
- `StatusBadge`: pill con ícono + texto, en las variantes ok, alerta, peligro, info y neutro.
- `AlertRow`: fila de aviso con ícono, título y bajada; ok, alerta, peligro u oscura.
- `ListRow`: ícono en cuadrado de 44 px, título, bajada y chevron.
- `BottomNav`: 88 px fijo con Hoy, Mapa, **Escanear** (botón central circular de 68 px que sobresale 30 px, naranja), Clientes y Avisos con contador.
- `TopNav` (compu): barra `marca-oscuro` con el logo original, links (Hoy, Tubos, Clientes, Mapa, Cobros) y buscador de tubos con botón "Buscar". Se acomoda en varias líneas si no entra.
- `TubeCode`: texto mono.
- `Money`: `$43.000`, `Intl.NumberFormat('es-AR')`, sin decimales salvo que existan.
- `DateText`: `10/12/2026` o relativo ("Hoy 09:42", "hace 3 días").
- `DaysBar`: barra de 10 px que muestra el avance hacia el próximo mes de alquiler (0 a 30 días), verde hasta el día 20, ámbar del 21 al 30, con la leyenda "Día 47 · 1 mes cumplido · el próximo se cumple el 20/12".
- `Timeline`: historial vertical, el más nuevo arriba.
- `PhStamp`: sello circular punteado "P.H. 03·28" y barra de plazo consumido.
- `RondaSteps`: 4 pasos (Galpón → En cliente → Vuelve vacío → Recarga) con el actual resaltado.
- `SegmentedTabs`, `SearchInput` (56 px, ícono a la izquierda), `NumberKeypad` (teclas de 72 px), `SignaturePad`, `FileUpload` (cámara o PDF, con vista previa), `BottomSheet`, `ConfirmDialog`, `Toast` (abajo, tinta, ícono de check verde, 2,6 s, `role="status"`), `EmptyState`, `Skeleton`, `MapView`.

### 5.5 Layout

- **Celu (< 1024 px):** contenedor de 390 px de diseño con el fondo papel. **Todas las pantallas tienen la misma estructura**: el contenido se desplaza dentro de un área con scroll y el `BottomNav` queda fijo (en pantallas de flujo, como escanear, firmar o confirmar, no hay menú y aparece `BackLink`). Padding lateral de 20 px y separación de 12 a 18 px entre bloques. Respetá `env(safe-area-inset-*)`.
- **Compu (≥ 1024 px):** `TopNav` y contenido con `max-width: 1280px` y padding de 32 px. Vistas en dos columnas con `flex-wrap`: principal `flex: 999 1 560px` y costado `flex: 1 1 300px`, que pasa abajo si no entra. Las tablas van en un contenedor con `overflow-x: auto`.
- **Nunca** texto cortado, superpuesto o saliéndose de su caja. Cada pantalla se prueba a 320, 390, 1024 y 1440 px (ver §12).

### 5.6 Motion

Sutil y con propósito, siempre respetando `prefers-reduced-motion`:
- Check que se dibuja en confirmaciones (0,5 s).
- Línea de escaneo que barre el marco.
- Pulso del pin de ubicación.
- Hundimiento de botones al tocar.
- Toasts que entran desde abajo.
- Nada de animaciones decorativas.

### 5.7 Letra grande

Botón "Aa" en el encabezado del Inicio. Activa una escala de 1,15 en toda la app, se guarda por dispositivo y todas las pantallas tienen que seguir siendo usables con la escala activa.

### 5.8 Íconos

De trazo, 2–2,4 px, estilo Lucide (`lucide-react`), en tamaños de 20 a 28 px. **Sin emojis en la interfaz.**

### 5.9 "Taller claro" (rediseño visual, dic-2026)

Cambia cómo se ve, no qué hace. Referencias en `docs/diseno/taller-claro/` (00 a 08).

- **Colores por rol:** naranja = la acción de la pantalla (**una sola**, marcada con `data-variant="primary"`); azul marino = **un solo bloque** destacado por pantalla (lo que firma el cliente, la franja de entrar, el avatar); el resto en papel, tarjeta y tinta. Nada de franjas azules arriba de cada pantalla.
- **Estados:** franja izquierda de 4 px + ícono + palabra (`StatusRow`, `StatusText`). Nunca solo color.
- **Superficies planas:** tarjetas con borde `divisor` de 1 px y radio 18; la única sombra es la sólida del botón naranja.
- **Botones:** L 64 px (acción de la pantalla), M 52, S 48; secundario con borde de 2 px en tinta; opciones elegidas en tinta. Links de texto en tinta, subrayados.
- **Encabezado:** «Volver» (48 px) arriba a la izquierda y el Menú (ícono de 48 px) a la derecha; debajo el título de 28 px. En la compu, barra clara con el ítem activo subrayado en naranja.
- **Componentes nuevos:** `StatusRow` + `RowGroup`, `StatusText`, `StatStrip` (4–5 números tocables), `SummaryTabs` (tarjetas resumen como pestañas; la activa con borde naranja), `ActionBar` (acción fija abajo, con «Falta: …»), `ProgressSteps`, `StepChecklist`, `ClientAvatar` (iniciales sobre azul marino), `ScreenHeader`, `Money` con tamaños `hero` y `fila`.
- **Patrones:** A Inicio (marca, saludo, Escanear, «Para hoy» en `StatusRow`, `StatStrip`); B listas; C fichas (avatar, resumen, tres accesos, pestañas); D flujos de calle (bloque azul de lo que se firma, pasos, `ActionBar`); E formularios en pasos (`ProgressSteps`, revisar con «Cambiar», `ActionBar`); F entrar y clave (franja azul con el logo, resto en papel, teclas de 72 px sobre tarjeta, puntos de 20 px).

---

## 6. Modelo de datos (Postgres)

Escribilo como migraciones. Todas las tablas llevan `id uuid default gen_random_uuid()`, `created_at timestamptz default now()` y `created_by uuid references auth.users` donde aplique. Montos en `numeric(12,2)`. Fechas de negocio como `date` en hora de Argentina.

```sql
-- Enums
create type rol_usuario as enum ('duenio','empleado');
create type estado_tubo as enum ('galpon_lleno','galpon_vacio','cliente','camion','recarga','prueba','baja');
create type tipo_movimiento as enum ('alta','entrega','retiro','carga_camion','descarga_camion',
  'envio_recarga','vuelta_recarga','envio_prueba','vuelta_prueba','baja','ajuste');
create type medio_pago as enum ('efectivo','transferencia','cheque','otro');
create type estado_pago as enum ('confirmado','a_confirmar','rechazado','anulado');
create type tipo_tanda as enum ('recarga','prueba');

-- Configuración (una sola fila)
negocio_config (id int primary key default 1 check (id=1), nombre text, logo_path text,
  telefono text, periodo_alquiler_dias int default 30, periodos_sin_cargo int default 0,
  aviso_ph_dias int default 60,
  umbral_parado_dias int default 60, umbral_sin_movimiento_dias int default 120,
  bloquear_entrega_ph_vencida bool default true)

profiles (id uuid pk references auth.users, nombre text, rol rol_usuario, activo bool default true)

tipos_gas (id, nombre text unique, activo bool)
tarifas (id, concepto text check (concepto in ('alquiler_mes','acarreo')), gas_id null → tipos_gas,
  capacidad text null, precio numeric(12,2), vigente_desde date)
  -- precio vigente un día = la fila con vigente_desde <= día más reciente para ese concepto;
  --   si existe una fila para ese gas (y capacidad) gana sobre la general (gas_id null).
  -- Hoy hay solo dos filas generales: alquiler_mes $22.680 y acarreo $6.440. El modelo admite
  --   precio por gas o tamaño por si cambia, pero la UI solo muestra el precio general hasta que haga falta.

clientes (id, nombre text, razon_social text, cuit text, direccion text, telefono_e164 text,
  contacto text, lat double precision, lng double precision,
  paga_alquiler bool default false, alquiler_mes_propio numeric(12,2) null,
  notas text, activo bool default true)
clientes_alquiler_hist (cliente_id, paga_alquiler bool, alquiler_mes_propio numeric(12,2) null, desde date)
  -- una fila por cada cambio de esas dos columnas (trigger). Así un mes ya pasado se recalcula igual
  --   aunque después se cambie la condición del cliente

tubos (id, codigo text unique, numero_grabado text, gas_id, capacidad text, material text,
  anio_fabricacion int, ph_ultima date, ph_vence date generated always as (ph_ultima + interval '5 years') stored,
  estado estado_tubo, cliente_id null, desde timestamptz, certificado_path text, motivo_baja text)
  -- índices: codigo, numero_grabado, estado, cliente_id, ph_vence

visitas (id, cliente_id, usuario_id, abierta bool default true, lat, lng, precision_m,
  firma_path text, firmante text, cerrada_en timestamptz)

movimientos (id, tubo_id, tipo tipo_movimiento, cliente_id null, visita_id null, tanda_id null,
  usuario_id, ocurrido_en timestamptz default now(), lat, lng, precision_m, notas,
  idempotency_key uuid unique)            -- solo inserción: nunca update ni delete

estadias (id, tubo_id, cliente_id, desde date, hasta date null, periodos_sin_cargo int,
  mov_entrega_id, mov_retiro_id)          -- se abre en la entrega y se cierra en el retiro;
                                          -- periodos_sin_cargo se copia de la configuración al abrir

remitos (id, numero bigint unique default nextval('remito_seq'), visita_id unique, cliente_id,
  fecha timestamptz, pdf_path text, token text unique)   -- token: 32 caracteres aleatorios
remito_items (remito_id, tubo_id, accion text check (accion in ('entregado','retirado')))

tandas (id, tipo tipo_tanda, destino text, salida date, vuelta_estimada date, cerrada bool default false)
tanda_items (tanda_id, tubo_id, volvio_en timestamptz null)

jornadas_camion (id, usuario_id, fecha date, cerrada bool default false, faltantes jsonb)

pedidos (id, cliente_id, tipo text check (tipo in ('retiro','entrega')), cantidad int,
  nota text, fecha date, hecho bool default false)
paradas (id, fecha date, orden int, cliente_id null, destino text null, pedido_id null, hecha bool)

facturas (id, cliente_id, numero text, fecha date, vencimiento date null, importe numeric(12,2),
  periodo text null, archivo_path text, notas text, unique (cliente_id, numero))
pagos (id, cliente_id, fecha date, importe numeric(12,2), medio medio_pago, cheque_fecha_cobro date null,
  comprobante_path text null, estado estado_pago, factura_elegida_id null,
  confirmado_por uuid null, confirmado_en timestamptz null, motivo text null)
pago_aplicaciones (pago_id, factura_id, importe numeric(12,2))

auditoria (id, tabla text, registro_id uuid, accion text, antes jsonb, despues jsonb, usuario_id, motivo text)
```

### Vistas

- `v_factura_estado`: importe, aplicado, saldo y estado (`impaga`, `parcial`, `pagada`), más `vencida` (vencimiento < hoy y saldo > 0) y días de atraso.
- `v_cliente_saldo`: facturas − pagos confirmados, saldo a favor y factura vencida más vieja.
- `v_avisos`: tipo, severidad, título, detalle, tubo_id, cliente_id y fecha. Filtrada por rol: deuda y pagos a confirmar **solo para el dueño**.
- `v_tubo_publico`: lo que puede ver el empleado (código, gas, capacidad, estado y nombre del cliente actual).
- `v_cliente_publico`: nombre, dirección, teléfono y tubos actuales, **sin montos**.

### Funciones (`security definer`, validan rol con `auth.uid()`)

- `registrar_movimiento(p_tubo uuid, p_tipo tipo_movimiento, p_cliente uuid, p_visita uuid, p_lat, p_lng, p_precision, p_idempotency uuid, p_confirmado bool default false)`
  - `select … for update` del tubo.
  - Valida la transición (§8.1). Si la transición necesita confirmación y `p_confirmado` es false, devuelve el error `requiere_confirmacion` con el motivo.
  - Actualiza `tubos.estado`, `cliente_id` y `desde`.
  - Abre o cierra la `estadia`.
  - Inserta el movimiento.
  - Si es la primera entrega y el cliente no tiene ubicación, guarda `lat` y `lng` del cliente.
  - Es idempotente por `p_idempotency`.
- `abrir_visita(p_cliente, p_lat, p_lng, p_precision)` y `cerrar_visita(p_visita, p_firma_path, p_firmante)`: crea el remito con número de secuencia y token, y devuelve el id.
- `registrar_pago(…)`: si quien llama es empleado, el estado es `a_confirmar`; si es el dueño, `confirmado` + `aplicar_pago`.
- `aplicar_pago(p_pago)`: si hay `factura_elegida_id`, primero esa; después **FIFO** por fecha de factura sobre las facturas con saldo. El sobrante queda como saldo a favor.
- `confirmar_pago`, `rechazar_pago(p_motivo)` y `anular_pago(p_motivo)` (solo dueño; revierte aplicaciones y reaplica).
- `cargos_alquiler(p_anio int, p_mes int)`: por estadía de un cliente que pagaba alquiler en cada fecha, los meses de alquiler que **se cumplen** dentro del mes consultado (§8.2), con la fecha en que se cumplió cada uno, el precio vigente esa fecha y el importe.
- `cargos_acarreo(p_anio int, p_mes int)`: un cargo por cada movimiento `entrega` del mes, al precio vigente el día de la entrega.
- `cobro_mes(p_anio int, p_mes int)`: suma acarreos + alquiler, agrupado por cliente y con detalle por tubo.
- Triggers de `auditoria` en facturas, pagos, tubos y clientes.

---

## 7. Seguridad

- **RLS activado en todas las tablas.**
- Helpers: `es_duenio()` y `es_empleado_activo()`, leyendo `profiles` (usuario activo).
- **Dueño:** todo.
- **Empleado:**
  - `select` en `v_tubo_publico`, `v_cliente_publico` y `tipos_gas`, más sus propias visitas y remitos del día.
  - Escritura **solo a través de las funciones**: `registrar_movimiento` (tipos entrega, retiro, carga y descarga de camión), visitas y `registrar_pago`.
  - **Sin acceso** a facturas, pagos ajenos, aplicaciones, saldos, estadías, cobros, auditoría, configuración ni historial completo de movimientos.
- `movimientos` y `auditoria`: sin `update` ni `delete` para nadie desde el cliente.
- **Storage (buckets privados):** `firmas`, `remitos`, `facturas`, `comprobantes`, `certificados`; `logos` es público. Políticas: facturas y comprobantes solo el dueño (el empleado puede *subir* comprobantes, pero no listarlos). Archivos ≤ 10 MB, solo `application/pdf`, `image/jpeg`, `image/png` y `image/webp`.
- **Link público del remito `/r/[token]`:** Route Handler que valida el token con la service role **del lado servidor**, devuelve solo ese PDF con `Content-Disposition: inline` y no expone nada más. La service role key nunca va al cliente.
- Middleware de Next: sin sesión → `/login`; sesión sin clave desbloqueada → `/clave`; empleado en una ruta del dueño → `/`.

---

## 8. Reglas de negocio

### 8.1 Estados del tubo y transiciones

| Desde → acción | Resultado | Validaciones |
| --- | --- | --- |
| `galpon_lleno` / `camion` → **entrega** | `cliente` | Prueba vencida → bloquea si `bloquear_entrega_ph_vencida` |
| `galpon_vacio` → entrega | `cliente` | Pide confirmación: "Figura vacío, ¿lo entregás igual?" |
| `cliente` (otro cliente) → entrega | `cliente` | Pide confirmación: "Figura en [cliente], ¿lo movés?" (cierra una estadía y abre otra) |
| `cliente` → **retiro** | `galpon_vacio` (o `camion` si hay jornada abierta) | Cierra la estadía |
| `galpon_lleno` → carga_camion | `camion` | Requiere jornada abierta (la abre si no hay) |
| `camion` → descarga_camion | `galpon_lleno` o `galpon_vacio` | Según si estaba lleno |
| `galpon_vacio` → envio_recarga | `recarga` | Se agrega a una tanda abierta o crea una |
| `recarga` → vuelta_recarga | `galpon_lleno` | Marca `tanda_items.volvio_en` |
| cualquiera menos `cliente` → envio_prueba | `prueba` | |
| `prueba` → vuelta_prueba | `galpon_vacio` | Exige fecha nueva de prueba y permite foto del certificado |
| cualquiera → baja | `baja` | Solo dueño, con motivo |

### 8.2 Alquiler y acarreo

Reglas confirmadas por el cliente: *"Los alquileres los cobro a los 30 días vencidos. No cobro por menos días. El acarreo se cobra siempre cuando se entrega, una sola vez."*

**Acarreo**
- $6.440 (tarifa vigente) por **cada tubo entregado**, a **todos** los clientes, paguen alquiler o no.
- Se cobra **una sola vez por entrega** y cuenta en el mes calendario de la entrega. El retiro no suma nada. Un recambio es una entrega nueva, así que suma acarreo.

**Alquiler**
- **Solo** para clientes que pagan alquiler. Se mira la condición del cliente **vigente el día en que se cumple cada mes** (según `clientes_alquiler_hist`): si Rubén le activa el alquiler hoy, cobran los meses que se cumplan desde hoy; si se lo saca, dejan de cobrar. La mayoría no paga: en esos clientes no se calcula ni se muestra alquiler, pero los tubos igual cuentan días para los avisos de tubo parado.
- Se calcula **por tubo y por estadía** (entrega → retiro en un cliente).
- **Días** = fecha de retiro (o hoy, si sigue) − fecha de entrega.
- **Se cobra por mes vencido:** cada 30 días cumplidos (`periodo_alquiler_dias`) se cobra un mes entero al precio mensual. El mes número k se cumple en la fecha `entrega + 30·k`, y cuenta si el tubo seguía en el cliente ese día (es decir, `entrega + 30·k <= retiro`).
- **No se cobra por menos días:** el período en curso que no llegó a 30 días no se cobra, ni siquiera cuando se retira el tubo. Por ejemplo, 45 días = 1 mes; 29 días = nada.
- Cada mes cumplido va al **cobro del mes calendario en que se cumplió**. Puede haber dos en el mismo mes calendario (caso C).
- Precio = `alquiler_mes_propio` del cliente vigente ese día si existe; si no, la tarifa `alquiler_mes` vigente el día en que se cumple el mes ($22.680).
- La fecha de negocio de un movimiento es `ocurrido_en` en hora de Argentina (una entrega a las 23:50 cuenta ese día). Si el día 30 coincide con el retiro, ese mes se cobra.
- **El primer mes se cobra al cumplir 30 días** (no hay días libres). Igual dejá `periodos_sin_cargo` (default 0) en la configuración por si algún día da meses sin cargo; se copia a la estadía al entregar.
- Recambio: el tubo nuevo arranca de cero, porque es otra estadía.

**Casos de prueba obligatorios** (Vitest), con alquiler $22.680, acarreo $6.440 y `periodos_sin_cargo = 0`:

| Caso | Tubo y cliente (¿paga alquiler?) | Entrega | Retiro | Meses que se cumplen | Noviembre | Diciembre |
| --- | --- | --- | --- | --- | --- | --- |
| A | Oxígeno, Taller Ruta 3 (sí) | 01/11 | 15/12 | 01/12 | $0 | $22.680 |
| B | Nitrógeno, Taller Ruta 3 (sí) | 20/11 | sigue | 20/12 | $0 | $22.680 |
| C | Argón, Cervecería Sur (sí) | 01/11 | sigue | 01/12 y 31/12 | $0 | $45.360 |
| D | Oxígeno, Taller Ruta 3 (sí) | 05/12 | 20/12 | ninguno (15 días) | — | $0 |
| E | Mix20, Taller Ruta 3 (sí) | 15/10 | sigue | 14/11, 14/12 | $22.680 | $22.680 |
| F | Oxígeno, GLO (no) | 10/12 | 10/12 | — | — | $0 |
| G | CO₂, GLO (no) | 01/09 | sigue | — (no paga; sale como tubo parado) | $0 | $0 |
| H | Oxígeno, Cervecería Sur (sí) | 20/10 | 04/12 | 19/11 (los 15 días restantes no se cobran) | $22.680 | $0 |

Con 2 tubos más entregados a GLO el 03/12:
- **Diciembre:** Taller Ruta 3 $74.480 ($68.040 de alquiler + 1 acarreo), Cervecería Sur $45.360, GLO $19.320 (3 acarreos), Herrería López $0. **Total $139.160.**
- **Noviembre:** Taller Ruta 3 $35.560 ($22.680 + 2 acarreos), Cervecería Sur $29.120 ($22.680 + 1 acarreo). **Total $64.680.**
- Con `periodos_sin_cargo = 1`, el alquiler de diciembre baja de $113.400 a $45.360 (solo el segundo mes de C y de E).

### 8.3 Cuenta corriente

- Él factura en el Facturador Móvil y **sube** la factura: número, fecha, vencimiento (opcional), importe, período (opcional) y el archivo (PDF o foto).
- Desde el **Cobro del mes**, cada cliente tiene "Cargar factura" con el importe precargado.
- Pagos: fecha, importe, medio, fecha de cobro si es cheque, comprobante (foto o PDF, opcional) y, opcionalmente, la factura a la que aplica.
- Aplicación automática FIFO (§6). Estados: impaga, parcial, pagada; vencida si pasó el vencimiento con saldo.
- Saldo del cliente = facturas − pagos confirmados. Si da negativo, se muestra como **saldo a favor**.
- Casos obligatorios (Vitest + e2e):
  - F1 $50.000 (vence 10/11) y F2 $30.000; pago de $60.000 → F1 pagada, F2 parcial (debe $20.000).
  - Pago de $20.000 → todo pagado.
  - Pago del empleado → queda `a_confirmar` y el saldo no cambia hasta que se confirma.

### 8.4 Avisos (calculados con `v_avisos`, sin cron)

| Aviso | Regla | Quién lo ve |
| --- | --- | --- |
| Prueba vencida | `ph_vence < hoy` y estado distinto de `baja` | Ambos (el empleado solo para no entregarlo) |
| Prueba por vencer | `ph_vence <= hoy + aviso_ph_dias` | Dueño |
| Tubo parado | Estadía abierta con más de `umbral_parado_dias` | Dueño |
| ¿Dónde está este tubo? | Sin movimientos en más de `umbral_sin_movimiento_dias` y estado distinto de `baja` | Dueño |
| Tanda incompleta | Tanda con ítems sin `volvio_en` y `vuelta_estimada < hoy`, o cerrada con faltantes | Dueño |
| Faltante del camión | `jornadas_camion.faltantes` no vacío | Dueño |
| Deuda vencida | Factura vencida con saldo | Dueño |
| Pagos a confirmar | `pagos.estado = 'a_confirmar'` | Dueño |

El contador del menú Avisos es el total visible para ese rol.

### 8.5 Ubicación y sugerencia de cliente

- `getCurrentPosition` con `enableHighAccuracy: true` y `timeout` de 8 s.
- Se guarda `lat`, `lng` y precisión en la visita y en los movimientos.
- Sugerencia: el cliente activo más cercano con ubicación dentro de **150 m** (haversine). Si hay más de uno, los dos más cercanos.
- Sin permiso o sin señal de GPS: **nunca bloquea**. Se guarda sin ubicación y se muestra un aviso discreto.

### 8.6 Clave de 4 números

- Después del primer login con mail y contraseña, se crea una clave de 4 dígitos con confirmación.
- Se guarda **solo en el dispositivo**: hash PBKDF2-SHA256 (WebCrypto, 150.000 iteraciones, sal aleatoria) en `localStorage`, por usuario. **No es la contraseña de Supabase**: es un bloqueo local.
- Se pide al abrir la app y después de 10 minutos en segundo plano.
- 5 intentos fallidos → `signOut` y vuelve al mail.
- "Me olvidé la clave" → login con mail y contraseña y crear una nueva.

### 8.7 Visita y remito

1. Escanear → elegir la acción → elegir el cliente (GPS o buscador). Se abre la visita y se registra el movimiento **en el acto**, para no perder nada.
2. "¿Otro tubo en este cliente?" → escanear: la visita y el cliente se mantienen y se elige solo la acción (entregar o retirar).
3. "Terminar y firmar" → `SignaturePad` + nombre de quien recibe → `cerrar_visita` → Route Handler genera el PDF (A4) y lo guarda en `remitos/`.
4. El PDF lleva el logo para fondo claro (`logo-welding-pilar-fondo-claro.png`, 45 mm de ancho) y los datos del negocio, número de remito en mono, fecha y hora, cliente (nombre, dirección, CUIT), tabla de tubos (código, gas, capacidad, entregado o retirado), firma y aclaración, y en el pie "Documento no válido como factura".
5. Pantalla "Listo" con check animado, el resumen y las acciones "Mandar por WhatsApp", "Ver PDF", "¿Dejás otro acá? Escanealo" y "Terminé, volver al inicio".

### 8.8 WhatsApp manual

- Link: `https://wa.me/<telefono_e164_sin_+>?text=<encodeURIComponent(texto)>`.
- Remito: `Hola [cliente], te dejo el remito N° [número] de hoy: [URL]/r/[token]. ¡Gracias! — [negocio]`
- Recordatorio de pago: `Hola [cliente], ¿cómo va? Te recuerdo que tenés pendiente la factura [número] del [fecha] por [importe], vencida el [vencimiento]. Cualquier cosa avisame. ¡Gracias!`
- Tubo parado: `Hola [cliente], el tubo [código] lleva [días] días con ustedes. ¿Lo pasamos a buscar o lo cambiamos por uno lleno?` Solo si el cliente paga alquiler, se agrega antes de la pregunta: `Cada 30 días se cobra un mes de alquiler.`
- Si el cliente no tiene teléfono, se abre un `BottomSheet` para cargarlo.

### 8.9 Cobro del mes

- Selector de mes (por defecto, el anterior si hoy es día 1 a 5; si no, el actual).
- Indicadores: total a cobrar, total de acarreos (cantidad de tubos entregados), total de alquiler (tubos cobrando) y cuántos clientes ya tienen factura cargada del período.
- Tabla por cliente: tubos entregados × acarreo, alquiler (o "No paga alquiler"), total, estado de facturación y acción. Al expandir, el detalle: cada entrega con fecha y remito, y cada tubo con alquiler con sus días cobrados.
- El gas no lo calcula la app: lo sigue facturando como hoy. Aclaralo con una línea chica debajo del total: "No incluye el gas".
- Exportar a Excel (`exceljs`):
  - Hoja "Resumen" por cliente (acarreos, alquiler, total), hoja "Acarreos" (fecha, remito, tubo) y hoja "Alquiler" (tubo, fechas, días cobrados, precio, importe).
  - Montos con formato `$ #.##0` y encabezados en negrita.
  - Nombre del archivo: `cobro-AAAA-MM.xlsx`.


### 8.10 Usuarios

- **Dueño:** entra con su mail y contraseña (Supabase Auth). Es el único que recibe mails de recuperación.
- **Empleado: no necesita mail.** Rubén lo crea desde Configuración → Usuarios con **nombre, usuario y contraseña** (por ejemplo, "César", `cesar`, una contraseña de 6 o más caracteres).
  - Una Server Action con la service role hace `auth.admin.createUser({ email: '<usuario>@usuarios.weldingpilar.com.ar', password, email_confirm: true })` y crea su fila en `profiles` con rol `empleado`. Ese subdominio no recibe mails: es solo un identificador.
  - En el login, el campo dice "Mail o usuario": si lo escrito no tiene `@`, se le agrega `@usuarios.weldingpilar.com.ar` antes de iniciar sesión.
  - Si se olvida la contraseña, Rubén le pone una nueva desde Configuración (`auth.admin.updateUserById`). Nunca se manda un mail.
  - "Desactivar" pone `profiles.activo = false` y cierra sus sesiones; sus movimientos y pagos quedan en el historial.
- Después del primer ingreso, los dos usan la clave de 4 números en su celular (§8.6).
---

## 9. Pantallas

Cada pantalla tiene **una pregunta o un objetivo claro**, una sola acción principal y estados de carga, vacío y error. Las referencias visuales son la maqueta aprobada.

### Celu

1. **Entrar con clave:** franja superior `marca-oscuro` con el logo original, "Hola, Rubén." (nombre del usuario recordado en el dispositivo), 4 puntos y `NumberKeypad` de 3×4 con borrar. Con 4 dígitos aparece "Entrar". Abajo, "Me olvidé la clave" y la aclaración de que el celu queda recordado.
2. **Inicio (dueño):**
   - Encabezado con isotipo + "Welding Pilar" y botón "Aa".
   - Fecha y saludo.
   - **Botón grande "Escanear un tubo"**: tarjeta naranja, 18 px de padding, ícono blanco en cuadrado de 58 px y la bajada "Apuntá la cámara a la etiqueta".
   - "Para hoy": entregas pendientes (→ Recorrido), retiros pedidos (→ cliente), aviso de pruebas por vencer, tubos parados y **"Te deben $X"** (→ Cobros › Te deben).
   - "Tus tubos: N" con link "Mi camión" y 4 `StatTile`: En clientes (oscuro), Llenos, Vacíos y En recarga.
   - Todo tiene que entrar en 844 px de alto sin scroll.
3. **Inicio (empleado):** botón Escanear, "Tus entregas de hoy" (lista) y botón "Cargar un pago".
4. **Escanear:**
   - Cámara a pantalla completa, "Cerrar" y botón de linterna (oculto si no hay soporte).
   - Texto "Apuntá a la etiqueta con código de barras" y marco rectangular apaisado (≈170×108) con línea de escaneo.
   - Al leer, vibración (`navigator.vibrate(60)`) y tarjeta inferior con check, código en mono, gas y capacidad, botón "Seguir" y link "No lee: escribir el número grabado" (abre el teclado numérico).
   - Si no encuentra el tubo: dueño → "Dar de alta este tubo"; empleado → aviso.
5. **¿Qué hacés con este tubo?:**
   - Tarjeta oscura con el dibujo del tubo, código, gas · capacidad, `StatusBadge` del estado y prueba al día hasta [mes año].
   - Opciones grandes (alto 72–84 px), con la más probable según el estado arriba y en naranja: "Lo dejo en un cliente", "Lo retiro vacío", "Lo llevo a recargar", "Lo mando a prueba hidráulica" y "Cargar al camión".
   - Links: "Ver hoja de vida" y "Reportar un problema".
6. **¿Dónde lo dejás?:**
   - Tarjeta con mini mapa, pin, "Ubicación guardada · precisión N m", "Por dónde estás, parece que es… [Cliente]", "Tiene N tubos tuyos ahora" y botón "Sí, es acá".
   - Abajo, buscador "¿Es otro cliente?" con recientes y "Cliente nuevo".
7. **Visita en curso:** lista de tubos de la visita (entregados y retirados), "Escanear otro tubo" y "Terminar y firmar".
8. **Firma:** `SignaturePad` grande, "Borrar", campo "Nombre de quien recibe" y "Guardar remito".
9. **Listo:**
   - Fondo verde `#2E6B45`, check animado y "Listo.".
   - Frase "El [código] quedó en [cliente]."
   - Tarjeta-remito: número, fecha y hora, tubos, ubicación y firma.
   - Botones: "Mandar remito por WhatsApp" (`light`), "Ver PDF", "¿Dejás otro acá? Escanealo" (`outline` claro) y "Terminé, volver al inicio" (link).
10. **Hoja de vida del tubo:**
    - Encabezado con el dibujo del tubo, código en mono y gas · capacidad · material · año.
    - `RondaSteps`.
    - "En [cliente] desde [fecha] (N días)." Si el cliente paga alquiler: "Lleva M meses cobrados; el próximo se cumple el [fecha]."
    - Tarjeta oscura con `PhStamp`, última y próxima prueba, y barra de plazo.
    - Dos `StatTile` (vueltas en el año y promedio de días por cliente) y franja oscura "Alquiler cobrado en [año]" (solo dueño).
    - `Timeline` "Todo lo que le pasó" con "Ver en el mapa".
    - "Imprimir etiqueta nueva" (genera un PDF con el código de barras Code 128 del código existente).
11. **Cliente** (pestañas *Tubos* y *Cuenta corriente*; el empleado solo ve una versión simplificada de *Tubos*):
    - Encabezado con iniciales, nombre y rubro · dirección.
    - Acciones rápidas: WhatsApp, Llamar (`tel:`) y Cómo llegar.
    - Tarjeta amarilla si hay un pedido pendiente ("Pidió recambio hoy, 08:10", con "Sumar al recorrido de hoy").
    - *Tubos*: "Tiene N tubos" y una línea de condiciones con link Cambiar: "Paga alquiler · $22.680 cada 30 días cumplidos" o "No paga alquiler · solo acarreo". Si paga alquiler: lista con `DaysBar` por tubo y filtro Todos / "Se cumple esta semana". Si no paga: lista con "Hace N días" sin `DaysBar`, y en rojo los que pasan el umbral de tubo parado.
    - *Cuenta corriente*:
      - Saldo grande (rojo si debe, verde si está al día o tiene saldo a favor) y la factura vencida más vieja.
      - Botones "Cargar factura" y "Cargar pago".
      - Lista cronológica de facturas y pagos con el saldo después de cada movimiento.
      - Cada factura con `StatusBadge` (impaga, parcial, pagada, vencida) y su PDF; cada pago con medio, comprobante y estado.
      - Botón "Recordarle por WhatsApp" si debe.
12. **Cargar factura:** número, fecha (hoy por defecto), vencimiento opcional, importe con teclado numérico, período opcional y archivo ("Sacar foto" / "Elegir PDF"). Botón "Guardar factura".
13. **Cargar pago:** cliente (precargado), importe, medio (cuatro botones grandes), fecha de cobro si es cheque, foto del comprobante opcional, "¿A qué factura?" (Automático por defecto, o elegir una). El empleado ve el aviso "Lo confirma [dueño]".
14. **Tu camión:** "Llenos arriba" (oscuro) y "Vacíos levantados", "Lo que hiciste hoy" con hora y una tarjeta verde "Al volver al galpón" con "Cerrar el día", que lleva a escanear lo que baja y comparar contra lo esperado.
15. **Avisos:** secciones por tipo con fila de color, ítems con acción directa ("Sumar al recorrido", "Ver tubo", "Llamar al cliente", "Recordarle por WhatsApp", "Confirmar pago") y estado vacío "Todo en orden".
16. **Recorrido de hoy:** mapa arriba con paradas numeradas y línea punteada, referencias en una línea ("Sin alquiler · Paga alquiler · Prueba vence") y hoja inferior con las paradas (arrastrables), "Arrancar con Google Maps" (`https://www.google.com/maps/dir/?api=1&waypoints=…`) y "Agregar parada" (pedido por teléfono).
17. **Tandas:** tarjeta por tanda abierta con los tubos como mini cilindros, barra de días contra lo estimado, "Llegó: escanear al recibir", y para la prueba hidráulica "Fotografiar certificado". Aviso rojo si falta un tubo. Botón principal "Armar tanda nueva".
18. **Cobros** (dueño): pestañas *Alquiler del mes*, *Te deben* (deudores ordenados por atraso, con monto, desde cuándo y WhatsApp) y *Pagos a confirmar* (foto, quién lo cargó, confirmar o rechazar con motivo).
19. **Configuración** (dueño): datos del negocio y logo, alquiler (precio y si hay meses sin cargo), tipos de gas, precios con fecha de vigencia, umbrales de avisos y usuarios (ver §8.10).

### Compu (≥ 1024 px)

- **Hoy:** título "Buen día, Rubén." con la bajada "así están tus tubos hoy", botón "Registrar un movimiento", 5 `StatTile`, "Para atender" (avisos en grilla), tabla "Últimos movimientos" y columna "Recorrido de hoy".
- **Tubos:** filtros como botones con contador, tabla (tubo, gas, dónde está, desde, días, estado, prueba hasta) con fila seleccionada resaltada en `#F6D5C3`, ficha al costado, botón "Agregar tubo" (modal) y búsqueda por lector USB (el lector escribe en el buscador y manda Enter).
- **Clientes:** lista a la izquierda con buscador y chip de estado (cobrando, al día, prueba por vencer). Detalle a la derecha con KPIs (tubos, paga alquiler sí/no, meses cobrados este mes, **saldo**), pestañas Tubos / Cuenta corriente y tabla de tubos con `DaysBar`.
- **Mapa:** mapa grande con puntos clickeables y tarjeta flotante, más lista lateral y "Armar recorrido en Google Maps".
- **Cobros:** las mismas tres pestañas en tablas anchas, con exportación a Excel.

---

## 10. Funciones del navegador

- **Cámara:** `getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } })`, porque la etiqueta es chica y está sobre una superficie curva. Si `track.getCapabilities()` trae `zoom`, ofrecé un botón "Acercar" (zoom 2×). Mostrá la pista "Acercate a un palmo de la etiqueta" si pasan 4 segundos sin leer. Recortá el análisis a la zona del marco. Bucle de detección con `requestAnimationFrame` a ~10 fps. Se aceptan 2 lecturas iguales seguidas para evitar falsos positivos. Detener los *tracks* al salir de la pantalla.
- **Linterna:** `track.getCapabilities().torch` → `applyConstraints({ advanced: [{ torch }] })`. Si no hay soporte, se oculta el botón.
- **HTTPS obligatorio**, también en desarrollo para probar en el celu (`next dev --experimental-https` o un túnel).
- **Archivos:** `<input type="file" accept="image/*" capture="environment">` para fotos y `accept="application/pdf,image/*"` para facturas. Comprimir las imágenes antes de subirlas y mostrar el progreso.
- **PWA:**
  - `manifest.webmanifest` con nombre del negocio, `display: standalone`, `theme_color #0F3D66`, `background_color #F2EDE3` e íconos `icon-192.png` y `icon-512.png` (*maskable*) de `public/marca/`.
  - Pantalla de ayuda "Instalar en tu celu" (instrucciones distintas para Android y para iPhone).

---

## 11. Estados y errores

- **Cargando:** `Skeleton` con la forma real del contenido. Nunca pantallas en blanco.
- **Vacío:** `EmptyState` con frase y acción, por ejemplo "Todavía no cargaste facturas de este cliente" + "Cargar factura".
- **Sin conexión:** banner arriba, "Sin conexión. Lo que cargaste no se perdió: tocá Reintentar cuando vuelva la señal". El formulario conserva todo, firma incluida. Las mutaciones se reintentan solo con el mismo `idempotency_key`.
- **Errores** traducidos a frases simples con la acción a seguir. Mapear los códigos de Postgres y Supabase (`requiere_confirmacion`, `ph_vencida`, `duplicado`, `sin_permiso`, `sesion_vencida`…). Nunca mostrar mensajes técnicos.
- **Confirmaciones destructivas** (baja, anular pago, rechazar pago) con `ConfirmDialog` y motivo obligatorio.
- **Doble toque:** los botones de envío se deshabilitan mientras procesan y las funciones son idempotentes.

---

## 12. Testing

1. **Unidad (Vitest):** cálculo de días, meses cumplidos de alquiler y acarreo (casos A–H y totales de noviembre y diciembre de §8.2), FIFO de pagos (casos de §8.3), normalización de teléfono, armado de los links de WhatsApp, formateo de dinero y fechas, transiciones de estado.
2. **RLS (Vitest + Supabase local):** con JWT de empleado no se pueden leer facturas, pagos, saldos, estadías ni auditoría; no se pueden hacer `update` ni `delete` en movimientos; `registrar_pago` del empleado queda `a_confirmar`.
3. **E2E (Playwright),** proyectos `celu` (390×844, táctil) y `compu` (1440×900):
   - Login + clave.
   - Entrega completa con 2 tubos, firma y remito.
   - Retiro.
   - Tanda con faltante.
   - Cargar factura y pago parcial.
   - Pago de empleado a confirmar.
   - Permisos del empleado por URL directa.
   - Cobro del mes y descarga del Excel.
4. **Test visual de desbordes:** en cada ruta, a 320, 390, 1024 y 1440 px, un script de Playwright verifica que ningún elemento con texto tenga `scrollWidth > clientWidth + 1` (salvo contenedores con `overflow-x: auto`) y que no haya scroll horizontal en el `body`. Falla el test si encuentra uno.
5. **Accesibilidad:** `@axe-core/playwright` sin violaciones serias en las pantallas principales.
6. **Seed (`supabase/seed.sql`):** los datos del *Plan de pruebas*.
   - Usuarios dueño y empleado.
   - Gases: argón, Mix20, CO₂, nitrógeno, oxígeno y acetileno. Alquiler $22.680 por mes y acarreo $6.440, vigentes desde 01/01/2026. Meses sin cargo: 0.
   - Clientes: GLO Industrial y Herrería López (no pagan alquiler), Taller Ruta 3 (paga alquiler) y Cervecería Sur (paga alquiler).
   - 12 tubos (`P1130291WP`, `P1110087WP`, …), uno con prueba que vence en 20 días, uno vencido, uno parado hace 70 días y uno sin movimientos hace 130.
   - Facturas F1 y F2.

---

## 13. Operación

- **Variables:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (solo servidor), `NEXT_PUBLIC_APP_URL` y `CRON_SECRET`.
- **Keep-alive** (el plan gratis pausa tras 7 días sin uso): `vercel.json` con un cron diario a `/api/salud`, protegido con `CRON_SECRET`, que hace un `select 1`.
- **Backups** (el plan gratis no los hace): GitHub Action semanal con `pg_dump` de la base y descarga de los buckets a un artefacto privado, más instrucciones de restauración en `docs/backups.md`. Probar una restauración antes de entregar.
- **Deploy:** Vercel, con previews por rama. Migraciones con `supabase db push`.
- **Manual corto** para el dueño en `docs/manual-dueno.md`, con capturas: cómo entregar, retirar, cargar factura y pago, y recuperar la clave.

---

## 14. Orden de ejecución (3 semanas)

Al cerrar cada fase: tests en verde, deploy de preview y la lista de pruebas del *Plan de pruebas* que ya pasan.

| Fase | Contenido | Criterio de aceptación |
| --- | --- | --- |
| **0. Base** (día 1–2) | Proyecto, Tailwind con tokens, fuentes, `components/ui` completo con una página `/dev/ui` que muestre todos los componentes y estados, layouts celu y compu, PWA | La página de componentes coincide con la maqueta a 390 y 1440 px |
| **1. Datos y acceso** (día 2–4) | Migraciones, RLS, funciones base, seed, login + clave, roles, middleware | Pruebas 1.1–1.10 y tests RLS |
| **2. Escaneo y movimientos** (día 4–7) | Escanear (probar con etiquetas reales el día 4), modo censo, acción, cliente + GPS, visita, firma, remito PDF, link público, WhatsApp | Pruebas 2.x y 3.x |
| **3. Tubos y operación** (día 7–9) | Hoja de vida, tandas, camión, baja | Pruebas 4.x |
| **4. Alquiler y acarreo** (día 9–11) | Estadías, tarifas con vigencia, `cargos_alquiler` (meses vencidos), `cargos_acarreo`, cliente con y sin alquiler, cobro del mes, Excel | Casos A–H y pruebas 5.x |
| **5. Cuenta corriente** (día 11–14) | Facturas, pagos, FIFO, a confirmar, deudores, recordatorio por WhatsApp | Pruebas 6.x y 7.x |
| **6. Avisos e inicio** (día 14–16) | `v_avisos`, pantalla y contadores, recorrido y paradas, mapa, inicio dueño y empleado | Pruebas 8.x |
| **7. Compu y configuración** (día 16–18) | Vistas de escritorio, configuración y usuarios | Pruebas 9.1–9.5 |
| **8. Pulido y entrega** (día 18–21) | Test de desbordes, axe, letra grande, textos, keep-alive, backups, manual | Pruebas 9.6–10.15 |

---

## 15. Datos a completar

- Nombre del negocio: **Welding Pilar**. Logo: en `public/marca/` (§5.0). `[COMPLETAR: versión vectorial o en alta del logo, si la tienen]`.
- Dueño: **Rubén**, mail **weldingpilar@hotmail.com**.
- Empleado: **César**, usuario `cesar` (sin mail real, ver §8.10).
- Gases: **argón, Mix20, CO₂, nitrógeno, oxígeno y acetileno**. `[COMPLETAR: capacidades]` (no cambian el precio, pero se muestran en el tubo).
- Precios: **alquiler $22.680 por tubo por mes** y **acarreo $6.440 por tubo**, iguales para todos los gases.
- `[COMPLETAR: lista de clientes, marcando cuáles pagan alquiler]`.
- `[COMPLETAR: fotos de 2 o 3 etiquetas reales]` para afinar el escaneo.

---

## 16. Primera respuesta esperada

Antes de escribir código, devolveme:
1. Un resumen de lo que entendiste, en 10 líneas.
2. Dudas y riesgos, empezando por el escaneo en iPhone y el cálculo del alquiler.
3. El plan de la Fase 0, con la lista de archivos que vas a crear.

Después esperá mi OK.
