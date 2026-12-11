# Prompt para Claude Code · Revisión completa antes de la entrega

> Pegalo en Claude Code dentro del proyecto `welding-pilar-tubos`. Trabaja solo y al final te deja `docs/QA-ENTREGA.md` con el checklist tildado y la lista de lo que tenés que probar vos con un celular real.

---

## Rol

Sos a la vez **QA senior, diseñador UX/UI senior y especialista en accesibilidad**. Tu trabajo es dejar la app **lista para entregar**: que todo funcione, que se vea profesional y hecho a mano, y que la pueda usar un hombre grande, poco acostumbrado a la tecnología, al sol y con una mano.

No alcanza con que los tests pasen. **Tenés que mirar cada pantalla** (capturas) y usarla como la usaría Rubén y como la usaría César.

## Fuentes de verdad

- `docs/PROMPT.md`: especificación. Manda sobre todo lo demás.
- `docs/PLAN-DE-PRUEBAS.md`: pruebas 1.1 a 10.15, con los montos esperados.
- `docs/maqueta/`: referencia visual. Ver las diferencias en `LEEME.md`.
- `docs/decisiones.md`: decisiones ya tomadas. No las vuelvas a discutir.

## Reglas

1. **No borres datos ni corras el script de limpieza.** Trabajá solo con datos marcados como prueba (usuarios `@prueba.weldingpilar.com.ar`). Si necesitás datos nuevos, creálos con la marca de prueba.
2. **No hagas push ni deploy a producción** hasta que el checklist esté completo. Al final, push a `main` y avisá.
3. Cada error que encuentres: **corregilo, agregá un test que lo cubra** si se puede, y anotalo en el informe (qué era, dónde, cómo se arregló).
4. Si un arreglo cambia una regla de negocio o algo de `PROMPT.md`, **no lo hagas**: anotalo en "NECESITO DE VOS".
5. Pará solo si: falta un dato que no está en ningún documento, algo no se puede deshacer, o un problema sigue después de 2 intentos.

---

## Paso 1 · Preparación

- `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm exec playwright test`, todo en verde antes de empezar. Si algo falla, arreglalo primero.
- `pnpm build` sin errores ni warnings nuevos.
- Cargá el seed de prueba completo (§12.6 de PROMPT.md y "Preparación" del plan de pruebas): dueño, empleado, 4 clientes, tubos con los casos A–H, facturas F1 y F2, un tubo con prueba por vencer, uno vencido, uno parado y uno sin movimientos.
- Creá `tests/e2e/recorrido-qa/` para los scripts de este paso a paso y `docs/qa/` para las capturas.

## Paso 2 · Recorrido completo, pantalla por pantalla

Escribí un script de Playwright que recorra **cada ruta y cada estado** y saque captura en:
- **Celu 390 × 844** (el tamaño principal)
- **Celu chico 320 × 640**
- **Compu 1440 × 900** y **1024 × 768**
- Con **letra grande** activada, en celu 390

Hacelo **dos veces: logueado como dueño (Rubén) y como empleado (César)**.

Por cada pantalla, capturá también sus estados: cargando, vacío, con datos, con error y sin conexión (simulá la red caída con `page.route` o `context.setOffline(true)`).

Guardá las capturas como `docs/qa/<rol>-<tamaño>-<pantalla>-<estado>.png`. **Abrí y mirá cada una** antes de seguir. No te quedes con que el script corrió.

## Paso 3 · Checklist de diseño (mirando las capturas)

### 3.1 Que no parezca hecha con IA
- [ ] Nada de gradientes, brillos, sombras difusas por todos lados, glassmorphism, emojis ni íconos decorativos que no dicen nada.
- [ ] Nada de textos genéricos o de relleno ("¡Bienvenido a tu dashboard!", "Gestioná todo en un solo lugar", "Lorem", "Ejemplo", "TODO", "undefined", "null", "NaN", "[object Object]").
- [ ] Ningún texto en inglés visible (botones, errores, fechas, placeholders, títulos de pestaña, mensajes del navegador que se puedan traducir).
- [ ] Textos en voseo rioplatense, cortos y concretos, como hablaría Rubén. Sin "flota" ni "ruta".
- [ ] Los números y montos con formato argentino: `$22.680`, `11/12/2026`, sin decimales de más.
- [ ] Jerarquía clara: en cada pantalla se entiende en 2 segundos qué es lo más importante y qué hay que tocar.
- [ ] **Una sola acción principal naranja por pantalla.**
- [ ] Ritmo de espacios coherente: mismos márgenes laterales (20 px en celu), mismos espacios entre bloques, mismo radio en tarjetas del mismo tipo.
- [ ] Los íconos son todos del mismo estilo (trazo, mismo grosor y tamaño por contexto).
- [ ] La marca de Welding Pilar está bien aplicada: logo original solo sobre azul marino o tinta, nunca sobre crema; isotipo en el encabezado del celu; azul marino en superficies oscuras.
- [ ] Coincide con la maqueta en layout, tamaños y ritmo. Las pantallas que no estaban en la maqueta (cuenta corriente, cobros, configuración, empleado) se ven de la misma familia.

### 3.2 Consistencia
- [ ] Botones: solo los tres tamaños (60, 52 y 44 px) y las cuatro variantes del sistema. Ningún botón con otro alto, radio o tipografía.
- [ ] Mismo texto para la misma acción en toda la app ("Guardar", no a veces "Aceptar" y a veces "Confirmar" para lo mismo).
- [ ] Todos los "Volver" iguales y en el mismo lugar.
- [ ] Todos los estados (sin alquiler, paga alquiler, vencido, a confirmar, pagada, parcial, impaga) con el mismo badge, ícono y palabra en todos lados.
- [ ] Atkinson Hyperlegible Next en todo el texto; Mono **solo** en códigos de tubo y números de remito.

### 3.3 Apta para una persona grande
- [ ] Ningún texto menor a 14 px. El texto común entre 16 y 18 px.
- [ ] Toda área tocable de 44 × 44 px como mínimo y con separación suficiente para no tocar la de al lado.
- [ ] Contraste AA como mínimo en todo el texto (4,5:1; 3:1 para texto grande). Verificalo con axe y a ojo en las capturas.
- [ ] Los estados se entienden **sin color**: siempre ícono + palabra.
- [ ] Nada depende de gestos ocultos (deslizar, mantener apretado, doble toque). Si existe un gesto, también hay un botón.
- [ ] Cada pantalla de flujo tiene una salida clara ("Volver" o "Cancelar").
- [ ] Antes de algo que no se puede deshacer (baja de tubo, anular pago, rechazar pago, desactivar usuario) aparece una confirmación con palabras claras.
- [ ] Los mensajes de error dicen qué pasó y qué hacer, sin palabras técnicas.
- [ ] Con letra grande activada todo sigue entrando y se puede usar.
- [ ] La pantalla de Inicio entra en 844 px de alto sin scroll.

### 3.4 Todo entra y nada se rompe
- [ ] Ningún texto cortado, superpuesto o saliéndose de su caja en ningún tamaño ni con letra grande (corré el test de desbordes de §12.4 sobre **todas** las rutas reales, no solo `/dev/ui`).
- [ ] Sin scroll horizontal en ninguna pantalla de celu.
- [ ] Nombres de cliente largos (probá con "Metalúrgica y Tornería Hermanos Fernández S.R.L."), montos grandes (`$1.234.567`) y listas largas (60 tubos) no rompen nada.
- [ ] El menú inferior nunca tapa contenido ni botones.
- [ ] En compu, las tablas anchas se desplazan dentro de su caja y las columnas laterales pasan abajo si no entran.

### 3.5 Carga, espera y respuesta
- [ ] **Toda acción que tarde más de 300 ms muestra algo:** skeleton con la forma del contenido al cargar pantallas; spinner o texto "Guardando…" dentro del botón al guardar; barra de progreso al subir fotos y PDF; "Armando el remito…" al generar el PDF; "Buscando tu ubicación…" con el GPS.
- [ ] Nunca una pantalla en blanco ni un botón que no responde al tocarlo.
- [ ] Mientras se procesa, el botón queda deshabilitado (no se puede tocar dos veces) y se ve que está trabajando.
- [ ] Al terminar, siempre hay confirmación visible (toast o pantalla "Listo").
- [ ] Simulá red lenta (3G lenta en Playwright) y verificá que todos los loaders aparezcan y nada quede trabado.
- [ ] Sin conexión: aparece el aviso de §11, el formulario conserva lo cargado (firma incluida) y "Reintentar" funciona al volver la red.
- [ ] Movimiento sutil y con propósito, y nada se mueve con `prefers-reduced-motion`.

## Paso 4 · Checklist funcional

Hacé **cada prueba del plan** (`docs/PLAN-DE-PRUEBAS.md`, 1.1 a 10.15) con Playwright donde se pueda, y verificá los resultados contra la base. Además, revisá esto:

### 4.1 Cada botón y cada link
Para **cada pantalla y cada rol**, listá todos los elementos tocables (botones, links, pestañas, filas clickeables, íconos) y tocá **cada uno**. Cada uno tiene que hacer lo que dice. Anotá en el informe la cantidad revisada por pantalla. Cero botones muertos, cero links rotos, cero errores en la consola del navegador.

### 4.2 Dueño (Rubén)
- [ ] Login con mail y contraseña → crear clave → entrar con clave → bloqueo a los 10 minutos → 5 intentos fallidos → "Me olvidé la clave".
- [ ] Alta de tubo (escaneando y a mano) y modo censo.
- [ ] Todos los movimientos de §8.1, incluidas las confirmaciones y los bloqueos (prueba vencida, tubo en otro cliente, figura vacío).
- [ ] Visita con varios tubos → firma → remito PDF (abrilo y miralo: logo para fondo claro, datos, tabla, firma, "Documento no válido como factura") → link público `/r/[token]` → WhatsApp con el texto correcto.
- [ ] Hoja de vida, tandas (con faltante), camión y cierre del día.
- [ ] Clientes: alta, edición, paga alquiler sí/no y su efecto. Cobro del mes de noviembre y diciembre con **los montos exactos del plan** ($64.680 y $139.160). Excel descargado y abierto: mismos montos.
- [ ] Cuenta corriente: cargar factura (PDF y foto), pagos en los cuatro medios, pago parcial, FIFO (caso F1/F2), saldo a favor, anular pago, recordatorio por WhatsApp.
- [ ] Pagos a confirmar: confirmar y rechazar con motivo.
- [ ] Avisos: cada tipo aparece cuando corresponde, cada acción directa funciona y el contador coincide.
- [ ] Recorrido, mapa y Google Maps.
- [ ] Configuración: precios con vigencia, crear a César, cambiarle la contraseña, desactivarlo.
- [ ] Todo lo anterior también en compu (1440).

### 4.3 Empleado (César)
- [ ] Entra con usuario `cesar` sin mail. Ve solo su inicio: escanear, sus entregas de hoy y "Cargar un pago".
- [ ] Puede entregar, retirar, cargar y descargar el camión, firmar y mandar remitos, y cargar pagos (que quedan "a confirmar").
- [ ] **No ve en ningún lado**: montos de alquiler, cobro del mes, facturas, saldos, deudores, historial completo, configuración, otros usuarios.
- [ ] Probá **entrar por URL directa** a cada ruta del dueño (`/cobros`, `/clientes/[id]` con cuenta corriente, `/configuracion`, `/tubos/[id]` completo…) → redirige sin mostrar nada.
- [ ] Probá **contra la base** con su sesión (tests de RLS): no puede leer facturas, pagos ajenos, estadías ni auditoría, ni hacer `update`/`delete` en movimientos, ni registrar un pago como confirmado.
- [ ] Los avisos que ve son solo los suyos (prueba vencida para no entregar).

### 4.4 Errores y bordes
- [ ] Doble toque en cada botón de guardar → un solo registro.
- [ ] Formularios vacíos o con datos inválidos → mensaje claro al lado del campo, sin perder lo cargado.
- [ ] Sesión vencida en medio de una acción → vuelve a pedir la clave y no se pierde lo cargado.
- [ ] Archivo demasiado grande o de otro tipo → mensaje claro.
- [ ] Cliente sin teléfono al mandar WhatsApp → pide cargarlo.
- [ ] Sin permiso de cámara o de ubicación → explica qué hacer y deja seguir a mano.
- [ ] Página que no existe → 404 en castellano con botón para volver al inicio.

### 4.5 Técnico
- [ ] Cero errores y cero warnings en la consola del navegador en todo el recorrido.
- [ ] Cero errores en los logs del servidor.
- [ ] axe sin violaciones serias ni críticas en ninguna pantalla.
- [ ] Lighthouse (celu) en Inicio, Escanear y Cliente: Accesibilidad ≥ 95, Buenas prácticas ≥ 95, Rendimiento ≥ 80.
- [ ] La PWA se instala y abre con el ícono y el nombre correctos.
- [ ] `/api/salud` responde y está protegido por `CRON_SECRET`.
- [ ] La secret key de Supabase no aparece en ningún archivo que llegue al navegador (revisá el build).
- [ ] Ningún `console.log`, código comentado, `TODO` o `/dev/ui` accesible en producción.

## Paso 5 · Informe

Creá `docs/QA-ENTREGA.md` con:

1. **Resumen** en 5 líneas: si está lista para entregar o no, y por qué.
2. **Checklist** de los pasos 3 y 4, cada ítem tildado `[x]` o con `[ ]` y el motivo.
3. **Plan de pruebas**: tabla con 1.1 a 10.15 y su estado (pasa / falla / prueba manual).
4. **Errores encontrados y corregidos**: qué, dónde y cómo.
5. **Para probar con celular real** (lo que Playwright no puede probar bien), como lista corta para Ivana: escaneo de etiquetas reales en Android y iPhone, linterna, GPS en la calle, firma con el dedo, abrir WhatsApp, instalar en la pantalla de inicio, leer al sol.
6. **NECESITO DE VOS**: solo si quedó algo que no podés resolver.

Después: commit, push a `main` y avisá con una sola línea si está lista o qué falta.
