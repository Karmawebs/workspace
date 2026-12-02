import { defaults, normalizeContract, registry } from "./templates/catalog.ts";
import { fields, render } from "./index.ts";
import { makeOriginal, makeSigned, sha256 } from "./pdf.ts";
import { PDFDocument } from "npm:pdf-lib@1.17.1";
import fixtures from "./signature-fixtures.json" with { type: "json" };
function assert(v: unknown, msg = "Assertion failed") {
  if (!v) throw Error(msg);
}
function reject(fn: () => unknown) {
  let failed = false;
  try {
    fn();
  } catch {
    failed = true;
  }
  assert(failed, "Expected rejection");
}
function fixture(key: string) {
  const t = registry.find((t) => t.key === key)!;
  const f = defaults(t);
  for (const [k, s] of Object.entries(t.ui!)) {
    if ((!f[k] || (s.type === "list" && f[k] === "[]")) && s.required) {
      f[k] = s.type === "date"
        ? "2026-01-01"
        : s.type === "email"
        ? "local@example.invalid"
        : s.type === "number"
        ? "100"
        : s.type === "list"
        ? JSON.stringify([{ concepto: "Elemento ficticio" }])
        : "Dato ficticio local";
    }
  }
  Object.assign(f, {
    fecha_inicio: "2026-01-01",
    fecha_fin: "2026-04-01",
    fecha_vencimiento: "2027-01-01",
    karma_representante: "Representante local",
  });
  return { t, f };
}
Deno.test("four registered models preserve maintenance v1 and every new clause", () => {
  assert(
    registry.map((t) => t.key).join(",") ===
      "maintenance,hosting,web_design,social",
  );
  for (
    const [key, count] of [["hosting", 16], ["web_design", 15], [
      "social",
      14,
    ]] as const
  ) {
    const { t, f } = fixture(key);
    const blocks = render(fields(f, true, t), t);
    for (let n = 1; n <= count; n++) {
      assert(
        blocks.some((b) => new RegExp(`^${n}\\s`).test(b.text)),
        key + " missing clause " + n,
      );
    }
    assert(
      !blocks.some((b) => /\{\{|\[localidad\]|\[fecha\]/.test(b.text)),
      "Unresolved variables",
    );
  }
});
Deno.test("hosting uses cents, distinct recurrence totals and prorated email only", () => {
  const { t, f } = fixture("hosting");
  f.correos = JSON.stringify([{
    concepto: "a@example.invalid",
    fecha: "2026-01-01",
  }, { concepto: "b@example.invalid", fecha: "2026-01-01" }]);
  f.dominios_extra = JSON.stringify([{
    concepto: "example.invalid",
    precio: "15",
    fecha: "2027-02-01",
  }]);
  f.extras = JSON.stringify([{
    concepto: "Extra mensual",
    precio: "9",
    periodicidad: "Mensual",
  }, { concepto: "Instalación", precio: "30", periodicidad: "Puntual" }]);
  let out = fields(f, true, t);
  assert(out.base_imponible === "174,00");
  assert(out.iva === "36,54");
  assert(out.total === "210,54");
  assert(out.resumen_economico.includes("Anual: base 135,00"));
  assert(out.resumen_economico.includes("Mensual: base 9,00"));
  f.correos = JSON.stringify([{
    concepto: "prorated@example.invalid",
    fecha: "2026-07-01",
  }]);
  out = fields(f, true, t);
  assert(out.detalle_correos_adicionales.includes("primer periodo 5,04"));
  assert(out.detalle_dominios_adicionales.includes("15,00 €/año"));
  reject(() =>
    fields(
      {
        ...f,
        correos: JSON.stringify([{ concepto: "bad", fecha: "2027-01-01" }]),
      },
      true,
      t,
    )
  );
  assert(
    fields({ ...f, total: "0", iva: "0", base_imponible: "0" }, true, t)
      .total !== "0",
    "Derived totals trusted client",
  );
});
Deno.test("project payment percentages and VAT are calculated and validated", () => {
  const { t, f } = fixture("web_design");
  f.precio_proyecto = "1000,01";
  let out = fields(f, true, t);
  assert(out.resumen_economico.includes("Pago inicial 50 %: 605,01"));
  assert(out.resumen_economico.includes("Pago final 50 %: 605,00"));
  out = fields(
    { ...f, pago_inicial_porcentaje: "30", pago_final_porcentaje: "70" },
    true,
    t,
  );
  const text = render(out, t).map((b) => b.text).join(" ");
  assert(text.includes("30 % inicial") && text.includes("70 % restante"));
  assert(!text.includes("50 % inicial"));
  reject(() => fields({ ...f, pago_inicial_porcentaje: "60" }, true, t));
  reject(() => fields({ ...f, paginas: "[]" }, true, t));
  reject(() => fields({ ...f, iva_porcentaje: "101" }, true, t));
  reject(() => fields({ ...f, precio_proyecto: "NaN" }, true, t));
});
Deno.test("social defaults and personalized terms agree throughout clauses", () => {
  const { t, f } = fixture("social");
  assert(
    f.cuota_mensual === "650" && f.aprobacion_dias === "7" &&
      f.horas_max === "4",
  );
  let out = fields(f, true, t);
  assert(
    out.resumen_economico.includes(
      "Mensual: base 650,00 €; IVA 21 %: 136,50 €; total 786,50 €",
    ),
  );
  assert(/total 2\.?359,50/.test(out.resumen_economico));
  out = fields(
    {
      ...f,
      cuota_mensual: "800",
      publicaciones: "16",
      aprobacion_dias: "5",
      duracion_meses: "6",
    },
    true,
    t,
  );
  const text = render(out, t).map((b) => b.text).join(" ");
  assert(!text.includes("650 €"));
  assert(
    text.includes("16 publicaciones mensuales") &&
      text.includes("5 días laborables") && text.includes("6 meses"),
  );
  reject(() => fields({ ...f, horas_min: "5", horas_max: "4" }, true, t));
  reject(() => fields({ ...f, cliente_email: "bad" }, true, t));
  reject(() => fields({ ...f, fecha_fin: "2025-01-01" }, true, t));
  reject(() => fields({ ...f, fecha_fin: "2026-02-30" }, true, t));
});
Deno.test("new models generate original and two-party signed PDFs without altering originals", async () => {
  for (const key of ["hosting", "web_design", "social"]) {
    const { t, f } = fixture(key);
    const original = await makeOriginal(
      render(fields(f, true, t), t),
      t.name,
      "LOCAL-FICTICIO-" + key,
      t.cover,
    );
    const hash = await sha256(original);
    const loaded = await PDFDocument.load(original);
    assert(loaded.getPageCount() > 2);
    const signatures = ["karma", "client"].map((role) => ({
      role,
      name: "Firmante ficticio",
      email: "local@example.invalid",
      at: "2026-01-01T10:00:00Z",
      method: role === "karma" ? "saved_signature" : "email_otp",
      image: fixtures.ink,
    }));
    const signed = await makeSigned(original, signatures, hash);
    assert(
      (await PDFDocument.load(signed)).getPageCount() ===
        loaded.getPageCount() + 2,
    );
    assert(await sha256(original) === hash);
    await Deno.writeFile(`/private/tmp/karma-${key}.pdf`, original);
    await Deno.writeFile(`/private/tmp/karma-${key}-signed.pdf`, signed);
  }
});
Deno.test("long tables and clauses flow across pages without losing content", async () => {
  const { t, f } = fixture("web_design");
  f.paginas = JSON.stringify(
    Array.from(
      { length: 35 },
      (_, i) => ({
        concepto: `Página ${i + 1} ` +
          "Descripción detallada del alcance contratado. ".repeat(12),
      }),
    ),
  );
  f.clausulas_adicionales = "Condición de prueba. ".repeat(150);
  const pdf = await makeOriginal(
    render(fields(f, true, t), t),
    t.name,
    "LOCAL-LONG",
    t.cover,
  );
  assert((await PDFDocument.load(pdf)).getPageCount() > 8);
  await Deno.writeFile("/private/tmp/karma-contract-long.pdf", pdf);
});
