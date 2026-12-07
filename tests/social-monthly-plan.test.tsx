import {
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MonthlyPlanner } from "../src/modules/social-planner/SocialMonthlyPlan";
import type { PlanService } from "../src/modules/social-planner/api";
import {
  firstFree,
  moveSlot,
  moveDate,
  monthGrid,
  put,
  setTarget,
  type Body,
  type Plan,
} from "../src/modules/social-planner/model";
vi.mock("../src/lib/supabase", () => ({ db: {} }));
const month = "2027-01";
const testPiece = {
  id: "test",
  title: "Tortilla",
  format: "reel" as const,
  date: "2027-01-14",
  slot: 0,
  done: [],
};
describe("Plan mensual Social", () => {
  it("mantiene fecha y posición independientes y permite intercambiar casillas", () => {
    const plan = put(
      put({ target: 12, pieces: [] }, testPiece, month),
      { ...testPiece, id: "two", slot: 1 },
      month,
    );
    expect(firstFree(plan)).toBe(2);
    const moved = moveSlot(plan, "test", 1);
    expect(moved.pieces.find((x) => x.id === "test")).toMatchObject({
      slot: 1,
      date: "2027-01-14",
    });
    expect(moved.pieces.find((x) => x.id === "two")?.slot).toBe(0);
    expect(
      moveDate(moved, "test", "2027-01-20", month).pieces.find(
        (x) => x.id === "test",
      ),
    ).toMatchObject({ slot: 1, date: "2027-01-20" });
    expect(moveDate(moved, "test", "2027-02-01", month)).toBe(moved);
  });
  it("valida calendario, capacidad y casillas", () => {
    expect(monthGrid("2028-02").at(-1)).toBe("2028-02-29");
    expect(() =>
      put(
        { target: 12, pieces: [] },
        { ...testPiece, date: "2027-01-33" },
        month,
      ),
    ).toThrow();
    const body: Body = { target: 12, pieces: [{ ...testPiece, slot: 9 }] };
    expect(setTarget(body, 1).pieces[0].slot).toBe(0);
    expect(() => setTarget(body, 0)).toThrow();
    expect(() =>
      put(body, { ...testPiece, id: "other", slot: 9 }, month),
    ).toThrow();
  });
  it("edita desde ambos lados, sincroniza el checklist y arrastra sin cruzar campos", async () => {
    let state: Plan = { canEdit: true, target: 12, pieces: [], version: 0 };
    const api: PlanService = {
      load: async () => state,
      save: vi.fn(async (_m, v, b) => {
        expect(v).toBe(state.version);
        return (state = { ...b, version: v + 1, canEdit: true });
      }),
    };
    const user = userEvent.setup();
    const view = render(<MonthlyPlanner api={api} startingMonth={month} />);
    const feed = within(
      await screen.findByRole("region", { name: "Feed de boceto" }),
    );
    const calendar = within(
      screen.getByRole("region", { name: "Calendario del boceto" }),
    );
    const check = within(
      screen.getByRole("region", { name: "Lista de producción" }),
    );
    await waitFor(() =>
      expect(
        feed.getAllByRole("button", { name: /Añadir pieza en casilla/ }),
      ).toHaveLength(12),
    );
    await user.click(
      calendar.getByRole("button", { name: "Añadir pieza el 14 de enero" }),
    );
    await user.type(screen.getByLabelText("Título"), "Reel de tortilla");
    await user.selectOptions(screen.getByLabelText("Tipo"), "reel");
    await user.click(screen.getByRole("button", { name: "Guardar pieza" }));
    await feed.findByRole("button", { name: /Reel de tortilla/ });
    expect(
      calendar.getByRole("button", { name: /Reel de tortilla/ }),
    ).toBeTruthy();
    await user.click(check.getByRole("checkbox", { name: "Preparar copy" }));
    await waitFor(() => expect(state.pieces[0].done).toEqual(["copy"]));
    const dataTransfer = {
      types: ["application/x-karma-editorial-piece"],
      getData: () => state.pieces[0].id,
    };
    fireEvent.drop(
      feed.getByRole("button", { name: "Añadir pieza en casilla 4" })
        .parentElement!,
      { dataTransfer },
    );
    await waitFor(() =>
      expect(state.pieces[0]).toMatchObject({ slot: 3, date: "2027-01-14" }),
    );
    fireEvent.drop(
      calendar.getByRole("button", { name: "Añadir pieza el 20 de enero" })
        .parentElement!,
      { dataTransfer },
    );
    await waitFor(() =>
      expect(state.pieces[0]).toMatchObject({
        slot: 3,
        date: "2027-01-20",
        done: ["copy"],
      }),
    );
    await user.click(
      feed.getByRole("button", { name: "Añadir pieza en casilla 2" }),
    );
    await user.type(screen.getByLabelText("Título"), "Historia de tapas");
    await user.selectOptions(screen.getByLabelText("Tipo"), "story");
    fireEvent.change(screen.getByLabelText("Fecha"), {
      target: { value: "2027-01-15" },
    });
    await user.click(screen.getByRole("button", { name: "Guardar pieza" }));
    await calendar.findByRole("button", { name: /Historia de tapas/ });
    view.unmount();
    render(<MonthlyPlanner api={api} startingMonth={month} />);
    expect(
      await screen.findAllByRole("button", { name: /Reel de tortilla/ }),
    ).toHaveLength(3);
    expect(
      screen.queryByRole("button", { name: /Publicar|Programar/ }),
    ).toBeNull();
  });
});
