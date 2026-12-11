# Revisión antes de la entrega (en curso)

Guía: `docs/prompt-qa-entrega.md`. Estado al 11/12/2026: **todavía no está lista para entregar**. Falta repetir el recorrido con capturas después de los arreglos y las pruebas con un celular real.

## 1. Resumen

- **Suite completa en verde antes de empezar:** 56 de unidad, 66 de RLS y 59 e2e. El build no tiene warnings.
- **Recorrido automático:**
  - Cubre 33 pantallas × 5 tamaños × 2 roles, más los estados cargando, vacío, error, sin conexión y red lenta.
  - Revisa todos los botones y links: 423 links y 138 botones del dueño, más los del empleado.
  - Comando: `pnpm qa:recorrido`, y `pnpm qa:hojas` arma las grillas de capturas.
- **Errores:** encontré 8 y los corregí, con tests nuevos. Están en la sección 4.
- **Lighthouse (celu):**

  | Pantalla | Accesibilidad | Buenas prácticas | Rendimiento |
  | --- | --- | --- | --- |
  | Inicio | 100 | 100 | 91 |
  | Escanear | 100 | 100 | 93 |
  | Cliente | 100 | 100 | 80 (justo en el mínimo) |

- **Falta:** repetir el recorrido con capturas sobre el build arreglado, mirar las grillas, la tabla completa del plan y las pruebas con celular real.

## 2. Checklist (lo verificado hasta ahora)

**Verificado**
- [x] **Desbordes:** en 25 rutas reales × 4 anchos (1440, 1024, 390 y 320), nada se sale de la pantalla y no hay texto aplastado. Lo cubre un test.
- [x] **Empleado, en los 5 tamaños:**
  - No hay texto menor a 14 px ni tocables chicos.
  - No hay texto en inglés.
  - axe no marcó nada grave y la consola no tiene errores.
- [x] **Empleado por URL directa** a 13 rutas del dueño: vuelve al inicio sin mostrar montos.
- [x] **Sin sesión:** cualquier ruta privada manda a la entrada.
  - El link público del remito devuelve solo el PDF, que se ve en el navegador.
  - El link con una letra cambiada da error 404 con un texto en castellano.
- [x] **Errores de formularios:** factura, pago, cliente nuevo, tubo nuevo y login vacío o equivocado muestran un mensaje claro al lado del campo.
- [x] **Sin conexión al guardar un pago:**
  - Avisa y no pierde lo cargado.
  - "Reintentar" lo guarda una sola vez (test 10.1).
- [x] **Red lenta:** el botón queda deshabilitado con el indicador de carga y al final aparece "Listo".
- [x] **Página que no existe:** 404 en castellano, con "Volver al inicio".
- [x] **Seguridad:**
  - La secret key, `CRON_SECRET` y las contraseñas de prueba no aparecen en nada de lo que llega al navegador (72 archivos revisados).
  - El código no tiene `console.log` ni `TODO`.
  - En producción, `/dev/ui` da 404 y `/api/salud` sin la clave da 401.
- [x] **Una sola acción naranja por pantalla.** El botón central de escanear del menú queda naranja, igual que en la maqueta.

**Pendiente**
- [ ] Mirar a ojo todas las capturas finales: hay que regenerarlas después de los arreglos.
- [ ] Repetir el recorrido de botones con el detector mejorado. Los "muertos" del primer recorrido eran falsos positivos:
  - Opciones de un grupo, donde la selección pasa de un botón a otro.
  - Hojas que se abren encima de la pantalla.
- [ ] Pantalla de carga con red lenta: no se llegó a ver la de esqueleto, porque la estructura de la pantalla ya viene armada. Nunca quedó una pantalla en blanco.
- [ ] Tabla del plan 1.1 a 10.15, con el estado de cada prueba.

## 3. Plan de pruebas

Lo que pasa en tests automáticos está en `docs/avances.md`, Fases 1 a 8. Esta revisión suma la prueba 10.1. Quedan para el celular real:

| Pruebas | Qué |
| --- | --- |
| 1.7 | Instalar el ícono en la pantalla de inicio |
| 2.1–2.4 | Escaneo, linterna y etiquetas sucias |
| 3.1–3.3 | GPS en la calle |
| 3.5 | Firma con el dedo |
| 3.10–3.11 | Abrir WhatsApp |
| 9.13 | Leer al sol |

Quedan para la entrega: 10.9 y 10.10 a 10.15.

## 4. Errores encontrados y corregidos

1. **Sin conexión, "Guardar pago" giraba para siempre.**
   - Causa: el fetch no fallaba enseguida, y además serwist recargaba la página al volver la señal y borraba lo cargado, firma incluida.
   - Arreglo:
     - El fetch del navegador ahora falla al toque sin red y corta a los 25 s con red mala; las subidas de fotos y PDF no se cortan.
     - Se apagó `reloadOnOnline`.
     - El botón dice "Reintentar" en pago, factura, firma, cliente nuevo y alta de tubo.
   - Tests: e2e 10.1 y uno de unidad.
2. **Lista de clientes a 320 px: el nombre quedaba con una letra por renglón.**
   - Causa: el cartel "Paga alquiler" ocupaba el lugar del nombre. Pasaba lo mismo en Tubos con el nombre largo del cliente y en Cobros.
   - Arreglo: el cartel ocupa como mucho el 45 % del ancho y en filas angostas va debajo del texto. En el recorrido, los nombres largos pasan de renglón.
   - Test: desbordes con detección de texto aplastado. Sin el arreglo falla, con el arreglo pasa.
3. **Página 404 de Next en inglés.** Ahora sale en castellano, con botón para volver al inicio.
4. **"Imprimir etiqueta nueva" daba 404 con los tubos del seed** (sus ids fijos no son UUID estrictos). Ahora acepta cualquier id con formato de UUID. Lo cubre un test.
5. **Varios botones naranjas en una pantalla:** Configuración (4 "Guardar"), Tandas, Pagos a confirmar y la ficha de tubo en la compu. Los secundarios pasaron a negro.
6. **Links de menos de 44 px:** "Ver el recorrido" en Inicio (compu) y el nombre del cliente en Te deben.
7. **El nombre accesible de Avisos no coincidía con lo que se ve** (WCAG 2.5.3). Ahora es "4 Avisos sin ver".
8. **El test de permisos suponía que el empleado no ve ninguna parada**, pero ve las de hoy (Fase 6). Se corrigió el test, no la base.

## 5. Para probar con celular real (Ivana)

- **Escaneo:** 10 etiquetas reales en Android y en iPhone, con poca luz y con la linterna.
- **GPS en la calle:** que sugiera el cliente en la puerta y no sugiera nada lejos de todos.
- **Firma con el dedo y WhatsApp:** que se abra el chat con el texto armado.
- **Instalación:** instalar en la pantalla de inicio en Android y en iPhone.
- **Al sol:** leer la app con el brillo al máximo.
- **Sin señal:** modo avión en medio de una entrega con firma, y después Reintentar.

## 6. NECESITO DE VOS

Nada por ahora.
