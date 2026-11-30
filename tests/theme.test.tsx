import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import {
  ThemeToggle,
  readTheme,
  THEME_KEY,
} from "../src/design-system/ThemeToggle";
afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
});
it("persists the global preference across remounts", () => {
  const first = render(<ThemeToggle />);
  fireEvent.click(screen.getByRole("button", { name: "Activar tema Dark" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  first.unmount();
  render(<ThemeToggle />);
  expect(
    screen
      .getByRole("button", { name: "Activar tema Light" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
});
it("synchronizes another tab and storage reset", () => {
  render(<ThemeToggle />);
  localStorage.setItem(THEME_KEY, "dark");
  fireEvent(
    window,
    new StorageEvent("storage", { key: THEME_KEY, newValue: "dark" }),
  );
  expect(document.documentElement.dataset.theme).toBe("dark");
  localStorage.clear();
  fireEvent(window, new StorageEvent("storage", { key: null }));
  expect(document.documentElement.dataset.theme).toBe("light");
});
it("keeps switching when local storage is unavailable", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("denied");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("denied");
  });
  expect(readTheme()).toBe("light");
  render(<ThemeToggle />);
  fireEvent.click(screen.getByRole("button", { name: "Activar tema Dark" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
});
