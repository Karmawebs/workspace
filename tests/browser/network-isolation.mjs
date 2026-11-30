// Read-only regression check: excluded Network inherits the same shared styles as main.
import fs from "node:fs/promises";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import postcss from "postcss";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE || "playwright"
);
const baseline = "a00651b557fa7d72c386ebb1d40ce2a27ccc544f";
const old = (p) =>
  execFileSync("git", ["show", `${baseline}:${p}`], { encoding: "utf8" });
const read = (p) => fs.readFile(p, "utf8");
const strip = (s) => {
  const css = postcss.parse(s);
  css.walkAtRules("import", (r) => r.remove());
  return css.toString();
};
const shared = [
  "src/work-v2.css",
  "src/care-workspace.css",
  "src/work-task-editor.css",
  "src/social-calendar.css",
];
const legacy =
  strip(old("src/tokens.css")) +
  strip(old("src/styles.css")) +
  (await Promise.all(shared.map((p) => old(p)))).join("\n") +
  old("src/components/Sidebar.css") +
  old("src/modules/network/network.css");
const current =
  strip(await read("src/design-system/tokens.css")) +
  strip(await read("src/tokens.css")) +
  (await read("src/design-system/components.css")) +
  strip(await read("src/styles.css")) +
  (await Promise.all(shared.map(read))).join("\n") +
  strip(await read("src/design-system/exclusions.css")) +
  (await read("src/components/Sidebar.css")) +
  (await read("src/modules/network/network.css"));
const markup = `<div class="shell network-shell"><aside class="workspace-sidebar" data-check="rail"><a class="rail-brand"><span class="rail-icon"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-check="brand"></span><span class="rail-label">WORKSPACE</span></a><div class="rail-scroll"><nav class="rail-apps"><a class="rail-row selected" data-check="app"><span class="rail-icon">N</span><span class="rail-label">Network</span></a></nav><nav class="rail-nav"><a class="rail-row active" data-check="nav"><span class="rail-icon">D</span><span class="rail-label">Dashboard</span></a></nav></div></aside><div class="main-shell" data-check="main-shell"><header class="topbar mobile-only-topbar" data-check="topbar">Workspace</header><main data-check="main"><div class="network"><div class="nw-heading"><h1 data-check="h1">Network</h1></div><section class="card" data-check="card"><h2 data-check="h2">Renovaciones</h2><button data-check="button">Guardar</button><button class="ghost" data-check="ghost">Cancelar</button><input data-check="input" value="Ejemplo"><select data-check="select"><option>Activo</option></select><table><thead><tr><th data-check="th">Nombre</th></tr></thead><tbody><tr><td data-check="td">Contrato</td></tr></tbody></table></section></div></main></div></div><button class="ku-theme-toggle">Tema</button>`;
const properties = [
  "color",
  "backgroundColor",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "letterSpacing",
  "borderRadius",
  "borderTopWidth",
  "borderBottomWidth",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "marginLeft",
  "display",
  "minHeight",
  "width",
];
const b = await chromium.launch({ channel: "chrome", headless: true });
const p = await b.newPage();
const issues = [];
for (const width of [1440, 390, 320]) {
  await p.setViewportSize({ width, height: 900 });
  for (const theme of ["light", "dark"]) {
    const values = [];
    for (const css of [legacy, current]) {
      await p.setContent(
        `<html data-theme="${theme}"><head><style>${css}</style></head><body>${markup}</body></html>`,
      );
      await p.mouse.move(width - 10, 800);
      values.push(
        await p
          .locator("[data-check]")
          .evaluateAll(
            (els, props) =>
              Object.fromEntries(
                els.map((e) => [
                  e.dataset.check,
                  Object.fromEntries(
                    props.map((k) => [k, getComputedStyle(e)[k]]),
                  ),
                ]),
              ),
            properties,
          ),
      );
    }
    for (const name in values[0])
      for (const key of properties)
        if (values[0][name][key] !== values[1][name][key])
          issues.push({
            width,
            theme,
            name,
            key,
            before: values[0][name][key],
            after: values[1][name][key],
          });
  }
}
await b.close();
await fs.writeFile(
  "/private/tmp/karma-ui-network-diff.json",
  JSON.stringify(issues, null, 2),
);
console.log(
  JSON.stringify({ total: issues.length, first: issues.slice(0, 12) }, null, 2),
);
assert.equal(issues.length, 0);
console.log(
  "PASS Network shared-style isolation, desktop/mobile and both stored themes",
);
