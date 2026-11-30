export type RecordRow = {
  id: string;
  workspace_id: string;
  updated_at?: string;
  [key: string]: any;
};
export type Client = {
  id: string;
  name: string;
  website: string | null;
  email: string | null;
};
export type Line = {
  kind: string;
  label: string;
  domain_id?: string | null;
  quantity: number;
  price: number | null;
};
export type NetworkData = Record<string, RecordRow[]> & { clients: Client[] };
export const labels: Record<string, string> = {
  confirmed: "Confirmado",
  historical: "Histórico",
  review: "Por verificar",
  pending: "Pendiente",
  notified: "Avisado",
  invoiced: "Facturado",
  paid: "Cobrado",
  cancelled: "Cancelado",
  included: "Incluido en mantenimiento",
  active: "Activo",
  open: "Abierta",
  resolved: "Resuelta",
  dismissed: "No aplica",
  critical: "Crítica",
  high: "Alta",
  normal: "Normal",
  low: "Baja",
};
export const currency = (v: unknown) =>
  v == null || v === ""
    ? "Sin confirmar"
    : Number(v).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
export const dateLabel = (v: unknown) =>
  v ? String(v).slice(0, 10).split("-").reverse().join("/") : "Sin confirmar";
export function totalLines(lines: Line[]) {
  return !lines.length || lines.some((l) => l.price == null)
    ? null
    : Math.round(lines.reduce((n, l) => n + l.quantity * l.price!, 0) * 100) /
        100;
}
export function annualCost(rows: RecordRow[]) {
  return {
    total: rows.reduce(
      (n, r) =>
        n +
        (r.cost == null ? 0 : (Number(r.cost) * 12) / Number(r.months || 12)),
      0,
    ),
    missing: rows.filter((r) => r.cost == null).length,
  };
}
export function annualRevenue(contracts: RecordRow[], services: RecordRow[]) {
  const active = contracts.filter((c) => c.status === "active" && c.months > 0);
  let total = 0,
    missing = 0;
  for (const c of active) {
    const value = totalLines(
      services.filter((s) => s.contract_id === c.id) as unknown as Line[],
    );
    if (value == null) missing++;
    else total += (value * 12) / c.months;
  }
  let provisional = 0,
    provisionalMissing = 0;
  for (const c of contracts.filter(
    (c) => c.status === "review" && c.months > 0,
  )) {
    const value = totalLines(
      services.filter((s) => s.contract_id === c.id) as unknown as Line[],
    );
    if (value != null) provisional += (value * 12) / c.months;
    else provisionalMissing++;
  }
  return { total, missing, provisional, provisionalMissing };
}
export function nextDate(date: string, months: number) {
  if (!months) return null;
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const next = new Date(Date.UTC(y, m - 1 + months, 1));
  const end = new Date(
    Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0),
  ).getUTCDate();
  next.setUTCDate(d === last ? end : Math.min(d, end));
  return next.toISOString().slice(0, 10);
}
export function parseCSV(text: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  const delim = text.split(/\r?\n/)[0].includes(";") ? ";" : ",";
  text = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === delim && !quoted) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" && !quoted) {
      row.push(cell.replace(/\r$/, ""));
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quoted) throw Error("CSV con comillas sin cerrar");
  if (cell || row.length) {
    row.push(cell.trimEnd());
    rows.push(row);
  }
  return rows;
}
function parseDate(s: string) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim());
  if (!m) throw Error("Fecha incorrecta: " + s);
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  if (d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1)
    throw Error("Fecha no válida: " + s);
  return d.toISOString().slice(0, 10);
}
export function parseSered(text: string) {
  const rows = parseCSV(text),
    header = rows.shift() || [];
  const cols = [
    "Nombre de Dominio",
    "Fecha de Registro",
    "Fecha de Vencimiento",
    "Autorenovación",
    "Estado",
  ].map((h) => header.indexOf(h));
  if (cols.some((i) => i < 0) || !rows.length)
    throw Error("No es un CSV de dominios de Sered");
  const groups = new Map<string, any[]>();
  rows.forEach((r, i) => {
    const [name, reg, exp, auto, status] = cols.map((c) => (r[c] || "").trim());
    const domain = name.toLowerCase().replace(/\.$/, "");
    if (
      !/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(domain) ||
      !["Habilitada", "Deshabilitada"].includes(auto) ||
      !status
    )
      throw Error(`Fila ${i + 2} incorrecta`);
    const item = {
      row: i + 2,
      name: domain,
      registered_on: parseDate(reg),
      expires_on: parseDate(exp),
      auto_renew: auto === "Habilitada",
      status,
    };
    groups.set(domain, [...(groups.get(domain) || []), item]);
  });
  return [...groups].map(([name, source_rows]) => {
    const same = (k: string) =>
      source_rows.every((r) => r[k] === source_rows[0][k])
        ? source_rows[0][k]
        : null;
    return {
      name,
      registered_on: same("registered_on"),
      expires_on: same("expires_on"),
      auto_renew: same("auto_renew"),
      status: same("status") || "En conflicto",
      source_rows,
    };
  });
}
