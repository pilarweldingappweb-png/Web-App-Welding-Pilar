import { EN_CLIENTE_1, cliente, codigo, db, escribirNumero, estadoTubo, expect, firmar, ir, lectorUsb, numero, siEsAca, test, tubo } from "./ayuda";

/** F1 · Entregar llenos a un cliente (empleado). Mobile usa los tubos 1 y 2; desktop, 18 y 19. */
test.use({ rol: "empleado" });
test.describe.configure({ mode: "serial" });

const par = (p: string) => (p === "mobile" ? [1, 2] : [18, 19]);

test("F1 · entrega de 2 tubos con firma y remito, sin salir de la cámara", async ({ page, context, problemas }, info) => {
  const [a, b] = par(info.project.name) as [number, number];
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(EN_CLIENTE_1);
  let pasos = 0;
  await ir(page, "/escanear", "empleado");
  await escribirNumero(page, numero(a)); pasos += 2; // abrir teclado + buscar (los dígitos son del lector o la cámara)
  await expect(page.getByText(codigo(a))).toBeVisible();
  await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click(); pasos++;
  await expect(page.getByText("QA-TEST Cliente 1").first()).toBeVisible();
  await siEsAca(page); pasos++;
  await expect(page.locator("[data-contador-visita]")).toContainText("1 tubo");
  // El segundo, como el lector USB: escribe rápido y Enter con el teclado abierto.
  await page.getByRole("button", { name: /escribir el número grabado/i }).first().click().catch(() => undefined);
  await lectorUsb(page, numero(b)); pasos++;
  await expect(page.locator("[data-contador-visita]")).toContainText("2 tubos");
  await page.keyboard.press("Escape");
  await firmar(page, "QA-TEST Recibe"); pasos += 3;
  await expect(page.getByText(/Los 2 tubos quedaron en QA-TEST Cliente 1/)).toBeVisible();
  info.annotations.push({ type: "pasos", description: `F1 ${info.project.name}: ${pasos} toques para 2 tubos (${(pasos / 2).toFixed(1)} por tubo)` });

  // WhatsApp: solo el href, sin abrir.
  const wa = page.getByRole("link", { name: "Mandar remito por WhatsApp" });
  await expect(wa).toHaveAttribute("href", /^https:\/\/wa\.me\/5491150009001\?text=.*%2Fr%2F[A-Za-z0-9_-]{32}/);

  expect((await estadoTubo(a))?.estado).toBe("cliente");
  expect((await estadoTubo(b))?.cliente_id).toBe(cliente(1));
  const { data: r } = await db.from("remitos").select("token, numero").eq("cliente_id", cliente(1)).order("created_at", { ascending: false }).limit(1).single();
  const pdf = await page.request.get(`/r/${r!.token}`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  expect((await page.request.get(`/r/${r!.token.slice(0, -1)}${r!.token.endsWith("A") ? "B" : "A"}`)).status()).toBe(404);
  expect(problemas).toEqual([]);
});

test("F1 · prueba vencida: no deja entregar; por vencer: pide confirmar", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(EN_CLIENTE_1);
  await ir(page, `/tubos/${tubo(8)}/accion`, "empleado");
  await expect(page.getByText(/vencida/i).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Lo dejo/ })).toHaveCount(0);
  await ir(page, `/tubos/${tubo(7)}/accion`, "empleado");
  await page.getByRole("button", { name: /Lo dejo en un cliente/ }).click();
  await siEsAca(page);
  const dialogo = page.getByRole("alertdialog");
  await expect(dialogo).toContainText(/vence/);
  await dialogo.getByRole("button", { name: "Cancelar" }).click();
  expect((await estadoTubo(7))?.estado).toBe("galpon_lleno");
});
