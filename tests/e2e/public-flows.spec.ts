import { expect, test, type Locator, type Page } from "@playwright/test";

async function expectVerticalOrder(upper: Locator, lower: Locator) {
  const upperBox = await upper.boundingBox();
  const lowerBox = await lower.boundingBox();

  expect(upperBox, "Expected the upper element to have a bounding box.").not.toBeNull();
  expect(lowerBox, "Expected the lower element to have a bounding box.").not.toBeNull();

  expect((upperBox?.y ?? 0) + (upperBox?.height ?? 0)).toBeLessThan(lowerBox?.y ?? 0);
}

async function openFirstAvailableDay(page: Page) {

  const selectors = [
    ".rdp [data-day]:not([disabled])",
    ".rdp .rdp-day_button:not([disabled])",
    ".rdp button:not([disabled])",
  ];

  for (const selector of selectors) {
    const locator = page.locator(selector);
    if (await locator.count()) {
      await locator.first().click();
      return true;
    }
  }

  return false;
}

test.describe("public website regression coverage", () => {
  test("homepage renders the Spanish hero and both featured tours", async ({ page }, testInfo) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /Descubre Boston con recorridos pensados para viajeros hispanohablantes/i,
      }),
    ).toBeVisible();
    await expect(page.getByText("Visita guiada por el MIT").first()).toBeVisible();
    await expect(page.getByText("Visita guiada por Boston").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Gestionar mi reserva/i })).toBeVisible();

    await expect(page).toHaveScreenshot(`home-${testInfo.project.name}.png`, {
      animations: "disabled",
      caret: "hide",
      scale: "css",
    });
  });

  test("mobile navigation exposes the core links", async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes("mobile"), "This regression check is only relevant on mobile.");

    await page.goto("/");
    await page.getByRole("button", { name: /Abrir navegación/i }).click();

    await expect(page.getByText("Navega por el sitio, consulta tours y accede a tu cuenta.")).toBeVisible();
    await expect(page.getByRole("link", { name: /^Tours$/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Cómo funciona$/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Mi cuenta$/i })).toBeVisible();

    await expect(page).toHaveScreenshot(`mobile-menu-${testInfo.project.name}.png`, {
      animations: "disabled",
      caret: "hide",
      scale: "css",
    });
  });

  test("mobile featured card keeps the image above the text content", async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes("mobile"), "This layout check is only relevant on mobile.");

    await page.goto("/");

    const featuredCard = page.locator("#tours article").first();
    const featuredImage = featuredCard.locator("img").first();
    const featuredHeading = featuredCard.getByRole("heading", { name: /Visita guiada por el MIT/i }).first();

    await expect(featuredCard).toBeVisible();
    await expect(featuredImage).toBeVisible();
    await expect(featuredHeading).toBeVisible();
    await expectVerticalOrder(featuredImage, featuredHeading);
  });

  test("MIT tour page renders booking UI and login-gated checkout", async ({ page }, testInfo) => {
    await page.goto("/tour/visita-guiada-mit");

    await expect(page.getByRole("heading", { level: 1, name: /Visita guiada por el MIT/i })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: /Selecciona una salida/i })).toBeVisible();
    await expect(page.getByText(/Cancelación gratuita con reembolso completo hasta 24 horas antes/i)).toBeVisible();

    const daySelected = await openFirstAvailableDay(page);
    if (daySelected) {
      await expect(page.locator("text=/plazas disponibles|Sin plazas/i").first()).toBeVisible();
    }

    await page.getByLabel("Número de asistentes").fill("2");
    await page.getByLabel("Nombre para la reserva").fill("Tester Playwright");
    await page.getByLabel("Correo de contacto").fill("tester@example.com");

    await expect(page.getByRole("button", { name: /Inicia sesión para reservar/i })).toBeVisible();
    await expect(page).toHaveScreenshot(`tour-mit-${testInfo.project.name}.png`, {
      animations: "disabled",
      caret: "hide",
      scale: "css",
    });
  });

  test("mobile tour page keeps the booking panel below the gallery content", async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes("mobile"), "This layout check is only relevant on mobile.");

    await page.goto("/tour/visita-guiada-mit");

    const galleryHeading = page.getByRole("heading", { level: 2, name: /Galería/i });
    const bookingHeading = page.getByRole("heading", { level: 2, name: /Selecciona una salida/i });

    await expect(galleryHeading).toBeVisible();
    await expect(bookingHeading).toBeVisible();
    await expectVerticalOrder(galleryHeading, bookingHeading);
  });
});
