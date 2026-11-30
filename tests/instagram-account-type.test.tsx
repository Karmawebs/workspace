import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock("../src/lib/supabase", () => ({ db: { functions: { invoke } } }));
import { InstagramAccountType } from "../src/modules/InstagramConnection";
afterEach(() => { cleanup(); invoke.mockReset(); });
const props = { projectId: "project", connectionId: "account", accountType: null };
it("confirms an existing account without OAuth or changing credentials", async () => {
  const reload = vi.fn();
  invoke.mockResolvedValue({ data: { accountType: "BUSINESS" } });
  render(<InstagramAccountType {...props} reload={reload} />);
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("");
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "BUSINESS" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirmar tipo de cuenta" }));
  await waitFor(() => expect(reload).toHaveBeenCalledOnce());
  expect(invoke).toHaveBeenCalledOnce();
  expect(invoke).toHaveBeenCalledWith("social-instagram", {
    body: { action: "setAccountType", projectId: "project", connectionId: "account", accountType: "BUSINESS" },
  });
});
it("preserves the existing type when no change is made", () => {
  render(<InstagramAccountType {...props} accountType="CREATOR" reload={vi.fn()} />);
  expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("CREATOR");
  expect(screen.queryByRole("button", { name: "Confirmar tipo de cuenta" })).toBeNull();
  expect(invoke).not.toHaveBeenCalled();
});
it("reports failed updates without reloading", async () => {
  const reload = vi.fn();
  invoke.mockResolvedValue({ error: new Error("failed") });
  render(<InstagramAccountType {...props} reload={reload} />);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "BUSINESS" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirmar tipo de cuenta" }));
  expect((await screen.findByRole("alert")).textContent).toContain("No se pudo completar");
  expect(reload).not.toHaveBeenCalled();
});
