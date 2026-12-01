import { makeOriginal, makeSigned, sha256 } from "./pdf.ts";
import { fields, render } from "./index.ts";
import template from "./templates/maintenance.json" with { type: "json" };
import { PDFDocument } from "npm:pdf-lib@1.17.1";
function assert(value: unknown, message = "Assertion failed") {
  if (!value) throw Error(message);
}
Deno.test("contract source, required variables and exact substitution", () => {
  assert(template.blocks.filter((b) => b.kind === "heading").length === 16);
  assert(!JSON.stringify(template.blocks).includes("Ficha de implementación"));
  const input = Object.fromEntries(
    template.fields.map((f) => [f, "Valor " + f]),
  );
  input.cuota_mensual = "50";
  input.horas_mensuales = "2";
  input.plazo_respuesta = "2";
  input.cliente_email = "fixture@example.invalid";
  input.duracion_meses = "12";
  input.fecha_inicio = "2026-12-01";
  input.fecha_fin = "2027-12-01";
  const clean = fields(input, true), blocks = render(clean);
  assert(blocks.length === template.blocks.length);
  for (let i = 0; i < blocks.length; i++) {
    assert(
      blocks[i].text ===
        template.blocks[i].text.replace(
          /\{\{(\w+)\}\}/g,
          (_, key) => clean[key],
        ),
    );
  }
  let rejected = false;
  try {
    fields({}, true);
  } catch {
    rejected = true;
  }
  assert(rejected);
});
Deno.test("PDF preserves original pages, appends signatures and hashes independently", async () => {
  const input = Object.fromEntries(
    template.fields.map((f) => [f, "Dato de prueba local"]),
  );
  Object.assign(input, {
    cliente_email: "fixture@example.invalid",
    cliente_razon_social: "Cliente ficticio local",
    cliente_nif: "FICTICIO",
    cliente_domicilio: "Domicilio de prueba",
    karma_razon_social: "Karma - prueba local",
    karma_nif: "FICTICIO",
    karma_domicilio: "Domicilio de prueba",
    karma_representante: "Representante de prueba",
    cliente_firmante: "Firmante de prueba",
    cliente_representante: "Firmante de prueba",
    fecha_inicio: "2026-12-01",
    fecha_fin: "2027-12-01",
    fecha_contrato: "1 de diciembre de 2026",
    duracion_meses: "12",
    cuota_mensual: "50",
    horas_mensuales: "2",
    plazo_respuesta: "2",
    plan: "Básico",
    localidad: "Localidad de prueba",
    dominios: "ejemplo.invalid",
    servicios_incluidos:
      "actualización de WordPress, plugins y temas; seguridad básica; incidencias de funcionalidades existentes; pequeños cambios de contenido",
    servicios_excluidos:
      "nuevas páginas y funcionalidades, artículos, SEO, cargas masivas, licencias, rediseños, alojamiento, dominios y copias de seguridad del servidor",
  });
  const original = await makeOriginal(
    render(fields(input, true)),
    template.name,
    "PRUEBA-LOCAL-SIN-VALIDEZ",
  );
  const hash = await sha256(original),
    loaded = await PDFDocument.load(original);
  assert(loaded.getPageCount() >= 4);
  const image =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==";
  const signed = await makeSigned(original, [{
    role: "client",
    name: "Firmante ficticio",
    email: "fixture@example.invalid",
    at: "2026-12-01T12:00:00Z",
    method: "email_otp",
    image,
  }], hash);
  assert(
    (await PDFDocument.load(signed)).getPageCount() ===
      loaded.getPageCount() + 1,
  );
  assert(await sha256(original) === hash);
  assert(await sha256(signed) !== hash);
  await Deno.writeFile("/private/tmp/karma-contract-original.pdf", original);
  await Deno.writeFile("/private/tmp/karma-contract-signed.pdf", signed);
});

Deno.test("saved Karma signature is visible in the copy before the client signs", async () => {
  const original = await makeOriginal(
    [{ kind: "paragraph", text: "Contrato local" }],
    "Contrato local",
    "LOCAL",
  );
  const fixtures =
    (await import("./signature-fixtures.json", { with: { type: "json" } }))
      .default;
  const hash = await sha256(original);
  const partial = await makeSigned(original, [{
    role: "karma",
    name: "Representante local",
    email: "local@example.invalid",
    at: "2026-12-01T10:00:00Z",
    method: "saved_signature",
    image: fixtures.ink,
  }], hash);
  assert(
    (await PDFDocument.load(partial)).getPageCount() ===
      (await PDFDocument.load(original)).getPageCount() + 1,
  );
  assert(await sha256(original) === hash);
  await Deno.writeFile("/private/tmp/karma-contract-presigned.pdf", partial);
});
