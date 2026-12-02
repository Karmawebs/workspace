import { syncCrm } from "../_shared/crm.ts";
import { validateSignatureImage } from "./signature-image.ts";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import maintenance from "./templates/maintenance.json" with { type: "json" };
import {
  type ContractTemplate,
  normalizeContract,
  registry,
} from "./templates/catalog.ts";
import { type Block, makeOriginal, makeSigned, sha256 } from "./pdf.ts";
import { sendMail, verifySender } from "./mail.ts";
const origin = "https://workspace.karmawebs.com";
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers });
const db = () =>
  createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
type DB = ReturnType<typeof db>;
type Doc = {
  id: string;
  workspace_id: string;
  client_id: string;
  title: string;
  fields: Record<string, string>;
  blocks: Block[];
  state: string;
  revision: number;
  original_path: string;
  original_hash: string;
  signed_path: string;
  signatures: Record<string, unknown>[];
  required_roles: string[];
  [key: string]: unknown;
};
const random = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32))).map((x) =>
    x.toString(16).padStart(2, "0")
  ).join("");
const encode = (b: Uint8Array) => {
  let s = "";
  for (let i = 0; i < b.length; i += 8192) {
    s += String.fromCharCode(...b.subarray(i, i + 8192));
  }
  return btoa(s);
};
const signatureFields = [
  "firma_karma",
  "firma_cliente",
  "fecha_firma_karma",
  "fecha_firma_cliente",
];
const consentText =
  "He leído el documento completo y acepto expresamente su contenido. Confirmo que deseo firmarlo electrónicamente.";
export function fields(
  input: unknown,
  complete = false,
  template: ContractTemplate = maintenance,
) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw Error("Campos no válidos");
  }
  const result: Record<string, string> = {};
  for (const field of template.fields) {
    if (signatureFields.includes(field)) {
      result[field] = field.startsWith("firma_")
        ? "Firma electrónica en el registro adjunto"
        : "Fecha registrada en el registro de firma";
      continue;
    }
    const val = (input as Record<string, unknown>)[field];
    if (val !== undefined && typeof val !== "string") {
      throw Error("Campo no válido: " + field);
    }
    result[field] = String(val || "").trim();
    if (
      result[field].length >
        (template.ui &&
            (template.ui[field]?.type === "list" ||
              field.startsWith("detalle_") || field === "resumen_economico")
          ? 30000
          : 6000) ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(result[field])
    ) throw Error("Valor no válido: " + field);
    if (complete && !template.ui && !result[field]) {
      throw Error("Completa el campo " + field);
    }
  }
  if (complete && template.key === "maintenance") {
    if (result.cliente_email.length > 254) {
      throw Error("Correo demasiado largo");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result.cliente_email)) {
      throw Error("Correo del firmante no válido");
    }
    for (const key of ["cuota_mensual", "horas_mensuales", "plazo_respuesta"]) {
      if (
        !/^\d+(?:[.,]\d{1,2})?$/.test(result[key]) ||
        Number(result[key].replace(",", ".")) <= 0
      ) throw Error("Introduce un valor positivo en " + key);
    }
    if (!["3", "6", "12"].includes(result.duracion_meses)) {
      throw Error("Duración: 3, 6 o 12 meses");
    }
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(result.fecha_inicio) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(result.fecha_fin)
    ) throw Error("Introduce fechas válidas");
    if (result.fecha_fin <= result.fecha_inicio) {
      throw Error("La fecha final debe ser posterior al inicio");
    }
  }
  return normalizeContract(result, template, complete);
}
export function render(
  values: Record<string, string>,
  template: ContractTemplate = maintenance,
) {
  return template.blocks.map((b) => ({
    ...b,
    text: b.text.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] || "—"),
  }));
}
async function rpc(
  client: DB,
  action: string,
  id: string | null,
  data: Record<string, unknown>,
  auth?: { user: string; session: string },
) {
  const r = await client.rpc("kw_document_action", {
    p_action: action,
    p_id: id,
    p_data: data,
    p_user: auth?.user || null,
    p_session: auth?.session || null,
  });
  if (r.error) throw Error(r.error.message);
  return r.data;
}
async function readDoc(client: DB, id: string) {
  const { data, error } = await client.from("kw_documents").select("*").eq(
    "id",
    id,
  ).single();
  if (error || !data) throw Error("Documento no disponible");
  return data as Doc;
}
async function file(client: DB, path: string) {
  const { data, error } = await client.storage.from("documents").download(path);
  if (error || !data) throw Error("No se pudo recuperar el PDF");
  return new Uint8Array(await data.arrayBuffer());
}
async function upload(client: DB, d: Doc, kind: string, bytes: Uint8Array) {
  const path = `${d.workspace_id}/${d.id}/${kind}-${crypto.randomUUID()}.pdf`;
  const { error } = await client.storage.from("documents").upload(path, bytes, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (error) throw Error("No se pudo guardar el PDF");
  return { path, hash: await sha256(bytes) };
}
async function queue(
  client: DB,
  d: Doc,
  kind: string,
  recipient: string,
  payload: Record<string, string>,
) {
  const { data, error } = await client.from("kw_document_mail").insert({
    document_id: d.id,
    kind,
    recipient,
    payload,
  }).select("id,ticket").single();
  if (error) throw Error("No se pudo registrar el envío");
  return data;
}
async function deliver(client: DB, id: string, ticket: string) {
  const { data: job, error } = await client.from("kw_document_mail").update({
    state: "dispatching",
    due_at: new Date(Date.now() + 180000).toISOString(),
  }).eq("id", id).eq("ticket", ticket).eq("state", "pending").select("*")
    .maybeSingle();
  if (error) throw Error("No se pudo procesar el envío");
  if (!job) return { ok: true };
  try {
    if (job.kind === "smtp_check") {
      await verifySender();
      await client.from("kw_document_mail").update({
        state: "sent",
        sent_at: new Date().toISOString(),
        payload: { sender: "info@karmawebs.com", authentication: "verified" },
        error_code: null,
      }).eq("id", id);
      return { ok: true };
    }
    const d = await readDoc(client, job.document_id);
    if (job.kind === "finalize") {
      if (d.state !== "signed") {
        const original = await file(client, d.original_path);
        if (await sha256(original) !== d.original_hash) {
          throw Error("Integrity mismatch");
        }
        const bytes = await makeSigned(original, d.signatures, d.original_hash);
        const stored = await upload(client, d, "signed", bytes);
        await rpc(client, "finalize", d.id, stored);
      }
    } else {
      if (
        ["request", "resend", "reminder", "otp"].includes(job.kind) &&
        !["pending", "partial"].includes(d.state)
      ) {
        await client.from("kw_document_mail").update({
          state: "skipped",
          payload: {},
          error_code: "document_closed",
        }).eq("id", id);
        return { ok: true };
      }
      if (
        job.kind === "otp" && Date.now() - Date.parse(job.created_at) > 600000
      ) {
        await client.from("kw_document_mail").update({
          state: "skipped",
          payload: {},
          error_code: "code_expired",
        }).eq("id", id);
        return { ok: true };
      }
      await sendMail(
        job.recipient,
        job.kind,
        job.payload,
        id,
        job.kind === "complete" ? await file(client, d.signed_path) : undefined,
      );
    }
    const { error: finish } = await client.from("kw_document_mail").update({
      state: "sent",
      sent_at: new Date().toISOString(),
      payload: { title: d.title },
      error_code: null,
    }).eq("id", id);
    if (finish) throw Error("Could not persist delivery");
    return { ok: true };
  } catch (e) {
    if (job.kind === "smtp_check") {
      const err = e as {
        code?: string;
        responseCode?: number;
        command?: string;
      };
      const safeCode =
        ["EAUTH", "ETIMEDOUT", "ESOCKET", "EDNS", "ECONNECTION", "ECONNREFUSED"]
            .includes(err.code || "")
          ? err.code
          : "UNAVAILABLE";
      await client.from("kw_document_mail").update({
        state: "failed",
        error_code: "smtp_" + safeCode,
        payload: {
          sender: "info@karmawebs.com",
          response_code: Number(err.responseCode) || null,
        },
      }).eq("id", id);
      return {
        ok: false,
        error: "No se pudo verificar SMTP de info@karmawebs.com",
      };
    }
    await client.from("kw_document_mail").update({
      state: job.kind === "finalize"
        ? "pending"
        : job.kind === "smtp_check"
        ? "failed"
        : "unknown",
      due_at: new Date(Date.now() + 300000).toISOString(),
      error_code: job.kind === "finalize"
        ? "finalization_pending"
        : job.kind === "smtp_check"
        ? "smtp_authentication_failed"
        : "smtp_delivery_unconfirmed",
    }).eq("id", id);
    return {
      ok: false,
      error: job.kind === "finalize"
        ? "La copia definitiva está en preparación."
        : "No se ha podido confirmar la entrega del correo. Revisa la configuración SMTP.",
    };
  }
}
async function auth(client: DB, req: Request, workspace: string) {
  const token = req.headers.get("authorization")?.replace(/^Bearer /i, "");
  if (!token) throw Error("Inicia sesión en Workspace");
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) throw Error("Sesión no válida");
  const payload = JSON.parse(
    atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
  );
  const { data: m } = await client.from("kw_workspace_members").select("role")
    .eq("workspace_id", workspace).eq("user_id", data.user.id).maybeSingle();
  if (!m || !["owner", "admin"].includes(m.role) || !payload.session_id) {
    throw Error("Acceso denegado");
  }
  const { error: sessionError } = await client.rpc("kw_document_authorize", {
    p_user: data.user.id,
    p_session: payload.session_id,
    p_workspace: workspace,
  });
  if (sessionError) throw Error("Sesión no válida o acceso denegado");
  return { user: data.user.id, session: payload.session_id };
}
export async function handler(req: Request) {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  try {
    const raw = await req.text();
    if (raw.length > 250000) throw Error("Solicitud demasiado grande");
    const b = JSON.parse(raw), client = db();
    if (b.action === "deliver") {
      return json(await deliver(client, b.id, b.ticket));
    }
    const publicActions = [
      "public",
      "otp",
      "verify",
      "client_sign",
      "client_download",
      "client_original",
    ];
    let d: Doc | undefined, a: { user: string; session: string } | undefined;
    let tokenHash = "";
    if (publicActions.includes(b.action)) {
      if (typeof b.token !== "string" || !/^[a-f0-9]{64}$/.test(b.token)) {
        throw Error("Enlace no válido");
      }
      tokenHash = await sha256(b.token);
      const { data: l } = await client.from("kw_document_links").select(
        "document_id",
      ).eq("token_hash", tokenHash).is("revoked_at", null).gt(
        "expires_at",
        new Date().toISOString(),
      ).maybeSingle();
      if (!l) throw Error("El enlace ha caducado o ha sido anulado");
      d = await readDoc(client, l.document_id);
    } else {
      if (b.id) d = await readDoc(client, b.id);
      a = await auth(client, req, d?.workspace_id || b.workspaceId);
    }
    const technical = {
      ip_source: "gateway_forwarded_header",
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(
        0,
        100,
      ) || null,
      user_agent: req.headers.get("user-agent")?.slice(0, 500) || null,
    };
    const values = { token_hash: tokenHash, technical };
    if (b.action === "meta") {
      await syncCrm(client,b.workspaceId);
      const clients = [];
      for (let start = 0;; start += 1000) {
        const { data, error } = await client.from("kw_clients").select(
          "id,name,company,legal_name,email,contact_name,tax_id,address,invoice_name",
        ).eq("workspace_id", b.workspaceId).eq("archived", false).order("name")
          .range(start, start + 999);
        if (error) throw error;
        clients.push(...data);
        if (data.length < 1000) break;
      }
      const { data: settings, error: settingsError } = await client.from(
        "kw_document_settings",
      )
        .select("fields,reusable_signature").eq("workspace_id", b.workspaceId)
        .maybeSingle();
      if (settingsError) throw settingsError;
      return json({
        templates: registry.map((t) => ({
          key: t.key,
          name: t.name,
          version: t.version,
          ui: t.ui,
          cover: t.cover,
          fields: t.fields.filter((f) => !signatureFields.includes(f)),
        })),
        clients,
        settings: settings?.fields || {},
        signature: settings?.reusable_signature || null,
        consentText,
      });
    }
    if (b.action === "settings") {
      const clean = fields(b.fields);
      const email = String(b.fields?.karma_email || "info@karmawebs.com")
        .trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw Error("Correo de Karma no válido");
      }
      clean.karma_email = email;
      const allowed = Object.fromEntries(
        Object.entries(clean).filter(([k]) =>
          k.startsWith("karma_") ||
          [
            "localidad",
            "forma_pago",
            "canal_comunicaciones_formales",
            "pacto_jurisdiccion",
          ].includes(k)
        ),
      );
      await rpc(client, "settings", null, {
        workspace_id: b.workspaceId,
        fields: allowed,
      }, a);
      return json({ ok: true });
    }
    if (b.action === "signature_save" || b.action === "signature_disable") {
      if (b.action === "signature_save") {
        if (
          b.consent !== true || typeof b.name !== "string" || !b.name.trim() ||
          b.name.length > 150
        ) throw Error("Indica tu nombre y autoriza el uso de tu firma");
        validateSignatureImage(b.image);
        const { PDFDocument, StandardFonts } = await import(
          "npm:pdf-lib@1.17.1"
        );
        const check = await PDFDocument.create();
        (await check.embedFont(StandardFonts.Helvetica)).encodeText(
          b.name.trim(),
        );
        await check.embedPng(b.image);
      }
      return json(
        await rpc(client, b.action, null, {
          workspace_id: b.workspaceId,
          name: b.name?.trim(),
          image: b.image,
          consent: b.consent,
          technical,
          consent_text:
            "Autorizo a Karma Workspace a aplicar esta firma en mi nombre a los nuevos documentos que se publiquen desde este espacio. Puedo desactivarla para futuros envíos; los documentos emitidos conservan su firma.",
        }, a),
      );
    }
    if (b.action === "smtp") {
      return json({
        verified: await verifySender(),
        sender: "info@karmawebs.com",
      });
    }
    if (b.action === "list") {
      const page = Math.max(0, Math.floor(Number(b.page) || 0));
      let query = client.from("kw_documents").select(
        "id,title,client_id,template_key,state,created_at,completed_at,expires_at,parent_id",
        { count: "exact" },
      ).eq("workspace_id", b.workspaceId).order("created_at", {
        ascending: false,
      });
      if (b.clientId) query = query.eq("client_id", b.clientId);
      if (b.template) query = query.eq("template_key", b.template);
      const now = new Date().toISOString();
      if (b.state === "expired") {
        query = query.or(
          `state.eq.expired,and(state.in.(pending,partial),expires_at.lte.${now})`,
        );
      } else if (
        ["draft", "pending", "partial", "signed", "cancelled"].includes(b.state)
      ) {
        query = query.eq("state", b.state);
        if (["pending", "partial"].includes(b.state)) {
          query = query.gt("expires_at", now);
        }
      }
      const { data, error, count } = await query.range(
        page * 50,
        page * 50 + 49,
      );
      if (error) throw error;
      return json({
        documents: data.map((row) => ({
          ...row,
          state: ["pending", "partial"].includes(row.state) && row.expires_at &&
              Date.parse(row.expires_at) <= Date.now()
            ? "expired"
            : row.state,
        })),
        count,
      });
    }
    if (b.action === "create" || b.action === "save") {
      const template = registry.find((t) =>
        t.key === (d?.template_key || b.template || "maintenance") &&
        (!d || t.version === d.template_version)
      );
      if (!template) throw Error("Plantilla no disponible");
      const f = fields(b.fields, false, template);
      const doc = await rpc(client, b.action, d?.id || null, {
        workspace_id: b.workspaceId,
        client_id: b.clientId,
        parent_id: b.parentId || null,
        template_key: template.key,
        template_version: template.version,
        required_roles: template.signers,
        title: String(b.title || template.name).slice(0, 180),
        fields: f,
        blocks: render(f, template),
        revision: b.revision,
      }, a);
      return json({ document: doc });
    }
    if (!d) throw Error("Documento no disponible");
    if (b.action === "get" || b.action === "public") {
      d = await rpc(client, "view", d.id, values, a);
      if (b.action === "public") {
        return json({
          document: {
            id: d!.id,
            title: d!.title,
            state: d!.state,
            blocks: d!.blocks,
            original_hash: d!.original_hash,
            client_name: d!.fields.cliente_firmante,
            email_mask: d!.fields.cliente_email.replace(
              /^(.).+(@.*)$/,
              "$1***$2",
            ),
            signatures: d!.signatures.map((s) => ({ role: s.role, at: s.at })),
            completed_at: d!.completed_at,
          },
          consentText,
        });
      }
      const { data: events } = await client.from("kw_document_events").select(
        "*",
      ).eq("document_id", d!.id).order("id", { ascending: false }).limit(300);
      const { data: mail } = await client.from("kw_document_mail").select(
        "id,kind,state,created_at,sent_at,error_code",
      ).eq("document_id", d!.id).order("created_at", { ascending: false })
        .limit(100);
      return json({ document: d, events, mail });
    }
    if (b.action === "preview") {
      const template = registry.find((t) =>
        t.key === d!.template_key && t.version === d!.template_version
      );
      if (!template) throw Error("Plantilla no disponible");
      return json({
        pdf: encode(
          await makeOriginal(
            render(fields(b.fields, false, template), template),
            d.title,
            d.id,
            template.cover,
          ),
        ),
      });
    }
    if (b.action === "generate") {
      const template = registry.find((t) =>
        t.key === d!.template_key && t.version === d!.template_version
      );
      if (!template) throw Error("Plantilla no disponible");
      fields(d.fields, true, template);
      if (d.original_path) return json({ document: d });
      const bytes = await makeOriginal(d.blocks, d.title, d.id, template.cover);
      const stored = await upload(client, d, "original", bytes);
      return json({
        document: await rpc(client, "original", d.id, {
          ...stored,
          revision: d.revision,
        }, a),
      });
    }
    if (["link", "request", "resend", "reminder"].includes(b.action)) {
      if (!d.original_path) throw Error("Genera primero el PDF definitivo");
      if (b.action !== "link") await verifySender();
      const token = random();
      d = await rpc(
        client,
        "link",
        d.id,
        { token_hash: await sha256(token), technical },
        a,
      );
      const url = `${origin}/firma#${token}`;
      if (b.action !== "link") {
        const job = await queue(client, d!, b.action, d!.fields.cliente_email, {
          title: d!.title,
          url,
        });
        const sent = await deliver(client, job.id, job.ticket);
        return json({ ...sent, url, document: d });
      }
      return json({ url, document: d });
    }
    if (b.action === "resend_complete") {
      if (d.state !== "signed") {
        throw Error("El documento aún no está completamente firmado");
      }
      await verifySender();
      const job = await queue(client, d, "complete", d.fields.cliente_email, {
        title: d.title,
      });
      return json(await deliver(client, job.id, job.ticket));
    }
    if (b.action === "evidence") {
      const events = [];
      let cursor = 0;
      for (;;) {
        const { data, error } = await client.from("kw_document_events").select(
          "*",
        ).eq("document_id", d.id).gt("id", cursor).order("id").limit(1000);
        if (error) throw error;
        events.push(...data);
        if (data.length < 1000) break;
        cursor = data[data.length - 1].id;
      }
      return json({
        evidence: {
          document_id: d.id,
          title: d.title,
          original_sha256: d.original_hash,
          final_sha256: d.signed_hash,
          signatures: d.signatures.map(({ image, ...evidence }) => evidence),
          events,
        },
      });
    }
    if (b.action === "cancel") {
      await rpc(client, "cancel", d.id, {}, a);
      return json({ ok: true });
    }
    if (b.action === "otp") {
      await verifySender();
      const code = String(
        crypto.getRandomValues(new Uint32Array(1))[0] % 1000000,
      ).padStart(6, "0");
      await rpc(client, "otp", d.id, {
        ...values,
        otp_hash: await sha256(b.token + code),
      });
      const job = await queue(client, d, "otp", d.fields.cliente_email, {
        title: d.title,
        code,
      });
      return json(await deliver(client, job.id, job.ticket));
    }
    if (b.action === "verify") {
      if (!/^\d{6}$/.test(b.code)) throw Error("Introduce los seis dígitos");
      const verification = random();
      const result = await rpc(client, "verify", d.id, {
        ...values,
        otp_hash: await sha256(b.token + b.code),
        verification_hash: await sha256(verification),
      });
      if (!result.verified) {
        throw Error("Código incorrecto, agotado o caducado");
      }
      return json({ verification });
    }
    if (b.action === "client_sign" || b.action === "karma_sign") {
      if (
        b.consent !== true || typeof b.name !== "string" || !b.name.trim() ||
        b.name.length > 150
      ) throw Error("Indica tu nombre y acepta el documento");
      validateSignatureImage(b.image);
      // Decode and validate the PNG before persisting a signature that must remain immutable.
      const { PDFDocument, StandardFonts } = await import("npm:pdf-lib@1.17.1");
      const check = await PDFDocument.create();
      try {
        (await check.embedFont(StandardFonts.Helvetica)).encodeText(b.name);
      } catch {
        throw Error("Escribe tu nombre sin símbolos especiales ni emojis");
      }
      const img = await check.embedPng(b.image);
      if (
        img.width > 2000 || img.height > 1000 || img.width < 100 ||
        img.height < 40
      ) throw Error("Firma no válida");
      d = await rpc(client, "sign", d.id, {
        ...values,
        accepted_hash: b.acceptedHash,
        consent: true,
        consent_text: consentText,
        name: b.name.trim(),
        image: b.image,
        verification_hash: b.verification ? await sha256(b.verification) : null,
      }, a);
      if (d!.signatures.length === d!.required_roles.length) {
        const { data: job } = await client.from("kw_document_mail").select(
          "id,ticket",
        ).eq("document_id", d!.id).eq("kind", "finalize").eq("state", "pending")
          .maybeSingle();
        if (job) await deliver(client, job.id, job.ticket);
      }
      return json({ ok: true });
    }
    if (
      b.action === "download" || b.action === "client_download" ||
      b.action === "client_original"
    ) {
      await rpc(client, "view", d.id, values, a);
      const path = (b.signed || b.action === "client_download")
        ? d.signed_path
        : d.original_path;
      if (!path) throw Error("El PDF todavía no está disponible");
      const bytes = await file(client, path);
      const hash = (b.signed || b.action === "client_download")
        ? d.signed_hash
        : d.original_hash;
      if (await sha256(bytes) !== hash) {
        throw Error("No se pudo verificar la integridad del PDF");
      }
      return json({
        pdf: encode(
          !(b.signed || b.action === "client_download") && d.signatures.length
            ? await makeSigned(bytes, d.signatures, d.original_hash)
            : bytes,
        ),
      });
    }
    throw Error("Acción no disponible");
  } catch (e) {
    const message = e instanceof Error
      ? e.message
      : "No se pudo completar la operación";
    const safe =
      /smtp|auth|credentials|login|password|socket|connection/i.test(message)
        ? "No se ha podido autenticar el envío desde info@karmawebs.com. Configura DOCUMENTS_SMTP_PASSWORD."
        : message;
    return json({ error: safe.slice(0, 250) }, 400);
  }
}
if (import.meta.main) Deno.serve(handler);
