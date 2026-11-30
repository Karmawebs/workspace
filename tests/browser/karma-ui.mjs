const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const out = process.env.QA_SCREENSHOT_DIR || "/tmp/karma-ui-review";
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.route("https://**", (route) => route.abort());
const routes = [
  "work/dashboard",
  "work/projects",
  "work/projects/work-0",
  "work/clients",
  "social/projects",
  "social/projects/social-1",
  "social/calendar",
  "social/content",
  "social/connections",
  "care/projects",
  "care/projects/care-1",
  "care/settings",
  "karma/home",
];
const results = [];
for (const width of [1440, 768, 390, 320]) {
  await page.setViewportSize({ width, height: 900 });
  for (const theme of ["light", "dark"]) {
    await page.goto("http://127.0.0.1:5178/#/work/dashboard");
    await page.waitForSelector(".ku-theme-toggle");
    if ((await page.locator("html").getAttribute("data-theme")) !== theme)
      await page.locator(".ku-theme-toggle").click();
    for (const route of routes) {
      await page.goto(
        "http://127.0.0.1:5178/?review=" +
          encodeURIComponent(route) +
          "#/" +
          route,
      );
      await page.waitForSelector(".app-footer", { state: "attached" });
      await page.mouse.move(width - 80, 80);
      await page.waitForTimeout(350);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      );
      const alerts = await page
        .locator(".error,[role=alert]")
        .allTextContents();
      results.push({ route, width, theme, overflow, alerts });
      if (width === 1440 || width === 390)
        await page.screenshot({
          path: `${out}/${route.replaceAll("/", "-")}-${theme}-${width}.png`,
          fullPage: false,
        });
    }
  }
}
await fs.writeFile(
  `${out}/results.json`,
  JSON.stringify({ results, errors }, null, 2),
);
console.log(
  JSON.stringify(
    {
      screens: results.length,
      issues: results.filter((x) => x.overflow || x.alerts.length),
      errors,
    },
    null,
    2,
  ),
);
// Actual editor, local save and persistent global theme across reload/navigation.
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto("http://127.0.0.1:5178/?flows=1#/work/dashboard");
await page.locator(".loose-task-open").first().click();
await page
  .getByRole("textbox", { name: "Título *", exact: true })
  .fill("Tarea revisada con Karma UI");
await page.getByRole("button", { name: "Guardar", exact: true }).click();
await page
  .getByRole("button", { name: "Tarea revisada con Karma UI", exact: true })
  .waitFor();
const chosen = await page.locator("html").getAttribute("data-theme");
await page.reload();
await page.waitForSelector(".ku-theme-toggle");
assert.equal(await page.locator("html").getAttribute("data-theme"), chosen);
for (const width of [1440, 390, 320]) {
  await page.setViewportSize({ width, height: 844 });
  for (const theme of ["light", "dark"]) {
    await page.goto("http://127.0.0.1:5178/?modal=1#/work/dashboard");
    await page.waitForSelector(".loose-task-open");
    if ((await page.locator("html").getAttribute("data-theme")) !== theme)
      await page.locator(".ku-theme-toggle").click();
    await page.locator(".loose-task-open").first().click();
    await page.screenshot({ path: `${out}/task-editor-${theme}-${width}.png` });
    assert.equal(
      await page
        .locator("dialog")
        .evaluate((e) => e.scrollWidth > e.clientWidth),
      false,
    );
    await page.getByRole("button", { name: "Cancelar", exact: true }).click();
    await page.goto("http://127.0.0.1:5178/portal");
    await page
      .getByRole("heading", { name: "Hola, Casa Botánica 👋" })
      .waitFor();
    if (width <= 900) {
      const toggle = await page.locator(".ku-theme-toggle").boundingBox();
      for (const button of await page
        .locator(".client-portal aside button")
        .all()) {
        const box = await button.boundingBox();
        assert.ok(
          box.x + box.width <= toggle.x || box.y >= toggle.y + toggle.height,
        );
      }
    }
    await page.screenshot({ path: `${out}/portal-${theme}-${width}.png` });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    await page
      .getByRole("button", { name: "Avisos por correo", exact: true })
      .click();
    await page.screenshot({
      path: `${out}/portal-preferences-${theme}-${width}.png`,
    });
  }
}
await browser.close();
assert.deepEqual(errors, []);
assert.deepEqual(
  results.filter((x) => x.overflow || x.alerts.length),
  [],
);
