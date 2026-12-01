import { Buffer } from "node:buffer";
import nodemailer from "npm:nodemailer@7.0.11";
const sender = "info@karmawebs.com";
const esc = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]!),
  );
export function transport() {
  const password = Deno.env.get("DOCUMENTS_SMTP_PASSWORD");
  if (!password) throw Error("Falta la credencial SMTP de info@karmawebs.com");
  // Reuse the transport infrastructure, never Social's sender or SMTP identity.
  return nodemailer.createTransport({
    host: "mail.karmawebs.com",
    port: 465,
    secure: true,
    auth: { user: sender, pass: password },
    tls: { rejectUnauthorized: true },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}
export async function verifySender() {
  const t = transport();
  try {
    await t.verify();
    return true;
  } finally {
    t.close();
  }
}
const subjects: Record<string, string> = {
  request: "Documento pendiente de firma",
  otp: "Tu código de verificación",
  reminder: "Recordatorio de firma pendiente",
  resend: "Nuevo acceso para firmar",
  confirmation: "Firma registrada",
  complete: "Tu documento completamente firmado",
};
export function mailContent(kind: string, p: Record<string, string>) {
  const title = subjects[kind];
  if (!title) throw Error("Tipo de correo no válido");
  const intro = kind === "otp"
    ? `Tu código es ${p.code}. Caduca en 10 minutos. No lo compartas.`
    : kind === "complete"
    ? "Todas las partes han firmado. Adjuntamos tu copia definitiva."
    : kind === "confirmation"
    ? "Hemos registrado tu firma. Recibirás la copia definitiva cuando firmen todas las partes."
    : "Puedes revisar el documento y firmarlo desde el siguiente enlace personal. El enlace caduca en 30 días.";
  const link = p.url
    ? `<p><a style="display:inline-block;padding:16px 22px;border:1px solid #fff;color:#fff;text-decoration:none" href="${
      esc(p.url)
    }">Revisar documento</a></p>`
    : "";
  return {
    subject: `${title} · Karma`,
    text: `${title}\n\n${p.title || ""}\n\n${intro}\n\n${
      p.url || ""
    }\n\nKarma · info@karmawebs.com`,
    html:
      `<!doctype html><html lang="es"><body style="margin:0;background:#080808;color:#fff;font-family:Arial,sans-serif"><table role="presentation" width="100%"><tr><td style="padding:48px 24px"><div style="max-width:520px;margin:auto"><h2 style="letter-spacing:3px;margin:0 0 64px">KARMA</h2><p style="color:#bbb;font-size:12px">DOCUMENTOS Y FIRMA</p><h1 style="font-size:30px;font-weight:400">${
        esc(title)
      }</h1><p>${esc(p.title || "")}</p><p style="line-height:1.9">${
        esc(intro)
      }</p>${link}<p style="border-top:1px solid #444;margin-top:48px;padding-top:24px;color:#bbb;font-size:12px">En caso de duda, responde a este correo.<br>Karma · info@karmawebs.com</p></div></td></tr></table></body></html>`,
  };
}
export async function sendMail(
  to: string,
  kind: string,
  p: Record<string, string>,
  id: string,
  attachment?: Uint8Array,
) {
  const t = transport();
  try {
    const r = await t.sendMail({
      from: "Karma <info@karmawebs.com>",
      replyTo: sender,
      to,
      messageId: `<${id}@karmawebs.com>`,
      ...mailContent(kind, p),
      ...(attachment
        ? {
          attachments: [{
            filename: "Documento-firmado.pdf",
            content: Buffer.from(attachment),
            contentType: "application/pdf",
          }],
        }
        : {}),
    });
    if (!r.accepted?.length) throw Error("SMTP_REJECTED");
  } finally {
    t.close();
  }
}
