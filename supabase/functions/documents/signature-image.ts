import UPNGModule from "npm:@pdf-lib/upng@1.0.1";

type Codec = {
  decode: (bytes: ArrayBuffer) => unknown;
  toRGBA8: (image: unknown) => ArrayBuffer[];
};
// The package's CommonJS entry exports { default: UPNG }. Deno and Edge
// bundlers can expose either that wrapper or the underlying ESM default.
export function pngCodec(module: unknown): Codec {
  let value = module;
  for (let depth = 0; depth < 3; depth++) {
    if (!value || typeof value !== "object") break;
    const candidate = value as Record<string, unknown>;
    if (
      typeof candidate.decode === "function" &&
      typeof candidate.toRGBA8 === "function"
    ) return candidate as unknown as Codec;
    value = candidate.default;
  }
  throw Error("No se pudo preparar la validación de la firma");
}

export function validateSignatureImage(image: unknown) {
  if (
    typeof image !== "string" ||
    !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image) ||
    image.length > 150000
  ) throw Error("Dibuja tu firma");
  let ink = 0;
  try {
    const png = Uint8Array.from(
      atob(image.split(",")[1]),
      (c) => c.charCodeAt(0),
    );
    const magic = [137, 80, 78, 71, 13, 10, 26, 10];
    if (png.length < 33 || !magic.every((byte, i) => png[i] === byte)) {
      throw Error();
    }
    const header = new DataView(png.buffer);
    const width = header.getUint32(16), height = header.getUint32(20);
    if (width > 2000 || height > 1000 || width < 100 || height < 40) {
      throw Error();
    }
    const codec = pngCodec(UPNGModule);
    const rgba = new Uint8Array(codec.toRGBA8(codec.decode(png.buffer))[0]);
    if (rgba.length !== width * height * 4) throw Error();
    for (let i = 0; i < rgba.length; i += 4) {
      if (
        rgba[i + 3] > 100 &&
        (rgba[i] < 220 || rgba[i + 1] < 220 || rgba[i + 2] < 220)
      ) ink++;
    }
  } catch {
    throw Error(
      "La imagen de la firma no es válida. Borra el trazo y vuelve a dibujarlo.",
    );
  }
  if (ink < 30) throw Error("Dibuja tu firma antes de confirmar");
}
