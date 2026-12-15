# Plan de pruebas · Sistema de tubos y cobranzas

Dec 11, 2026 · @ivana

Recorrido completo para verificar la Opción 1 antes de entregarla: cada prueba dice qué hacer y qué tiene que pasar. Si algo no da lo esperado, se anota y se corrige antes de la entrega.

## Preparación

Cada prueba tiene un número, qué hacer y qué tiene que pasar. Se tilda cuando da bien; si falla, se deja un comentario en esa línea con lo que pasó y una captura.

**Dispositivos**

| Dispositivo | Para qué |
| --- | --- |
| Celular Android (el del cliente, si se puede) | Escaneo, linterna, GPS, firma, WhatsApp |
| iPhone con Safari | Escaneo con la librería alternativa, ícono en pantalla de inicio |
| Compu con Chrome, ventana ancha (1440 px) | Versión escritorio, Excel, tablas |
| Compu con la ventana angosta (390 y 320 px) | Que nada se corte ni se superponga |

**Usuarios de prueba**

- Dueño:Weldingpilar@hotmail.com, clave de 4 números 1958.
- Empleado: César, usuario «cesar» (sin mail), clave 2468.

**Datos de prueba (cargarlos antes de empezar)**

- Configuración: gases argón, Mix20, CO₂, nitrógeno, oxígeno y acetileno; alquiler $22.680 por tubo por mes (igual para todos los gases); acarreo $6.440 por tubo entregado; alquiler por mes vencido (cada 30 días cumplidos), sin meses sin cargo.
- 4 clientes: GLO Industrial y Herrería López (no pagan alquiler, solo acarreo), Taller Ruta 3 y Cervecería Sur (pagan alquiler).
- 10 tubos con etiqueta real (escaneables) y 2 tubos cargados solo con el número grabado.
- Un tubo con prueba hidráulica que vence en 20 días y otro vencido.
- Un tubo entregado hace 70 días y otro sin movimientos hace 130 días (cargados con fecha vieja).
- 3 facturas en PDF de prueba y 2 fotos de comprobantes.

## 1. Acceso, clave y usuarios

- [ ] **1.1** Entrar por primera vez con mail y contraseña del dueño → pide crear la clave de 4 números y confirmarla.
- [ ] **1.2** Cerrar la app y volver a abrirla → pide solo la clave de 4 números, no el mail.
- [ ] **1.3** Poner una clave equivocada 3 veces → muestra error claro; a la quinta vez pide entrar de nuevo con mail.
- [ ] **1.4** Tocar "Me olvidé la clave" → pide mail y contraseña y deja crear una clave nueva.
- [ ] **1.5** Dejar la app abierta sin usar más de 10 minutos → vuelve a pedir la clave.
- [ ] **1.6** Cerrar sesión desde el menú → vuelve a la pantalla de mail y contraseña.
- [ ] **1.7** Instalar el ícono en la pantalla de inicio (Android y iPhone) → abre a pantalla completa, con nombre y logo del negocio.
- [ ] **1.8** Dueño crea el usuario del empleado desde Configuración → el empleado puede entrar con su mail.
- [ ] **1.9** Dueño desactiva al empleado → el empleado no puede entrar más, ni con la sesión abierta.
- [ ] **1.10** Botón para agrandar la letra → toda la app se agranda, se puede seguir usando y se acuerda la próxima vez que abre.
- [ ] **1.11** Rubén crea a César desde Configuración → Usuarios con nombre, usuario «cesar» y contraseña → César entra escribiendo solo «cesar» y la contraseña, sin mail.
- [ ] **1.12** Rubén le cambia la contraseña a César desde Configuración → la vieja deja de andar y la nueva entra. Nadie recibe ningún mail.

## 2. Escaneo y movimientos de tubos

**Escaneo**

- [ ] **2.1** Escanear 10 etiquetas reales con Android → lee las 10, cada una en menos de 3 segundos, con vibración al leer.
- [ ] **2.2** Repetir con iPhone → lee igual.
- [ ] **2.3** Escanear con poca luz y prender la linterna → la linterna se prende y lee. En iPhone, si no hay linterna, el botón no aparece.
- [ ] **2.4** Escanear una etiqueta sucia o rayada → lee, o después de 10 segundos ofrece escribir el número.
- [ ] **2.5** Escribir el número grabado (por ejemplo 1130291) → encuentra el tubo P1130291WP.
- [ ] **2.6** Escanear un código que no existe → ofrece "Dar de alta este tubo" (dueño) o avisa que no existe (empleado).
- [ ] **2.7** Negar el permiso de cámara → explica cómo habilitarlo y deja escribir el número.

**Alta de tubos (modo censo)**

- [ ] **2.8** Escanear un tubo nuevo y completar gas, capacidad y fecha de última prueba → queda creado y la prueba vence 5 años después.
- [ ] **2.9** Cargar 5 tubos seguidos sin salir del modo censo → después de guardar vuelve directo a la cámara.
- [ ] **2.10** Intentar cargar dos veces el mismo código → no lo duplica y avisa.

**Movimientos**

- [ ] **2.11** Entregar un tubo lleno del galpón a GLO Industrial → queda "En cliente" desde hoy, con hora y ubicación.
- [ ] **2.12** Retirar vacío un tubo de Herrería López → queda "Vacío en el galpón" y se cierran sus días en ese cliente.
- [ ] **2.13** Intentar entregar un tubo que ya está en otro cliente → avisa en qué cliente figura y pide confirmar antes de moverlo.
- [ ] **2.14** Intentar entregar un tubo vacío → avisa que figura vacío y pide confirmar.
- [ ] **2.15** Intentar entregar un tubo con la prueba hidráulica vencida → lo bloquea con un aviso claro.
- [ ] **2.16** Tocar dos veces rápido el botón de confirmar → se registra un solo movimiento.
- [ ] **2.17** Dos celulares registran el mismo tubo al mismo tiempo → uno se guarda y el otro recibe un aviso; nunca queda en dos lugares a la vez.
- [ ] **2.18** Dar de baja un tubo (roto o perdido) con motivo → deja de aparecer en los conteos y queda en su historial.

## 3. Remito, firma, WhatsApp y ubicación

**Ubicación**

- [ ] **3.1** Primera entrega a un cliente nuevo → guarda la ubicación del cliente con esa entrega.
- [ ] **3.2** Segunda visita parado en la puerta del cliente → sugiere "Parece que es \[cliente\]" y se confirma con un toque.
- [ ] **3.3** Entregar en otro lugar, lejos de todos los clientes → no sugiere nada y deja buscar el cliente por nombre.
- [ ] **3.4** Negar el permiso de ubicación → la entrega se guarda igual, sin ubicación, y lo avisa sin bloquear.

**Firma y remito**

- [ ] **3.5** Firmar con el dedo y escribir el nombre de quien recibe → la firma se ve en el remito.
- [ ] **3.6** Tocar "Borrar" en la firma → se limpia y se puede firmar de nuevo.
- [ ] **3.7** Entregar 2 llenos y retirar 1 vacío en la misma visita → un solo remito con los 3 tubos, diciendo cuál se entregó y cuál se retiró.
- [ ] **3.8** Abrir el PDF del remito → tiene número correlativo, fecha y hora, cliente, tubos, firma y nombre del negocio, y entra en una hoja A4.
- [ ] **3.9** Hacer 3 remitos seguidos → los números son consecutivos y ninguno se repite.

**WhatsApp (mensaje armado)**

- [ ] **3.10** Tocar "Mandar por WhatsApp" desde el celular → abre el chat de ese cliente con el texto y el link al remito; solo falta tocar Enviar.
- [ ] **3.11** Lo mismo desde la compu → abre WhatsApp Web o el de escritorio.
- [ ] **3.12** Abrir el link del remito desde otro celular, sin usuario → muestra solo ese remito, nada más del sistema.
- [ ] **3.13** Cambiar una letra del link → no muestra nada.
- [ ] **3.14** Cliente con el teléfono cargado como 11 5303-8409 → el link usa 5491153038409.
- [ ] **3.15** Cliente sin teléfono → el botón avisa que falta el teléfono y deja cargarlo ahí mismo.

## 4. Hoja de vida, tandas y camión

**Hoja de vida del tubo**

- [ ] **4.1** Abrir un tubo con varios movimientos → muestra dónde está, desde cuándo y todos los movimientos, el más nuevo arriba.
- [ ] **4.2** Tocar "Ver en el mapa" en una entrega → abre el mapa en el punto guardado.
- [ ] **4.3** Tubo con prueba que vence en 20 días → la ficha lo marca como por vencer.
- [ ] **4.4** Editar la fecha de la última prueba → recalcula el vencimiento (5 años) y queda registrado quién la cambió.
- [ ] **4.5** Las vueltas del año y el promedio de días por cliente coinciden con lo que se ve en el historial.

**Tandas a recarga y a prueba hidráulica**

- [ ] **4.6** Armar una tanda a recarga escaneando 5 tubos vacíos → los 5 quedan "En recarga" con fecha de salida.
- [ ] **4.7** Registrar la vuelta escaneando los 5 → quedan "Llenos en el galpón" y la tanda se cierra.
- [ ] **4.8** Registrar la vuelta escaneando solo 4 → la tanda queda abierta y avisa cuál falta, con su código.
- [ ] **4.9** Tanda a prueba hidráulica: a la vuelta, cargar la fecha nueva y la foto del certificado → la ficha muestra el vencimiento nuevo y la foto.
- [ ] **4.10** Intentar mandar a recarga un tubo que está en un cliente → avisa y no lo deja sin confirmar.

**Tu camión**

- [ ] **4.11** Cargar 8 llenos al camión escaneando → la pantalla del camión muestra 8 llenos arriba.
- [ ] **4.12** Entregar 3 y retirar 2 vacíos → muestra 5 llenos arriba y 2 vacíos levantados, con la lista de lo hecho en el día.
- [ ] **4.13** Cerrar el día escaneando lo que se baja, todo completo → confirma que no falta nada y todos vuelven al galpón.
- [ ] **4.14** Cerrar el día con un tubo de menos → avisa cuál falta y queda anotado en Avisos.

## 5. Clientes, alquiler y cobro del mes

Reglas que se prueban (confirmadas por el cliente). Acarreo: $6.440 por cada tubo entregado, una sola vez, a todos los clientes, en el mes de la entrega; el retiro no suma. Alquiler: solo para los clientes marcados «Paga alquiler», por mes vencido: cada 30 días cumplidos de un tubo en el cliente se cobra un mes entero ($22.680), en el mes calendario en que se cumple. No se cobra por menos días: 45 días = 1 mes, 29 días = nada. El primer mes se cobra al cumplir los 30 días.

**Clientes**

- [ ] **5.1** Crear un cliente con nombre, CUIT, dirección y teléfono → aparece en la lista y en el buscador.
- [ ] **5.2** Buscar por parte del nombre ("herre") → lo encuentra.
- [ ] **5.3** Marcar a GLO Industrial como «No paga alquiler» → sus tubos nunca generan alquiler, aunque igual aparecen en Avisos si están parados. Marcar a Taller Ruta 3 como «Paga alquiler» → solo a ese cliente le aplica.
- [ ] **5.4** La ficha de un cliente que paga alquiler muestra cada tubo con sus días, los meses ya cumplidos y la fecha en que se cumple el próximo. En un cliente que no paga dice «No paga alquiler · solo acarreo» y no muestra la barra.
- [ ] **5.5** Botón Llamar → abre el teléfono con el número del cliente.

**Casos de alquiler (cobro de diciembre 2026)**

| Caso | Tubo y cliente | Entrega | Retiro | Meses que se cumplen | Noviembre | Diciembre |
| --- | --- | --- | --- | --- | --- | --- |
| A | Oxígeno, Taller Ruta 3 | 1/11 | 15/12 | 1/12 | $0 | **$22.680** |
| B | Nitrógeno, Taller Ruta 3 | 20/11 | sigue | 20/12 | $0 | **$22.680** |
| C | Argón, Cervecería Sur | 1/11 | sigue | 1/12 y 31/12 | $0 | **$45.360** |
| D | Oxígeno, Taller Ruta 3 | 5/12 | 20/12 | ninguno (15 días) | — | **$0** |
| E | Mix20, Taller Ruta 3 | 15/10 | sigue | 14/11 y 14/12 | **$22.680** | **$22.680** |
| F | Oxígeno, GLO (no paga) | 10/12 | 10/12 | — | — | **$0** |
| G | CO₂, GLO (no paga) | 1/9 | sigue | — (sale en Tubos parados) | $0 | **$0** |
| H | Oxígeno, Cervecería Sur | 20/10 | 4/12 | 19/11; los 15 días que siguen no se cobran | **$22.680** | **$0** |

- [ ] **5.6** Cargar los casos A a H con esas fechas, más 2 tubos entregados a GLO el 3/12 → cada uno da exactamente el resultado de la tabla.
- [ ] **5.7** Cobro de diciembre → Taller Ruta 3 $74.480 (alquiler $68.040 + 1 acarreo $6.440), Cervecería Sur $45.360 (2 meses de C), GLO $19.320 (3 acarreos, sin alquiler), Herrería $0; total $139.160.
- [ ] **5.8** Cobro de noviembre → Taller Ruta 3 $35.560 (alquiler $22.680 + 2 acarreos $12.880), Cervecería Sur $29.120 (alquiler de H $22.680 + 1 acarreo $6.440); total $64.680.
- [ ] **5.9** Recambio en la misma visita (retiro un vacío y entrego otro lleno) → el tubo nuevo arranca de cero días, el que se retira no cobra los días sueltos y se suma un acarreo.
- [ ] **5.10** Cambiar el precio del alquiler o del acarreo desde hoy → lo ya corrido y lo ya entregado siguen con el precio viejo; lo nuevo usa el nuevo.
- [ ] **5.11** Bajar el cobro del mes a Excel → el archivo abre en Excel y en Google Sheets, con una fila por tubo, totales por cliente y los mismos montos que la pantalla.
- [ ] **5.12** Acarreo: cada tubo entregado suma $6.440 una sola vez al cobro del mes de la entrega, también en clientes que no pagan alquiler; un retiro no suma nada.
- [ ] **5.13** Poner en Configuración 1 mes sin cargo → el alquiler de diciembre baja de $113.400 a $45.360 (solo el segundo mes de C y de E). Volverlo a 0 al terminar.

**Cargar muchos clientes de una vez**

- [ ] **5.14** Clientes › «Cargar varios» › «Bajar planilla modelo» → baja un .xlsx con las columnas Nombre, Teléfono, Dirección, CUIT, Contacto, ¿Paga alquiler? y Notas, un renglón que explica cada una y un ejemplo. Abre en Excel y en Google Sheets.
- [ ] **5.15** Subir la planilla completada (en .xlsx, o en .csv con ; o con ,, con tildes y columnas en otro orden) → aparece la vista previa con cada fila marcada «Nuevo», «Ya existe (se saltea)» o «Revisar», y el motivo al lado. Un .xls viejo pide guardarlo como .xlsx.
- [ ] **5.16** En la planilla, poner un cliente que ya está cargado (aunque esté escrito con mayúsculas, sin tildes o con «S.R.L.»), el mismo CUIT dos veces, una fila sin nombre, un CUIT mal escrito y un teléfono raro → los repetidos se saltean, los mal escritos quedan en «Revisar» y se pueden corregir ahí mismo, y el teléfono raro se guarda vacío con aviso. Desmarcar una fila → no se carga.
- [ ] **5.17** «Cargar N clientes» → muestra la barra mientras carga y al final «Se cargaron 42 clientes. 3 ya existían.». Subir la misma planilla otra vez → no duplica nada. El empleado no ve «Cargar varios».
- [ ] **5.18** Entregar un tubo › «¿Dónde lo dejás?» › «Cliente nuevo» → pide solo nombre y teléfono; al terminar la entrega el cliente queda con la ubicación y la dirección de ese lugar. En un Android con Chrome aparece «Elegir de mis contactos» y completa nombre y teléfono; en iPhone el botón no aparece.

## 6. Facturas, pagos y cuenta corriente

Los pagos se aplican solos a la factura más vieja con saldo, salvo que se elija una factura a mano.

**Facturas**

- [ ] **6.1** En GLO, cargar la factura F1: $50.000, fecha 1/11, vence 10/11, con el PDF del Facturador Móvil → queda "Impaga" y el PDF se abre desde la cuenta.
- [ ] **6.2** Cargar la factura F2: $30.000, fecha 1/12, vence 10/12, sacando una foto en lugar del PDF → la foto queda achicada y se ve nítida.
- [ ] **6.3** Intentar cargar una factura sin monto o sin fecha → no deja guardar y marca el campo que falta.
- [ ] **6.4** Cargar dos veces el mismo número de factura para el mismo cliente → avisa que ya existe.

**Pagos**

- [ ] **6.5** Cargar un pago de $60.000 por transferencia, con la foto del comprobante → F1 queda "Pagada", F2 "Parcial" con $20.000 pendientes, y el saldo de GLO es $20.000.
- [ ] **6.6** Cargar un pago de $20.000 en efectivo, sin comprobante → F2 queda "Pagada" y el saldo de GLO es $0.
- [ ] **6.7** Cargar un pago de $10.000 eligiendo a mano una factura nueva F3 ($25.000) → se aplica a F3, que queda "Parcial".
- [ ] **6.8** Cargar un pago mayor a lo que se debe → avisa y deja guardarlo como saldo a favor.
- [ ] **6.9** Cheque con fecha de cobro futura → queda registrado con su fecha y se ve como cheque en la cuenta.
- [ ] **6.10** Borrar un pago (solo el dueño, con motivo) → las facturas vuelven a quedar como antes y el saldo se recalcula.

**Cuenta corriente y deudores**

- [ ] **6.11** La cuenta de un cliente muestra facturas y pagos ordenados por fecha, con el saldo después de cada movimiento.
- [ ] **6.12** La pantalla de deudores muestra quién debe, cuánto, desde cuándo y cuántos días de atraso, el más atrasado arriba.
- [ ] **6.13** Una factura vence y no se paga → al día siguiente aparece en Avisos como deuda vencida.
- [ ] **6.14** Botón "Recordarle por WhatsApp" en un deudor → abre su chat con el texto de la factura, el monto y el vencimiento.
- [ ] **6.15** El total "Te deben" del inicio es igual a la suma de los saldos de todos los clientes.
- [ ] **6.16** Compartir el PDF desde el Facturador Móvil → se abre Cargar factura con el PDF adjunto. (Solo Android con la app instalada. Si no había sesión, después de entrar sigue en la factura; si se comparten varios, se cargan de a uno. En iPhone la app no aparece en Compartir y queda «Elegir PDF».)

## 7. Empleado y permisos

El empleado solo registra entregas, retiros y remitos, y carga los pagos que recibe. No ve historiales, saldos, facturas ni el cobro del mes.

- [ ] **7.1** Entrar como empleado → el inicio muestra solo Escanear, sus entregas del día y Cargar pago.
- [ ] **7.2** Empleado registra una entrega con firma → se guarda y genera el remito igual que con el dueño.
- [ ] **7.3** Empleado abre un cliente → ve nombre, dirección, teléfono y qué tubos tiene ahora; no ve saldo, facturas, pagos ni historial.
- [ ] **7.4** Empleado abre la ficha de un tubo → ve gas, estado y dónde está; no ve el historial completo ni lo cobrado.
- [ ] **7.5** Empleado carga un pago de $15.000 con foto → queda "A confirmar" y el saldo del cliente no cambia.
- [ ] **7.6** Dueño entra → ve el aviso "1 pago a confirmar", con quién lo cargó, cuándo y la foto.
- [ ] **7.7** Dueño confirma el pago → recién ahí baja el saldo del cliente.
- [ ] **7.8** Dueño rechaza un pago con motivo → no afecta el saldo y queda registrado.
- [ ] **7.9** Empleado intenta entrar escribiendo la dirección de una pantalla del dueño (por ejemplo /cobros o /clientes/ID/cuenta) → no la ve; vuelve a su inicio.
- [ ] **7.10** Prueba técnica: con la sesión del empleado, pedir a la base de datos las facturas o los pagos de otros → la base no devuelve nada (lo bloquean las reglas de seguridad, no solo la pantalla).
- [ ] **7.11** Empleado intenta cambiar precios, clientes o tubos → no tiene esas opciones.

## 8. Avisos, recorrido y mapa

**Avisos**

- [ ] **8.1** Tubo con prueba que vence en 20 días → aparece en "Prueba hidráulica por vencer", diciendo en qué cliente está.
- [ ] **8.2** Tubo con prueba vencida → aparece arriba de todo, en rojo, como vencido.
- [ ] **8.3** Tubo en un cliente hace 70 días → aparece en "Parados hace más de 60 días".
- [ ] **8.4** Tubo sin movimientos hace 130 días → aparece en "¿Dónde está este tubo?" con su último lugar.
- [ ] **8.5** Tanda incompleta o cierre de camión con faltante → aparece con el código del tubo que falta.
- [ ] **8.6** Deuda vencida y pagos a confirmar → aparecen solo para el dueño.
- [ ] **8.7** El número del menú Avisos coincide con la cantidad de avisos de la pantalla.
- [ ] **8.8** Resolver la causa (registrar la prueba, retirar el tubo) → el aviso desaparece solo.

**Recorrido del día**

- [ ] **8.9** Anotar un pedido de retiro que llegó por teléfono → aparece en "Para hoy" y en el recorrido.
- [ ] **8.10** Tocar "Sumar al recorrido" desde un aviso → se agrega como parada.
- [ ] **8.11** Cambiar el orden de las paradas → queda guardado y el mapa numera en ese orden.
- [ ] **8.12** "Arrancar con Google Maps" → abre Google Maps con las paradas en ese orden.
- [ ] **8.13** Completar una entrega de una parada → la parada queda tachada como hecha.

**Mapa**

- [ ] **8.14** El mapa muestra un punto por cliente con tubos, con colores y formas distintos: sin cargo, cobrando y prueba por vencer.
- [ ] **8.15** Tocar un punto → muestra el cliente, cuántos tubos tiene y el botón para ver su ficha.
- [ ] **8.16** Cliente sin ubicación guardada → no rompe el mapa; aparece en la lista como "Sin ubicación".

## 9. Compu, diseño y accesibilidad

**En la compu**

- [ ] **9.1** A partir de 1024 px de ancho, el menú de abajo pasa a ser el encabezado de arriba (Hoy, Tubos, Clientes, Mapa, Cobros) con el buscador de tubos.
- [ ] **9.2** Buscador de la compu: escribir el número grabado o usar un lector USB de código de barras → abre la ficha del tubo.
- [ ] **9.3** Tubos: los filtros (en clientes, en el galpón, en recarga, prueba por vencer) muestran la cantidad correcta, y al tocar un código cambia la ficha del costado.
- [ ] **9.4** Clientes: elegir otro cliente de la lista cambia todo el detalle sin recargar la página.
- [ ] **9.5** Achicar la ventana de 1440 a 320 px → todo se reacomoda: nada se corta, nada se superpone, ningún número se sale de su caja, y las tablas se deslizan de costado.

**Diseño (comparar con la maqueta)**

- [ ] **9.6** Colores, tipografía y botones iguales a la maqueta: crema de fondo, negro, naranja solo para la acción principal, Atkinson Hyperlegible Next en los textos y Mono en los códigos de tubo.
- [ ] **9.7** Todos los botones respetan los tres tamaños (60, 52 y 44 px de alto) y las cuatro variantes.
- [ ] **9.8** En el celular, todas las pantallas tienen el mismo ancho y alto; lo que no entra se desplaza adentro y el menú de abajo queda fijo.
- [ ] **9.9** Montos con punto de miles ($43.000), fechas como 10/12/2026 y números alineados en las tablas.
- [ ] **9.10** Todos los textos en castellano rioplatense y con los mismos términos: tubos, galpón, recorrido, remito, cuenta corriente. Ningún "flota" ni texto en inglés.

**Accesibilidad**

- [ ] **9.11** Recorrer la app solo con el teclado (Tab y Enter) en la compu → se llega a todo y se ve siempre el borde naranja donde está parado.
- [ ] **9.12** Ningún texto menor a 14 px; el texto común entre 16 y 18 px.
- [ ] **9.13** Contraste: todos los textos se leen bien al sol (probarlo afuera con el brillo al máximo).
- [ ] **9.14** Los estados (sin cargo, cobrando, vencido) se distinguen por ícono y palabra, no solo por color.
- [ ] **9.15** Con la letra grande activada, todas las pantallas se pueden usar completas.

## 10. Errores, seguridad y entrega

**Sin conexión y errores**

- [ ] **10.1** Activar el modo avión y registrar una entrega → avisa "Sin conexión" con claridad, no pierde lo cargado (firma incluida) y al volver la señal deja reintentar con un toque.
- [ ] **10.2** Cortar la conexión a mitad de subir una factura → avisa y no deja una factura a medias.
- [ ] **10.3** Subir un archivo de más de 10 MB o que no sea PDF ni imagen → lo rechaza con un mensaje claro.
- [ ] **10.4** Ningún error muestra textos técnicos en inglés: siempre una frase simple y qué hacer.

**Seguridad y datos**

- [ ] **10.5** Sin sesión, entrar a cualquier dirección de la app → manda a la pantalla de entrada.
- [ ] **10.6** Los PDF de facturas, comprobantes y firmas no se pueden abrir con un link directo sin sesión; solo el link del remito, y solo ese remito.
- [ ] **10.7** Movimientos, pagos y facturas no se pueden editar sin dejar rastro: queda quién, cuándo y el motivo.
- [ ] **10.8** La tarea que mantiene activa la base de datos corre todos los días (revisar el registro).
- [ ] **10.9** Hacer una copia de seguridad y restaurarla en un proyecto de prueba → vuelven todos los datos y archivos.

**Checklist de entrega**

- [ ] **10.10** Borrar todos los datos de prueba y dejar cargados la configuración real, los precios, el logo y el nombre del negocio.
- [ ] **10.11** Crear los usuarios reales del dueño y del empleado.
- [ ] **10.12** Probar el escaneo con 10 tubos reales en el celular del dueño.
- [ ] **10.13** Instalar el ícono en su celular y dejar abierta la sesión.
- [ ] **10.14** Capacitación: el dueño hace solo una entrega completa, carga una factura y un pago, y encuentra un tubo.
- [ ] **10.15** Dejarle por escrito: usuario, cómo recuperar la clave y el WhatsApp para consultas.

## Benchmarking UX (rama ux-benchmarking, 15/12)

Automáticas (tests/e2e): flujo.spec (entrega de 3 tubos en modo visita sin salir de la cámara, «Ya está en esta entrega», «Guardar remito» desactivado sin firma o sin nombre y foco al paso que falta), ux.spec («Para hoy» sin scroll a 375 × 667 y sin filas repetidas, pago en 4 pasos con «Cambiar», volver y salir a mitad, hojas con Volver/Escape/pregunta, todo lo tocable ≥ 48 × 48 en todas las rutas), cuenta.spec, avisos.spec, recorrido-completo.spec y pulido.spec adaptados. Capturas: docs/qa/ux-antes y docs/qa/ux-despues (`UX_SALIDA=… pnpm qa:ux`).

A mano en el celu: escanear un tubo real con la visita abierta y oír el bip; apagarlo en Configuración → En este celu; firmar con el celu girado.

## Taller claro (rediseño visual, dic-2026)

Automáticas: `tests/e2e/visual.spec.ts` — de 320 a 1440 px (320, 375, 390, 1024, 1440) en las pantallas principales, la ficha, la cuenta corriente y el pago: sin scroll de costado, como mucho una acción naranja (`data-variant="primary"`) y un bloque azul marino, botones de 48 px o más, título de 2 renglones como mucho a 375 px; con letra grande, lo mismo a 390 px; el empleado no ve montos en Inicio, Clientes ni la ficha. Además pulido.spec (desbordes, axe, letra grande), ux.spec, dev-ui.spec (color del tema en papel).

A mano: comparar cada pantalla con su referencia de `docs/diseno/taller-claro/` al sol, con el celu en una mano.
