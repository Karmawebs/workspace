import {
  PDFDocument,
  type PDFPage,
  rgb,
  StandardFonts,
} from "npm:pdf-lib@1.17.1";
export type Block = { kind: string; text: string };
export const sha256 = async (value: string | Uint8Array) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        typeof value === "string"
          ? new TextEncoder().encode(value)
          : new Uint8Array(value),
      ),
    ),
  ).map((x) => x.toString(16).padStart(2, "0")).join("");
export async function makeOriginal(blocks: Block[], title: string, id: string) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const cover = pdf.addPage([595.28, 841.89]);
  cover.drawRectangle({
    x: 0,
    y: 0,
    width: 596,
    height: 842,
    color: rgb(.035, .035, .035),
  });
  cover.drawText("KARMA", {
    x: 48,
    y: 744,
    size: 22,
    font: bold,
    color: rgb(1, 1, 1),
  });
  cover.drawText("DOCUMENTOS / MANTENIMIENTO", {
    x: 48,
    y: 708,
    size: 9,
    font: regular,
    color: rgb(.65, .65, .65),
  });
  cover.drawText("Contrato de", {
    x: 48,
    y: 240,
    size: 34,
    font: regular,
    color: rgb(1, 1, 1),
  });
  cover.drawText("mantenimiento web", {
    x: 48,
    y: 193,
    size: 34,
    font: bold,
    color: rgb(1, 1, 1),
  });
  cover.drawLine({
    start: { x: 48, y: 160 },
    end: { x: 547, y: 160 },
    thickness: 1,
    color: rgb(.4, .4, .4),
  });
  cover.drawText(id, {
    x: 48,
    y: 125,
    size: 9,
    font: regular,
    color: rgb(.7, .7, .7),
  });
  let page: PDFPage, y = 0;
  function next() {
    page = pdf.addPage([595.28, 841.89]);
    y = 753;
    page.drawRectangle({
      x: 0,
      y: 0,
      width: 15,
      height: 842,
      color: rgb(.04, .04, .04),
    });
    page.drawText("KARMA", { x: 48, y: 792, size: 11, font: bold });
    page.drawText("CONTRATO DE MANTENIMIENTO WEB", {
      x: 270,
      y: 794,
      size: 8,
      font: regular,
      color: rgb(.4, .4, .4),
    });
  }
  next();
  for (const block of blocks) {
    if (block.kind === "title") continue;
    const heading = block.kind === "heading",
      font = heading ? bold : regular,
      size = heading ? 12 : 10.4,
      lineHeight = heading ? 17 : 15.5;
    const lines: string[] = [];
    for (const para of block.text.split("\n")) {
      let line = "";
      for (const word of para.split(" ")) {
        const test = line ? line + " " + word : word;
        if (font.widthOfTextAtSize(test, size) > 490 && line) {
          lines.push(line);
          line = word;
        } else line = test;
        // Long user fields are wrapped without truncating their contents.
        while (font.widthOfTextAtSize(line, size) > 490) {
          let at = line.length - 1;
          while (
            at > 1 && font.widthOfTextAtSize(line.slice(0, at), size) > 490
          ) at--;
          lines.push(line.slice(0, at));
          line = line.slice(at);
        }
      }
      lines.push(line);
    }
    if (
      y -
          (heading
            ? lines.length * lineHeight + 34
            : Math.min(lines.length, 2) * lineHeight) < 65
    ) next();
    if (heading) y -= 10;
    for (const line of lines) {
      if (y < 65) next();
      page!.drawText(line, { x: 48, y, size, font, color: rgb(.1, .1, .1) });
      y -= lineHeight;
    }
    y -= heading ? 8 : 9;
  }
  pdf.getPages().forEach((p, i) => {
    if (!i) return;
    p.drawText(`${i} / ${pdf.getPageCount() - 1}`, {
      x: 510,
      y: 30,
      size: 8,
      font: regular,
      color: rgb(.4, .4, .4),
    });
    p.drawText("info@karmawebs.com", {
      x: 48,
      y: 30,
      size: 8,
      font: regular,
      color: rgb(.4, .4, .4),
    });
  });
  pdf.setTitle(title);
  pdf.setAuthor("Karma");
  pdf.setCreator("Karma Workspace");
  return await pdf.save();
}
export async function makeSigned(
  original: Uint8Array,
  signatures: Record<string, unknown>[],
  originalHash: string,
) {
  const pdf = await PDFDocument.load(original);
  const font = await pdf.embedFont(StandardFonts.Helvetica),
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const s of signatures) {
    const page = pdf.addPage([595.28, 841.89]);
    page.drawText("KARMA / REGISTRO DE FIRMA", {
      x: 48,
      y: 775,
      size: 16,
      font: bold,
    });
    const text = [
      `Parte: ${s.role === "karma" ? "Karma" : "Cliente"}`,
      `Nombre declarado: ${s.name}`,
      `Correo: ${s.email}`,
      `Fecha UTC: ${s.at}`,
      `Verificación: ${
        s.method === "email_otp"
          ? "Acceso al correo mediante código"
          : s.method === "saved_signature"
          ? "Firma guardada con autorización en Workspace"
          : "Sesión de Workspace autenticada"
      }`,
      s.method === "saved_signature"
        ? "Aplicación autorizada de firma guardada: Sí"
        : "Aceptación expresa del documento: Sí",
      "SHA-256 del documento aceptado:",
      originalHash.slice(0, 32),
      originalHash.slice(32),
      "La verificación del correo acredita su acceso, no una identidad cualificada.",
    ];
    text.forEach((v, i) => {
      const words = v.match(/.{1,85}/g) || [""];
      words.forEach((line, j) =>
        page.drawText(line, { x: 48, y: 725 - i * 34 - j * 12, size: 10, font })
      );
    });
    const image = await pdf.embedPng(String(s.image));
    const fit = image.scaleToFit(450, 125);
    page.drawImage(image, {
      x: 48,
      y: 160,
      width: fit.width,
      height: fit.height,
    });
    page.drawText("Firma electrónica registrada por Karma Workspace", {
      x: 48,
      y: 100,
      size: 9,
      font,
    });
  }
  return await pdf.save();
}
