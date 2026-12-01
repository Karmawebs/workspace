import { beforeEach, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { KarmaSettings } from "../src/documents/KarmaSettings";
const api = vi.hoisted(() => vi.fn());
vi.mock("../src/documents/api", () => ({ api }));
const signature = {
  name: "Representante local",
  image: "data:image/png;base64,fixture",
  authorized_at: "2026-12-01T10:00:00Z",
};
beforeEach(() => {
  api.mockReset();
  api.mockResolvedValue({});
});
it("saves defaults independently without authorizing or applying a signature", async () => {
  const onSaved = vi.fn();
  render(
    <KarmaSettings
      workspaceId="local"
      initialFields={{ karma_nif: "TEST" }}
      initialSignature={null}
      onSaved={onSaved}
    />,
  );
  fireEvent.change(screen.getByLabelText("Razón social de Karma"), {
    target: { value: "Empresa local" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Guardar datos de Karma" }),
  );
  await screen.findByText("Datos de Karma guardados");
  expect(api).toHaveBeenCalledExactlyOnceWith("settings", {
    workspaceId: "local",
    fields: { karma_nif: "TEST", karma_razon_social: "Empresa local" },
  });
  expect(onSaved).toHaveBeenCalledWith(
    { karma_nif: "TEST", karma_razon_social: "Empresa local" },
    null,
  );
});
it("requires drawn signature and consent before reusable authorization", () => {
  render(
    <KarmaSettings
      workspaceId="local"
      initialFields={{ karma_representante: "Representante local" }}
      initialSignature={null}
      onSaved={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Configurar mi firma" }));
  fireEvent.click(screen.getByRole("checkbox"));
  expect(
    (
      screen.getByRole("button", {
        name: "Guardar y activar mi firma",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(api).not.toHaveBeenCalled();
});
it("disables future automatic signing without changing contract signatures", async () => {
  const onSaved = vi.fn();
  render(
    <KarmaSettings
      workspaceId="local"
      initialFields={{ karma_nif: "TEST" }}
      initialSignature={signature}
      onSaved={onSaved}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Desactivar firma automática" }),
  );
  await waitFor(() =>
    expect(onSaved).toHaveBeenCalledWith({ karma_nif: "TEST" }, null),
  );
  expect(api).toHaveBeenCalledExactlyOnceWith("signature_disable", {
    workspaceId: "local",
  });
  expect(screen.queryByAltText(/Firma guardada/)).toBeNull();
});
