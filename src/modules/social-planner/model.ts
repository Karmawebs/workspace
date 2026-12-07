export const formats = {
  post: "Post",
  carousel: "Carrusel",
  reel: "Reel",
  story: "Historia",
} as const;
export type Format = keyof typeof formats;
export const steps = {
  capture: "Grabar / reunir material",
  design: "Diseñar / editar",
  copy: "Preparar copy",
  approval: "Conseguir aprobación",
} as const;
export type Step = keyof typeof steps;
export type Piece = {
  id: string;
  title: string;
  format: Format;
  date: string;
  slot: number;
  done: Step[];
};
export type Body = { target: number; pieces: Piece[] };
export type Plan = Body & { version: number; canEdit: boolean };
export const initialPlan: Plan = {
  target: 12,
  pieces: [],
  version: 0,
  canEdit: false,
};
export function madridMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);
  return (
    parts.find((x) => x.type === "year")!.value +
    "-" +
    parts.find((x) => x.type === "month")!.value
  );
}
export function moveMonth(month: string, delta: number) {
  const d = new Date(month + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + delta);
  return d.toISOString().slice(0, 7);
}
export function monthGrid(month: string) {
  const d = new Date(month + "-01T00:00:00Z"),
    lead = (d.getUTCDay() + 6) % 7;
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from(
      { length: d.getUTCDate() },
      (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
    ),
  ];
}
export function validDay(date: string, month: string) {
  if (!/^20\d\d-\d\d-\d\d$/.test(date) || date.slice(0, 7) !== month)
    return false;
  const d = new Date(date + "T00:00:00Z");
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === date;
}
export function firstFree(body: Body) {
  return Array.from({ length: body.target }, (_, i) => i).find(
    (i) => !body.pieces.some((p) => p.slot === i),
  );
}
export function setTarget(body: Body, target: number): Body {
  if (
    !Number.isInteger(target) ||
    target < 1 ||
    target > 36 ||
    target < body.pieces.length
  )
    throw Error("Elige entre 1 y 36 espacios sin bajar del número de piezas.");
  const ordered = [...body.pieces].sort((a, b) => a.slot - b.slot);
  return {
    target,
    pieces: ordered.some((p) => p.slot >= target)
      ? ordered.map((p, slot) => ({ ...p, slot }))
      : ordered,
  };
}
export function put(body: Body, piece: Piece, month: string): Body {
  const title = piece.title.trim();
  const previous = body.pieces.find((p) => p.id === piece.id);
  if (
    !title ||
    title.length > 100 ||
    !Object.hasOwn(formats, piece.format) ||
    !validDay(piece.date, month)
  )
    throw Error("Indica un título, un tipo y una fecha de este mes.");
  if (
    !Number.isInteger(piece.slot) ||
    piece.slot < 0 ||
    piece.slot >= body.target ||
    body.pieces.some((p) => p.slot === piece.slot && p.id !== piece.id)
  )
    throw Error("Esa casilla ya está ocupada.");
  const next = { ...piece, title };
  return {
    ...body,
    pieces: previous
      ? body.pieces.map((p) => (p.id === next.id ? next : p))
      : [...body.pieces, next],
  };
}
export function moveSlot(body: Body, id: string, slot: number): Body {
  const from = body.pieces.find((p) => p.id === id);
  if (
    !from ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot >= body.target ||
    slot === from.slot
  )
    return body;
  return {
    ...body,
    pieces: body.pieces.map((p) =>
      p.id === id
        ? { ...p, slot }
        : p.slot === slot
          ? { ...p, slot: from.slot }
          : p,
    ),
  };
}
export function moveDate(
  body: Body,
  id: string,
  date: string,
  month: string,
): Body {
  if (
    !validDay(date, month) ||
    !body.pieces.some((p) => p.id === id && p.date !== date)
  )
    return body;
  return {
    ...body,
    pieces: body.pieces.map((p) => (p.id === id ? { ...p, date } : p)),
  };
}
