# Suite contra producción (datos QA-TEST)

Pruebas de punta a punta contra la app publicada, con datos de prueba marcados. Testeo final del 18/12/2026.

```
npx playwright test -c playwright.prod.config.ts                      # todo
npx playwright test -c playwright.prod.config.ts --project=mobile     # un tamaño
BASE_URL=https://<preview>.vercel.app npx playwright test -c playwright.prod.config.ts
npx tsx tests/prod/limpiar.mts                                        # si una corrida se cortó
```

## Reglas

- **Solo datos QA-TEST.** Clientes "QA-TEST Cliente N", tubos con número grabado 9990001–9990099 (código `99900NNWP`),
  tandas con destino "QA-TEST …", precio de prueba $11.111 con fecha futura, usuarios "QA-TEST Empleado".
  Ningún test modifica clientes, tubos, facturas ni pagos reales.
- **Siempre se borra.** `global-setup.ts` carga el escenario (`qa-test.ts`); `global-teardown.ts` borra todo lo QA-TEST
  aunque un test falle, borra los usuarios QA-TEST y deja el control final en `.qa-prod/registro.jsonl` (todo en 0).
- **Nada se manda.** WhatsApp, Llamar y Cómo llegar se revisan por su `href`; nunca se abren.
- **Camión:** solo con el usuario QA-TEST Empleado; si hubiera un tubo que no es QA-TEST arriba de un camión, el test
  se frena antes de cerrar el día.
- **Configuración:** se cambia un valor, se verifica y se vuelve al anterior en el mismo test (`finally`).
- **Recorrido:** si hay paradas reales hoy, el test del recorrido se saltea.
- **Numerador de remitos:** al final vuelve a su valor anterior (`QA_REMITO_ANTES`, por defecto 112) solo si no quedó
  ningún remito más alto. La API de administración de Supabase no tiene permiso sobre el numerador: hace falta un
  script con conexión directa a Postgres en `QA_NUMERADOR_SCRIPT`. Sin él, queda anotado como pendiente.

## Proyectos

| Proyecto | Tamaño | Qué corre |
|---|---|---|
| mobile | iPhone 13 (Safari), 390×844 | flujos + consistencia + responsive (+375×667, 360×780, 430×932) |
| mobile-chico | 320×568 táctil | consistencia + responsive |
| tablet | 768×1024 táctil | consistencia + responsive (+1024×768) |
| desktop | 1280×800 | flujos + consistencia + responsive (+1440×900, 1024×768) + desktop |
| desktop-xl | 1920×1080 | consistencia + responsive + desktop |

Sesiones: `auth.setup.ts` entra una vez como dueño y como QA-TEST Empleado y guarda `storageState` en `.qa-prod/auth/`.
La clave de 4 números se vuelve a pedir en cada navegador nuevo: `ir()` la pone.

El escaneo se simula con la entrada manual del número y con el lector USB (escritura rápida + Enter).

## Archivos

`entrega`, `retiro`, `camion`, `tandas`, `alta-tubos`, `clientes`, `recorrido`, `avisos`, `cobros`,
`configuracion-permisos`, `consistencia`, `responsive`, `doble-envio`, `errores`, `desktop` (`.spec.ts`).

Resultados: `test-results-prod/` (capturas y trazas de los que fallan; `auditoria/<tamaño>/` con capturas e informe
JSON de cada pantalla) y `playwright-report-prod/`. Las capturas muestran clientes reales en las listas: **no se suben
al repo** (están en `.gitignore`).
