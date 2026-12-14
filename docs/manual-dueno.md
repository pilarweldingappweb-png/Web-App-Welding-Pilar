# Manual de Welding Pilar · Tubos y cobranzas

Este manual es corto a propósito. Cada parte entra en una pantalla del celu. Las capturas se vuelven a sacar con `pnpm manual:capturas`.

## Entrar

<img src="manual/01-entrar.png" width="260" alt="Pantalla Entrar">  <img src="manual/12-clave.png" width="260" alt="Clave de 4 números">

- La primera vez entrás con tu **mail y contraseña**. Después la app te pide que elijas una **clave de 4 números**.
- Desde ahí, cada vez que abrís la app ponés solo la clave. El celu queda recordado.
- **Me olvidé la clave:** tocá "Me olvidé la clave", entrá de nuevo con tu mail y contraseña y elegí una clave nueva.
- **Me olvidé la contraseña:** en Entrar tocá "Soy el dueño y me olvidé la contraseña". Te llega un mail con un link. Abrilo **en el mismo celu** y elegí una contraseña nueva. Si no llega, mirá en Spam.
- **El empleado** entra con su usuario (por ejemplo `cesar`), sin mail. Si se olvida la contraseña, se la cambiás vos desde Configuración › Usuarios.

## Inicio

<img src="manual/02-inicio.png" width="260" alt="Inicio">  <img src="manual/13-menu.png" width="260" alt="Menú">

- Arriba está el botón naranja **Escanear un tubo**. Con él hacés casi todo.
- **Para hoy** muestra el recorrido, los retiros pedidos, las pruebas por hacer, los tubos parados y cuánto te deben. Si nadie debe pero falta facturar algo del mes, dice **A facturar: $X**. Tocá cualquier renglón para ir a ese lugar.
- **Tus tubos:** los cuatro recuadros y **Mi camión** suman el total. Tocá un recuadro para ver esos tubos. Un tubo lleno con la prueba vencida cuenta en "Llenos", con un triángulo rojo y el número de los que no se pueden entregar; en la lista sale en rojo: "Prueba vencida · no se puede entregar". "Afuera" son los que están en recarga o en prueba.
- Si falta el teléfono del negocio, un renglón amarillo te lo pide: sale en los remitos y los mensajes.
- Más abajo están **Para atender** y **Últimos movimientos**.
- **Menú** (arriba a la derecha) lleva a Tubos, Cobros, Recorrido, Tandas y Configuración. En esas pantallas, **‹ Hoy** te vuelve al Inicio.
- **Aa** agranda la letra en ese celu.

## Entregar un tubo

<img src="manual/03-que-haces.png" width="260" alt="¿Qué hacés con este tubo?">  <img src="manual/04-donde-lo-dejas.png" width="260" alt="¿Dónde lo dejás?">

1. Tocá **Escanear un tubo** y apuntá a la etiqueta. La primera vez el celu pregunta por la cámara: tocá **Permitir**. Si no la lee, tocá "No lee: escribir el número grabado".
2. Elegí **Lo dejo en un cliente**.
3. La app te sugiere el cliente por dónde estás. Si es ese, tocá **Sí, es acá**. Si no, buscalo abajo.
4. Escaneá los otros tubos de esa visita (entregados o retirados).
5. Tocá **Terminar y firmar**, que firme el cliente y tocá **Guardar remito**.
6. Tocá **Mandar remito por WhatsApp**: se abre el chat con el link del remito y vos solo tocás Enviar.

- **Si el tubo ya está en un cliente** y lo llevás a otro, elegí **Pasarlo a otro cliente**.
- **Si tiene la prueba hidráulica vencida**, la app no deja entregarlo. El estado sale en rojo y el botón naranja es **Lo mando a prueba hidráulica**.
- **Con lector de códigos USB o Bluetooth**, en Escanear leés la etiqueta y abre el tubo solo.

### Prueba por vencer

Si al escanear un tubo la prueba vence pronto, sale en amarillo: "La prueba vence el 31/12/2026 (en 18 días)". Si vence antes de los días que pusiste en Configuración › Avisos › **Días antes del vencimiento para dejar de entregar** (30, si no lo cambiás), el primer botón es **Lo mando a prueba hidráulica**. Podés entregarlo igual, pero la app te pide confirmar, porque se le va a vencer en el cliente. Lo mismo al cargarlo al camión.

## Retirar un tubo

Es igual que entregar: escaneás el tubo, elegís **Lo retiro vacío**, confirmás el cliente y firmás. Si en la misma visita dejás llenos y retirás vacíos, todo sale en un solo remito.

Si el cliente lo devuelve **sin usar**, elegí **Lo retiro lleno**: se cierra el alquiler igual, pero el tubo vuelve a "Llenos".

## Recorrido del día

<img src="manual/14-recorrido.png" width="260" alt="Recorrido de hoy">

- Abrilo desde **Para hoy** o desde el Menú. Cada parada dice qué hacer: **Retirar 2 vacíos** o **Llevar 3 llenos**.
- **Agregar parada** es para un pedido que llegó por teléfono. No deja retirar más tubos de los que tiene el cliente, ni llevar más llenos de los que tenés. Los clientes que ya están en el recorrido no aparecen.
- **Tocá una parada** para marcarla como hecha, cambiar la cantidad o quitarla. Si dice "Sin pedido: tocá para anotarlo", ahí anotás qué hay que hacer.
- Las flechas cambian el orden. **Arrancar con Google Maps** abre el camino con todas las paradas.

## Clientes

<img src="manual/15-editar-cliente.png" width="260" alt="Editar cliente">

- **Cliente nuevo en la calle:** al entregar, en "¿Dónde lo dejás?" tocá **Cliente nuevo**. Pide solo el nombre y el teléfono; la ubicación se guarda con la entrega. Lo puede hacer también el empleado. El resto de los datos los completás vos después, desde Editar.
- En la ficha del cliente, **WhatsApp** abre el chat con un saludo y los tubos que tiene. Tocá un tubo para ver su hoja de vida.
- **Editar** cambia el nombre, el teléfono, la dirección y la **ubicación en el mapa**. Para la ubicación podés usar:
  - **Buscar la dirección**;
  - **Estoy en el cliente**, si estás en la puerta;
  - o tocar el mapa.
- Un cliente sin ubicación no sale en el Mapa. El Mapa avisa cuántos faltan.
- En Cliente nuevo y Editar, lo que no es obligatorio está en **Más datos (opcional)**: contacto, razón social, CUIT, condición frente al IVA, email, localidad, link de Google Maps (de ahí saca la ubicación), precio de alquiler propio y notas.
- **Cargar varios** (en Clientes) carga muchos de una vez. Podés subir la planilla modelo, una planilla tuya (Excel o CSV), facturas del Facturador Móvil en PDF (varias juntas) o el archivo de ventas del Facturador Móvil (.txt).
  - Antes de guardar ves cada cliente: **Nuevo**, **Ya existe** o **Revisar** (con el motivo). Podés corregir o destildar.
  - Si un cliente ya existe y el archivo trae datos que le faltan, sale **Completar los datos que faltan**: nunca pisa lo que ya tenía.
  - Si tu planilla tiene columnas que la app no conoce, elegís qué es cada una (o Notas, o Ignorar). La próxima vez ya viene elegido.
  - Las facturas a consumidor final sin documento no cargan a nadie.
- **Desactivar cliente** (abajo de todo en Editar) lo saca de las listas. Su cuenta y sus remitos quedan guardados. Solo se puede si no tiene tubos tuyos.

## Encontrar un tubo

<img src="manual/11-buscar-tubo.png" width="260" alt="Tubos">  <img src="manual/05-hoja-de-vida.png" width="260" alt="Hoja de vida">

- En **Tubos** escribí el código, el número grabado, el cliente o el gas. Los filtros de arriba se deslizan de costado.
- En la compu podés usar el lector de códigos USB en el buscador de arriba: abre la ficha directo.
- La **hoja de vida** muestra:
  - dónde está y desde cuándo;
  - la prueba hidráulica;
  - el alquiler generado en el año;
  - todo lo que le pasó.

## Tandas y camión

- **Tandas:** los tubos que mandás a recargar o a prueba. Cada tanda pasa por tres pasos:
  1. **Armando, por salir:** vas sumando tubos. Si no sumaste ninguno, aparece **Borrar tanda**; si salís sin escanear ninguno, se borra sola.
  2. **Afuera:** cuando la llevás, tocá **Salió la tanda** y elegí el día (hoy, si no cambiás nada). Desde ahí no se le suman tubos: los nuevos van a otra tanda.
  3. **Volvió:** cuando llega, tocá **Llegó** y escaneá los tubos (y fotografiá el certificado, si fue a prueba).
- **Mandar a prueba** (desde Avisos o desde el tubo) suma el tubo a la tanda que estás armando, o arma una nueva. Nunca a una que ya salió. Si tenés más de una armándose, te pregunta a cuál.
- **Tu camión:** si quedó algún tubo arriba de otro día, la app te avisa para que cierres el día.

## Cargar una factura

<img src="manual/06-cuenta-corriente.png" width="260" alt="Cuenta corriente">  <img src="manual/07-cargar-factura.png" width="260" alt="Cargar factura">

1. Hacé la factura como siempre en el Facturador Móvil.
2. En la app, abrí el cliente › **Cuenta corriente** › **Cargar factura**. También podés hacerlo desde Cobros › Alquiler del mes, que trae el importe ya puesto.
3. Poné el número, la fecha, el vencimiento si tiene y el importe.
4. Tocá **Elegir PDF** (el del Facturador) o **Sacar foto**.
5. Tocá **Guardar factura**.

**Más rápido, en Android:** en el Facturador Móvil tocá **Compartir** en el PDF de la factura y elegí **Welding Pilar**. Se abre Cargar factura con el PDF ya adjunto: elegí el cliente, poné el número, la fecha y el importe, y guardá. Si compartís varias, te las va pidiendo de a una. En iPhone esto no está: usá **Elegir PDF**.

El alquiler y los acarreos **no son deuda hasta que cargás la factura**. Mientras tanto, la cuenta corriente del cliente muestra **Pendiente de facturar: $X**.

## Cargar un pago

<img src="manual/08-cargar-pago.png" width="260" alt="Cargar pago">

1. Abrí el cliente › **Cuenta corriente** › **Cargar pago**.
2. Poné el importe y tocá cómo pagó: efectivo, transferencia, cheque u otro. Si es cheque, poné la fecha de cobro.
3. Si querés, sacale una foto al comprobante.
4. El pago se aplica solo a la factura más vieja. Si es para otra, elegila en "¿A qué factura?".
5. Tocá **Guardar pago**.

Si el pago lo carga el empleado, queda **a confirmar**: lo ves en Cobros › Pagos a confirmar y en Avisos. Hasta que lo confirmás, no cambia lo que debe el cliente.

## Cobro del mes y deudores

<img src="manual/09-cobro-del-mes.png" width="260" alt="Cobro del mes">

- **Cobros › Alquiler del mes:** lo que tenés que facturarle a cada cliente ese mes (acarreos y meses de alquiler). No incluye el gas. **Bajar a Excel** arma la planilla.
- **Cobros › Te deben:** quién debe, cuánto y desde cuándo, el más atrasado arriba. **Recordarle por WhatsApp** arma el mensaje.

## Avisos

<img src="manual/10-avisos.png" width="260" alt="Avisos">

- **Qué avisa:**
  - pruebas vencidas o por vencer;
  - tubos parados;
  - tubos que no se movieron hace mucho;
  - faltantes del camión;
  - deudas vencidas;
  - pagos a confirmar.
- **El número rojo del menú** cuenta solo los avisos **nuevos** desde la última vez que entraste. Adentro siempre están todos. La cuenta es de cada usuario: si lo viste en el celu, en la compu tampoco aparece como nuevo; lo que ve el empleado no cuenta para vos.
- **Botones de cada aviso:**
  - **Prueba vencida o por vencer** de un tubo en el galpón o el camión: **Mandar a prueba**. Lo suma a la tanda de prueba y el aviso se va.
  - **Tubo parado:** **Sumar al recorrido**, **WhatsApp**, **Posponer 7 días** o **Ya lo sé** (no avisa más mientras el tubo siga en ese cliente). Si lo hacés vos, vale para todos; si lo hace el empleado, se le esconde solo a él.
- **Un tubo parado de un cliente que ya está en el recorrido de hoy** dice "En el recorrido de hoy" y no suma al número.

## Configuración

En el Menú, **Configuración** es una lista: Tu negocio (nombre, teléfono y logo), Precios, Alquiler, Tipos de gas, Avisos y Usuarios. Tocá una para abrirla; cada una tiene un solo botón **Guardar**.

## Si algo falla

- **Sin conexión:** la app avisa y no pierde lo que cargaste. Cuando vuelva la señal, tocá Reintentar.
- **El celu muestra algo viejo:** cerrá la app y abrila de nuevo.
- Cualquier duda, escribinos por WhatsApp al número de soporte que te dejamos al instalar la app.
