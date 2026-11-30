import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, it, expect, vi } from "vitest";
vi.mock("../src/lib/supabase", () => ({ db: {} }));
const api = vi.hoisted(() => ({
  loadNetwork: vi.fn(),
  money: vi.fn(),
  rpc: vi.fn(),
  saveRecord: vi.fn(),
}));
vi.mock("../src/modules/network/data", () => api);
import { Network } from "../src/modules/network/Network";
const scope = {
  workspaceId: "workspace",
  app: "network" as const,
  userId: "admin",
};
const data: any = {
  domains: [{ id: "domain", name: "massein.es", status: "Activo" }],
  hosts: [],
  contracts: [
    {
      id: "contract",
      title: "Massein",
      money_client_id: "client",
      includes_hosting: true,
      status: "active",
      months: 12,
    },
  ],
  services: [
    {
      id: "base",
      contract_id: "contract",
      kind: "package",
      label: "Hosting",
      price: 100,
      quantity: 1,
    },
    {
      id: "extra",
      contract_id: "contract",
      domain_id: "domain",
      kind: "domain",
      label: "massein.es",
      price: 10,
      quantity: 1,
    },
  ],
  renewals: [
    {
      id: "old",
      contract_id: "contract",
      cycle_on: "2026-10-15",
      billing_on: "2026-10-15",
      status: "historical",
      amount: 110,
      months: 12,
      notice_days: 30,
    },
    {
      id: "future",
      contract_id: "contract",
      cycle_on: "2027-10-15",
      billing_on: "2027-10-15",
      status: "review",
      amount: 110,
      months: 12,
      notice_days: 30,
    },
  ],
  issues: [],
  packages: [],
  settings: [{ notice_days: 30, email_price: null }],
  imports: [],
  money_links: [],
};
beforeEach(() => {
  vi.clearAllMocks();
  api.loadNetwork.mockResolvedValue(data);
  api.money.mockResolvedValue({ clients: [{ id: "client", name: "Massein" }] });
});
it("denies the entire financial module before making data requests for a non-admin", () => {
  render(<Network scope={scope} section="clients" canManage={false} />);
  expect(screen.getByText(/requiere el rol/)).toBeTruthy();
  expect(api.loadNetwork).not.toHaveBeenCalled();
  expect(api.money).not.toHaveBeenCalled();
});
it("uses the live Money directory and only includes hosting clients", async () => {
  api.money.mockResolvedValue({
    clients: [
      { id: "client", name: "Massein" },
      { id: "no-host", name: "Sin hosting" },
    ],
  });
  render(<Network scope={scope} section="clients" canManage />);
  expect(await screen.findByRole("button", { name: /Massein/ })).toBeTruthy();
  expect(screen.queryByText("Sin hosting")).toBeNull();
});
it("combines month and status filters without turning old records into debts", async () => {
  render(<Network scope={scope} section="renewals" canManage />);
  await screen.findByText("Contratos y servicios");
  fireEvent.change(screen.getByLabelText("Mes"), {
    target: { value: "2027-10" },
  });
  fireEvent.change(screen.getByLabelText("Filtrar estado"), {
    target: { value: "review" },
  });
  expect(screen.getAllByRole("button", { name: "Revisar" })).toHaveLength(1);
  fireEvent.change(screen.getByLabelText("Mes"), {
    target: { value: "2026-10" },
  });
  expect(screen.queryByRole("button", { name: "Revisar" })).toBeNull();
  expect(api.rpc).not.toHaveBeenCalled();
});
it("shows and preserves both services in the contract editor and reports unknown extras", async () => {
  render(<Network scope={scope} section="renewals" canManage />);
  await screen.findByText("Contratos y servicios");
  fireEvent.click(screen.getByRole("button", { name: /Massein.*110/ }));
  expect(screen.getByLabelText("Precio 1").getAttribute("value")).toBe("100");
  expect(screen.getByLabelText("Precio 2").getAttribute("value")).toBe("10");
  fireEvent.click(screen.getByRole("button", { name: "Añadir servicio" }));
  expect(
    within(screen.getByRole("dialog")).getByText("Sin confirmar"),
  ).toBeTruthy();
});
it("keeps form data and reports failed writes without closing the editor", async () => {
  api.saveRecord.mockRejectedValue(Error("Conflicto de revisión"));
  render(<Network scope={scope} section="issues" canManage />);
  await screen.findByRole("button", { name: "Incidencia" });
  fireEvent.click(screen.getByRole("button", { name: "Incidencia" }));
  fireEvent.change(screen.getByLabelText("Título"), {
    target: { value: "No perder notas" },
  });
  fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);
  await screen.findByRole("alert");
  expect(screen.getByLabelText("Título").getAttribute("value")).toBe("");
  expect((screen.getByLabelText("Título") as HTMLInputElement).value).toBe(
    "No perder notas",
  );
  expect(screen.getByRole("dialog")).toBeTruthy();
});
it("prevents duplicate contract submissions while a request is pending", async () => {
  let complete: (v: any) => void = () => {};
  api.money.mockImplementation((action: string) =>
    action === "clients"
      ? Promise.resolve({ clients: [] })
      : new Promise((resolve) => {
          complete = resolve;
        }),
  );
  render(<Network scope={scope} section="renewals" canManage />);
  await screen.findByRole("button", { name: "Contrato" });
  fireEvent.click(screen.getByRole("button", { name: "Contrato" }));
  fireEvent.change(screen.getByLabelText("Contrato"), {
    target: { value: "Test" },
  });
  const form = screen.getByRole("dialog").querySelector("form")!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(
    api.money.mock.calls.filter((c) => c[0] === "save_contract"),
  ).toHaveLength(1);
  complete({ id: "new" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});
