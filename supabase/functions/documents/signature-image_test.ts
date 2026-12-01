import { pngCodec, validateSignatureImage } from "./signature-image.ts";
import fixtures from "./signature-fixtures.json" with { type: "json" };
function rejected(fn: () => unknown) {
  let failed = false;
  try {
    fn();
  } catch {
    failed = true;
  }
  if (!failed) throw Error("Invalid image accepted");
}
Deno.test("actual npm CommonJS decoder accepts a synthetic canvas signature", () =>
  validateSignatureImage(fixtures.ink));
Deno.test("transparent and white canvases cannot be signed", () => {
  rejected(() => validateSignatureImage(fixtures.transparent));
  rejected(() => validateSignatureImage(fixtures.white));
});
Deno.test("malformed PNG and oversized dimensions are rejected before decoding", () => {
  rejected(() => validateSignatureImage("data:image/png;base64,aGVsbG8="));
  const bytes = Uint8Array.from(
    atob(fixtures.ink.split(",")[1]),
    (c) => c.charCodeAt(0),
  );
  new DataView(bytes.buffer).setUint32(16, 2001);
  rejected(() =>
    validateSignatureImage(
      "data:image/png;base64," + btoa(String.fromCharCode(...bytes)),
    )
  );
});
Deno.test("codec resolution supports CommonJS and ESM without changing validation", () => {
  const codec = { decode: () => ({}), toRGBA8: () => [] };
  for (
    const mod of [codec, { default: codec }, { default: { default: codec } }]
  ) if (pngCodec(mod) !== codec) throw Error("Incorrect codec");
  rejected(() => pngCodec({ default: {} }));
});
