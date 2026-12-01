import template from "../../supabase/functions/documents/templates/maintenance.json";
const fields = Object.fromEntries(
  template.fields.map((key) => [key, "Dato de muestra local"]),
);
Object.assign(fields, {
  cliente_razon_social: "Cliente ficticio local",
  cliente_firmante: "Firmante de prueba",
  cliente_email: "fixture@example.invalid",
  plan: "Básico",
  duracion_meses: "12",
  fecha_inicio: "2026-12-01",
  fecha_fin: "2027-12-01",
});
const document = {
  id: "local-document",
  client_id: "local-client",
  template_key: "maintenance",
  title: template.name,
  state: "pending",
  fields,
  revision: 1,
  original_path: "local.pdf",
  original_hash: "hash-local",
  signatures: [],
  client_name: "Firmante de prueba",
  email_mask: "f***@example.invalid",
  blocks: template.blocks.map((b) => ({
    ...b,
    text: b.text.replace(/\{\{(\w+)\}\}/g, (_, k) => fields[k]),
  })),
  created_at: "2026-12-01T12:00:00Z",
};
export function documentFixture(body: any) {
  if (body.action === "meta")
    return {
      templates: [
        {
          key: template.key,
          name: template.name,
          fields: template.fields.filter(
            (f) => !f.startsWith("firma_") && !f.startsWith("fecha_firma_"),
          ),
        },
      ],
      clients: [
        {
          id: "local-client",
          name: "Cliente ficticio local",
          email: "fixture@example.invalid",
          tax_id: "FICTICIO",
          address: "Domicilio de prueba",
        },
      ],
      settings: { karma_razon_social: "Karma - muestra local" },
      consentText:
        "He leído y acepto expresamente el documento y deseo firmarlo electrónicamente.",
    };
  if (body.action === "list") return { documents: [document], count: 1 };
  if (body.action === "get" || body.action === "public")
    return {
      document,
      events: [],
      mail: [],
      consentText:
        "He leído y acepto expresamente el documento y deseo firmarlo electrónicamente.",
    };
  if (body.action === "verify") return { verification: "local-verification" };
  if (body.action === "create" || body.action === "save")
    return {
      document: {
        ...document,
        state: "draft",
        original_path: null,
        fields: body.fields,
      },
    };
  return { ok: true };
}
