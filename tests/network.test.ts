import { describe, it, expect } from "vitest";
import {
  parseSered,
  totalLines,
  nextDate,
  annualRevenue,
  annualCost,
} from "../src/modules/network/model";
const header =
  "Nombre de Dominio,Fecha de Registro,Fecha de Vencimiento,Autorenovación,Estado,\n";
describe("Sered technical import", () => {
  it("deduplicates conflicting registrations without selecting an arbitrary date", () => {
    const result = parseSered(
      header +
        "example.es,01/01/2025,01/01/2027,Habilitada,Activo,\nexample.es,02/01/2025,01/01/2027,Habilitada,Activo,",
    );
    expect(result).toHaveLength(1);
    expect(result[0].registered_on).toBeNull();
    expect(result[0].expires_on).toBe("2027-01-01");
    expect(result[0].source_rows).toHaveLength(2);
  });
  it("reads BOM, semicolons and quoted commas", () => {
    const result = parseSered(
      "\uFEFF" +
        header.replaceAll(",", ";") +
        '"example.es";01/01/2025;01/01/2027;Habilitada;"Activo, revisar";',
    );
    expect(result[0].status).toBe("Activo, revisar");
  });
  it.each(["31/02/2026", "00/01/2026", "01/13/2026"])(
    "rejects invalid date %s",
    (date) => {
      expect(() =>
        parseSered(header + `example.es,${date},01/01/2027,Habilitada,Activo,`),
      ).toThrow();
    },
  );
  it("rejects unknown boolean and malformed rows", () => {
    expect(() =>
      parseSered(header + "example.es,01/01/2025,01/01/2027,Unknown,Activo,"),
    ).toThrow();
    expect(() => parseSered(header)).toThrow();
  });
});
describe("contract accounting", () => {
  it("bills a package and independent domain together at 110", () =>
    expect(
      totalLines([
        { kind: "package", label: "Hosting", price: 100, quantity: 1 },
        { kind: "domain", label: "Extra", price: 10, quantity: 1 },
      ]),
    ).toBe(110));
  it("preserves unknown prices rather than reporting a complete zero", () => {
    expect(
      totalLines([
        { kind: "email", label: "Correo", price: null, quantity: 2 },
      ]),
    ).toBeNull();
    expect(totalLines([])).toBeNull();
    expect(
      totalLines([{ kind: "email", label: "Gratis", price: 0, quantity: 2 }]),
    ).toBe(0);
  });
  it("annualizes once per contract, excludes cancelled and unconfirmed contracts", () => {
    const contracts: any[] = [
      { id: "a", status: "active", months: 12 },
      { id: "b", status: "cancelled", months: 1 },
      { id: "c", status: "review", months: 12 },
    ];
    const services: any[] = [
      { contract_id: "a", price: 100, quantity: 1 },
      { contract_id: "a", price: 10, quantity: 1 },
      { contract_id: "b", price: 200, quantity: 1 },
    ];
    expect(annualRevenue(contracts, services)).toMatchObject({
      total: 110,
      missing: 0,
    });
  });
  it("annualizes monthly supplier hosting costs and reports missing costs", () =>
    expect(
      annualCost([
        { cost: 17.49, months: 1 },
        { cost: 186.99, months: 12 },
        { cost: null },
      ] as any),
    ).toEqual({ total: 396.87, missing: 1 }));
  it("preserves month ends through February and leap years", () => {
    expect(nextDate("2027-01-31", 1)).toBe("2027-02-28");
    expect(nextDate("2027-02-28", 1)).toBe("2027-03-31");
    expect(nextDate("2027-02-28", 12)).toBe("2028-02-29");
    expect(nextDate("2027-02-15", 12)).toBe("2028-02-15");
    expect(nextDate("2027-02-28", 0)).toBeNull();
  });
});
