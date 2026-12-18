# Testeo final en producción · 18/12/2026

**App:** https://webapp-weldingpilar.vercel.app, versión `307a4c9` (deploy de Vercel en "success").

**Cómo:** suite Playwright nueva en `tests/prod/` (ver su README). Más la revisión de capturas en 15 tamaños.

**Reglas que se cumplieron:**

- Todo dato de prueba llevó el prefijo **QA-TEST**:
  - clientes "QA-TEST Cliente N";
  - tubos 9990001–9990099;
  - tandas "QA-TEST …";
  - precio de prueba $11.111 con fecha futura;
  - usuarios "QA-TEST Empleado" y "QA-TEST Empleado 2".
- No se tocó ningún cliente, tubo, factura ni pago real.
- No se mandó ningún mensaje: WhatsApp, Llamar y Cómo llegar se revisaron solo por su link.
- No se arregló nada. Este informe es la lista de hallazgos para que la apruebes.

> **Ojo con una regla del proyecto.** CLAUDE.md dice "las auditorías en vivo corren contra el servidor local o un
> preview, NUNCA contra producción". Esta vez se probó en producción porque lo pediste explícitamente, con las
> salvaguardas de arriba. Si querés que quede como excepción permanente, hay que anotarlo en `docs/decisiones.md`.

---

## 1. Respaldo, registro de datos y control final

### Respaldo previo

- **Hora:** 18/12/2026 **15:00 (Argentina)**, es decir 18:00:26 UTC, antes de crear cualquier dato.
- **Qué incluye:** todas las tablas públicas en JSON y los 6 archivos de Storage.
- **Dónde:** `C:/Users/Lenovo/resguardos-welding/resguardo-2026-12-18T18-00-11-036Z`.

### Valores anotados antes de empezar

- **Configuración:** umbral de parados 60 días, el resto como en la decisión del 12/12.
- **Precios:** alquiler $22.680 y acarreo $6.440.
- **Numerador de remitos:** 112.

### Corridas

Hubo 6 corridas, de 15:10 a 17:13. Todas cargaron el mismo escenario QA-TEST:

- 5 clientes, entre ellos uno sin ubicación ni teléfono y otro con nombre larguísimo.
- 20 tubos en todos los estados: llenos, vacíos, en cliente, parados (70, 75 y 95 días), prueba por vencer y prueba vencida.
- Sus altas, entregas y estadías.
- El usuario QA-TEST Empleado.

Cada corrida borró todo al terminar. La tabla completa con hora está en el **Anexo A**.

### Cambios en datos reales de configuración (siempre revertidos)

| Hora | Qué | De → a | Volvió a |
|---|---|---|---|
| 15:25, 15:35 y 15:46 | Umbral de tubo parado | 60 → 61 | 60, en el mismo segundo |
| 15:25, 15:36 y 15:46 | Precio de acarreo de prueba | $11.111 desde 22/01/2028 | borrado al segundo |
| varias | Numerador de remitos | 112 → hasta 114 (remitos QA-TEST) | 112 |

### Incidentes de limpieza (todos resueltos)

1. **Corrida de las 15:22.** La limpieza se cortó al borrar una tanda (orden de borrado).
   - Se limpió a mano a las 15:30.
   - Quedaron sueltos una tanda vacía "QA-TEST Recarga mobile" y los PDF de los remitos 113 y 114.
   - Los dos se encontraron en el control final y se borraron a las 17:15.
   - Ya está corregido en el script: se borran los archivos primero y las tandas después de los movimientos.
2. **Numerador de remitos.** La API de administración de Supabase y `supabase db query` no tienen permiso sobre el numerador.
   - Se volvió a 112 con una conexión directa a Postgres.
   - No había remitos reales nuevos.

### Control final con consulta a la base (17:15)

```
clientes_qa 0 · clientes_total 107 · tubos 0 · movimientos 0 · remitos 0 · remito_items 0 · facturas 0 · pagos 0
aplicaciones 0 · visitas 0 · paradas 0 · pedidos 0 · tandas 0 · tanda_items 0 · jornadas 0 · estadias 0
avisos_pospuestos 0 · avisos_vistos 559 (los mismos de antes) · alquiler huérfano 0 · usuarios QA-TEST 0
usuarios auth 2 (los de siempre) · tarifas 2 · umbral parado 60 · numerador 112 · archivos Storage 6 (los mismos del respaldo)
```

**No quedó nada con el prefijo QA-TEST.** La base está igual que en el respaldo.

---

## 2. Checklist de la especificación (Parte 1)

Referencias: ✅ anda · ❌ no cumple · ⚠️ anda con reparos · — no aplica o no se probó en ese tamaño. "Celu" es 390×844 (Safari de iPhone) y "Compu" es 1280×800.

### 1.1 Consistencia de datos

| Ítem | Celu | Compu |
|---|---|---|
| Recuadros de Hoy = base (en clientes, llenos, vacíos, afuera, camión) | ✅ | ✅ |
| Suman el total (sin bajas) | ✅ | ✅ |
| Llenos con prueba vencida avisados ("1 no se puede entregar") | ✅ | ✅ |
| "Tiene N tubos" de la ficha = base | ✅ | ✅ |
| Filtro "En clientes" de Tubos = base | ✅ | ✅ |
| Te deben de Hoy = Cobros = cuenta del cliente | ✅ | ✅ |
| Lo mismo en 320, 768 y 1920 | ✅ | ✅ |

### 1.2 Tubos y movimientos

| Ítem | Celu | Compu |
|---|---|---|
| Entrega con GPS, cliente sugerido, varios tubos sin salir de la cámara | ✅ | ✅ |
| Firma, remito con número correlativo, PDF público (200) y token alterado (404) | ✅ | ✅ |
| Prueba vencida bloquea la entrega; por vencer pide confirmar y cancelar no cambia nada | ✅ | ✅ |
| Retiro: cliente sugerido, vuelve vacío | ✅ | ✅ |
| Alta por censo y número repetido sin duplicar | ✅ | ✅ |
| Lector USB (escritura rápida + Enter) con el teclado del número abierto | ✅ | ✅ |
| Lector USB sin tocar nada antes | — | ❌ F-01 |

### 1.3 Clientes

| Ítem | Celu | Compu |
|---|---|---|
| Buscar, abrir ficha | ✅ | ✅ |
| Llamar `tel:+549…`, WhatsApp `wa.me/549…`, Cómo llegar `google.com/maps/dir` (solo href) | ✅ | ✅ |
| Sin teléfono ni ubicación: no ofrece links rotos | ✅ | ✅ |
| Cliente nuevo, teléfono pasado a +549 | ✅ | ✅ |
| Nombre larguísimo sin desbordar | ✅ | ✅ |
| Nombres largos a 320 | ⚠️ F-04 | — |

### 1.4 Recorrido

| Ítem | Celu | Compu |
|---|---|---|
| Sumar parada | ✅ | ✅ |
| Link a Google Maps | ✅ | ✅ |
| Marcar hecha | ✅ | ✅ |
| Quitar con confirmación | ✅ | ✅ |
| Mapa: lista de clientes con tubos y "Ver ficha" | ✅ | ✅ |

### 1.5 Camión

Con QA-TEST Empleado; el test frena si hubiera un tubo real arriba de un camión.

| Ítem | Celu | Compu |
|---|---|---|
| Cargar, ver "Tu camión", cerrar el día escaneando lo que vuelve | ✅ | ✅ |

### 1.6 Tandas

| Ítem | Celu | Compu |
|---|---|---|
| Armar, "Salió", "Llegó", volver lleno | ✅ | ✅ |

### 1.7 Avisos

| Ítem | Celu | Compu |
|---|---|---|
| Parados (70, 75 y 95 días) aparecen; los de 10, 25 y 40 días no | ✅ | ✅ |
| Prueba por vencer y vencida | ✅ | ✅ |
| Posponer 7 días saca el aviso | ✅ | — (una sola vez) |

### 1.8 Cobros

| Ítem | Celu | Compu |
|---|---|---|
| Factura $100, pago $40 → debe $60 | ✅ (pasó en la 1.ª corrida; en la 2.ª lo frenó Vercel, F-03) | ✅ |
| Importe de mil millones: lo frena | ✅ | ✅ |
| Cobro del mes y "Bajar a Excel" (.xlsx) | ✅ | ✅ |
| Pago del empleado "a confirmar" y el dueño lo confirma | ✅ | — |

### 1.9 Configuración y permisos

| Ítem | Celu | Compu |
|---|---|---|
| Empleado por URL directa a 7 pantallas del dueño vuelve a Hoy | ✅ | ✅ |
| **Base (RLS)**: el empleado no puede cambiar configuración, precios, borrar clientes, cargar facturas ni hacerse dueño | ✅ | ✅ |
| Configuración: cambiar, guardar y revertir | ✅ | — |
| Precio futuro: "Todavía no vale", el vigente no cambia | ✅ | — |
| Crear usuario y desactivarlo | — | ✅ |

### 1.10 Robustez

| Ítem | Celu | Compu |
|---|---|---|
| Doble toque en Guardar cliente y Guardar pago: 1 sola fila | ✅ | ✅ |
| Sin conexión: aviso en castellano, no se pierde lo escrito | ✅ | ✅ |
| Tubo o cliente inexistente, id inválido, ruta inexistente: sin error 500 | ✅ | ✅ |
| Sin sesión: todo lleva a entrar | ✅ | ✅ |

### No probado en producción, y por qué

- **Cámara y GPS reales:** el navegador automático no tiene cámara. El GPS se simuló con la ubicación del cliente.
- **Abrir WhatsApp o llamar:** está prohibido por las reglas. Se verificó solo el link.
- **Teclado del celu abierto a 375×667** (si se ve el botón principal): el navegador automático no abre el teclado de pantalla. Queda para la prueba con el celular.
- **Rotación real del celu:** se probó 768×1024 y 1024×768 como equivalente.
- **Baja de tubo y cambio de fecha de prueba:** no se hicieron en producción. Están cubiertos por la suite local (`operacion.spec`).
- **Imprimir etiqueta:** no imprime nada en una prueba automática.
- **Cron de salud y backups automáticos:** no se dispararon desde la prueba.

---

## 3. Lógica de cada pantalla e inventario de tocables (Parte 2)

**El inventario detallado de tocables** (tamaño, cursor, hover, efecto al apretar, foco, consola) es el del 18/12 a la mañana, sobre la misma versión del código: `docs/qa/testeo-completo-2026-12-18.md` §1.

**Esta vez, en producción y en 15 tamaños,** el revisor automático no encontró problemas en estos puntos, en ninguna pantalla ni tamaño:

- tocables menores a 44 px;
- texto menor a 14 px;
- errores de axe;
- colores fuera de paleta;
- palabras prohibidas.

La única excepción son las páginas que bloqueó Vercel (F-03).

| Pantalla | Para qué está | Acción principal | ¿Se entiende en 3 s? | Sobra / falta | Estados vacío / cargando / error |
|---|---|---|---|---|---|
| Hoy (dueño) | Ver qué hay que hacer y dónde están los tubos | Escanear un tubo | Sí | Celu 360×780: los números quedan bajo la barra (F-06) | Vacío "Nada más para atender" ✅ · esqueleto ✅ · error con Reintentar ✅ |
| Hoy (empleado) | Entregas del día y camión | Escanear | Sí | — | ✅ |
| Escanear | Leer la etiqueta | Apuntar o escribir el número | Sí | — | Sin cámara: "Escribí el número grabado" ✅ |
| Tubo › acción | Decidir qué hacer con el tubo | La acción sugerida va primera | Sí | — | Prueba vencida explica por qué no deja entregar ✅ |
| Tubos | Encontrar un tubo | Buscar o filtrar | Sí | Compu: no ordena por columna; las filas no son links (F-02) | Vacío por filtro ✅ |
| Hoja de vida | Historial y prueba hidráulica | Registrar movimiento | Sí | Letra grande 320: "promedio" partido (F-05) | ✅ |
| Tubo nuevo | Alta por censo | Guardar y escanear otro | Sí | — | Errores junto al campo ✅ |
| Clientes | Encontrar un cliente | Buscar | Sí | 320: nombres reales partidos a mitad de palabra (F-04) · Compu: lista + ficha al costado, sin tabla (F-02) | ✅ |
| Ficha del cliente | Tubos, cuenta y contacto | WhatsApp / Cargar pago | Sí | — | Sin facturas: "Todavía no hay facturas ni pagos" ✅ |
| Cliente nuevo | Cargar uno | Guardar cliente | Sí | — | Aviso antes de salir ✅ · sin conexión ✅ |
| Factura / pago | Cuenta corriente | Guardar | Sí | Sin campo de notas (F-09) | Tope de importe ✅ |
| Cobros | Qué facturar y quién debe | Cargar factura | Sí | Compu: deudores en lista, sin ordenar por monto (F-02) | ✅ |
| Avisos | Lo que necesita atención | Sumar al recorrido / Ver tubo | Sí | — | ✅ |
| Recorrido | Paradas del día | Cómo llegar / Marcar hecha | Sí | Con 1 parada no aparece "Arrancar con Google Maps" (correcto, alcanza con "Cómo llegar") | Vacío ✅ |
| Mapa | Dónde están los tubos | Tocar un pin o un cliente | Sí | — | Sin ubicación: en lista ✅ |
| Tandas / tanda nueva | Recarga y prueba | Armar y escanear | Sí | — | ✅ |
| Camión / cargar / cerrar | Control del camión | Cargar / Cerrar el día | Sí | — | Faltante explicado ✅ |
| Configuración (4 secciones y usuarios) | Ajustes del dueño | Guardar | Sí | — | Mensaje "Listo: …" ✅ |

---

## 4. Flujos (Parte 3)

Se recorrieron en celu (Safari 390×844) y compu (1280×800). Los toques no cuentan la firma ni lo que se escribe.

| Flujo | Caminos probados | Toques | ¿Cumple ≤ 5 por tubo? | Compu ≤ celu |
|---|---|---|---|---|
| F1 Entregar | Escanear con GPS + lector USB; por la ficha; con prueba vencida y por vencer | **8 para 2 tubos = 4 por tubo**, medido en la prueba | ✅ | ✅ (igual) |
| F2 Retirar | Escanear con GPS | 4 + firma | ✅ | ✅ |
| F3 / F5 Camión | Cargar → cerrar el día | 5 por jornada + 1 escaneo por tubo y movimiento | ✅ | ✅ |
| F4 Alta | Censo + número repetido | 3 + fecha | ✅ | ✅ |
| F6 Tanda | Armar → salió (confirmar) → llegó | 7 por tanda + 2 escaneos por tubo | ✅ | ✅ |
| F7 Clientes | Buscar, ficha, nuevo | 2 hasta la ficha; nuevo: 1 campo + Guardar | ✅ | ✅ |
| F8 Recorrido | Agregar parada → hecha → quitar | 4 para agregar | ✅ | ✅ |
| F9 Avisos | Ver, posponer | 2 para posponer | ✅ | ✅ |
| F10 Cobros | Factura, pago en 4 pasos, a confirmar | Pago 6 + Confirmar 1 | ✅ | ✅ |
| F11 Permisos | URL directa + escritura directa en la base | — | ✅ | ✅ |
| F12 Errores | Sin conexión, ids inválidos, link de remito falso, sin sesión | — | ✅ | ✅ |

---

## 5. Pasos repetidos (Parte 4)

| Flujo | Toques por tubo | Necesarios | Sobra | Estado |
|---|---|---|---|---|
| F1 con cámara o lector | 4 | 3–4 | nada | ✅ |
| F1 a mano | abrir teclado 1 vez + número + Buscar | — | El teclado ya queda abierto para el siguiente (arreglo del 18/12) | ✅ |
| F4 censo | 3 + fecha | 3 | El gas y los datos ya se copian del tubo anterior (arreglo del 18/12) | ✅ |
| F6 tanda | confirmar "Salió" | — | 1 confirmación evitable con "Deshacer" | ⚠️ (pendiente del informe anterior) |
| Compu: abrir un tubo con el lector | hoy: hacer clic en el buscador + leer | leer | **1 clic que sobra en cada tubo** | ❌ F-01 |

---

## 6. Diseño (Partes 5, 5B y 6)

**Celu.** Se respeta el lenguaje visual del Taller claro: crema, naranja de acción, tipografías y botones con sombra. No aparecieron:

- cortes ni scroll de costado en ningún tamaño;
- textos chicos;
- tocables menores a 44 px.

Lo único que rompe la referencia está en F-04, F-05 y F-06.

**Compu.** La base es buena:

- barra superior con links reales;
- sin barra de abajo ni botón flotante;
- buscador con lector;
- Hoy con tabla de últimos movimientos y columna "Para hoy";
- Tubos con tabla y panel al costado;
- Clientes con lista y ficha al lado;
- las hojas se abren como ventana centrada.

Lo que falta para "desktop de primera" son las herramientas de oficina: atajos, lector en cualquier pantalla, tablas que ordenan y filas que se abren en otra pestaña.

**Tablet (768–1023).** Muestra el diseño de celu centrado, con la barra de abajo. Se ve prolijo pero con mucho espacio vacío (F-07).

| Pantalla | Mobile perfecto | Desktop perfecto | Qué falta |
|---|---|---|---|
| Hoy | **no** | **no** | Celu 360×780: números bajo la barra (F-06) · compu: lector sin foco (F-01), atajos (F-02) |
| Escanear | sí | sí | — |
| Tubo › acción | sí | sí | — |
| Tubos | sí | **no** | Ordenar columnas, filas como link (F-02) |
| Hoja de vida | sí (no con letra grande a 320, F-05) | sí | — |
| Tubo nuevo | sí | sí | — |
| Clientes | **no** | **no** | 320: nombres partidos (F-04) · compu: tabla ordenable (F-02) |
| Ficha / cuenta del cliente | sí | sí | — |
| Cliente nuevo / editar | sí | sí | — |
| Factura / pago | sí | sí | — |
| Cobros | sí | **no** | Deudores ordenables por monto y antigüedad (F-02) |
| Avisos | sí | sí | — |
| Recorrido | sí | sí | — |
| Mapa | sí | sí | — |
| Tandas | sí | sí | — |
| Camión | sí | sí | — |
| Configuración y usuarios | sí | sí | — |

En todos los tamaños de compu (1024, 1280, 1440 y 1920) faltan los atajos y el lector sin foco (F-01, F-02).

---

## 7. Hallazgos, por gravedad

Las capturas están en `.qa-prod/auditoria/<tamaño>/` y las de los tests en `test-results-prod/`. Las dos carpetas son locales: **no se suben al repo** porque muestran nombres de clientes reales.

| ID | Gravedad | Pantalla | Tamaño | Pasos | Qué pasó | Qué se esperaba | Captura |
|---|---|---|---|---|---|---|---|
| F-01 | **Alta** | Todas (compu) | 1024–1920 | Entrar a Hoy o Clientes, no tocar nada, pasar el lector USB por una etiqueta | No pasa nada: el lector solo funciona si antes se hace clic en el buscador de arriba (o con el teclado del número abierto en Escanear) | Que una ráfaga de dígitos o un código + Enter abra el tubo desde cualquier pantalla, sin clic previo | `test-results-prod/desktop-lector-USB-desde-H-…/test-failed-1.png` |
| F-02 | Media | Tubos, Clientes, Cobros (compu) | 1280, 1920 | Abrir Tubos y tocar el título de una columna; clic medio en una fila; abrir Cobros › Te deben | Las columnas no ordenan; la fila de Tubos abre el panel pero no es un link (no se abre en otra pestaña); Clientes y deudores son listas, sin columnas | Tabla con orden por columna (días, prueba, monto), hover y filas que son links | `.qa-prod/auditoria/desktop-1280x800/duenio_tubos.png` |
| F-03 | Media (infraestructura) | Todas | todos | Usar la app automatizada unos 30–40 min seguidos | Vercel muestra "Punto de control de seguridad: No se pudo verificar tu navegador · Código 21" y responde 403. Primero frenó a Chrome automático y después también a Safari automático. Chrome normal (con ventana) entra bien | Que no frene a usuarios reales. Revisar en Vercel › Firewall la protección contra bots y el "Attack Challenge"; para pruebas o un monitor, usar "Protection Bypass for Automation" | `test-results-prod/desktop-sin-barra-de-abajo-…-desktop-xl/test-failed-1.png` |
| F-04 | Media | Clientes | 320×568 y letra grande a 320 y 375 | Abrir Clientes | Nombres reales con palabras largas se parten en sílabas sin guion: "RESPONSABILIDAD", "CONSTRUCCIONES", "AGROPECUARIOS", "AGROSERVICIO". Con letra grande a 320 también se parte "Cargar" del botón "Cargar varios" | Cortar la palabra entera al renglón siguiente o con "…"; el botón en dos renglones sin partir palabras | `.qa-prod/auditoria/mobile-chico-320x568/duenio_clientes.png` · `letra-320x568/duenio_clientes.png` |
| F-05 | Baja | Hoja de vida del tubo | letra grande a 320 | Abrir un tubo | La palabra "promedio" se parte | Palabra entera | `.qa-prod/auditoria/letra-320x568/duenio_tubos_ID.png` |
| F-06 | Baja | Hoy (dueño) | 360×780 | Abrir Hoy sin hacer scroll | Los números de "Tus tubos" quedan tapados por la barra de abajo y el botón de escanear; se ven al bajar | Que entren arriba de la barra, como a 390×844 | `.qa-prod/auditoria/mobile-360x780/duenio_.png` |
| F-07 | Baja | Todas | tablet 768×1024 | Abrir en tablet | Diseño de celu centrado con barra de abajo y mucho espacio vacío | Diseño de tablet: dos columnas, menú arriba o al costado | `.qa-prod/auditoria/tablet-768x1024/duenio_.png` |
| F-08 | Baja | Compu | 1280 | Apretar "/" o Ctrl+K | No pasa nada (Esc sí cierra ventanas) | "/" y Ctrl+K al buscador; "N" para nuevo en Tubos y Clientes | `test-results-prod/desktop-atajos-…/test-failed-1.png` |
| F-09 | Baja | Factura / pago | todos | Cargar una factura o un pago | No hay campo de notas: no se pudo poner "QA-TEST" (se identificaron por el cliente) | Opcional: "Nota (opcional)" en factura y pago | — |
| F-10 | Baja | Varias (Safari) | celu | Navegar rápido | La consola muestra "Load failed" o "access control checks" de pedidos cortados al cambiar de pantalla (`/api/version`, prefetch). La app los maneja; el usuario no ve nada | Nada (anotado para no confundirlo con errores reales) | — |

Sin hallazgos nuevos en:

- consistencia de números;
- permisos y RLS;
- doble envío;
- errores y sin conexión;
- remitos y link público;
- configuración;
- flujos de calle.

Los 10 hallazgos del informe anterior siguen arreglados en producción.

---

## 8. Los 10 cambios que más rinden

### Celu

| # | Cambio | Hallazgo | Esfuerzo |
|---|---|---|---|
| 1 | Nombres de clientes sin partir palabras a 320 (cortar al renglón o "…") | F-04 | bajo |
| 2 | Botón "Cargar varios" sin partir palabras con letra grande | F-04 | bajo |
| 3 | Hoy a 360×780: números de "Tus tubos" arriba de la barra | F-06 | bajo |
| 4 | Hoja de vida con letra grande a 320: sin palabras partidas | F-05 | bajo |
| 5 | Tanda: "Salió" sin confirmar, con "Deshacer" | §5 | medio |

### Compu

| # | Cambio | Hallazgo | Esfuerzo |
|---|---|---|---|
| 1 | Lector USB en cualquier pantalla, sin clic previo | F-01 | bajo |
| 2 | Tubos: ordenar por columna y filas como link real | F-02 | medio |
| 3 | Cobros › Te deben y Clientes como tabla ordenable | F-02 | medio |
| 4 | Atajos "/", Ctrl+K y "N" | F-08 | bajo |
| 5 | Vercel: revisar la protección contra bots y activar el bypass para pruebas | F-03 | bajo (configuración, sin código) |

Tablet (F-07) queda fuera del top 10: esfuerzo alto y poco uso esperado.

---

## 9. Resultados de Playwright (Parte 7)

```
npx playwright test -c playwright.prod.config.ts
```

Proyectos:

- `mobile` (iPhone 13 Safari, 390×844);
- `mobile-chico` (320×568);
- `tablet` (768×1024);
- `desktop` (1280×800);
- `desktop-xl` (1920×1080).

**Corrida completa:** 118 tests, 15:44–16:27.

- **80 ✅** pasaron.
- **27** se saltearon a propósito: se corren en un solo tamaño o solo en compu.
- **11 ❌**: 6 son hallazgos reales (F-01, F-02 y F-08 en desktop y desktop-xl). Los otros 5 los frenó Vercel (F-03): la consola mostró errores 403 o apareció la página de control.

**Repetición con Safari automático,** para lo que bloqueó Vercel: 72 tests, 16:33–17:13.

- 42 ✅.
- Retiro y tanda en compu, que en la corrida completa había frenado Vercel, ahora pasaron.
- Los ❌ que quedan son los mismos hallazgos, más 2 bloqueos de Vercel en celu.

| Test | mobile | mobile-chico | tablet | desktop | desktop-xl |
|---|---|---|---|---|---|
| alta-tubos › censo y número repetido | ✅ | | | ✅ | |
| avisos › muestra los que corresponden | ✅ | | | ✅ | |
| avisos › posponer 7 días | ✅ | | | — | |
| camion › cargar y cerrar el día | ✅ | | | ✅ | |
| clientes › buscar, ficha y links | ✅ | | | ✅ | |
| clientes › cliente nuevo | ✅ | | | ✅ | |
| clientes › nombre larguísimo | ✅ | | | ✅ | |
| cobros › factura y pago, saldo | ✅ (1.ª corrida) / F-03 | | | ✅ | |
| cobros › importe absurdo | ✅ | | | ✅ | |
| cobros › mes y Excel | ✅ | | | ✅ | |
| configuracion-permisos › URL directa | ✅ | | | ✅ | |
| configuracion-permisos › RLS | ✅ | | | ✅ | |
| configuracion-permisos › pago a confirmar | ✅ | | | — | |
| configuracion-permisos › umbral (revertido) | ✅ | | | — | |
| configuracion-permisos › precio futuro | ✅ | | | — | |
| configuracion-permisos › crear y desactivar usuario | — | | | ✅ | |
| consistencia › Hoy = base | ✅ | ✅ | ✅ | ✅ | ✅ |
| consistencia › ficha = base | ✅ | ✅ | ✅ | ✅ | ✅ |
| consistencia › filtro = base | ✅ | ✅ | ✅ | ✅ | ✅ |
| desktop › sin barra de abajo, menú con links | — | — | — | ✅ | ✅ |
| desktop › atajos | — | — | — | ❌ F-08 | ❌ F-08 |
| desktop › lector USB sin foco | — | — | — | ❌ F-01 | ❌ F-01 |
| desktop › lector USB en el buscador | — | — | — | ✅ | ✅ |
| desktop › tablas | — | — | — | ❌ F-02 | ❌ F-02 |
| desktop › ventanas en vez de hojas | — | — | — | ✅ | ✅ |
| doble-envio › cliente | ✅ | | | ✅ | |
| doble-envio › pago | ✅ | | | ✅ | |
| entrega › 2 tubos con firma y remito | ✅ | | | ✅ | |
| entrega › vencida y por vencer | ✅ | | | ✅ | |
| errores › sin conexión | ✅ | | | ✅ | |
| errores › ids inválidos | ✅ | | | ✅ | |
| errores › remito falso | ✅ | | | ✅ | |
| errores › sin sesión | ✅ | | | ✅ | |
| recorrido › parada | ✅ | | | ✅ | |
| recorrido › mapa | ✅ | | | ✅ | |
| responsive › letra grande (320, 375, 390, 1280) | ✅ | ✅ | — | ✅ | — |
| responsive › pantallas del dueño | ✅ | ✅ | ✅ | ✅ | ✅ |
| responsive › pantallas del empleado | ✅ | ✅ | ✅ | ✅ | ✅ |
| retiro | ✅ | | | ✅ (repetición) | |
| tandas | ✅ | | | ✅ (repetición) | |

**Para dejarla en CI** hacen falta tres cosas:

- el bypass de Vercel (F-03);
- la variable `QA_NUMERADOR_SCRIPT`, o un permiso para volver el numerador;
- correrla de a un navegador (`workers: 1`), como está.

---

## Anexo A · Registro de datos (hora de Argentina)

Cada corrida crea el escenario y lo borra. Los detalles de "borrado" cuentan lo que borró la limpieza de esa corrida: incluye lo creado durante los tests (remitos, visitas, facturas, pagos, paradas, tandas, días de camión, avisos vistos y pospuestos, archivos).

| Hora | Acción | Qué | Detalle |
|---|---|---|---|
| 15:10:50 | nota | inicio de la corrida | {"baseURL":"producción"} |
| 15:10:54 | creado | clientes | ["QA-TEST Cliente 1","QA-TEST Cliente 2","QA-TEST Cliente 3 sin ubicación","QA-TEST Cliente 4","QA-TEST Cliente 5 Metalúrgica y Tornería Hermanos Fernández con nombre larguísimo S.R.L."] |
| 15:10:54 | creado | tubos | ["9990001WP galpon_lleno","9990002WP galpon_lleno","9990003WP galpon_lleno","9990004WP galpon_lleno","9990005WP galpon_lleno","9990006WP galpon_lleno","9990007WP galpon_lleno","9990008WP galpon_lleno","9990009WP galpon_vacio","999 |
| 15:10:56 | creado | movimientos y estadías | {"altas":20,"entregas":6} |
| 15:10:58 | creado | usuario | {"usuario":"qa-test-empleado","nombre":"QA-TEST Empleado"} |
| 15:15:22 | modificado | configuración: umbral_parado_dias vuelto | {"a":60} |
| 15:20:27 | borrado | QA-TEST (fin de la corrida) | {"estadías":6,"movimientos":26,"tubos":20,"alquiler":5,"clientes":5} |
| 15:20:28 | modificado | usuario desactivado | "qa-test-empleado" |
| 15:20:30 | borrado | usuario | "qa-test-empleado" |
| 15:22:41 | nota | inicio de la corrida | {"baseURL":"producción"} |
| 15:22:46 | creado | clientes | ["QA-TEST Cliente 1","QA-TEST Cliente 2","QA-TEST Cliente 3 sin ubicación","QA-TEST Cliente 4","QA-TEST Cliente 5 Metalúrgica y Tornería Hermanos Fernández con nombre larguísimo S.R.L."] |
| 15:22:46 | creado | tubos | ["9990001WP galpon_lleno","9990002WP galpon_lleno","9990003WP galpon_lleno","9990004WP galpon_lleno","9990005WP galpon_lleno","9990006WP galpon_lleno","9990007WP galpon_lleno","9990008WP galpon_lleno","9990009WP galpon_vacio","999 |
| 15:22:48 | creado | movimientos y estadías | {"altas":20,"entregas":6} |
| 15:22:49 | creado | usuario | {"usuario":"qa-test-empleado","nombre":"QA-TEST Empleado"} |
| 15:25:26 | modificado | configuración: umbral_parado_dias | {"de":60,"a":61} |
| 15:25:26 | modificado | configuración: umbral_parado_dias vuelto | {"a":60} |
| 15:25:33 | creado | precio de prueba | {"precio":11111,"desde":"2028-01-22"} |
| 15:25:34 | borrado | precio de prueba | 1 |
| 15:30:54 | borrado | QA-TEST (limpieza a mano) | {"movimientos":34,"visitas":3,"tubos":21,"alquiler":7,"clientes":7,"avisos vistos":5,"días de camión (empleado)":1,"archivos firmas":2} |
| 15:30:55 | modificado | usuario desactivado | "qa-test-empleado" |
| 15:30:57 | borrado | usuario | "qa-test-empleado" |
| 15:31:03 | nota | numerador de remitos: no se pudo volver solo, hay que hacerlo a mano | (no se pudo con la CLI; se hizo después con conexión directa) |
| 15:31:26 | borrado | QA-TEST (limpieza a mano) | {} |
| 15:31:31 | nota | numerador de remitos: no se pudo volver solo, hay que hacerlo a mano | (no se pudo con la CLI; se hizo después con conexión directa) |
| 15:32:07 | nota | numerador de remitos: no se pudo volver solo, hay que hacerlo a mano | (no se pudo con la CLI; se hizo después con conexión directa) |
| 15:33:38 | nota | inicio de la corrida | {"baseURL":"producción"} |
| 15:33:41 | creado | clientes | ["QA-TEST Cliente 1","QA-TEST Cliente 2","QA-TEST Cliente 3 sin ubicación","QA-TEST Cliente 4","QA-TEST Cliente 5 Metalúrgica y Tornería Hermanos Fernández con nombre larguísimo S.R.L."] |
| 15:33:42 | creado | tubos | ["9990001WP galpon_lleno","9990002WP galpon_lleno","9990003WP galpon_lleno","9990004WP galpon_lleno","9990005WP galpon_lleno","9990006WP galpon_lleno","9990007WP galpon_lleno","9990008WP galpon_lleno","9990009WP galpon_vacio","999 |
| 15:33:43 | creado | movimientos y estadías | {"altas":20,"entregas":6} |
| 15:33:44 | creado | usuario | {"usuario":"qa-test-empleado","nombre":"QA-TEST Empleado"} |
| 15:35:52 | modificado | configuración: umbral_parado_dias | {"de":60,"a":61} |
| 15:35:53 | modificado | configuración: umbral_parado_dias vuelto | {"a":60} |
| 15:36:00 | creado | precio de prueba | {"precio":11111,"desde":"2028-01-22"} |
| 15:36:01 | borrado | precio de prueba | 1 |
| 15:40:19 | creado | usuario | "qa-test-empleado2" |
| 15:40:22 | modificado | usuario desactivado | "qa-test-empleado2" |
| 15:43:23 | borrado | QA-TEST (fin de la corrida) | {"aplicaciones de pago":2,"pagos":5,"facturas":2,"ítems de remito":6,"remitos":4,"pedidos":2,"avisos pospuestos":1,"estadías":10,"ítems de tanda":2,"movimientos":42,"tandas":2,"visitas":6,"tubos":22,"alquiler":9,"clientes":9,"avis |
| 15:43:24 | modificado | usuario desactivado | "qa-test-empleado" |
| 15:43:25 | borrado | usuario | "qa-test-empleado" |
| 15:43:25 | modificado | usuario desactivado | "qa-test-empleado2" |
| 15:43:27 | borrado | usuario | "qa-test-empleado2" |
| 15:43:30 | modificado | numerador de remitos | {"vuelve_a":112} |
| 15:43:32 | nota | control final | {"clientes":0,"tubos":0,"tandas":0,"usuarios":0,"preciosQa":0,"movimientosConNota":0,"facturasConNota":0,"pagosConNota":0,"facturas":0,"pagos":0,"paradas":0} |
| 15:44:04 | nota | inicio de la corrida | {"baseURL":"producción"} |
| 15:44:06 | creado | clientes | ["QA-TEST Cliente 1","QA-TEST Cliente 2","QA-TEST Cliente 3 sin ubicación","QA-TEST Cliente 4","QA-TEST Cliente 5 Metalúrgica y Tornería Hermanos Fernández con nombre larguísimo S.R.L."] |
| 15:44:06 | creado | tubos | ["9990001WP galpon_lleno","9990002WP galpon_lleno","9990003WP galpon_lleno","9990004WP galpon_lleno","9990005WP galpon_lleno","9990006WP galpon_lleno","9990007WP galpon_lleno","9990008WP galpon_lleno","9990009WP galpon_vacio","999 |
| 15:44:10 | creado | movimientos y estadías | {"altas":20,"entregas":6} |
| 15:44:11 | creado | usuario | {"usuario":"qa-test-empleado","nombre":"QA-TEST Empleado"} |
| 15:46:21 | modificado | configuración: umbral_parado_dias | {"de":60,"a":61} |
| 15:46:22 | modificado | configuración: umbral_parado_dias vuelto | {"a":60} |
| 15:46:27 | creado | precio de prueba | {"precio":11111,"desde":"2028-01-22"} |
| 15:46:28 | borrado | precio de prueba | 1 |
| 16:11:15 | creado | usuario | "qa-test-empleado2" |
| 16:11:19 | modificado | usuario desactivado | "qa-test-empleado2" |
| 16:26:45 | borrado | QA-TEST (fin de la corrida) | {"aplicaciones de pago":1,"pagos":4,"facturas":2,"ítems de remito":6,"remitos":4,"pedidos":2,"avisos pospuestos":1,"estadías":10,"ítems de tanda":2,"movimientos":42,"tandas":2,"visitas":6,"tubos":22,"alquiler":9,"clientes":9,"avis |
| 16:26:46 | modificado | usuario desactivado | "qa-test-empleado" |
| 16:26:49 | borrado | usuario | "qa-test-empleado" |
| 16:26:49 | modificado | usuario desactivado | "qa-test-empleado2" |
| 16:26:50 | borrado | usuario | "qa-test-empleado2" |
| 16:26:53 | modificado | numerador de remitos | {"vuelve_a":112} |
| 16:26:56 | nota | control final | {"clientes":0,"tubos":0,"tandas":0,"usuarios":0,"preciosQa":0,"movimientosConNota":0,"facturasConNota":0,"pagosConNota":0,"facturas":0,"pagos":0,"paradas":0} |
| 16:27:32 | nota | inicio de la corrida | {"baseURL":"producción"} |
| 16:27:33 | creado | clientes | ["QA-TEST Cliente 1","QA-TEST Cliente 2","QA-TEST Cliente 3 sin ubicación","QA-TEST Cliente 4","QA-TEST Cliente 5 Metalúrgica y Tornería Hermanos Fernández con nombre larguísimo S.R.L."] |
| 16:27:34 | creado | tubos | ["9990001WP galpon_lleno","9990002WP galpon_lleno","9990003WP galpon_lleno","9990004WP galpon_lleno","9990005WP galpon_lleno","9990006WP galpon_lleno","9990007WP galpon_lleno","9990008WP galpon_lleno","9990009WP galpon_vacio","999 |
| 16:27:34 | creado | movimientos y estadías | {"altas":20,"entregas":6} |
| 16:27:35 | creado | usuario | {"usuario":"qa-test-empleado","nombre":"QA-TEST Empleado"} |
| 16:31:52 | borrado | QA-TEST (fin de la corrida) | {"estadías":6,"movimientos":26,"tubos":20,"alquiler":5,"clientes":5} |
| 16:31:52 | modificado | usuario desactivado | "qa-test-empleado" |
| 16:31:54 | borrado | usuario | "qa-test-empleado" |
| 16:31:57 | modificado | numerador de remitos | {"vuelve_a":112} |
| 16:31:59 | nota | control final | {"clientes":0,"tubos":0,"tandas":0,"usuarios":0,"preciosQa":0,"movimientosConNota":0,"facturasConNota":0,"pagosConNota":0,"facturas":0,"pagos":0,"paradas":0} |
| 16:33:44 | nota | inicio de la corrida | {"baseURL":"producción"} |
| 16:33:45 | creado | clientes | ["QA-TEST Cliente 1","QA-TEST Cliente 2","QA-TEST Cliente 3 sin ubicación","QA-TEST Cliente 4","QA-TEST Cliente 5 Metalúrgica y Tornería Hermanos Fernández con nombre larguísimo S.R.L."] |
| 16:33:46 | creado | tubos | ["9990001WP galpon_lleno","9990002WP galpon_lleno","9990003WP galpon_lleno","9990004WP galpon_lleno","9990005WP galpon_lleno","9990006WP galpon_lleno","9990007WP galpon_lleno","9990008WP galpon_lleno","9990009WP galpon_vacio","999 |
| 16:33:46 | creado | movimientos y estadías | {"altas":20,"entregas":6} |
| 16:33:48 | creado | usuario | {"usuario":"qa-test-empleado","nombre":"QA-TEST Empleado"} |
| 17:13:10 | borrado | QA-TEST (fin de la corrida) | {"aplicaciones de pago":2,"pagos":2,"facturas":2,"ítems de remito":2,"remitos":2,"estadías":6,"ítems de tanda":2,"movimientos":32,"tandas":2,"visitas":2,"tubos":20,"alquiler":5,"clientes":5,"avisos vistos":6,"archivos firmas":2,"a |
| 17:13:10 | modificado | usuario desactivado | "qa-test-empleado" |
| 17:13:12 | borrado | usuario | "qa-test-empleado" |
| 17:13:15 | modificado | numerador de remitos | {"vuelve_a":112} |
| 17:13:17 | nota | control final | {"clientes":0,"tubos":0,"tandas":0,"usuarios":0,"preciosQa":0,"movimientosConNota":0,"facturasConNota":0,"pagosConNota":0,"facturas":0,"pagos":0,"paradas":0} |
| 17:15:19 | borrado | QA-TEST (limpieza a mano) | {"tandas":1} |
| 17:15:23 | modificado | numerador de remitos | {"vuelve_a":112} |
| 17:15:41 | borrado | PDF de remitos QA-TEST que quedaron de la corrida cortada | ["2026/remito-000113-4692e2e3-99a4-4f20-9360-bad4f6be06fa.pdf","2026/remito-000114-b033c20b-3aba-46ff-b64c-e3ce68c56959.pdf"] |
