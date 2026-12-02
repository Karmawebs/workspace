import { db } from "../lib/supabase";
export type DocumentRow = {
  id: string;
  client_id: string;
  template_key: string;
  template_version: number;
  title: string;
  state: string;
  created_at: string;
  completed_at?: string;
  parent_id?: string;
  fields: Record<string, string>;
  blocks: { kind: string; text: string }[];
  revision: number;
  original_path?: string;
  original_hash: string;
  signed_path?: string;
  signatures: { role: string; at: string }[];
  client_name?: string;
  email_mask?: string;
};
export const states: Record<string, string> = {
  draft: "Borrador",
  pending: "Pendiente de firma",
  partial: "Firmado parcialmente",
  signed: "Firmado",
  expired: "Caducado",
  cancelled: "Anulado",
};
export async function api(action: string, body: Record<string, unknown> = {}) {
  const { data, error } = await db.functions.invoke("documents", {
    body: { action, ...body },
  });
  if (error) {
    let message = "No se pudo completar la operación";
    try {
      const result = await error.context?.json();
      message = result?.error || error.message;
    } catch {
      message = error.message;
    }
    throw Error(message);
  }
  if (data?.error) throw Error(data.error);
  return data;
}
export function pdfUrl(base64: string) {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
}
export function downloadPdf(base64: string) {
  const url = pdfUrl(base64),
    a = document.createElement("a");
  a.href = url;
  a.download = "Documento-Karma.pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
