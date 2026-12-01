import { describe, expect, it } from "vitest";
import { DrawingError, parseDxf } from "./dxf";
import { buildWorkbook } from "./excel";
import { detectLayer, detectLayers, thicknessFromLayerName } from "./layers";
import { sampleDxf } from "./sample";
import { buildModel, computeTakeoff } from "./takeoff";
import { DEFAULT_ASSUMPTIONS, type TakeoffRow } from "./types";

function run(dxf = sampleDxf(), assumptions = DEFAULT_ASSUMPTIONS) {
  const raw = parseDxf(dxf);
  const model = buildModel(raw, detectLayers(raw.layers));
  return { raw, model, rows: computeTakeoff(model, assumptions) };
}
const qty = (rows: TakeoffRow[], id: string): number => {
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error(`Zeile ${id} fehlt`);
  return row.quantity;
};

describe("Beispielhaus (von Hand nachgerechnet)", () => {
  const { raw, model, rows } = run();

  it("liest Einheit, Räume und Öffnungen", () => {
    expect(raw.unitScale).toBe(0.01);
    expect(raw.unitSource).toBe("header");
    expect(model.rooms.map((r) => [r.name, r.type])).toEqual([
      ["Wohnen", "dry"],
      ["Schlafen", "dry"],
      ["Bad", "wet"],
      ["Balkon", "balcony"],
    ]);
    expect(model.openings).toHaveLength(7);
    expect(model.openings.every((o) => o.wallLayer)).toBe(true);
    expect(model.warnings).toEqual([]);
  });

  it("Mauerwerk: Achslänge × Höhe − Öffnungen", () => {
    expect(qty(rows, "wall:WAND-20")).toBeCloseTo(36 * 2.8 - 10.35, 6); // 90,45
    expect(qty(rows, "wall:WAND-10")).toBeCloseTo(12 * 2.8 - 3.57, 6); // 30,03
  });

  it("Innenputz je Raum, Öffnungen abgezogen", () => {
    expect(qty(rows, "plaster")).toBeCloseTo(65.67 + 41.78 + 37.74, 6); // 145,19
  });

  it("Decke, Bodenbelag, Sockelleiste", () => {
    expect(qty(rows, "ceiling")).toBeCloseTo(75.275, 6);
    expect(qty(rows, "floor:dry")).toBeCloseTo(62.3775, 6);
    expect(qty(rows, "floor:wet")).toBeCloseTo(12.8975, 6);
    expect(qty(rows, "floor:balcony")).toBeCloseTo(4.2, 6);
    expect(qty(rows, "skirting")).toBeCloseTo(23.6 + 15.5, 6);
  });

  it("Türen und Fenster", () => {
    expect(qty(rows, "doors")).toBe(4);
    expect(qty(rows, "windows")).toBeCloseTo(6.15, 6);
  });

  it("Geschosshöhe ändert nur die abhängigen Mengen", () => {
    const higher = computeTakeoff(model, { ...DEFAULT_ASSUMPTIONS, storeyHeight: 3 });
    expect(qty(higher, "wall:WAND-20")).toBeCloseTo(36 * 3 - 10.35, 6);
    expect(qty(higher, "ceiling")).toBeCloseTo(qty(rows, "ceiling"), 9);
    expect(rows.filter((r) => r.assumed).map((r) => r.id)).toEqual(["wall:WAND-20", "wall:WAND-10", "plaster", "windows"]);
  });

  it("Raumtyp lässt sich überschreiben", () => {
    const bathId = model.rooms.find((r) => r.name === "Bad")!.id;
    const changed = computeTakeoff(model, DEFAULT_ASSUMPTIONS, { [bathId]: "dry" });
    expect(changed.find((r) => r.id === "floor:wet")).toBeUndefined();
    expect(qty(changed, "floor:dry")).toBeCloseTo(75.275, 6);
  });
});

describe("Fehlerfälle", () => {
  it("meldet offene Raumpolylinien statt sie still zu zählen", () => {
    const dxf = sampleDxf().replace("LWPOLYLINE\n8\nRAUM\n90\n4\n70\n1", "LWPOLYLINE\n8\nRAUM\n90\n4\n70\n0");
    const { model } = run(dxf);
    expect(model.rooms).toHaveLength(3);
    expect(model.warnings.join(" ")).toMatch(/nicht geschlossen/);
  });

  it("meldet Öffnungen abseits jeder Wand", () => {
    const dxf = sampleDxf().replace("0\nENDSEC\n0\nEOF", "0\nLINE\n8\nFENSTER\n10\n300\n20\n300\n11\n400\n21\n300\n0\nENDSEC\n0\nEOF");
    const { model, rows } = run(dxf);
    expect(model.warnings.join(" ")).toMatch(/an keiner Wandachse/);
    expect(qty(rows, "wall:WAND-20")).toBeCloseTo(90.45, 6);
  });

  it("schätzt die Einheit, wenn der Header fehlt, und sagt das", () => {
    const { raw, model, rows } = run(sampleDxf().replace("$INSUNITS\n70\n5", "$FOO\n70\n5"));
    expect(raw.unitSource).toBe("heuristic");
    expect(model.warnings.join(" ")).toMatch(/Zentimeter geschätzt/);
    expect(qty(rows, "ceiling")).toBeCloseTo(75.275, 6);
  });

  it("weist DWG und Unlesbares verständlich ab", () => {
    expect(() => parseDxf("AC1027\u0000\u0000binary")).toThrow(DrawingError);
    expect(() => parseDxf("kein dxf")).toThrow(DrawingError);
  });
});

describe("Layer-Erkennung", () => {
  it("erkennt Rollen in Deutsch, Türkisch und Englisch", () => {
    expect(detectLayer("A-01 DUVAR-20")).toEqual({ role: "wall", thicknessCm: 20 });
    expect(detectLayer("MAHAL").role).toBe("room");
    expect(detectLayer("A-DOOR").role).toBe("door");
    expect(detectLayer("Fenster_EG").role).toBe("window");
    expect(detectLayer("Bemaßung").role).toBe("ignore");
    expect(detectLayer("WAND")).toEqual({ role: "wall", thicknessCm: 20, thicknessGuessed: true });
  });
  it("liest Wandstärken in cm und mm", () => {
    expect(thicknessFromLayerName("WAND-24")).toBe(24);
    expect(thicknessFromLayerName("WAND_115")).toBe(11.5);
    expect(thicknessFromLayerName("MW 36,5")).toBe(36.5);
    expect(thicknessFromLayerName("WAND")).toBeUndefined();
  });
});

describe("Excel-Export", () => {
  it("schreibt Mengen als Zahlen und entschärft Formeln", async () => {
    const { rows, model } = run();
    const wb = await buildWorkbook({ fileName: "=cmd|' /C calc'!A0", rows, assumptions: DEFAULT_ASSUMPTIONS, warnings: model.warnings });
    const { default: Excel } = await import("exceljs");
    const back = new Excel.Workbook();
    await back.xlsx.load(await wb.xlsx.writeBuffer());
    const sheet = back.getWorksheet("Aufmaß")!;
    expect(sheet.rowCount).toBe(rows.length + 1);
    expect(sheet.getRow(2).getCell(5).value).toBe(90.45);
    expect(back.getWorksheet("Rechenweg")!.rowCount).toBeGreaterThan(rows.length);
    expect(String(back.getWorksheet("Annahmen")!.getRow(2).getCell(2).value)).toMatch(/^'=/);
  });
});
