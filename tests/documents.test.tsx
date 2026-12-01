import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { Documents } from "../src/documents/Documents";
import { Signature } from "../src/documents/Signature";
const api = vi.hoisted(() => vi.fn());
vi.mock("../src/documents/api", () => ({
  api,
  states: { draft: "Borrador", signed: "Firmado" },
  downloadPdf: vi.fn(),
  pdfUrl: vi.fn(),
}));
const fields = [
  "cliente_razon_social",
  "cliente_email",
  "cliente_nif",
  "cliente_domicilio",
  "cliente_firmante",
  "plan",
  "cuota_mensual",
  "horas_mensuales",
  "plazo_respuesta",
];
beforeEach(() => {
  api.mockReset();
  api.mockImplementation(async (action: string) =>
    action === "meta"
      ? {
          templates: [
            {
              key: "maintenance",
              name: "Contrato de mantenimiento web",
              fields,
            },
          ],
          clients: [
            {
              id: "client",
              name: "Cliente local",
              email: "local@example.invalid",
              tax_id: "FICTICIO",
              address: "Dirección local",
            },
          ],
          settings: {},
          consentText: "Acepto",
        }
      : action === "list"
        ? { documents: [], count: 0 }
        : {},
  );
});
describe("Documentos", () => {
  it("no consulta datos documentales sin permisos de administración", () => {
    render(<Documents workspaceId="w" canManage={false} />);
    expect(screen.getByText(/requiere permisos/)).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });
  it("autocompleta desde CRM y limpia los valores Básico/Pro al elegir Care", async () => {
    render(<Documents workspaceId="w" canManage />);
    await screen.findByText(
      "Contrato de mantenimiento web · Versión definitiva 1",
    );
    fireEvent.click(screen.getByRole("button", { name: "Nuevo documento" }));
    fireEvent.change(
      screen.getByRole("combobox", { name: "Cliente del directorio" }),
      { target: { value: "client" } },
    );
    expect(
      (
        screen.getByRole("textbox", {
          name: "Correo del firmante",
        }) as HTMLInputElement
      ).value,
    ).toBe("local@example.invalid");
    expect(
      (
        screen.getByRole("textbox", {
          name: "NIF/CIF del cliente",
        }) as HTMLInputElement
      ).value,
    ).toBe("FICTICIO");
    fireEvent.change(
      screen.getByRole("combobox", { name: "Plan", exact: true }),
      { target: { value: "Pro" } },
    );
    expect(
      (
        screen.getByRole("textbox", {
          name: "Cuota mensual (€ + IVA)",
        }) as HTMLInputElement
      ).value,
    ).toBe("100");
    fireEvent.change(
      screen.getByRole("combobox", { name: "Plan", exact: true }),
      { target: { value: "Karma Care" } },
    );
    expect(
      (
        screen.getByRole("textbox", {
          name: "Cuota mensual (€ + IVA)",
        }) as HTMLInputElement
      ).value,
    ).toBe("");
    expect(
      api.mock.calls.every(([action]) => ["meta", "list"].includes(action)),
    ).toBe(true);
  });
  it("un documento firmado no permite editar sus campos ni reenviarlo para firma", async () => {
    const doc = {
      id: "signed",
      title: "Contrato firmado",
      state: "signed",
      client_id: "client",
      fields: { cliente_email: "local@example.invalid" },
      signatures: [{ role: "client" }, { role: "karma" }],
      created_at: "2026-12-01",
      original_path: "original",
      signed_path: "signed",
      revision: 3,
    };
    api.mockImplementation(async (action: string) =>
      action === "meta"
        ? {
            templates: [
              {
                key: "maintenance",
                name: "Contrato de mantenimiento web",
                fields,
              },
            ],
            clients: [],
            settings: {},
            consentText: "Acepto",
          }
        : action === "list"
          ? { documents: [doc], count: 1 }
          : action === "get"
            ? { document: doc, events: [], mail: [] }
            : {},
    );
    render(<Documents workspaceId="w" canManage />);
    fireEvent.click(
      await screen.findByRole("button", { name: /Contrato firmado/ }),
    );
    await waitFor(() =>
      expect(
        (
          screen.getByRole("textbox", {
            name: "Correo del firmante",
          }) as HTMLInputElement
        ).disabled,
      ).toBe(true),
    );
    expect(
      screen.queryByRole("button", { name: "Enviar para firma" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Crear nueva versión / Regenerar" }),
    ).toBeTruthy();
  });
  it("no habilita la firma por aceptar el consentimiento si falta el trazo", () => {
    render(
      <Signature
        name="Firmante local"
        consentText="Acepto el documento"
        busy={false}
        onSign={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("checkbox"));
    expect(
      (
        screen.getByRole("button", {
          name: "Confirmar firma",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
});
