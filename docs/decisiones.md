# Decisiones y dudas resueltas

## 2026-12-11 · Base de datos sin Docker

- No se usa Docker ni Supabase local.
- Hasta la entrega hay **un solo proyecto Supabase en la nube** (el de producción, todavía sin datos reales) para desarrollo y tests.
- CLI siempre con `npx supabase` (no se instala global).
- Migraciones con `npx supabase db push`; tipos con `npx supabase gen types --linked`.
- Usuarios y datos de prueba se borran con `supabase/limpiar-datos-prueba.sql` antes de cargar los datos reales.
- Las claves llegan en `.env.local` al empezar la Fase 1 (nunca al repo).

## 2026-12-11 · Alquiler: fechas y precio

- **Fecha de negocio** de entregas y retiros = `movimientos.ocurrido_en` convertido a hora de Argentina (`America/Argentina/Buenos_Aires`). Una entrega a las 23:50 cuenta ese día.
- **Si el día en que se cumple un mes coincide con el retiro, se cobra** (`entrega + 30·k <= retiro`).
- **Precio** de cada mes = el vigente el día en que se cumple ese mes (precio propio del cliente si lo tiene, si no la tarifa `alquiler_mes` vigente ese día).
- Los "45 días" de Cervecería Sur en el seed eran un error: no significan nada.

## 2026-12-11 · Framework

- Next.js en su última versión estable (16), en lugar del 15 que dice §3. Compatibilidad de las librerías verificada al arrancar la Fase 0.

## 2026-12-11 · Repositorio

- `origin` = https://github.com/pilarweldingappweb-png/Web-App-Welding-Pilar (rama `main`).

## 2026-12-11 · Fase 0

- **PWA con `@serwist/turbopack`** (Next 16 compila con Turbopack; `@serwist/next` es solo para webpack). El service worker se sirve en `/serwist/sw.js`.
- **El service worker cachea solo el shell**: `/_next/static/` y `/marca/`. Páginas, datos, Supabase y remitos van siempre a la red (§3).
- **Pantalla `/sin-conexion`**: la muestra el service worker si no hay señal al abrir una pantalla. Usa el texto de §11. No guarda ni sincroniza nada (el trabajo sin conexión está fuera de alcance, §2).
- **`/dev/ui`** se ve en local y en los deploys de preview; con `VERCEL_ENV=production` devuelve 404.
- **Letra grande**: todas las medidas van en `rem` y `html[data-letra="grande"]` sube la base a 115 %. Se guarda en `localStorage` (`wp-letra`) y un script en el `<head>` la aplica antes de pintar.
- **Fuentes** con `next/font/google` (Atkinson Hyperlegible Next y Mono vienen en Next 16), sin fallback ajustado porque Next no tiene sus medidas.
- **Mapa**: colores de los puntos como la maqueta (círculo verde = sin alquiler, cuadrado rojo = paga alquiler, rombo ámbar = prueba por vencer) y tiles de `tile.openstreetmap.org`.
- **Dibujo del tubo** neutro (gris y crema): el color no indica el gas (§1).
- **Contador del menú Avisos** a 14 px (el mínimo de §5.2), no más chico.
- **Botón `peligro`**: variante extra de `Button`, solo para confirmar acciones destructivas en `ConfirmDialog` (§11).

## 2026-12-11 · Fase 1

- **Proxy (Next 16)**: `proxy.ts` hace las redirecciones de §7 (sin sesión → `/login`, sin clave → `/clave`, empleado en ruta del dueño → `/`, usuario desactivado → cierra sesión). Cada Server Action vuelve a validar el rol. Si la base no contesta, el proxy no cierra la sesión.
- **cacheComponents**: toda lectura de sesión o cookies va dentro de `<Suspense>` (layout, menú, páginas).
- **Clave desbloqueada**: la clave es un bloqueo local (§8.6), así que el servidor se entera por una cookie de sesión `wp-desbloqueo` (vale el id del usuario) que pone el navegador al acertar la clave. La apertura de la app se detecta con `sessionStorage` (`wp-abierta`); los 10 minutos cuentan sin uso, en primer o segundo plano.
- **5 intentos fallidos**: además de cerrar la sesión se borra la clave del dispositivo, así que después del mail se crea una nueva.
- **Cerrar sesión**: botón "Menú" en el encabezado del Inicio (celu) y en la barra de compu, con Configuración (dueño) y Cerrar sesión, con confirmación.
- **Rutas del dueño**: `/cobros`, `/configuracion`, `/tandas`, `/mapa`, `/recorrido`, `/tubos` (lista), `/tubos/[id]` (hoja de vida), `/tubos/nuevo`, `/clientes/nuevo` y `/clientes/[id]/factura`. El empleado usa Inicio, Escanear, `/tubos/[id]/accion`, visitas, remitos, camión, clientes (versión simple), cargar pago y avisos.
- **Usuarios de prueba**: `duenio-prueba` y `empleado-prueba` (dominio ficticio, `app_metadata.prueba = true`), con contraseñas generadas en `.env.local`. No se usa el mail real de Rubén hasta la entrega. `limpiar-datos-prueba.sql` borra los marcados y todos los del dominio `@usuarios.weldingpilar.com.ar`.
- **Usuarios**: desactivar = `profiles.activo = false` (la RLS corta los datos en el acto) + bloqueo en Supabase Auth (no puede volver a entrar ni renovar la sesión). Solo se administran empleados; el dueño no se edita desde ahí.
- **Vistas del empleado**: `v_tubo_publico` suma `numero_grabado` (para buscar a mano) y `ph_vence` (para no entregar vencidos); `v_cliente_publico` suma `lat`/`lng` (sugerencia por cercanía) y los códigos de los tubos actuales. Ningún monto.
- **`registrar_movimiento`** suma parámetros opcionales a los de §6: `p_notas` (motivo de baja), `p_ph_nueva` y `p_certificado_path` (vuelta de prueba) y `p_tanda`. Devuelve `{movimiento_id, estado, repetido}`. Errores como códigos (`requiere_confirmacion`, `ph_vencida`…) con el texto en `details`.
- **La prueba vencida bloquea toda entrega** (también al mover de un cliente a otro o entregar un vacío), si `bloquear_entrega_ph_vencida` está activo.
- **Retiro de un tubo que figura en otro cliente**: pide confirmación ("Figura en X, ¿lo retirás igual?").
- **Pagos**: `pagos.idempotency_key` (no está en §6) para los reintentos de §11. Anular un pago rehace las aplicaciones de todo el cliente en orden de fecha. Las funciones de pagos ya quedan en la Fase 1 porque los tests de RLS las usan.
- **Seed**: no trae facturas: el plan de pruebas las carga a mano (6.1, 6.2) y si vinieran cargadas chocaría con 6.4. Las capacidades de los gases son de ejemplo hasta tener las reales (§15).
- **Recuperar contraseña del dueño por mail** (§8.10): queda para la Fase 7, con Configuración.
- **Permisos explícitos**: el proyecto de Supabase es nuevo y no da permisos automáticos a los roles de la API; la migración `permisos` los otorga y la RLS filtra.
- **Formularios con contraseña**: `method="post"` y botón deshabilitado hasta que carga el JavaScript, para que nunca se manden solos con los datos en la dirección.
- **Bloqueo al abrir**: además del efecto de React, un script corre apenas se dibuja la pantalla y manda a `/clave` antes de mostrar nada.
- **CLI de Supabase**: `SUPABASE_ACCESS_TOKEN` y `SUPABASE_DB_PASSWORD` van en `.env.local`; los comandos `pnpm db:*` los usan.

## 2026-12-11 · Fase 2

- **Lector de códigos**: `BarcodeDetector` nativo si lee Code 128; si no (iPhone), el ponyfill con el `.wasm` de zxing servido desde `/zxing/` (sin CDN, queda en la caché del shell). Formatos: Code 128, Code 39, EAN-13 y QR. Analiza solo la zona del marco ~10 veces por segundo y acepta una lectura cuando sale 2 veces seguidas igual.
- **Entrada manual**: teclado de números para el número grabado, con opción de escribir el código completo si tiene letras. `buscar_tubo` acepta el código, el número grabado o `P<n>WP`.
- **Tubo que no existe**: el dueño lo da de alta desde ahí; el empleado ve "Avisale al dueño". En modo censo (`/escanear?censo=1`) guardar vuelve directo a la cámara y un tubo ya cargado avisa "no se duplica".
- **Flujo de visita**: entregar o retirar sin visita abierta pasa primero por "¿Dónde lo dejás?"; al elegir el cliente se abre la visita y se registra el movimiento en el acto. "¿Otro tubo en este cliente?" vuelve a escanear dentro de la misma visita y solo ofrece entregar o retirar. "¿Dejás otro acá?" desde Listo abre una visita nueva en el mismo cliente.
- **Sugerencia de cliente**: dentro de 150 m, los 2 más cercanos ("Sí, es acá" / "No, es …"). En un retiro sugiere el cliente donde figura el tubo. Recientes: los últimos 5 clientes elegidos en ese celular.
- **GPS**: 8 segundos como máximo y alta precisión; sin permiso o sin señal se guarda sin ubicación y se avisa, nunca bloquea.
- **Firma obligatoria** para guardar el remito ("Falta la firma de quien recibe."); el nombre de quien recibe es opcional. La firma se sube a `firmas/<visita>/<hora>.png` y en un reintento no se vuelve a subir.
- **Remito PDF**: se arma en el servidor al cerrar la visita (y de nuevo al abrirlo si había fallado). "Ver PDF" usa un link firmado de 5 minutos; el link público `/r/<token>` (32 caracteres) devuelve solo ese PDF.
- **WhatsApp**: si el cliente no tiene teléfono, la hoja pide cargarlo (se normaliza a +549…), lo guarda y abre el chat. Cualquier usuario activo puede cargar el teléfono de un cliente (`actualizar_telefono_cliente`).
- **Prueba hidráulica vencida**: la pantalla no ofrece "Lo dejo en un cliente" y explica por qué; la base lo bloquea igual.
- **Cliente nuevo** (dueño): alta corta con nombre, dirección, teléfono, contacto, razón social, CUIT y si paga alquiler (por defecto no). La ubicación se toma en la primera entrega.
- **Next 16 conserva las pantallas al navegar** (Activity): escanear y la acción vuelven a cero al mostrarse de nuevo. Los menús leen la dirección dentro de `<Suspense>` para que las rutas con parámetros se puedan armar.

## 2026-12-12 · Fase 3

- **Tandas**: "Armar tanda nueva" crea la tanda (tipo, proveedor opcional, vuelta estimada opcional) y lleva a escanear los tubos que salen. Mandar un tubo suelto desde "¿Qué hacés con este tubo?" lo suma a la última tanda abierta de ese tipo. La tanda se cierra sola cuando vuelve el último tubo; si ya volvió alguno y faltan otros, la tarjeta dice cuáles en rojo.
- **Vuelta de prueba hidráulica**: primero se carga la fecha nueva (hoy por defecto) y la foto o PDF del certificado (uno por tanda, en `certificados/<tanda>/`); después se escanea cada tubo. La foto es opcional; la fecha no.
- **Tu camión**: los tubos "arriba" son los que están en el camión y cuyo último movimiento lo hizo ese usuario; lleno o vacío según si subió cargado o retirado de un cliente. "Cerrar el día" registra cada bajada al escanearla; lo que no se bajó queda en `jornadas_camion.faltantes` (de ahí lo toman los Avisos en la Fase 6) y el tubo sigue figurando en el camión hasta que se baje.
- **Hoja de vida**: vueltas del año = entregas del año; días promedio por cliente = estadías que empezaron en el año (las abiertas cuentan hasta hoy). "Ver en el mapa" abre Google Maps en el punto guardado. Los cambios de fecha de prueba se muestran en el historial con quién, cuándo y el motivo (desde `auditoria`). "Alquiler cobrado en [año]" se agrega en la Fase 4, cuando existan los cargos.
- **Etiqueta nueva**: PDF de 100 × 50 mm con Code 128 (juego C si es solo números de largo par; si no, B) generado sin librerías y verificado con el mismo lector de la app. El tamaño se cambia en `lib/etiqueta-pdf.ts` si la impresora usa otro rollo.
- **"Reportar un problema"** (empleado): abre WhatsApp al teléfono del negocio con "Hay un problema con el tubo X: ". El dueño, en cambio, tiene "Ver hoja de vida", y desde ahí "Dar de baja" con motivo y "Cambiar fecha de prueba".
- **Lista de tubos** (dueño): filtros con contador (todos, en clientes, llenos, vacíos, recarga/prueba/camión, prueba por vencer) y búsqueda por código, número grabado, cliente o gas; la búsqueda de la barra de compu cae acá. Los dados de baja no se cuentan. La tabla ancha de compu queda para la Fase 7.
- **Pantallas conservadas por Next** (Activity): las de escaneo vuelven a cero cada vez que se muestran (`useAlMostrar`).
- **Tests e2e**: 3 a la vez como máximo (un solo proyecto de Supabase para todo) y el test del camión usa al dueño para no abrirle una jornada al empleado mientras corren los de entrega y retiro.
- **Scripts `pnpm db:*`**: pasan por `scripts/supabase.mjs`, que carga `.env.local`.

## 2026-12-17 · Fase 8

- **Keep-alive**: `/api/salud` pide `Authorization: Bearer CRON_SECRET` (el cron de Vercel lo manda solo) y hace una consulta mínima. Cron diario en `vercel.json` a las 08:00 de Argentina.
- **Copias**: GitHub Action semanal (lunes 03:00) con `pg_dump` de public, auth y storage, más los archivos de los buckets (`scripts/backup-storage.mjs`, que también restaura). Artefacto privado por 90 días. La ida y vuelta de archivos se probó; la restauración completa en otro proyecto (10.9) queda para hacer antes de entregar (`docs/backups.md`).
- **Pulido**: tests de desbordes (1440, 1024, 390 y 320 px), letra grande a 390 px, axe sin problemas graves en las pantallas principales y el Inicio del dueño entra en 844 px. Se corrigió el contraste de la bajada del botón Escanear.
- **Manual**: `docs/manual-dueno.md` con capturas a 390×844 que se regeneran con `pnpm manual:capturas`.

## 2026-12-16 · Fase 7

- **Configuración** en una sola pantalla con secciones (en la compu, dos columnas): Tu negocio (nombre, teléfono y logo PNG o JPG en el bucket público `logos`; el remito usa ese logo si hay, si no el de la marca), Precios (alquiler y acarreo vigentes, precio nuevo con "Vale desde" y precios anteriores; la UI maneja solo los precios generales, como dice §6), Alquiler (días de un mes y meses sin cargo), Tipos de gas (agregar y ocultar; ocultar no cambia los tubos que ya lo tienen) y Avisos (umbrales y "No dejar entregar tubos con la prueba vencida"). Usuarios sigue en su pantalla.
- **Me olvidé la contraseña (dueño)**: desde Entrar, "Soy el dueño y me olvidé la contraseña" → mail de Supabase con link a `/auth/confirmar` → `/restablecer` (contraseña nueva) → clave. Siempre contesta lo mismo exista o no el mail. Los usuarios sin mail (empleados) reciben "pedile una contraseña nueva al dueño". El link hay que abrirlo en el mismo celu o compu donde se pidió. **Al publicar**: agregar la dirección de producción en Supabase › Authentication › URL Configuration (Site URL y Redirect URLs con `/auth/confirmar`).
- **Buscador de la compu y lector USB**: si lo escrito coincide exacto con un código o número grabado de un solo tubo, se abre su ficha; si no, la lista filtrada. Lo mismo con Enter en el buscador de la pantalla Tubos.
- **Tubos en la compu**: tabla (tubo, gas, dónde está, desde, días, estado, prueba hasta) con la fila elegida en `#F6D5C3` y la ficha al costado (Ver hoja de vida, Imprimir etiqueta).
- **Clientes en la compu**: lista fija a la izquierda (layout de `/clientes`) y detalle a la derecha, sin recargar. El detalle suma 4 indicadores: tubos, paga alquiler, meses cobrados este mes y saldo.

## 2026-12-15 · Fase 6

- **Avisos**: `avisos()` (security definer, filtra por rol) y la vista `v_avisos` encima. El empleado solo ve las pruebas vencidas. Se calculan al pedirlos, sin cron. Orden de urgencia: prueba vencida, deuda vencida, pagos a confirmar, faltantes del camión, tandas que no volvieron, prueba por vencer, parados y "¿Dónde está este tubo?".
- **Faltante del camión**: se avisa mientras el tubo no se haya vuelto a mover después del cierre (columna nueva `jornadas_camion.cerrada_en`, la pone un trigger). Así desaparece solo cuando aparece (8.8).
- **Tanda incompleta**: tanda abierta con tubos sin volver y vuelta estimada vencida. Las tandas se cierran solas al volver todos, así que "cerrada con faltantes" no se da.
- **Contador del menú**: se cuenta del lado del navegador en cada cambio de pantalla, para que coincida con Avisos (8.7).
- **Menú del empleado**: el Mapa es del dueño (decisión de la Fase 1). En su lugar el empleado tiene "Camión".
- **Recorrido**: paradas del día en `paradas`; `sumar_parada` no repite un cliente con parada pendiente y la suma al final; `ordenar_paradas` guarda el orden. Para reordenar se usan botones grandes Subir/Bajar en lugar de arrastrar: con una mano y al sol es más seguro. "Agregar parada" anota un pedido (retirar vacíos o llevar llenos, cantidad y nota) y lo suma. Entregar o retirar en ese cliente marca la parada hecha y cumple el pedido de ese tipo (trigger en `movimientos`). "Arrancar con Google Maps" usa la última parada pendiente como destino y las demás como waypoints (coordenadas, o la dirección si no tiene ubicación).
- **Pedidos en la ficha**: tarjeta amarilla "Pidió retirar N tubos hoy, HH:MM" con "Sumar al recorrido de hoy" o "Ya está en el recorrido de hoy".
- **Inicio del dueño**: "Para hoy" con el recorrido, hasta dos retiros pedidos, pruebas por vencer o vencidas, tubos parados y "Te deben" (suma de saldos positivos, igual que Cobros › Te deben). "En recarga" suma recarga y prueba hidráulica. En la compu: saludo, "Registrar un movimiento", 5 indicadores (con Te deben), "Para atender", "Últimos movimientos" y el recorrido al costado.
- **Inicio del empleado**: Escanear, "Tus entregas de hoy" (las paradas, tachadas cuando están hechas) y "Cargar un pago", que pide elegir el cliente.
- **Mapa**: un punto por cliente con tubos (círculo sin alquiler, cuadrado paga alquiler, rombo prueba por vencer o vencida); al tocarlo, tarjeta con cuántos tubos tiene, "Ver ficha" y "Sumar al recorrido". Los clientes sin ubicación quedan en la lista como "Sin ubicación".

## 2026-12-14 · Fase 5

- **Cargar factura** (`/clientes/[id]/factura`): número, fecha (hoy), vence (opcional), importe, período (`AAAA-MM`, opcional) y archivo. Desde el Cobro del mes llega con importe y período precargados ("Cargar factura" solo si ese mes no tiene factura). El número repetido para el mismo cliente se frena en la base (único por cliente) y se avisa "Ya existe la factura N° …".
- **Fotos**: se achican antes de subir (lado mayor 2000 px, JPG ~0,8 MB); los PDF van tal cual. Facturas en el bucket `facturas/{cliente}/`, comprobantes en `comprobantes/{cliente}/`. Se ven con links firmados de 10 minutos.
- **Cargar pago** (`/clientes/[id]/pago`): importe, medio (4 botones grandes), fecha, fecha de cobro si es cheque, comprobante y, solo el dueño, "¿A qué factura?" (por defecto automático a la más vieja). Si el pago supera la deuda, avisa y deja guardarlo como saldo a favor. El empleado lo carga desde la ficha del cliente; queda a confirmar con el aviso "Lo confirma [nombre del dueño]" (`nombre_duenio()`).
- **Cuenta corriente**: pestaña de la ficha (`?ver=cuenta`). Arriba "Te debe / Tiene saldo a favor / Está al día" y la vencida más vieja; después facturas y pagos, el más nuevo arriba, con el saldo después de cada uno (los pagos sin confirmar, rechazados o borrados no bajan el saldo). "Borrar pago" pide motivo (anular_pago) y queda tachado como "Borrado".
- **Cobros**: tres pestañas: Alquiler del mes, Te deben (el más atrasado arriba, con "Debe desde" y días de atraso, y Recordarle por WhatsApp con la factura más vieja pendiente) y Pagos a confirmar (con la foto, quién lo cargó, Confirmar o Rechazar con motivo; la pestaña muestra cuántos hay).
- El aviso de deuda vencida (6.13) y el "Te deben" del inicio (6.15) van con los avisos y el inicio de la Fase 6.

## 2026-12-13 · Fase 4

- **Cálculo en la base**: `cargos_alquiler`, `cargos_acarreo` y `cobro_mes` (solo dueño). La condición del cliente se toma de `clientes_alquiler_hist` el día en que se cumple cada mes; el precio, de `alquiler_mes_propio` vigente ese día o de la tarifa vigente ese día (la de su gas y capacidad gana sobre la general). Los casos A–H, los totales de noviembre y diciembre, el cambio de precio (5.10) y el mes sin cargo (5.13) se prueban contra la base real.
- **Mes en curso**: el alquiler suma los meses que se cumplen hasta hoy (§8.2: "o hoy, si sigue"); la pantalla lo aclara. Los tests fijan "hoy" con el parámetro `p_hoy`.
- **Meses sin cargo**: se usa el mayor entre el que se copió a la estadía al entregar (§8.2) y el de la configuración actual, para que la prueba 5.13 baje el alquiler de diciembre sin tocar estadías y volverlo a 0 lo deje como estaba.
- **Facturado**: un cliente figura con factura del mes si tiene una factura con período `AAAA-MM` (el formulario de factura de la Fase 5 lo completa así).
- **Cobros**: por ahora la pantalla muestra el cobro del mes (selector con flechas, 4 indicadores, "No incluye el gas", fila por cliente que se abre con el detalle de acarreos y meses, Excel). Las pestañas "Te deben" y "Pagos a confirmar" se suman en la Fase 5.
- **Excel**: hojas Resumen (con fila Total y "No incluye el gas."), Acarreos y Alquiler; montos con formato `"$" #,##0`, fechas `dd/mm/aaaa`, encabezados en negrita y fila de encabezado fija.
- **Clientes**: lista con buscador sin tildes ("herre", "cerveceria"). Ficha del dueño: iniciales, WhatsApp, Llamar, Cómo llegar, condiciones con "Cambiar" (sí/no y precio propio opcional, vale desde hoy) y tubos con barra de días y filtro "Se cumple esta semana" (faltan 7 días o menos) si paga alquiler, o "Hace N días" (en rojo desde el umbral de tubo parado) si no paga. El empleado ve nombre, dirección, acciones y los códigos de los tubos, sin condiciones ni montos. La pestaña Cuenta corriente llega en la Fase 5; el pedido pendiente, en la 6.
- **Hoja de vida**: suma la franja "Alquiler cobrado en [año]" (`alquiler_tubo_anio`).

## 2026-12-11 · Deploy

- El deploy en Vercel (previews por fase) queda para más adelante, cuando lo pida el cliente. Las fases cierran con tests, commit y push.

## 2026-12-11 · Revisión de entrega

- **Sin conexión**: el cliente de Supabase del navegador falla al toque si el celu no tiene red y corta a los 25 s con red mala (las subidas de archivos no se cortan). Al volver la señal la app no recarga la página (`reloadOnOnline` apagado): recargar borraba lo cargado, firma incluida. El botón de guardar dice "Reintentar" cuando el error fue la señal.
- **Una sola acción naranja por pantalla**: las acciones secundarias (los "Guardar" de cada sección de Configuración, "Llegó" en Tandas, "Confirmar" en Pagos a confirmar, "Ver hoja de vida" en la compu) van en negro. El botón central de escanear del menú sigue naranja, como en la maqueta.
- **Filas de lista angostas**: el cartel de la derecha ocupa como mucho el 45 % del ancho; si la fila mide menos de 320 px pasa abajo del texto.
- **404 propia** en castellano con "Volver al inicio".

## 2026-12-12 · Revisión de entrega, segunda vuelta

- **Error del mapa ("This page couldn't load")**: con `cacheComponents`, Next 16 no desmonta la pantalla al salir: la esconde en un `<Activity>` y al volver le vuelve a correr los efectos. react-leaflet borraba el mapa al esconderse y al volver usaba el mapa borrado (`_leaflet_pos` de undefined, "Map container is being reused by another instance"). Se sacó react-leaflet: `MapaLeaflet` usa Leaflet directo, crea su propio `<div>` y su instancia en cada montaje, y al desmontar frena animaciones, saca listeners y la borra.
- **Red de seguridad**: `app/error.tsx`, `app/(app)/error.tsx` y `app/global-error.tsx` en castellano ("Algo no anduvo", "No se perdió nada de lo que cargaste.", Reintentar e Ir al inicio). Reintentar usa `retry()` de Next 16 (vuelve a pedir los datos y dibuja; `reset()` solo borraba el estado). El mapa tiene su propio límite: si falla, "No se pudo cargar el mapa" con Reintentar y la lista sigue.
- **Registro de errores** en `errores_app` (insertan los logueados con su id, lee solo el dueño, nadie modifica ni borra). Se guarda ruta, mensaje y stack sin mails, teléfonos, CUIT, tokens ni la fila que copia Postgres, recortado a 4 KB, como mucho 15 por carga de página y sin repetir. Los últimos 20 se ven al final de Configuración.
- **Pines**: color + forma = alquiler (círculo verde `ok` sin alquiler, cuadrado azul `marca` paga alquiler); la prueba hidráulica va aparte con anillo de 3 px y "!" ámbar (por vencer) o rojo (vencida), sin cambiar forma ni color. Borde blanco de 2 px (3 px el elegido, más grande y con sombra sólida). Contraste contra el mapa de OpenStreetMap (tierra #f2efe9 / calle blanca / parque / agua): verde 5,5 / 6,4 / 5,4 / 4,0; azul 4,6 / 5,3 / 4,5 / 3,3; rojo 5,7 / 6,6 / 5,6 / 4,1; ámbar 3,3 / 3,7 / 3,2 / 2,3. El ámbar contra el agua no llega a 3:1, pero el anillo va pegado al borde blanco (3,7:1) y siempre con el "!".
- **Tarjeta del cliente del mapa** fuera del mapa: debajo en el celu, en la columna derecha en la compu. Al tocar una fila del celu la pantalla sube al mapa; al tocar un pin, la fila se resalta y, si la lista tiene su propio scroll (compu), se desplaza hasta ella. En el celu no se mueve la pantalla al tocar un pin, para no sacar el mapa de la vista.
- **Mapa del empleado**: sin datos de alquiler, los pines van en azul marino neutro y sin leyenda (igual que los sugeridos de "¿Dónde lo dejás?").
- **Encabezado del celu** sólido (`papel`) y pegado arriba, con una línea de 1 px recién cuando el contenido pasa por debajo. La zona del notch tiene una franja fija del mismo color. Se sacaron todas las transparencias de barras y chips sobre la cámara; los velos de BottomSheet y ConfirmDialog quedan (tapan la pantalla de atrás a propósito).
- **Inicio sin scroll a 390 × 664 y 375 × 667**: saludo en tamaño `display`, Escanear más bajo, tiles más bajos con etiquetas cortas en el celu ("Clientes", "Recarga"), filas de "Para hoy" de 48 px en un solo renglón (un nombre largo termina en "…") y como mucho 4 filas: recorrido, lo primero pendiente (los retiros pedidos van primero, prueba 8.9), "N cosas más para revisar" (lleva a Avisos) y "Te deben".
- **Cargar varios clientes**: desde una planilla (.xlsx o .csv), no desde PDF. Cada PDF viene armado distinto y leerlo bien necesita IA, que tiene costo y está fuera del alcance; la planilla es confiable y gratis. El `.xls` viejo no se lee (exceljs no lo soporta y la librería que sí lo hace en npm tiene fallas de seguridad sin arreglar): se pide guardarlo como .xlsx. Repetidos por nombre normalizado (sin tildes, mayúsculas, signos ni S.A./S.R.L./S.A.S.) o por CUIT, contra la base y dentro del archivo; el CUIT se valida con su dígito verificador. La base vuelve a revisar todo en `importar_clientes(jsonb)`: una transacción, solo el dueño, idempotente, hasta 2000 filas. La barra de progreso es continua (una sola llamada a la base, no por partes).
- **Cliente rápido**: desde "¿Dónde lo dejás?" › "Cliente nuevo" se piden solo nombre y teléfono. La ubicación ya la guardaba la base en la primera entrega; la dirección se completa en ese momento con Nominatim de OpenStreetMap (gratis, sin clave, el mismo proveedor de los mapas; una sola consulta por cliente nuevo). Si no hay señal queda vacía y se carga desde la ficha.
- **Compartir hacia la app (facturas, 2026-12-13)**: `share_target` en el manifest (POST multipart, campo `archivos`, PDF e imágenes) hacia `/compartir/factura`. Lo atiende el service worker: guarda los archivos en IndexedDB del celu (`lib/compartidos.ts`) y abre `/facturas/compartida` (solo dueño). Así no se suben al servidor sin sesión: si no hay sesión o falta la clave, el login vuelve a esa pantalla y los archivos siguen en el celu. Los que no se cargan se borran solos a los 7 días. Si el POST llega al servidor (service worker todavía no activo), no se guarda nada y la pantalla pide compartirlo de nuevo. Varios archivos: de a uno, eligiendo el cliente en cada uno, con «descartar este archivo». Solo Android con la app instalada: iPhone no soporta `share_target` y queda «Elegir PDF». El empleado no carga facturas: si comparte, la app lo manda al Inicio.
- **Elegir de mis contactos** solo donde el navegador tiene Contact Picker (Chrome en Android). En iPhone y en la compu el botón no aparece.
- **Saludo del Inicio en un renglón**: el test de "Inicio sin scroll" pasaba de mañana y fallaba de tarde, porque "Buenas tardes, Rubén." partía en dos renglones. El saludo sigue en `display` (33 px mínimo, §5.2) con letras un poco más juntas (-0,035 em): "Buenas noches, Rubén." entra en un renglón a 390 px. A 375 px sigue partiendo, y entra igual con la fecha de interlineado ajustado, Escanear 4 px más bajo y tiles 4 px más bajos. El test mide siempre con "Buenas noches", así no depende de la hora.

## 2026-12-13 · Revisión de QA como dueña

- **Recuadros de "Tus tubos"**: los cuatro más el camión suman el total. "Mi camión: N" muestra cuántos van arriba. Un lleno con la prueba vencida no se puede entregar: no cuenta en "Llenos" sino en "Recarga y prueba" (recarga + prueba + llenos vencidos). Los recuadros se tocan y abren Tubos con el mismo filtro (`?filtro=`); la lista de Tubos usa los mismos grupos y suma "En el camión". El filtro de prueba se llama "Prueba vencida o por vencer", porque incluye las dos.
- **"Nadie te debe"** solo cuando no hay deudas ni nada sin facturar. Si no hay deudas pero el mes tiene alquiler o acarreo sin factura, dice "A facturar: $X" y lleva a Cobros.
- **Las facturas siguen siendo a mano (§8.3)**: el alquiler y el acarreo del mes no generan deuda solos en la cuenta corriente. La deuda nace cuando se carga la factura hecha en el Facturador Móvil. Así la cuenta corriente coincide con lo facturado de verdad.
- **"Alquiler generado"** en la hoja de vida del tubo (antes "cobrado"): es lo que sumó a los cobros, no lo que se cobró.
- **Avisos**: el contador es el total para atender (§8.4), no "sin ver". Baja cuando se resuelve el aviso, no al entrar. Su nombre accesible pasó a "Avisos: N para atender". "N pruebas por hacer" y "N tubos parados" abren Avisos filtrado (`?ver=prueba`, `?ver=parado`) con "Ver todos los avisos".
- **Navegación en el celu**: la barra de abajo sigue como dice §5.4 (Hoy, Mapa, Escanear, Clientes, Avisos). Tubos, Cobros, Recorrido y Tandas se suman al Menú, junto a Configuración. Las pantallas que no están en la barra (Tubos, Cobros, Recorrido, Camión, Tandas, Configuración) tienen "‹ Hoy" arriba en el celu. El Mapa es una pestaña de la barra y no lleva volver. La ficha del tubo vuelve a donde estabas (cliente, Avisos o Tubos) con `?desde=`.
- **Paradas**: tocar una parada abre sus opciones: "Marcar como hecha" / "Volver a pendiente", cambiar la cantidad del pedido y "Quitar del recorrido" (borra también el pedido pendiente). En la base: `marcar_parada`, `quitar_parada` y el trigger `pedidos_retiro_valido`, que no deja pedir retirar más tubos de los que tiene el cliente (`retiro_mas_que_tubos`, `retiro_sin_tubos`). Los errores van al lado de cada campo, y la cantidad solo acepta números.
- **"Lo retiro lleno"** (el cliente lo devuelve sin usar): `retirar_lleno` hace un retiro normal (cierra la estadía y el alquiler se calcula igual) y deja el tubo en "lleno". Si hay día de camión abierto queda arriba, y un movimiento de ajuste hace que al bajarlo vuelva lleno. Si el tubo ya está en un cliente, "Lo dejo en un cliente" pasa a decir "Pasarlo a otro cliente".
- **Ubicación del cliente**: en Cliente nuevo y en Editar, "Buscar la dirección" (Nominatim, gratis, con preferencia por la zona de Pilar), "Estoy en el cliente" (GPS) o tocar el mapa. El Mapa explica cuántos clientes tienen tubos, cuántos no tienen ubicación y que los que no tienen tubos no salen.
- **Editar y desactivar cliente**: "Editar" en la ficha del dueño (datos, teléfono, ubicación; el alquiler sigue con "Cambiar", que guarda desde cuándo). "Desactivar" pone `activo = false` y solo deja si no tiene tubos. El historial y la cuenta corriente quedan.
- **WhatsApp desde la ficha**: abre el chat con "Hola X, ¿cómo va? Te escribo de [negocio]. Tenés N tubos nuestros: …" (los códigos, si son 6 o menos).
- **Escanear**: el teclado del número grabado tiene teclas de 56 px y "Buscar tubo" queda fijo abajo de la hoja. Anda con el teclado físico: números, borrar y Enter, y si llega una letra pasa al código completo. En Escanear y en el escaneo en serie, un lector USB o Bluetooth que escribe el código y manda Enter lo busca directo. Mientras la cámara arranca se ve "Si el celu te pregunta, tocá «Permitir»".
- **Mismo nombre para lo mismo**: "Paga alquiler" en el celu y en la compu (antes "Cobrando" en la compu, §9 decía "cobrando"). La leyenda del mapa suma "Prueba vencida".
- **Códigos de tubo**: se muestran como están en la etiqueta. §2 dice que el patrón es P + número grabado + WP, pero que no todos lo cumplen. Los del seed `1150333` y `1150334` son así a propósito, y la búsqueda encuentra los dos formatos por número grabado.
- **Carga**: el mapa muestra "Cargando el mapa…" mientras baja y las pestañas del cliente muestran una ruedita mientras cambian. En Configuración, el nombre del negocio viene ya escrito en el HTML: no aparece vacío un instante.

## 2026-12-13 · Revisión de QA como dueña, segunda tanda

- **El globito de Avisos cuenta solo lo nuevo** (pedido de la dueña; cambia §8.4, que decía el total). Al entrar a Avisos, lo que ves queda visto y el globito vuelve a 0. Adentro de Avisos se ven todos igual. Lo visto se guarda en cada celu o compu (localStorage, sin tabla nueva). Un tubo que vuelve a quedar parado en otra estadía cuenta como nuevo, porque la clave lleva la fecha.
- **Tubo parado de un cliente que ya está en el recorrido de hoy**: se muestra con "En el recorrido de hoy" (también después de recargar), pero no suma al globito, ni a "N tubos parados" ni a "Para atender". `avisos()` devuelve `en_recorrido`.
- **Acciones directas en Avisos**:
  - "Mandar a prueba" en la prueba vencida o por vencer de un tubo en el galpón o el camión. Lo suma a la tanda de prueba abierta, o arma una. Un tubo en prueba hidráulica ya no avisa la prueba: lo sigue el aviso de tanda.
  - "Posponer 7 días" y "Ya lo sé" en el tubo parado (`posponer_aviso`, tabla `avisos_pospuestos`). "Ya lo sé" vale mientras siga en esa estadía: si lo retiran y vuelve a quedar parado, avisa de nuevo.
- **"Llevar llenos" no pide más de los que hay**: llenos en el galpón con la prueba al día, más los del camión. Lo controla la base (trigger `pedidos_entrega_valida`) y el formulario muestra cuántos hay.
- **Tubo con la prueba vencida en "¿Qué hacés?"**: el botón naranja es "Lo mando a prueba hidráulica" y el estado va en rojo ("Lleno, en tu galpón · prueba vencida").
- **Tandas vacías**: "Borrar tanda" en las que no tienen tubos (`borrar_tanda_vacia`). Si armás una y salís sin escanear ninguno, se borra sola.
- **Camión con tubos de otro día**: aviso "Quedó 1 tubo de otro día arriba del camión. ¿Cerrás el día?", que lleva a Cerrar el día.
- **Cuenta corriente**: si el mes tiene alquiler o acarreo sin factura, abajo del saldo va "Pendiente de facturar: $X (diciembre 2026). Se suma a la deuda cuando cargues la factura." El saldo sigue siendo solo lo facturado (§8.3).
- **Recorrido**:
  - Cada parada dice qué hacer con las palabras de "Agregar parada" ("Retirar 2 vacíos", "Llevar 3 llenos"). Una parada sin pedido (sumada desde Avisos) dice "Sin pedido: tocá para anotarlo", y en sus opciones se anota.
  - "Agregar parada" no ofrece clientes que ya tienen parada pendiente hoy.
  - El "Listo" sale cuando la parada ya se ve; mientras tanto, "Agregando X…".
- **Pantallas**:
  - Inicio del celu: debajo de "Tus tubos" van "Para atender" (3) y "Últimos movimientos" (5), igual que la compu. Lo de arriba sigue entrando sin scroll.
  - Desde 768 px (tablet), el Inicio usa el diseño de la compu, con el encabezado y el menú del celu. Token `--breakpoint-tablet`.
  - Celus de menos de 360 px, o con letra grande en uno de menos de 400 px: los recuadros pasan a 2 × 2 y no se parten palabras. Las filas de "Para hoy" bajan de renglón en vez de cortarse con "…", y el nombre del encabezado va en dos renglones.
  - Todos los recuadros de "Tus tubos" iguales: ninguno en oscuro.
  - El código del tubo como título achica la letra (`--text-codigo-titulo`) en vez de cortarse.
  - En Clientes, "Paga alquiler" va debajo de la dirección.
  - Los filtros de Tubos van en una fila que se desliza de costado (en la compu, todos a la vista).
  - En la lista del Mapa, "1 tubo · Paga alquiler" es un solo texto: el "·" no queda colgando.
  - En la ficha del tubo: "Lleva N meses de alquiler generados".

## 2026-12-13 · Revisión de QA, tercera tanda

- **Avisos vistos en la base, por usuario** (tabla `avisos_vistos`, RLS "cada uno lo suyo"). Reemplaza lo de la segunda tanda, que los guardaba solo en el navegador.
  - Al entrar a Avisos, `marcar_avisos_vistos` guarda las claves que se muestran. Son las mismas claves `tipo|tubo|ref|cliente|fecha`.
  - El globito cuenta los activos que ese usuario no vio. Que el empleado vea un aviso no lo marca para el dueño.
  - localStorage queda como copia, para que el globito cambie al instante. Cuando llega la base, manda la base.
  - No se migra lo que había en cada celu: todavía no hay usuarios reales.
  - Lo visto hace más de 90 días lo borra el cron diario que ya existía (`/api/salud`). Un aviso que sigue activo renueva su fecha cada vez que se mira.
  - **"Posponer 7 días" y "Ya lo sé"** (`avisos_pospuestos`, con `created_by`, `hasta` y `para_usuario`): si lo hace el dueño, vale para todo el negocio; si lo hace el empleado, se le esconde solo a él. El empleado nunca le esconde un aviso al dueño.
- **Tandas con estado: armando (por salir) → afuera → volvió** (`tandas.estado`).
  - `registrar_movimiento` suma los envíos solo a una tanda que se está armando, y si no hay arma una. Con una tanda que ya salió da `tanda_ya_salio`.
  - El botón **"Salió la tanda"** de la tarjeta (`tanda_salio`) pregunta la fecha (hoy por defecto, hasta 60 días atrás) y la pasa a afuera. "Llegó…" aparece solo afuera.
  - Una tanda afuera no ofrece "Sumar tubos": explica que los nuevos van a una tanda nueva.
  - El aviso de tanda atrasada cuenta solo las que están afuera.
  - Las que ya existían quedaron afuera si tenían tubos el día que figura como salida; si no, quedaron armando. Datos de prueba corregidos:
    - la del 12/12, que estaba vacía y a la que "Mandar a prueba" le sumó P1088765WP, quedó armando;
    - la del 11/12 con P1130291WP quedó afuera;
    - se borraron las dos vacías del 11/12.
  - "Mandar a prueba" dice a qué tanda va ("Se suma a la tanda que estás armando" / "Se arma una tanda nueva"). Si hay más de una armándose, pregunta a cuál.
- **Prueba por vencer al entregar.** En "¿Qué hacés?", si la prueba vence dentro de los días de aviso (Configuración, 60), sale en amarillo: "La prueba vence el 31/12/2026 (en 18 días)." Si vence dentro del valor nuevo de Configuración **"Días antes del vencimiento para dejar de entregar"** (`dias_ph_entrega`, 30 por defecto):
  - lo primero es "Lo mando a prueba hidráulica";
  - entregar o cargar al camión pide confirmación en la base ("La prueba vence en 18 días y se le va a vencer en el cliente. ¿Lo entregás igual?"). Vale para todos los flujos.
  - El escaneo en serie (cargar el camión) ahora tiene un botón para confirmar ("Cargarlo igual").
  - El empleado no lee la configuración: los plazos le llegan con `plazos_prueba()`.
- **Tablet: opción (a).** Hasta 1023 px, el diseño del celu, con "Para hoy", "Mi camión" y los movimientos como lista. Entre 768 y 1023 px la columna se estira hasta 640 px, centrada. Se quitó `--breakpoint-tablet`. El de la compu queda desde 1024 px.
- **Logo:** el nombre nunca se parte (`white-space: nowrap`). Con menos de 360 px, o con letra grande y menos de 400 px, queda solo el ícono; el nombre sigue para el lector de pantalla.

## 2026-12-14 · Tubos trabados "en prueba" sin tanda (error de los tests)

- **Qué pasó.** El test nuevo de tandas (13/12) mandó un tubo a prueba sin elegir tanda. La base lo sumó a la única tanda que se estaba armando, la del 12/12 de la QA. Al limpiar, el test borró por `tanda_id` los movimientos, los ítems y la tanda. Así se llevó la salida a prueba de P1088765WP y la de P1140210WP, que la QA había mandado mientras corrían los tests. Los dos quedaron "en prueba" sin tanda y sin movimiento. No fue `supabase/limpiar-datos-prueba.sql`, que no se corrió.
- **Corrección de datos.** Según la auditoría, los dos estaban llenos en el galpón. Volvieron a `galpon_lleno` con un movimiento `ajuste` que lo explica. No se borró ni se inventó ningún movimiento: la salida a prueba no se reconstruyó.
- **Limpieza de los tests** (`tests/limpieza.ts`):
  - borran solo lo de sus propios tubos;
  - borran solo las tandas que armaron y quedaron vacías, comparando contra una foto de las que había antes.
  - La foto reemplaza a la hora porque el reloj de la compu estaba 3 minutos adelantado respecto de la base.
  - Borrar una tanda borra sus ítems en cascada: por eso nunca se borra una ajena.
- **Chequeo de integridad.** Lo hacen `supabase/chequeo-integridad.sql` (solo lee; se corre en el editor SQL y tiene que dar 0 filas) y `tests/integridad.ts`, con la misma regla. Revisa que no haya:
  - tubos en prueba o recarga sin tanda abierta;
  - tubos cuyo estado no coincide con su último movimiento;
  - tubos sin movimientos.
  - Lo corren el test RLS `integridad` y el final del recorrido completo.
- **P1120455WP no salía en Avisos:** tenía un "Ya lo sé" del usuario dueño del 13/12 a las 22:23, en medio de la corrida de tests. Ningún test pospone tubos de la semilla, así que pudo ser un click en la app; igual se borró. Tests y QA usan el mismo usuario dueño, así que no se puede saber quién fue.
- **"Desde hoy" en la lista y "desde el 13/12" en la ficha:** la lista cortaba la fecha en UTC. Ahora usa `fechaAr()`.
- **Recorrido completo con clicks** (`tests/e2e/recorrido-completo.spec.ts`):
  - **Dueño:** avisos, entrega y retiro con firma, prueba por vencer, tanda a prueba y a recarga, camión.
  - **Empleado:** entrega y pago a confirmar.
  - **Al final:** la confirmación del dueño, la limpieza y el chequeo de que no quedó nada.

## 2026-12-14 · Revisión como empleado

- **Mismo estado para el dueño y el empleado.** P1088765WP figuraba "En prueba hidráulica" para el dueño y lleno para el empleado. La base tenía un solo estado: el dueño lee `tubos` y el empleado `v_tubo_publico`, y los dos daban `galpon_lleno` desde la corrección de la mañana. Lo del dueño era una pantalla de antes. Se verificó en los 12 tubos (tabla, vista del dueño, vista del empleado y búsqueda del escaneo) y quedó como test RLS (`integridad`).
- **"Ver tubo" en Avisos:** el empleado va a "¿Qué hacés con este tubo?" (`/tubos/[id]/accion`), porque la hoja de vida es del dueño.
- **Cliente rápido para el empleado:**
  - En "¿Dónde lo dejás?", "Cliente nuevo" aparece para los dos y lleva a `/visita/cliente/nuevo` (solo nombre y teléfono).
  - Guarda con `crear_cliente_rapido()`: el empleado sigue sin poder escribir la tabla `clientes` ni abrir `/clientes/nuevo`.
  - La ubicación la guarda la base con la primera entrega. La dirección por GPS sigue siendo solo del dueño, porque el empleado no puede editar clientes.
- **Rutas del empleado, todas iguales.** Dentro de `/tubos` y `/clientes` puede abrir solo:
  - "¿Qué hacés con este tubo?";
  - la lista de clientes;
  - la ficha simple del cliente;
  - "Cargar un pago".
  - Todo lo demás lo manda al Inicio, exista o no: antes `/clientes/cargar` daba 404.

## 2026-12-14 · Escáner en iPhone (no leía nada)

- **Reproducido:** Chrome sin `BarcodeDetector` nativo (usa zxing, como Safari) y con una cámara falsa que filma la etiqueta P1110087WP: el escáner anterior no la leía en 15 s.
- **Revisión, en el orden pedido:**
  - **a) .wasm:**
    - Ya se servía desde `/public/zxing/` (no desde un CDN) y es idéntico al de zxing-wasm 3.1.8. El service worker lo guarda (CacheFirst).
    - La app no tiene CSP, así que nada bloquea `wasm-unsafe-eval`.
    - Lo que faltaba es saber si cargó: si fallaba, el error se tragaba en silencio. Ahora queda en el diagnóstico.
  - **b) Recorte:** la conversión con `object-fit: cover` está bien, pero no se puede asegurar en todos los iPhone. Ahora alterna: un análisis la zona del marco (con más margen) y otro el cuadro completo reducido a 1280 px.
  - **c) Formatos:** solo Code 128 y QR, con zxing-wasm directo (sin el ponyfill) y `tryHarder`, `tryRotate` (etiqueta de costado), `tryInvert` y `tryDownscale`.
  - **d) Una sola lectura:** si tiene el formato de las etiquetas (P…WP), alcanza en todos los celus. Lo demás sigue pidiendo dos iguales seguidas.
  - **e) Ritmo:** el video ya tenía `playsinline` y `muted`. El bucle anterior lanzaba un análisis cada 100 ms sin esperar al anterior, y en el iPhone se pisaban (además el lienzo se redibujaba mientras zxing lo leía). Ahora hay un análisis por vez, unos 5 por segundo, sobre una copia de los píxeles.
- **Modo diagnóstico** `/escanear?debug=1` (solo dueño). Muestra:
  - detector y versión;
  - si el .wasm cargó y en cuánto, o el error;
  - la resolución real del video;
  - los análisis por segundo y cuánto tarda cada uno;
  - la zona analizada, con un recuadro en pantalla;
  - el último resultado y el último error;
  - el navegador.
  - "Copiar el diagnóstico" lo deja listo para mandar por WhatsApp.
- **Tests:** `escaner-zxing` (derecha) y `escaner-zxing-girada` (90°). Generan el video Y4M con `tests/e2e/video-etiqueta.ts` y tienen que leer en menos de 3 s.

## 2026-12-14 · Escáner: avisos mientras arranca y etiqueta curvada

- **"Parece que no anda":** el escáner leía, pero el lector tarda unos segundos en prepararse (en el iPhone, la primera vez) y la pantalla no lo decía.
  - Debajo del marco ahora dice "Abriendo la cámara…", después "Preparando el lector, un momento…" y, cuando de verdad lee, "Buscando el código…" con la línea que corre. Antes la línea corría desde el principio.
  - Si el lector no carga: "No se pudo preparar el lector: escribí el número".
  - **Precarga:** `PrecargarLector` (en `AppShell`) prepara el lector a los 2,5 s de abrir cualquier pantalla. Al llegar a Escanear ya está listo. En los celus con lector nativo no descarga nada.
- **Etiqueta en el hombro del tubo** (foto de la QA `public/gas2.jpeg`, P1130291WP): inclinada, curvada y con barras muy bajas para su largo. zxing lee esa etiqueta solo derecha: con 8° ya no.
  - En la zona del marco se prueba girada de a 6°, hasta ±30°, todos los ángulos que entren en ~120 ms por análisis. El celu lento prueba menos por vez y el rápido más.
  - El margen alrededor del marco pasó de 0,5 a 0,75.
  - En la simulación, con barras de 3 px o más (el celu a un palmo de la etiqueta) se lee hasta ~30° de inclinación con curva. Con barras de 2 px no se lee.
  - **La foto que mandó la QA no se lee con nada:** a 720 px de ancho las barras finas miden ~1,4 px y están borrosas. Con la cámara de verdad y el celu cerca hay muchos más píxeles.
  - Test `escaner-zxing-curvada`: video vertical de 720 × 1280 con la etiqueta inclinada 20° y curvada. Sin los giros falla.
- **Para más adelante (no implementado, a decidir):** si en la calle cuesta, la etiqueta se puede imprimir con barras más altas o con un QR al lado, que se lee en cualquier ángulo y con menos resolución.

## 2026-12-14 · Cargar varios clientes ampliado

- **Formatos:** se pueden subir varios archivos a la vez. La pantalla dice: "Podés subir: la planilla modelo, una planilla tuya (Excel o CSV), facturas del Facturador Móvil (PDF) o el archivo de ventas del Facturador Móvil (.txt)."
  - **Facturas de ARCA en PDF:** se leen con pdf.js, sin IA ni servicios pagos (`lib/importar-fuentes.ts`).
    - Sale el receptor: "Apellido y Nombre / Razón Social", CUIT o DNI, domicilio y condición frente al IVA.
    - El emisor se distingue porque su bloque va junto a "Ingresos Brutos" y "Domicilio Comercial".
    - Domicilio "Calle 123 - Pilar, Buenos Aires" → dirección "Calle 123" y localidad "Pilar".
    - Un cliente por documento: las copias ORIGINAL, DUPLICADO y TRIPLICADO no se repiten.
    - Consumidor final sin documento: no se carga.
    - Con DNI: queda en notas ("DNI 28123456"), porque el campo es CUIT.
  - **.txt de ventas:** diseño del Régimen Informativo de Compras y Ventas (RG 3685), de ancho fijo. Es el mismo diseño del Libro IVA Digital.
    - Código de documento 80/86 → CUIT; 96 → DNI en notas; 99 → no se carga.
    - **A confirmar con un archivo real del Facturador Móvil:** si el que exporta tiene otro diseño, hay que ajustar las posiciones.
  - **Otros PDF:** si tienen una fila de encabezados con "Nombre", "Cliente" o "Razón social", se leen como planilla, ubicando cada celda en su columna por posición. Si no, cada renglón con un CUIT válido es un cliente.
    - Sin texto (escaneado o foto) o sin nada reconocible: "No pudimos leer este PDF. Probá con la planilla modelo o con las facturas del Facturador Móvil."
    - Plazo de 30 s por archivo: la pantalla nunca queda cargando.
- **Campos nuevos del cliente:**
  - email, localidad y condición frente al IVA son columnas nuevas.
  - El precio de alquiler propio ya existía (`alquiler_mes_propio`).
  - Del link de Google Maps sale la ubicación. Los links cortos (maps.app.goo.gl) los resuelve `/api/maps`: con sesión iniciada y solo hacia dominios de Google. El link no se guarda.
  - En Cliente nuevo, lo opcional va en "Más datos (opcional)", plegado.
  - El precio propio aparece solo si paga alquiler. Al editar se cambia desde la ficha ("Cambiar"), que guarda desde cuándo.
- **Columnas desconocidas:** cada una tiene "«Encabezado»: esta columna es [campo / Notas / Ignorar]".
  - Si no se elige nada, va a Notas como "Encabezado: valor", para no perder datos.
  - Lo elegido se guarda en `negocio_config.mapeo_columnas` (para todo el negocio) y viene elegido la próxima vez.
- **Ya existe:** si el archivo trae datos que le faltan al cliente, la fila ofrece "Completar los datos que faltan: CUIT, localidad…" (marcado).
  - `completar_clientes(jsonb)` solo llena lo vacío y nunca pisa.
  - La ubicación se completa solo si no tiene ninguna.

## 2026-12-14 · Revisión completa (segunda pasada)

- **Lleno con la prueba vencida:**
  - Cuenta en "Llenos" en todos lados. El recuadro dice "N no se puede(n) entregar".
  - "Recarga y prueba" cuenta solo lo que está afuera.
  - En la lista, la tabla y la hoja de vida se ve en rojo: "Prueba vencida · no se puede entregar" (`estadoVisible`).
  - Reemplaza la decisión anterior, que lo contaba en "Recarga y prueba".
- **Parada hecha:** un tubo parado en un cliente cuya parada de hoy ya está hecha vuelve a contar en Avisos (función `avisos()`).
- **Corrección de los dos ajustes:**
  - Se cambió el texto de los dos movimientos de ajuste (P1088765WP y P1140210WP) a "Corrección de datos: vuelve a lleno en el galpón.". Solo el texto; no se borró nada.
  - En pantalla, el tipo "Ajuste" ahora dice "Corrección".
- **Tubos 1150333 y 1150334:**
  - Son de la carga inicial de prueba (seed, "Carga inicial de prueba"), como el resto del seed.
  - No se borran ahora: los usan los tests.
  - Se van con `limpiar-datos-prueba.sql` antes de la entrega.
- **Tests y uso real:** hay una sola base (CLAUDE.md), así que los tests y la QA la comparten.
  - Cada test lleva su marca y verifica al terminar que no quedó nada.
  - Conviene correr la suite cuando nadie esté usando la app.
- **Cobros:**
  - Pestañas "Este mes · Te deben · A confirmar".
  - No se pasa del mes actual.
  - Arriba, el total y una línea con el detalle; "Bajar a Excel" al final.
  - Las tarjetas tienen flecha y el botón "Cargar factura" visible.
  - Sin facturas impagas pero con algo para facturar: "No hay facturas impagas. Para facturar este mes: $…".
- **Inicio:**
  - "Recorrido de hoy: N de M hechas".
  - Sin teléfono del negocio, una fila lo pide (también en Configuración).
  - En el celu, "Para atender" muestra solo lo que "Para hoy" no dice.
  - Los recuadros van en 2 × 2 debajo de 430 px.
  - En la compu, los avisos van en una sola lista, del más grave al menos grave.
  - En los movimientos sin cliente, la columna dice dónde quedó el tubo.
- **Configuración:**
  - Es una lista de secciones (Tu negocio, Precios, Alquiler, Tipos de gas, Avisos, Usuarios). Cada sección tiene su pantalla (`/configuracion/[seccion]`) con un solo "Guardar".
  - Textos nuevos: "Cada cuántos días se cobra un mes de alquiler" y "Meses sin cobrar al entregar".
  - El logo muestra el actual y "Cambiar logo".
- **Pantalla de clave:**
  - "¿No sos …? Entrar con otra cuenta" cierra la sesión sin borrar la clave de ese usuario.
  - En pantallas bajas (760 px o menos de alto) hay menos aire y las teclas son más bajas, de 48 px como mínimo.
- **Resto:**
  - Ficha del cliente: título de 30 px; "Editar" va con WhatsApp, Llamar y Cómo llegar; un solo estilo de selector; el filtro "Se cumple esta semana" aparece desde 4 tubos.
  - Agregar parada: los clientes con la parada hecha van al final, con "Ya está en el recorrido de hoy (hecha)".
  - Camión: "Al volver al galpón" es una tarjeta clara.
  - Menú: "Cerrar sesión" va separado abajo y más chico.
  - Lista de tubos en el celu: el estado va en un renglón abajo, con ícono y color.
  - Tabla de tubos en la compu: una sola columna de estado.
  - Hoja de vida: "Alquiler generado" aparece solo si es mayor a $0, en claro.

## 2026-12-14 · Auditoría de UX y accesibilidad

- El informe completo está en docs/auditoria-ux-a11y.md. Se usaron web-design-guidelines (Vercel) y AccessLint (WCAG 2.2 A y AA), siempre contra el servidor local.
- Dos tonos de la paleta se ajustaron, dentro del mismo color, para llegar al contraste mínimo:
  - `--color-accion` pasó de #C2410C a #BE400C (4,58:1 sobre papel);
  - `--color-alerta` pasó de #B07A00 a #A87300 (3,24:1 como ícono sobre alerta-bg).
  - La tabla de §5 en docs/PROMPT.md sigue con los valores originales: manda este ajuste.
- No se baja la opacidad del texto para marcar algo como hecho o borrado: lo dicen el tachado y la etiqueta.
- La regla que fija el test `a11y-accesslint` es cero violaciones críticas o serias. Los controles desactivados no cuentan para contraste, porque WCAG 1.4.3 los exime.

## 2026-12-14 · Clientes reales, semilla solo en los tests y recorrido por calles

- Se borraron todos los datos de prueba (clientes, tubos, movimientos, remitos, facturas, pagos, recorrido, tandas y sus archivos), a pedido del dueño, con resguardo JSON previo en `C:/Users/Lenovo/resguardos-welding/resguardo-2026-12-14T20-27-12-101Z`. Gases, precios, configuración y usuarios quedaron.
- Se cargaron 107 clientes reales desde el listado de los últimos 6 meses (CUIT y razón social), con "Cargar varios clientes" de la app. Sin teléfono ni dirección: se completan de a uno. El archivo no va a git (`.gitignore`).
- El numerador de remitos sigue donde estaba (no se puede reiniciar sin permiso de escritura en SQL). Si se quiere empezar en 000001: en el SQL Editor de Supabase, `alter sequence public.remito_seq restart with 1;`.
- El importador lee listados exportados con todo en una columna y los datos alineados con espacios ("CUIT           RAZON SOCIAL"): separa donde hay 2 o más espacios. Un documento de 7 u 8 dígitos es un DNI (consumidor final): se importa sin CUIT y el DNI queda en las notas.
- La semilla de prueba (ids fijos de `supabase/seed.sql`) ya no queda cargada: `tests/semilla.ts` la carga al empezar las corridas de Playwright y de RLS y la borra al terminar, con todo lo que le colgaron los tests. Solo toca esos ids.
- Recorrido: el camino en auto por las calles sale del servidor público de OSRM (OpenStreetMap, gratis y sin clave). Sin garantía: si no responde en 10 s queda la línea punteada y se avisa. Se muestran km y minutos sin tránsito. La navegación sigue siendo con Google Maps.

## Pendiente

- La maqueta trae capturas repetidas (por ejemplo `04-clientes-alquiler-00`, `06-ruta-00` y `08-camion-00` son la misma imagen del Inicio). No falta nada para la Fase 0.

## 2026-12-14 · Lista de clientes con muchos clientes

Con 107 clientes reales la lista se hacía larga. El dueño eligió las cuatro mejoras propuestas:

- **Buscar y filtrar:** el buscador también encuentra por razón social y por CUIT (con o sin guiones, desde 3 números). Arriba hay filtros con contador, como en Tubos: Todos · Con tubos · Paga alquiler · Deben plata · Faltan datos. El filtro queda en la dirección (`?filtro=`), así que al volver de la ficha sigue elegido. El empleado no ve los filtros, porque la base no le muestra plata ni movimientos.
- **Arriba los que se usan:** sin búsqueda y con "Todos", primero va "Con tubos o atendidos hace poco" (tubos en el cliente o algún movimiento en los últimos 30 días, el último atendido primero). Después va "Todos, de la A a la Z", completo: un cliente puede estar en las dos partes.
- **Letras:** con 15 clientes o más, la lista va separada por letra (sin tildes; números y signos en "#"). En el celu hay una fila de letras para saltar. En el costado de la compu solo están los separadores, porque una fila de letras de 44 px no entra en 320 px sin tapar la lista.
- **Faltan datos:** "Falta teléfono", "Falta ubicación" o las dos cosas, en cada cliente. Con el filtro "Faltan datos" aparece "Completar datos de a uno", que abre Editar con `?completar=1`:
  - el botón dice "Guardar y seguir" y lleva al siguiente cliente por nombre;
  - "Saltear este cliente" pasa al siguiente sin guardar;
  - "Terminar" vuelve a la lista filtrada.

## 2026-12-14 · Menos carga en las pantallas sin sacar nada

Pedido del dueño: aprovechar mejor el espacio, que no se vea tan cargado y que no falte nada. Se repasaron las capturas de todas las pantallas (`pnpm qa:recorrido`, 270 capturas) y se cambió lo que ocupaba lugar sin aportar. Los colores, las letras y los componentes de §5 no se tocaron.

- **Clientes:**
  - "Cargar varios" pasó al lado del título, como link.
  - Los datos que faltan se ven en una línea gris chica, en lugar de un cartel amarillo en casi todos los clientes.
  - Las filas no llevan el ícono de negocio, que era igual en todas y le quitaba ancho al nombre.
  - El mismo ícono se sacó de "¿Dónde lo dejás?" y de "Cargar factura" al compartir.
- **Ficha del cliente:**
  - La razón social no se repite abajo del nombre cuando dice lo mismo.
  - Las iniciales miden 48 px en el celu, para que el nombre tenga más ancho.
  - "Recordarle por WhatsApp" es un link dentro de la tarjeta de la deuda, en lugar de un tercer botón grande.
- **Recorrido:** Subir y Bajar van debajo de cada parada, a la derecha. Antes iban al costado y el nombre quedaba con una palabra por renglón. Con una sola parada no aparecen.
- **Avisos:**
  - Se ven 5 por tipo y el resto queda en "Ver los otros N". Antes, 23 tubos parados llenaban varias pantallas.
  - En la compu van en dos columnas.
- **Cobros:** la cantidad de "A confirmar" va en un globito, como en Avisos. Antes la pestaña se partía en dos renglones.
- **Configuración:** la lista de errores de la app va plegada en "Ver los N errores".
- **Hoja de vida del tubo:**
  - "Registrar un movimiento" va antes del historial.
  - Se ven los últimos 6 movimientos y el resto queda en "Ver los N movimientos más viejos".
  - Los recuadros de vueltas y días promedio aparecen solo si hubo vueltas.

## 2026-12-15 · Etiquetas reales: sin P y difíciles de leer

Con fotos de tubos reales se vio que las etiquetas las imprime la empresa que carga el gas y que el código es Code 128 con el texto `1383626WP`: número + `WP`, **sin la `P` adelante** que suponía §1 (`P1130291WP`). Los números grabados en el tubo son otros (por ejemplo `PT20018AK`).

- **Lector:** un código `número + WP`, con o sin `P`, se acepta con una sola lectura. Antes, sin la `P`, había que leerlo dos veces seguidas, y en etiquetas difíciles eso casi no pasaba.
- **Búsqueda** (`buscar_tubo`, migración `20261222120000_codigo_sin_p`): escrito el número solo, con o sin `P` o `WP`, encuentra el tubo con cualquiera de los dos códigos.
- **El número de la etiqueta ya no se toma como número grabado:** con la `P` sí se sigue usando para completar el alta; sin la `P`, el número grabado se escribe aparte.
- **Etiquetas difíciles** (chicas, gastadas, rayadas, pegadas en la curva del tubo): la zona del marco se analiza rotando entre cuatro formas, agrandada ×1, ×1,25, ×1,5 y ×2, con y sin un filtro de nitidez 3 × 3. También se prueban giros de 3°. Con las fotos de prueba, ninguna forma sola leía las tres etiquetas; rotando entre las cuatro, sí. Probado con la cámara falsa de Chrome sin lector nativo, como en un iPhone, con las tres fotos: tardó entre 10 ms y 1 s.

## 2026-12-15 · Benchmarking UX (rama ux-benchmarking)

Sin migraciones ni cambios de reglas: mismas funciones de la base, mismos datos guardados.

- **Escanear (Sortly, Onfleet).** Al leer, una tarjeta abajo sin salir de la cámara: código, dónde está y desde cuándo (último movimiento; solo el dueño, porque el empleado no lee `movimientos` por RLS), alerta de prueba vencida (roja) o por vencer (ámbar) con fecha, la acción sugerida en naranja y «Otras opciones» a «¿Qué hacés con este tubo?». El orden de acciones sale de `ordenarAcciones` (components/features/movimientos/accionTubo.tsx), compartido con esa pantalla.
- **Modo visita.** Después del primer tubo (o al elegir el cliente) se vuelve a `/escanear?visita=…`: la cámara sigue abierta, contador fijo «Cliente · N tubos» (tocándolo, la lista), cada tubo se suma con su acción: si está en ese cliente, retiro; si hay una sola posible, esa; si hay dos, «¿Lo entregás o lo retirás?». Entregar un vacío pregunta antes. El mismo tubo otra vez: «Ya está en esta entrega». Abajo, «Terminar y firmar» (64 px). **No hay forma de quitar un tubo de la visita** (no existe función en la base): queda en NECESITO DE VOS.
- **Bip y vibración al leer.** El bip se apaga en Configuración → «En este celu» (se guarda en el celu, `localStorage wp-sonido`).
- **Cerrar la entrega.** Resumen grande (cliente, «Entregás N · Retirás N», códigos), pasos con tilde (Tubos, Firma, Nombre) y «Guardar remito» de 64 px con `aria-disabled` hasta tener firma **y nombre**: el nombre pasa a ser obligatorio en la pantalla (la base lo sigue aceptando vacío). Tocado antes, marca el paso que falta y lleva el foco ahí. Firma de 256 px y a pantalla casi completa con el celu girado. «Borrar y firmar de nuevo». En «Listo», WhatsApp primero y de 64 px. Remito y PDF sin cambios.
- **Inicio del dueño.** «Para hoy» es una sola lista por urgencia: prueba vencida, pagos a confirmar, recorrido (o «Armar el recorrido de hoy») y retiros pedidos, prueba por vencer, tubos parados, avisos sin fila propia («N avisos más»), Te deben / A facturar. Como mucho 6 filas en el celu (el resto, «N cosas más para revisar»). «Todo en orden por hoy» si no hay nada. Sin «Para atender» en el celu; en la compu queda solo con lo que no está en «Para hoy». «Tus tubos»: En clientes · Llenos · Vacíos · Afuera · Camión (2 columnas debajo de 430 px). Últimos 3 movimientos y «Ver todos».
- **Tamaños.** Todo lo tocable mide 48 px o más (`min-h-11` → `min-h-12`); «Sí, es acá», «Guardar remito», «Terminar y firmar» y la acción sugerida del escáner, 64 px. Lo controla tests/e2e/ux.spec.ts.
- **Recorrido (Circuit).** Arriba, «Próxima parada»: número, cliente, dirección, qué hacer, «Cómo llegar» (naranja, 64 px, Google Maps a esa parada) y «Marcar como hecha». Abajo, las que faltan con subir/bajar y «Hechas (N)» plegadas. En el celu, «Lista · Mapa» (Lista primero); en la compu, lista a la izquierda y mapa a la derecha. «Arrancar con Google Maps» al final, con borde (con 2 paradas o más que falten).
- **Ficha del cliente (Jobber).** Nombre grande y la dirección abajo; razón social, CUIT, IVA y mail en una línea chica. Una línea de estado (solo dueño): alquiler y saldo («Te debe $X» rojo, «Al día» verde, «Saldo a favor»), que abre la cuenta corriente. Se sacaron los recuadros de la compu, que repetían lo mismo.
- **Cobros (Jobber, Mercado Pago).** Tres filas con su número que funcionan como pestañas: «Diciembre: a cobrar», «Te deben», «Pagos a confirmar». Selector de mes más chico (no pasa del mes actual). En cada cliente, «Ver detalle» con flecha. «Te deben» vacío lleva a lo que hay para facturar.
- **Cuenta corriente.** «Actividad» agrupada por fecha (Hoy, Ayer, fecha): ícono, qué es, estado y el importe a la derecha (pagos en verde con menos). Tocando la fila: fechas, saldo después, archivo y «Borrar pago».
- **Cargar pago en 4 pasos (GOV.UK).** Misma ruta: importe → medio y fecha (cheque con fecha de cobro) → comprobante («No tengo comprobante») → revisar con «Cambiar» y «Guardar pago». El empleado ve «Lo confirma …» al revisar. Mismos datos y validaciones (`esquemaPago`). Salir a mitad: «¿Salís sin guardar el pago?». Elegir el cliente sigue siendo la lista de clientes (`/clientes?para=pago`), no un paso 0 dentro del formulario.
- **Inicio y el menú.** El test viejo pedía que todo el Inicio entrara sobre el menú; ahora lo que entra sin scroll es «Para hoy» (en 375 × 667 y 390 × 664).
- **Formularios.** Con 2 errores o más, arriba un resumen «Falta corregir N cosas» con links a cada campo (`ResumenErrores`). Cliente nuevo ya tenía lo opcional plegado en «Más datos (opcional)»; la dirección queda afuera porque es parte de la ubicación.
- **Avisos.** «Posponer 7 días» y «Ya lo sé» pasan a una hoja «Más». «Ver tubo» del empleado ya iba a «¿Qué hacés con este tubo?».
- **Hojas.** Volver del celu y Escape las cierran (una entrada en el historial mientras están abiertas). Con algo escrito (número a mano, teléfono en Listo) preguntan «¿Cerrás sin guardar?». Si no entran en la pantalla del celu, la ocupan entera. Los links del menú reemplazan la entrada, así Volver no hay que tocarlo dos veces.
- **Menú.** «Cerrar sesión» ya estaba separado, más chico y con confirmación.
- **Quitar un tubo de la visita (pedido de Ivana, 15/12).** Migración `20261223120000_quitar_de_visita`: cada movimiento nuevo guarda cómo estaba el tubo antes (trigger) y `quitar_de_visita` deshace el último movimiento del tubo en la visita abierta (tubo como estaba, estadías arregladas, movimiento borrado y anotado en auditoría). No se puede si el tubo se movió después o si el movimiento es anterior a la migración. Botón «Quitar» en la lista del contador del escáner.
- **Nombre de quien recibe: opcional (Ivana, 15/12).** «Guardar remito» se activa con la firma; el nombre figura como «(opcional)».
- **Quedan para más adelante (Ivana, 15/12):** «Avisar que voy» y «No se pudo entregar».

## 2026-12-15 · Rediseño visual (pedido de Ivana: "un cambio visual mucho más fuerte, más profesional")

Cambia §5 de PROMPT.md por pedido explícito. Rama `rediseno-visual`, no va a producción hasta que Ivana apruebe.
- Paleta fría y limpia en vez de papel crema: fondo `#f2f4f7`, tarjetas blancas, tinta `#101828`, azul marino `#0b2545`. El naranja de acción queda (es la marca). Estados con los tonos de Untitled UI, contraste AA.
- Tipografía Inter para la interfaz (como Jobber, Onfleet, Mercado Pago); los códigos siguen en Atkinson Mono (0 vs O).
- Radios más chicos (16/14/12/10) y sombras suaves en tarjetas, botones y la barra de abajo, en vez de bordes de 1,5 px y sombras sólidas.
- Inicio del celu: franja azul marino con saludo y fecha, "Escanear un tubo" montado sobre el borde. Cuadros de tubos con franja de color por estado.
- Barra de abajo: pestaña activa con fondo celeste. Filtros elegidos en azul marino. Campos con borde gris en vez de negro.
- Tamaños de toque, textos y flujos: sin cambios.
- **Segunda vuelta (Ivana, 15/12: "quiero más todavía").** Franja azul marino arriba en todas las pantallas principales del celu (`components/layout/Cabecera.tsx`; en la compu se ve como antes). Filas de tubos con ícono de color según el estado y filas de clientes con las iniciales. Ficha del cliente con tarjeta azul marino; total de Cobros en tarjeta azul. En Tubos, "Agregar" y "Escanear" lado a lado.
- **Clave y menú (Ivana, 15/12).** Pantalla de la clave: logo centrado en una franja redondeada, título centrado y teclado de teclas redondas separadas (como el del teléfono; siguen de 72 px). El botón «Menú» va arriba a la derecha en todas las pantallas principales del celu, no solo en el Inicio.
- **Borde recto (Ivana, 15/12: no le gustan las puntas redondeadas).** Franjas azules con borde recto (Inicio, pantallas principales, clave). «Aa» y «Menú» con fondo blanco al 10 % en vez de recuadro. Cuadros de tubos con un punto de color junto al nombre en vez de la franja de arriba. Barra de la compu: logo y buscador de 48 px.
- **Entrar y clave todo azul (Ivana, 15/12).** Las pantallas de entrar, clave y contraseña son enteras azul marino, con el logo suelto arriba (sin franja). Textos claros, teclas de la clave translúcidas, puntos blancos y errores de los campos en rojo claro (`peligro-claro`).
- **Pasada general de modernización (Ivana, 15/12: "jugá con los colores, que todo se vea más moderno").** Botón secundario blanco con borde gris y sombra (translúcido sobre azul); botón oscuro en azul marino. Avisos con fondo de color y barra a la izquierda en vez de recuadro. Etiquetas de estado con un aro fino. Pestañas con la elegida en blanco y letra azul. Campos con borde gris medio (`borde-campo`, 3,5:1) y sombra, se marcan en azul al escribir. Links en el azul de la marca con subrayado fino. Cifras de los cuadros en azul marino. «Para hoy» con íconos en cuadraditos de color. Acciones de Avisos como pastillas. «Buscar» de la compu en naranja. Títulos un poco más apretados (750, −0,025em). En celus de menos de 700 px de alto la fecha del Inicio no va (si no, «Para hoy» quedaba tapado).
- **Título y menú en una línea (Ivana, 15/12).** La franja de cada pantalla es un solo renglón: flecha para volver (solo ícono, con nombre «Volver a …» para el lector de pantalla), el título y «Menú». «Cargar varios» pasó al lado de «Cliente nuevo». La franja de arriba del iPhone (hora, batería) y el color del tema, en el azul marino nuevo.
- **Botones coherentes (Ivana, 15/12).** Escala única: L 64 px (acción principal), M 52 px (secundarias), S 48 px (dentro de filas y tarjetas). Se sacaron las alturas sueltas (`min-h-16` encima de L). Los botones de opción (medio de pago, gas, «paga alquiler», tanda, concepto) usan `claseOpcion`: alto y radio del M, el elegido en azul marino. Las acciones de Avisos son botones S estándar. «Mostrar» de la contraseña con fondo blanco (contraste sobre la pantalla azul).
- **Errores y lentitud en producción (Ivana, 15/12).** (1) Un iPhone tuvo "Load failed" en el Mapa: tenía abierta una versión anterior y Vercel ya no servía sus archivos. Ahora, ante ese error, la app se recarga sola una vez por minuto (`lib/version-vieja.ts`) y «Reintentar» recarga la página. (2) Las funciones de Vercel corrían en Washington (iad1) y la base está en Oregón (us-west-2): cada consulta cruzaba el país. `vercel.json` fija la región pdx1 (Portland), al lado de la base; gratis en el plan Hobby.
- **Menú en blanco (QA 15/12).** El estilo translúcido del botón secundario sobre la franja azul se aplicaba también dentro de la hoja del Menú (que se abre desde la franja): letra blanca sobre blanco. Las reglas de `.superficie-oscura` ya no entran en un `<dialog>`. Test nuevo en ux.spec: abre el Menú en 5 pantallas y revisa los colores.
- **Revisión premium (Ivana, 15/12).** Títulos largos de la franja más chicos en el celu («Configuración» se partía en dos). Atajos del cliente (WhatsApp, Llamar, Cómo llegar, Editar) con el ícono en un círculo celeste y texto de 15 px: «WhatsApp» se salía. Ficha del tubo: «Cambiar fecha de prueba» y «Dar de baja» uno debajo del otro, del mismo ancho; «Dar de baja» en rojo. Cobros: nombre e importe arriba, estado y «Ver detalle» abajo. Tubos: «Agregar tubos» y «Escanear» sin partir el texto. Chips de filtro con la cantidad en una pastilla. Vacíos con tarjeta blanca y siempre con ícono. «Volver» como pastilla. Restos del diseño viejo (bordes negros gruesos en Mapa, «Ver todos», Recorrido, línea de tiempo) con borde suave.
- **Recarga por versión vieja, más segura (15/12).** En Safari "Load failed" sale ante cualquier pedido cortado: recargar por eso interrumpía lo que se estaba haciendo. Ahora la app pregunta a `/api/version` qué versión está publicada (el commit de Vercel) y se recarga solo si es otra que la suya. En local nunca recarga. ResizeObserver con respaldo (`lib/observar-tamano.ts`) para iPhone viejos. Tubos: los dos botones de arriba con `flex-auto` (con letra grande «Escanear» baja a otro renglón en vez de salirse).
- **Teclado de la clave y campos en iPhone (Ivana, 15/12).** Las teclas redondas medían 60 px fijos en el iPhone (con la barra de Safari la pantalla cuenta como baja) y quedaban chicas y separadas: ahora llenan el ancho, hasta 84 px (72 px en pantallas de menos de 700 px de alto), con borde suave. Campos de fecha en iOS sin el ancho propio de Safari (se salían de la pantalla); en Factura, «Fecha» y «Vence» una debajo de la otra en el celu. Textos de ayuda de los buscadores más cortos para que no queden cortados.
- **"Taller claro" (Ivana, dic-2026).** Rediseño visual en toda la app según `docs/diseno/taller-claro/` y §5.9. Vuelven Atkinson Hyperlegible Next + Mono y la paleta original (sin colores nuevos: `borde-campo` pasa a un gris cálido de la misma familia, 3,6:1; `peligro-claro` queda solo para el error sobre azul). Sin sombras difusas ni franjas azules arriba: un solo bloque azul marino y una sola acción naranja por pantalla, estados con franja + ícono + palabra. Ivana eligió publicarlo directo en producción en vez de un preview. Las capturas antes/después quedan fuera del repo (muestran clientes reales): `docs/qa/visual-antes/`, `docs/qa/visual-despues/`, ver `docs/qa/visual-comparacion.md`. Test nuevo: `tests/e2e/visual.spec.ts`.
- **Testeo completo, arreglos (Ivana, 18/12).** Informe en `docs/qa/testeo-completo-2026-12-18.md`. Cuenta corriente: en tarjetas angostas el monto va debajo del texto (antes se partía letra por letra a 320 y 375). Un rechazo por permisos con un pedido que salió sin sesión se explica como "Se cerró tu sesión" (`lib/sesion-perdida.ts`). Filas, filtros y pestañas se oscurecen al tocar (`active:`), los pines del mapa tienen 44 px para tocar aunque el dibujo siga igual, y los links subrayados engrosan la línea con el mouse. Pago y factura: tope de $100.000.000 (más es casi seguro un cero de más). Escribir el número grabado: si el tubo salió bien en una serie (camión, tandas) o en la visita, el teclado se vuelve a abrir con "Listo: …" para el siguiente. Censo: el tubo nuevo arranca con gas, prueba y datos del anterior (sessionStorage), con un aviso. Código de producto (EAN) en Escanear: avisa que no parece una etiqueta. El registro de errores ya no guarda los del ServiceWorker ni los de `/dev/ui`. **No se cambió** "Salió la tanda": el diálogo no es solo una confirmación, pide el día de salida (pedido del 13/12). Cliente nuevo ya avisaba al salir con datos (el test no podía verlo: Playwright no dispara ese aviso al recargar).
- **Limpieza de datos y del repo (Ivana, 18/12).** Se borraron el tubo 1908048WP, sus movimientos, la visita, el remito 102, las 2 facturas, los 3 pagos y el día del camión cargados a mano el 15 y 16/12 (resguardo en `C:/Users/Lenovo/resguardos-welding/manual-15-16-dic-*`). El numerador de remitos no se tocó. Del historial de git se sacaron `docs/qa/visual-antes/`, `public/gas2.jpeg` y `public/taller-claro.zip` (clientes reales y foto de etiqueta); copia del repo anterior en `C:/Users/Lenovo/resguardos-welding/repo-antes-de-limpiar-historial-2026-12-18`.
- **Filtros de Tubos por dirección y alta en tanda (Ivana, 18/12).** El filtro de Tubos sale siempre de `?filtro=` (Next deja montada la pantalla ya visitada y guardaba el filtro de la primera vez): tocar un chip cambia la dirección con `history.replaceState`, sin recargar; un valor que no existe muestra "Todos". El recuadro del camión del dueño en Hoy abre `/tubos?filtro=camion` como los demás. En Tubos se sacó "Escanear" (ya está en la barra del celu y en el buscador de la compu): el buscador de la lista acepta el lector USB y, si el código es de un tubo, abre qué hacer con él. "Agregar tubos" (`/tubos/nuevo`) es ahora el alta en tanda: datos comunes una vez (gas, capacidad en kg para CO₂ y acetileno y en m³ para el resto, material, año, última prueba, lleno o vacío) y después los códigos con la cámara, el lector o a mano; cada tubo puede tener datos propios. Se guarda tubo por tubo con `alta_tubo` y una clave de idempotencia por tubo (sin migración): si alguno falla, los demás quedan guardados y el que falló sigue en la lista con su error. Escrito solo con números, se toma como número grabado y la etiqueta es número + WP (como las de la cargadora). "Imprimir N etiquetas": un PDF con una por página (`/api/tubos/etiquetas`). "Darlo de alta" desde Escanear abre esta misma pantalla con el código ya agregado; el censo deja de arrastrar los datos del tubo anterior (para eso están los datos de la tanda).
- **Hallazgos del testeo en producción (Ivana, 18/12).** F-01: en la compu el lector USB abre el tubo desde cualquier pantalla con menú, sin hacer clic antes en el buscador (`components/layout/LectorGlobal.tsx`); solo cuentan teclas a menos de 60 ms, así alguien escribiendo a mano no dispara nada, y no actúa con una ventana abierta. F-08: "/" y Ctrl+K llevan al buscador de arriba (no se agregó "N" para nuevo: choca con los códigos con letras). F-04 y F-05: una palabra que no entra se separa en sílabas con guion (`hyphens: auto`, la página es `lang="es-AR"`), nunca en los códigos; "Cliente nuevo" y "Cargar varios" se apilan si no entran. F-06 no se cambió: Hoy se desplaza y el orden lo fija §9.2. Quedan para decidir F-02 (tablas ordenables), F-07 (diseño de tablet) y F-09 (notas en factura y pago, necesita migración). F-03 se configura en Vercel.
- **F-02 y F-09 (Ivana, 18/12).** F-02: en la compu la tabla de Tubos se ordena tocando el título de cada columna (sube, baja, sin orden; `aria-sort`), y el código de cada fila es un link a la hoja de vida (clic común elige la fila y muestra la ficha; clic medio o Ctrl lo abre en otra pestaña). Cobros › "Te deben" en la compu es una tabla ancha ordenable por cliente, monto, fecha y atraso (§9 compu: "tablas anchas"); en el celu sigue la lista. Clientes en la compu **no** se pasó a tabla: §9 fija lista a la izquierda y ficha a la derecha. F-09: "Nota (opcional)" de hasta 300 letras en factura y pago; migración `20261224120000_notas_en_pagos.sql` (`pagos.notas`, tope en las dos, `registrar_pago` con `p_notas`, compatible con la versión anterior de la app). La nota se ve en la cuenta corriente y en "Pagos a confirmar".
- **Tablet y separación en sílabas (Ivana, 18/12).** F-07: se probó el diseño de compu desde 768 px y quedó peor (tabla de Tubos cortada, ficha del cliente apretada, recuadros de Hoy partidos, sin "Para hoy"): sigue la opción (a) del 13/12 (diseño del celu hasta 1023 px; la tablet acostada, 1024 px, ya usa el de compu). La separación en sílabas con guion queda solo en los nombres de las listas, el nombre del cliente en su ficha y las etiquetas de los recuadros: en toda la página cortaba también botones que entraban ("Esca-near"). Hoja de vida: los dos recuadros se apilan si no entran. Agregar tubos: si el campo de código y "Agregar" no entran juntos, el campo ocupa el renglón.
- **Rediseño de pulido profesional (Ivana, 18/12).** Pedido explícito de cambiar el sistema de diseño dentro de la identidad (Atkinson Hyperlegible, azul `#0F3D66`, naranja, crema, estados). Errores: el mapa (Leaflet) va en su propia capa (`isolate`) y no tapa la barra de abajo; una ubicación de cliente fuera de Argentina no se guarda (trigger `clientes_ubicacion_en_argentina`, migración `20261225120000`; la dirección desde el GPS, solo dentro del país); botones, chips y pestañas sin separar en sílabas; login vacío marca los dos campos, "Cerraste la sesión" es neutro y se va al escribir; cerrar sesión recarga entera `/login`. Sistema: sin botones negros (el oscuro es azul de marca, el secundario blanco con borde y letra azul), fila elegida en azul muy claro con borde izquierdo, encabezado estándar (`Cabecera`: celu volver/título/menú en una fila; compu título y acción a la derecha), contenedor de 1280 px, fechas en letra normal, cifras de recuadros de 36–40 px en la compu, tarjetas tocables con sombra (`tarjeta-tocable`), vacíos con un botón concreto, nombres de clientes en formato título solo al mostrarlos (`lib/nombre-cliente.ts`; en la base quedan como están), "Recarga y prueba" en todos lados y logo sin la bajada en la barra. Entrar: en la compu pantalla dividida (panel azul con logo, frase y tubos; el formulario en tarjeta centrada); en el celu la tarjeta se monta sobre la franja; un solo link "¿Olvidaste tu contraseña?" que explica qué hacer siendo dueño o empleado. Compu: barra con Recorrido y Avisos (globito de nuevos), el menú es un desplegable con las iniciales (Tandas, Configuración, Cerrar sesión), la misma barra en los flujos; Hoy con filas de movimientos que abren el tubo y recorrido vacío con "Armar recorrido"; Tubos con "Agregar tubos" en el encabezado, un solo buscador (en Tubos no va el de arriba), ficha con último movimiento, "Registrar movimiento" (de ahí sale "Mandar a prueba") e "Imprimir etiqueta"; Clientes con lista de 420 px sin scroll propio, filtros en una fila y el primer cliente abierto; ficha con "Editar" como botón y aviso con acción si falta teléfono o ubicación; Mapa siempre visible (si nadie tiene tubos, los clientes ubicados en gris); Recorrido con "Agregar parada" naranja en el encabezado; Configuración con menú de secciones a la izquierda, "En esta computadora", y "Errores de la app" solo con `?soporte=1`. Celu: "+ Nuevo" y "Cargar varios" en una fila.
- **Clientes en la compu y foto del login (Ivana, 18/12).** Clientes: la lista de la izquierda queda fija al costado a la altura de la pantalla y baja sola (scroll propio); la página ya no baja sin fin por los 107 clientes. En el celu no se cambió: ahí la lista es la pantalla, con buscador y "Ir a la letra". La barra de arriba de la compu entra en un renglón a 1440 px (el buscador arranca más angosto). Login en la compu: en lugar de los tubos dibujados ("muy de mentira"), una foto real de tubos de Wikimedia Commons (Ildar Sagdejev, CC BY-SA 4.0, `public/marca/login-tubos.jpg`) bajo un velo azul, con el crédito abajo como pide la licencia. Se eligió una sin marcas de otras empresas a la vista. Si aparecen fotos propias de Welding Pilar, se cambia el archivo.
- **Foto del login sin crédito (Ivana, 19/12).** No quería el crédito "Foto: Ildar Sagdejev, Wikimedia Commons, CC BY-SA 4.0". Esa licencia obliga a ponerlo, así que se cambió la foto por una CC0 (dominio público, no pide crédito): un camión cargado de tubos ("Hospital oxygen9411", Wikimedia Commons), recortada para que los tubos llenen el panel y con el cartel del camión (texto y teléfono de otra empresa) desenfocado. Archivo nuevo `public/marca/login-camion.jpg` (nombre nuevo para que no quede la imagen vieja en caché). Si aparecen fotos propias de Welding Pilar, se cambia el archivo.
- **Revisión de pantallas y listas en páginas (Ivana, 19/12).** Pedido: "que no haya scroll infinito en ningún lado", con Editar cliente como ejemplo. Revisión automática de todas las pantallas (dueño y empleado) en 320, 360, 375, 390, 430, 768, 1024, 1280, 1440 y 1920 px, con letra grande en 320, 375, 390 y 1280 (`tests/prod/responsive.spec.ts`, ahora mide además el alto de cada página). Cambios: listas en páginas con "Anteriores / Siguientes" y "1 a 10 de N" (`components/ui/Paginador.tsx`): Tubos (10 en el celu y 10 en la tabla de la compu), Clientes en el celu (10; la letra lleva a su página; "Con tubos o atendidos hace poco" muestra 5), Cobros del mes, Te deben (celu y tabla), actividad de la cuenta corriente, tandas que volvieron y "Ver los otros" de Avisos. Editar y Cliente nuevo: en la compu, dos columnas (datos y mapa) con "Más datos" abajo; "Más datos" viene plegado también al editar y dice cuántos datos tiene cargados. Cargar factura: dos columnas en la compu. Cobros en la compu: "Cargar factura" al costado de la tarjeta. Arreglos: "Configuración" ya no se corta en sílabas en el menú de la compu, los códigos de "Últimos movimientos" en Hoy miden 44 px de alto, "Tiene 1 tubo tuyo" (decía "tuyos").
- **Compu sin espacio vacío (Ivana, 19/12).** "No puede quedar media página vacía en ninguna parte". Los flujos de un formulario de 640 px llevan un panel al costado con lo que ayuda a completarlo (`components/layout/ConCostado.tsx`): Cargar pago (lo que debe y las facturas sin pagar), Acción del tubo (lo último que le pasó), Tanda nueva (vacíos y pruebas por vencer). ¿Dónde lo dejás? y Cargar varios en dos columnas (zona para arrastrar archivos); escáner centrado a pantalla completa; Camión en dos columnas; Avisos en filas; Mapa del alto de la pantalla. En el celu no cambia nada.
- **Mapa y recorrido en una pantalla (Ivana, 19/12: "hacé lo que mejor consideres").** Cambia §5.4 en la compu: `/mapa` es "Mapa y recorrido" con dos pestañas ("Recorrido de hoy · N" y "Clientes con tubos · N"), "Agregar parada" en el encabezado desde cualquiera de las dos, y en Clientes el pin y la fila de quien ya está en el recorrido llevan su número de parada. `/recorrido` lleva a `/mapa?ver=recorrido`. Sin `?ver=`, abre el recorrido si hay paradas que faltan; si no, los clientes. La barra de la compu pierde "Recorrido"; la del celu sigue con "Mapa" (§5.4) y el menú mantiene "Recorrido" como atajo. En el celu el recorrido muestra la lista y el mapa abajo (sin la pestaña "Lista · Mapa", que quedaba debajo de las pestañas nuevas). Ambas pantallas eran solo del dueño: el empleado no cambia.
- **Sin "Letra grande" (Ivana, 20/12).** "Sacá lo de Aa, no me gusta esa función y no lo va a usar, tampoco es una persona muy grande". Se quitó entera: el botón "Aa" del Inicio, el script que la aplicaba antes de pintar, la escala de 1,15 y las pruebas con letra grande. Cambia §5.7 de PROMPT.md.
- **Auditoría UX de pantallas (Ivana, 20/12: "aplicá todos").** Capturas nuevas en 320, 390 y 1440 px, con una entrega completa hasta "Listo". Cambios: en Inicio, "N avisos más" dice cuáles son (en un renglón), el recuadro "Recarga y prueba" pasa a "Afuera" en el celu; el empleado sin entregas ya no ve un tercer "Escanear un tubo". ¿Dónde lo dejás?: sin ubicación no se muestra un mapa de una plaza cualquiera, y aparece "Probar de nuevo". Ficha del cliente: botón "Completar datos" en el aviso de lo que falta, "Cambiar" en el mismo renglón que la condición de alquiler, la tarjeta del saldo con flecha en lugar de "ver la cuenta corriente". Cobros: "Facturaste N de M" con el desglose plegado en "¿Cómo se calcula?"; "Te deben" y "Pagos a confirmar" en cero dicen "Nada pendiente". Tubos (compu): el último movimiento con hora de 24 h; la diferencia entre "Desde" y "Último movimiento" venía de los datos de prueba (alta 30 días antes), corregido en la semilla. Menú de la compu con la palabra "Menú". Escáner: el nombre del cliente de la visita en hasta dos renglones. Firma: "Borrar y firmar de nuevo" no se ve hasta que hay firma. Tanda nueva: ayuda en la fecha de vuelta. Configuración en la compu abre en "Resumen" (las secciones con lo cargado) en lugar de "En esta computadora", que dejaba media pantalla vacía.
- **Test de aceptación contra el presupuesto (Ivana, 20/12: "arreglá todos esos problemas").** Corrido en producción con datos QA-TEST, borrados al final (base y Storage); el numerador de remitos queda en el inicial (próximo 000001) con un script de conexión directa fuera del repo (`QA_NUMERADOR_SCRIPT`). Arreglos: A-01, el lector USB de la compu no perdía lo escaneado mientras la pantalla cargaba (script en línea en `LectorGlobal` que anota las teclas desde el primer instante; el lector las toma al arrancar). A-02, una factura sin "Vence" vence sola a los `negocio_config.dias_vencimiento_factura` días de su fecha (**30 por defecto [CONFIRMAR]**; Configuración › Avisos; 0 = no vence sola; trigger `facturas_vencimiento_por_defecto`, migración `20261226120000`), así la deuda vencida avisa aunque no se cargue el vencimiento. A-03, la lista de clientes muestra el estado de la cuenta ("Debe $X · vencida hace N días" o "Al día" si alguna vez se le facturó; nada para el empleado) y con "Deben plata" se ordena por lo que deben. A-04, "hoy" en lugar de "hace 0 días" en las tandas. A-05, los links a archivos de `/api` no se precargan (daban 404 en la consola). A-06, la tanda afuera dice "En recarga" o "En prueba hidráulica" según adónde fue. A-07, dirección y CUIT del negocio opcionales en Configuración › Tu negocio; si están, salen en el remito. A-08: la letra grande queda afuera definitivamente aunque figuraba en el presupuesto (Ivana: "no lo quiero").
- **Vista del empleado igual a la del dueño, con lo suyo (Ivana, 21/12).** "Las vistas que no se pueden ingresar no deberían aparecer". En la compu la barra se arma con el rol que llega del servidor: el empleado ve Hoy, Escanear, Camión, Clientes y Avisos (sin Tubos, Mapa ni Cobros); mientras carga la sesión, solo lo común (en el celu, el segundo lugar del menú queda vacío en vez de mostrar "Mapa"). El buscador de la barra y el lector USB del empleado abren el escáner con el código (`/escanear?codigo=`), no la hoja de vida. Hoy del empleado en la compu con el armado del dueño (encabezado con "Registrar un movimiento", recuadros del camión y las entregas, dos columnas). Clientes con la lista al costado (sin "Nuevo", "Cargar varios" ni filtros). Ficha del cliente: los tubos con gas y capacidad, y se tocan para abrir «¿Qué hacés con este tubo?», que vuelve a la ficha. En la compu, «¿Qué hacés con este tubo?» lleva al costado "Cómo sigue" (el historial es del dueño).
- **Reglas de ui.png y filtro de Tubos (Ivana, 21/12).** "Todas las funciones que el empleado no puede hacer no tienen que estar en su UI" y "toda la UI tiene que respetar las reglas de ui.png". Revisión automática de todas las pantallas (dueño y empleado, 390 y 1440 px) midiendo las seis reglas. Cambios: la hoja de vida tenía dos naranjas (paso actual de la ronda y "Registrar un movimiento") y dos bloques azules (ficha y prueba hidráulica): el paso actual va en azul y la prueba hidráulica en tarjeta clara. Botones + y − del mapa de 48 px. Empleado: un tubo lleno o vacío con la prueba vencida no se carga al camión ni muestra "Otras opciones" (no tiene nada para hacer con él: el aviso rojo dice "Avisale al dueño"); en Avisos no aparece "Ver tubo" si con ese tubo no puede hacer nada. En el escáner el ícono del tubo es rojo con la prueba vencida y amarillo si está por vencer (regla 3). Filtro de Tubos: con Next 16.5 tocar "En clientes", "Llenos", "Vacíos", etc. marcaba la dirección pero la lista no cambiaba; ahora el filtro elegido se guarda en la pantalla (prueba nueva en `tests/prod/consistencia.spec.ts`). Falsos positivos que quedan: el casillero de Configuración › Avisos mide 24 px, pero se toca toda la fila de 48 px.
- **Manuales en PDF para la entrega (Ivana, 21/12).** "Un manual súper claro, descargable en PDF, con capturas tal cual la app, cada función explicada, para mandar por WhatsApp", que sirva en el celu y en la compu, y otro "solo para el empleado". Dos PDF: `docs/manual/Manual-Welding-Pilar.pdf` (dueño, 18 capítulos, cada uno con la vista del celu y la de la compu) y `docs/manual/Manual-del-empleado-Welding-Pilar.pdf` (13 capítulos, lo que él puede hacer). Página angosta de 110 × 196 mm con letra Atkinson: entra entera en el ancho del celu y se lee igual en la compu. Fuente: `docs/manual/pdf/manual.html`, `manual-empleado.html` y `manual.css`; capturas con `tests/prod/manual.spec.ts` (proyecto `manual`, datos QA-TEST que se borran al final; los nombres QA-TEST se cambian por nombres de ejemplo solo para la foto); PDF con `npx tsx scripts/manual-pdf.mts`. Las capturas y los PDF **no se suben** al repositorio (`.gitignore`): las listas muestran clientes reales. `docs/manual-dueno.md` queda viejo (tenía "Aa"); manda el PDF. Revisando las capturas: el recorrido con paradas tenía dos naranjas ("Agregar parada" y "Cómo llegar"); "Agregar parada" pasa a botón con borde (ui.png, regla 1).
- **Usuarios de la entrega (Ivana, 21/12).** Dueño real: Rubén, entra con su mail (recupera la contraseña solo, por mail). La contraseña inicial se le pasó a Ivana por fuera del repositorio; la clave de 4 números la elige él la primera vez. El empleado lo crea el dueño desde Configuración › Usuarios (manual, capítulo 15). Los usuarios de prueba `duenio-prueba` y `empleado-prueba` quedan **desactivados** (`profiles.activo = false` y bloqueados en Auth): no pueden entrar. Para volver a correr `tests/prod` o la e2e hay que reactivarlos (`scripts/usuarios-prueba.ts` les saca el bloqueo; además `profiles.activo = true`) y desactivarlos de nuevo al terminar.
- **Videos de cómo se usa (Ivana, 21/12).** "Además de los PDF, un video mostrando cómo funciona, para que elija si quiere verlo en el PDF o el video". 15 videos cortos (1 a 2 minutos, sin sonido, con el texto grande arriba y un círculo naranja donde se toca): 11 del dueño (01 a 11, el 11 en la compu) y 4 del empleado (E1 a E4), en `docs/manual/videos`. Graban la app real con datos QA-TEST (`tests/prod/video.spec.ts`, proyecto `video`; la cámara lee una etiqueta de mentira y los nombres se ven como ejemplos); necesitan ffmpeg. Como los PDF, **no se suben** al repositorio. Cada manual tiene una página "También en video" con qué video va con qué capítulo. Para grabarlos hay que reactivar un rato los usuarios de prueba y desactivarlos al terminar. La contraseña del dueño se cambió a la que pidió Ivana; conviene que Rubén la cambie por una propia ("¿Olvidaste tu contraseña?").
- **Empleado de la entrega (Ivana, 21/12).** Ivana pidió crear la cuenta del empleado para que Rubén no tenga que hacerlo: César, usuario `cesar` (entra sin mail). La contraseña se le pasó a Ivana por fuera del repositorio; la clave de 4 números la elige César la primera vez. Si se la olvida, Rubén le pone una nueva desde Configuración › Usuarios.
- **Subir facturas en PDF (Rubén, 21/12; trabajo aparte del presupuesto).** "En el facturador de ARCA genero el PDF, lo subo a la aplicación y no tengo que cargar factura por factura". Pantalla nueva `/facturas/pdf` (solo el dueño; botón "Subir facturas en PDF" en Cobros y link en la cuenta del cliente): se eligen uno o varios PDF de ARCA (Comprobantes en línea) y la app lee de la primera página (ORIGINAL) el punto de venta y número (`00001-00006110`), la fecha de emisión, el importe total y el CUIT del cliente (`lib/factura-arca.ts`, sin servicios pagos: el texto lo saca pdf.js en el celu). El cliente se encuentra por el CUIT cargado en su ficha; si no está, se elige de una lista. Se revisa la lista y se guardan todas juntas, con el PDF adjunto. No se cargan: las que ya estaban cargadas (mismo número en el mismo cliente), las repetidas en la lista, las notas de crédito y los PDF que no son de ARCA (escaneados, otros). Vencimiento: las facturas de Rubén no traen "Fecha de Vto. para el pago" (solo la del CAE, que es otra cosa y no se usa), así que vencen solas a los días de Configuración › Avisos; si la factura lo trae (servicios), se usa, y lo mismo el período. En "Cargar factura" de un cliente, al elegir el PDF de ARCA se llenan solos número, fecha e importe, y avisa si el CUIT es de otro cliente. Probado con 5 facturas reales (no se suben al repositorio) y con facturas inventadas en las pruebas (`tests/unit/factura-arca.test.ts`, `tests/prod/facturas-pdf.spec.ts`).
- **Borrar factura (Rubén, 21/12).** "¿Cómo hago para eliminar una factura mal cargada?". En la cuenta del cliente, al abrir una factura aparece "Borrar factura" (solo el dueño; las facturas no las ve el empleado). Pide confirmación y motivo, como "Borrar pago". Función `borrar_factura(p_factura, p_motivo)`: borra la factura, deja sin elegir los pagos que la habían elegido y vuelve a repartir todos los pagos del cliente (FIFO). La auditoría guarda la factura completa con el motivo; el PDF queda en Storage.
- **Tubos de clientes (Rubén, 23/12).** "Necesito poder cargar número de tubos manualmente porque son tubos que no son nuestros y no tienen código de barras, y aparte identificar cuáles son los propios y cuáles del cliente". Ivana pidió resolver las dudas sin volver a preguntarle a Rubén. `[CONFIRMAR]` con él lo decidido: (1) pantalla `/tubos/de-cliente` para el dueño y el empleado, porque en la calle el cliente puede darle uno a César (igual criterio que el cliente rápido); los tubos nuestros los sigue dando de alta solo el dueño. (2) El número es opcional y puede tener letras; el código lleva `-C` (`12345-C`, y `12345-C2` si otro cliente tiene el mismo número) y sin número la app le pone uno (`C-1`) para escribirlo con fibrón. (3) No pagan alquiler; el acarreo sí se cobra en cada entrega, porque el viaje se hizo. (4) Dejarlo en otro cliente se puede, pero pide confirmar; si fue un cambio definitivo, el dueño usa "Cambiar de quién es" en la hoja de vida. (5) No cuentan como llenos para llevar ni dan aviso de "parado" o "sin movimiento" mientras están en lo de su dueño; la prueba vencida se avisa y bloquea la entrega igual que en los nuestros. (6) Si un número coincide con más de un tubo, el escáner pregunta cuál es. Se guarda en `tubos_de_clientes` y no en una columna de `tubos`: una segunda relación con `clientes` rompía las consultas de las pantallas publicadas.
- **Escribir el número, al lado de Escanear (Ivana, 23/12).** "Que sea una opción al lado de escanear, también en el inicio, para que sea menos pasos". Hoy (dueño y empleado, celu y compu) muestra dos botones: "Escanear un tubo" en naranja y "Escribir el número" con borde (un solo naranja por pantalla). El segundo abre `/escanear?manual=1`: el teclado directo, sin prender la cámara ni pedir su permiso. Si el tubo no tiene número, desde ahí mismo se carga el de un cliente. Reemplaza la tarjeta única de §9.2.
- **Dar de alta desde el escáner (Rubén, 23/12).** "Le da de alta, le pide imprimir etiqueta, pero sigue sin darle de alta". Next conserva la pantalla al navegar: desde el segundo tubo quedaba el "Listo" del anterior y el nuevo no se cargaba. "Agregar tubos" y "Tubo de un cliente" arrancan de cero con cada código y cada vez que se abren. Además, si se vino de Escanear, el "Listo" tiene en naranja "Seguir con la entrega" (o "Seguir con este tubo"), que vuelve al escáner con el tubo ya buscado; "Imprimir etiqueta" queda como opción con borde.
- **Escanear para saber qué tubos tiene un cliente (Rubén, 23/12).** Escanea todos los que hay en el cliente para contarlos y el escáner le ofrecía en naranja "Lo retiro vacío"; retiró uno sin querer. Ahora, si lo tiene un cliente, dice "Lo tiene …" en grande, "Escanear otro" es el principal y "Lo retiro vacío" queda con borde y pide confirmar. Con una visita abierta, escanear uno que ya está en ese cliente **no lo retira solo**: pregunta en el primero; con un retiro ya hecho en la visita, los que siguen se suman directo. Al sumar una entrega dice "Listo: ya quedó en …". Linterna y "Acercar" van arriba del marco (tapaban el título); en pantallas bajas, al costado y solo con ícono. Los botones con borde dentro de una tarjeta blanca del escáner salían blanco sobre blanco: corregido en `globals.css`.
- **Deshacer (Ivana, 23/12: "un botón donde se pueda deshacer alguna acción, por las dudas").** Entregar y retirar, mientras la visita no esté firmada: botón "Deshacer" en la tarjeta del escáner apenas se registra (también el primero de la visita: `/escanear?visita=…&listo=<tubo>`) y en la hoja de vida, en el último movimiento. Usa `quitar_de_visita`, que ya existía: sin cambios en la base. Al deshacer, la cámara queda en pausa para no volver a sumar la misma etiqueta. Con el remito firmado se corrige con otro movimiento. Baja, recarga y camión quedan afuera: necesitan una función nueva. Además, un tubo cargado desde Tubos ofrece "Dejarlo en un cliente" en el "Listo" (Rubén no sabía cómo seguir).
- **Guardar sin firma (Ivana, 23/12).** Al cerrar la entrega, si no hay nadie para firmar: "Guardar sin firma", con confirmación. El remito sale igual y dice "Sin firma" en la pantalla y en el PDF; después no se puede agregar. `cerrar_visita` ya aceptaba la firma vacía: sin cambios en la base. Con la firma hecha, o con el celu girado para firmar, el botón no aparece.
- **Dar de baja: motivo opcional y de a varios (Ivana, 23/12).** El motivo ya no es obligatorio (cambia §11 solo para la baja; anular o rechazar un pago y borrar una factura lo siguen pidiendo). La base exige un texto, así que vacío se guarda "Sin motivo": sin cambios en la base. En Tubos, "Seleccionar varios" (solo dueño) deja elegir con filtros, búsqueda y páginas, y confirma mostrando los códigos y cuántos figuran en clientes. Se registran de a uno, cada uno con su clave: si se corta la señal, los que faltan siguen elegidos y no se duplica nada.
- **La capacidad se pregunta en cada tubo (Rubén, 23/12).** "Escaneo dos tubos, en uno me cargó cuántos metros cúbicos es, pero el segundo no me preguntó". En "Tubo de un cliente" era opcional y estaba al final: se guardaba vacía sin avisar; ahora va después del gas y se vuelve a preguntar en "Cargar otro tubo de este cliente". En "Agregar tubos" se pedía una vez para toda la tanda; ahora va en cada tubo de la lista, con "Poner 6 m³ en los que faltan" para no repetir cuando son iguales. En los dos se contesta con el número o con "No sé", así nunca impide cargar el tubo. Sin cambios en la base.
- **Cambiar la medida de un tubo ya cargado (Ivana, 23/12).** "Que se pueda editar cada tubo, así cada uno tiene su propia medida". En la hoja de vida, solo el dueño: "Poner cuántos m³ tiene" o "Cambiar cuántos m³ tiene", con el mismo campo del alta. Escribe directo en `tubos` (la RLS ya dejaba solo al dueño y la auditoría guarda antes, después y quién): sin cambios en la base.
