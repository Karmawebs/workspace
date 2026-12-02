import maintenance from "./maintenance.json" with { type: "json" };
import hosting from "./hosting.json" with { type: "json" };
import webDesign from "./web_design.json" with { type: "json" };
import social from "./social.json" with { type: "json" };
export type FieldSpec = {
  label: string;
  type: string;
  default?: string;
  required?: boolean;
  options?: string[];
  columns?: (FieldSpec & { key: string })[];
};
export type ContractTemplate = {
  key: string;
  version: number;
  name: string;
  fields: string[];
  blocks: { kind: string; text: string }[];
  signers: string[];
  ui?: Record<string, FieldSpec>;
  cover?: { label: string; lines: string[] };
};
export const registry: ContractTemplate[] = [
  maintenance,
  hosting,
  webDesign,
  social,
];
export const defaults = (t: ContractTemplate) =>
  Object.fromEntries(
    Object.entries(t.ui || {}).map(([k, v]) => [k, v.default || ""]),
  );
export const euros = (cents: number) =>
  (cents / 100).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
function number(value: string, key: string) {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value)) {
    throw Error("Introduce un número válido en " + key);
  }
  const n = Number(value.replace(",", "."));
  if (n > 1e8) throw Error("Importe demasiado alto en " + key);
  return n;
}
function day(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw Error("Introduce fechas válidas");
  }
  const n = Date.parse(value + "T00:00:00Z");
  if (!Number.isFinite(n) || new Date(n).toISOString().slice(0, 10) !== value) {
    throw Error("Introduce fechas válidas");
  }
  return n / 86400000;
}
export function listValue(
  value: string,
  spec: FieldSpec,
  complete = false,
): Record<string, string>[] {
  let rows: unknown;
  try {
    rows = JSON.parse(value || "[]");
  } catch {
    throw Error("Lista no válida: " + spec.label);
  }
  if (!Array.isArray(rows) || rows.length > 100) {
    throw Error("Máximo 100 elementos en " + spec.label);
  }
  if (complete && spec.required && !rows.length) {
    throw Error("Añade elementos en " + spec.label);
  }
  return rows.map((row) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      throw Error("Elemento no válido");
    }
    return Object.fromEntries(
      (spec.columns || []).map((c) => {
        const v = (row as Record<string, unknown>)[c.key] ?? c.default ?? "";
        if (typeof v !== "string" || v.length > 1500 || /[\x00-\x1f]/.test(v)) {
          throw Error("Valor no válido en " + c.label);
        }
        if (complete && c.required && !v.trim()) {
          throw Error("Completa " + c.label);
        }
        if (v && c.type === "number") number(v, c.label);
        if (v && c.type === "date") day(v);
        if (v && c.options && !c.options.includes(v)) {
          throw Error("Opción no válida en " + c.label);
        }
        return [c.key, v.trim()];
      }),
    );
  });
}
export function normalizeContract(
  input: Record<string, string>,
  t: ContractTemplate,
  complete = false,
) {
  if (!t.ui) return input;
  const f = { ...input };
  for (const [k, s] of Object.entries(t.ui)) {
    const v = f[k] || "";
    if (complete && s.required && !v.trim()) throw Error("Completa " + s.label);
    if (v && s.type === "number") number(v, s.label);
    if (v && s.type === "date") day(v);
    if (v && s.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      throw Error("Correo no válido: " + s.label);
    }
    if (v && s.options && !s.options.includes(v)) {
      throw Error("Opción no válida: " + s.label);
    }
    if (s.type === "list") f[k] = JSON.stringify(listValue(v, s, complete));
  }
  const tax = f.iva_porcentaje ? number(f.iva_porcentaje, "IVA") : 0;
  if (tax > 100) throw Error("El IVA debe estar entre 0 y 100");
  const end = f.fecha_vencimiento || f.fecha_fin;
  if (f.fecha_inicio && end && day(end) <= day(f.fecha_inicio)) {
    throw Error("El vencimiento debe ser posterior al inicio");
  }
  const groups: Record<string, number> = {};
  const add = (period: string, cents: number) => {
    groups[period] = (groups[period] || 0) + cents;
  };
  const cents = (key: string) =>
    f[key] ? Math.round(number(f[key], t.ui![key]?.label || key) * 100) : 0;
  const rows = (key: string) => listValue(f[key], t.ui![key], complete);
  const describe = (key: string) =>
    rows(key)
      .map((r, i) => `${i + 1}. ${r.concepto}`)
      .join("\n") || "No contratado";
  if (t.key === "hosting") {
    add("Anual", cents("precio_plan_anual"));
    for (const key of ["correos_incluidos"]) {
      if (f[key] && !Number.isInteger(number(f[key], key))) {
        throw Error("El número de cuentas debe ser entero");
      }
    }
    let firstMail = 0;
    f.detalle_correos_adicionales = rows("correos")
      .map((r) => {
        const annual = cents("precio_correo_adicional");
        let initial = annual;
        if (f.fecha_inicio && end && r.fecha) {
          const start = day(f.fecha_inicio),
            finish = day(end),
            activation = day(r.fecha);
          if (activation < start || activation >= finish) {
            throw Error(
              "El alta del correo debe estar dentro de la anualidad",
            );
          }
          initial = Math.round(
            (annual * (finish - activation)) / (finish - start),
          );
        }
        firstMail += initial;
        add("Anual", annual);
        return `${r.concepto}: ${euros(annual)} €/año; alta ${
          r.fecha || "pendiente"
        }; primer periodo ${
          euros(initial)
        } € sin IVA (prorrateo por días hasta el vencimiento)`;
      })
      .join("\n") || "Sin correos adicionales";
    f.detalle_dominios_adicionales = rows("dominios_extra")
      .map((r) => {
        const amount = Math.round(
          number(r.precio || "0", "Precio de dominio") * 100,
        );
        add("Anual", amount);
        return `${r.concepto}: ${
          euros(amount)
        } €/año sin IVA; vencimiento propio ${r.fecha || "pendiente"}`;
      })
      .join("\n") || "Sin dominios adicionales";
    f.detalle_extras = rows("extras")
      .map((r) => {
        const amount = Math.round(
          number(r.precio || "0", "Precio de servicio") * 100,
        );
        add(r.periodicidad || "Puntual", amount);
        return `${r.concepto}: ${euros(amount)} € sin IVA; ${r.periodicidad}`;
      })
      .join("\n") || "Sin servicios adicionales";
    const initial = Object.values(groups).reduce((a, b) => a + b, 0) -
      rows("correos").length * cents("precio_correo_adicional") +
      firstMail;
    f.base_imponible = euros(initial);
    f.iva = euros(Math.round((initial * tax) / 100));
    f.total = euros(initial + Math.round((initial * tax) / 100));
  } else if (t.key === "web_design") {
    add("Proyecto (pago único)", cents("precio_proyecto"));
    const initial = f.pago_inicial_porcentaje
        ? number(f.pago_inicial_porcentaje, "Pago inicial")
        : 0,
      final = f.pago_final_porcentaje
        ? number(f.pago_final_porcentaje, "Pago final")
        : 0;
    if (initial > 100 || final > 100 || (complete && initial + final !== 100)) {
      throw Error("Los porcentajes de pago deben sumar 100 %");
    }
    f.detalle_paginas = describe("paginas");
    f.detalle_funcionalidades = describe("funcionalidades");
    f.detalle_servicios = describe("servicios");
  } else if (t.key === "social") {
    add("Mensual", cents("cuota_mensual"));
    f.detalle_servicios = describe("servicios");
    if (
      f.horas_min &&
      f.horas_max &&
      number(f.horas_min, "Duración mínima") >
        number(f.horas_max, "Duración máxima")
    ) {
      throw Error("La duración mínima no puede superar la máxima");
    }
    for (const k of ["publicaciones", "sesiones", "aprobacion_dias"]) {
      if (f[k] && !Number.isInteger(number(f[k], k))) {
        throw Error("Introduce un número entero en " + k);
      }
    }
  }
  f.resumen_economico = Object.entries(groups)
    .map(([period, base]) => {
      const vat = Math.round((base * tax) / 100);
      return `${period}: base ${euros(base)} €; IVA ${
        f.iva_porcentaje || "0"
      } %: ${euros(vat)} €; total ${euros(base + vat)} €`;
    })
    .join("\n");
  if (t.key === "hosting") {
    f.resumen_economico +=
      "\nPrimer cargo (primera cuota de cada concepto, sin sumar anualidades futuras): base " +
      f.base_imponible +
      " €; IVA " +
      f.iva +
      " €; total " +
      f.total +
      " €. Los correos se prorratean por días; los dominios se cobran por anualidades completas.";
  }
  if (t.key === "web_design") {
    const base = cents("precio_proyecto"),
      vat = Math.round((base * tax) / 100),
      total = base + vat,
      first = Math.round(
        (total *
          (f.pago_inicial_porcentaje
            ? number(f.pago_inicial_porcentaje, "Pago inicial")
            : 0)) /
          100,
      );
    f.resumen_economico += `\nPago inicial ${
      f.pago_inicial_porcentaje || "0"
    } %: ${euros(first)} € con IVA. Pago final ${
      f.pago_final_porcentaje || "0"
    } %: ${euros(total - first)} € con IVA.`;
  }
  if (t.key === "social") {
    const base = cents("cuota_mensual") * Number(f.duracion_meses || 0),
      vat = Math.round((cents("cuota_mensual") * tax) / 100) *
        Number(f.duracion_meses || 0);
    f.resumen_economico += `\nPeriodo contratado (${
      f.duracion_meses || "0"
    } meses): base ${euros(base)} €; IVA ${euros(vat)} €; total ${
      euros(base + vat)
    } €.`;
  }
  return f;
}
