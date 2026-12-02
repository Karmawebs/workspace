import {
  defaults,
  normalizeContract,
  listValue,
  type ContractTemplate,
  type FieldSpec,
} from "../../supabase/functions/documents/templates/catalog";
export type TemplateMeta = Pick<
  ContractTemplate,
  "key" | "name" | "version" | "fields" | "ui"
>;
export function templateDefaults(t: TemplateMeta) {
  return defaults(t as ContractTemplate);
}
export function ContractFields({
  template,
  fields,
  onChange,
  disabled,
}: {
  template: TemplateMeta;
  fields: Record<string, string>;
  onChange: (f: Record<string, string>) => void;
  disabled: boolean;
}) {
  const update = (key: string, value: string) => {
    const next = { ...fields, [key]: value };
    if (key === "plan_servidor") {
      if (value === "Básico")
        Object.assign(next, {
          precio_plan_anual: "100",
          correos_incluidos: "2",
          especificaciones_tecnicas:
            template.ui?.especificaciones_tecnicas.default || "",
        });
      else
        Object.assign(next, {
          precio_plan_anual: "",
          correos_incluidos: "",
          especificaciones_tecnicas:
            value === "Avanzado"
              ? "25 GB NVMe; 1,5 GB de RAM garantizada; hasta 5 vCore; soporte prioritario y copias ampliadas. Concretar cuentas, copias y recursos contratados."
              : "",
        });
    }
    onChange(next);
  };
  let summary = "",
    error = "";
  try {
    summary = normalizeContract(
      fields,
      template as ContractTemplate,
    ).resumen_economico;
  } catch (e) {
    error = (e as Error).message;
  }
  function control(
    s: FieldSpec,
    value: string,
    change: (v: string) => void,
    label = s.label,
  ) {
    return s.options ? (
      <select
        aria-label={label}
        disabled={disabled}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        <option value="">Selecciona…</option>
        {s.options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    ) : s.type === "textarea" ? (
      <textarea
        aria-label={label}
        disabled={disabled}
        rows={3}
        maxLength={6000}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    ) : (
      <input
        aria-label={label}
        disabled={disabled}
        type={s.type === "number" ? "text" : s.type}
        inputMode={s.type === "number" ? "decimal" : undefined}
        maxLength={6000}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    );
  }
  return (
    <>
      {Object.entries(template.ui || {}).map(([key, s]) => {
        if (s.type !== "list")
          return (
            <label
              key={key}
              className={s.type === "textarea" ? "document-wide" : ""}
            >
              {s.label}
              {control(s, fields[key] || "", (v) => update(key, v))}
            </label>
          );
        let rows: Record<string, string>[] = [];
        try {
          rows = listValue(fields[key], s);
        } catch {
          return (
            <p className="error" key={key}>
              Lista no válida: {s.label}
            </p>
          );
        }
        const change = (next: Record<string, string>[]) =>
          update(key, JSON.stringify(next));
        return (
          <fieldset className="document-wide document-repeatable" key={key}>
            <legend>{s.label}</legend>
            {!rows.length && <p>No hay elementos añadidos.</p>}
            {rows.map((row, i) => (
              <div className="document-repeatable-row" key={i}>
                {s.columns?.map((c) => (
                  <label key={c.key}>
                    {c.label}
                    {control(
                      c,
                      row[c.key] || "",
                      (v) =>
                        change(
                          rows.map((r, j) =>
                            i === j ? { ...r, [c.key]: v } : r,
                          ),
                        ),
                      `${s.label} ${i + 1}: ${c.label}`,
                    )}
                  </label>
                ))}
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => change(rows.filter((_, j) => i !== j))}
                  aria-label={`Eliminar ${s.label} ${i + 1}`}
                >
                  Eliminar
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={disabled || rows.length >= 100}
              onClick={() =>
                change([
                  ...rows,
                  Object.fromEntries(
                    (s.columns || []).map((c) => [
                      c.key,
                      c.default ||
                        (c.key === "fecha" && key === "correos"
                          ? fields.fecha_inicio || ""
                          : ""),
                    ]),
                  ),
                ])
              }
            >
              Añadir {s.label.toLowerCase()}
            </button>
          </fieldset>
        );
      })}
      <div
        className="document-wide document-economic"
        aria-label="Resumen económico"
      >
        <h3>Resumen económico</h3>
        {error ? <p role="status">{error}</p> : <p>{summary}</p>}
        <small>
          Importes calculados a partir de los conceptos y del IVA indicado. Los
          servicios adicionales de diseño web y redes sociales están incluidos
          en el precio pactado.
        </small>
      </div>
    </>
  );
}
