import type ExcelJS from "exceljs";
import type { Assumptions, TakeoffRow } from "./types";

export interface ExportInput {
  fileName: string;
  rows: TakeoffRow[];
  assumptions: Assumptions;
  warnings: string[];
}

/** Zellen, die mit = + - @ beginnen, würde Excel als Formel deuten. */
const safe = (s: string): string => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

export async function buildWorkbook(input: ExportInput): Promise<ExcelJS.Workbook> {
  const { default: Excel } = await import("exceljs");
  const wb = new Excel.Workbook();
  wb.created = new Date();

  const main = wb.addWorksheet("Aufmaß");
  main.columns = [
    { header: "Pos.", key: "pos", width: 6 },
    { header: "Leistung", key: "item", width: 26 },
    { header: "Bereich", key: "detail", width: 18 },
    { header: "Quelle (Layer)", key: "source", width: 22 },
    { header: "Menge", key: "quantity", width: 12 },
    { header: "Einheit", key: "unit", width: 9 },
    { header: "Hinweis", key: "note", width: 16 },
  ];
  input.rows.forEach((r, i) => {
    const row = main.addRow({
      pos: i + 1,
      item: safe(r.item),
      detail: safe(r.detail),
      source: safe(r.source),
      quantity: Math.round(r.quantity * 100) / 100,
      unit: r.unit,
      note: r.assumed ? "mit Annahme" : "",
    });
    row.getCell("quantity").numFmt = r.unit === "Stk" ? "0" : "#,##0.00";
  });
  main.getRow(1).font = { bold: true };
  main.views = [{ state: "frozen", ySplit: 1 }];

  const calc = wb.addWorksheet("Rechenweg");
  calc.columns = [
    { header: "Pos.", key: "pos", width: 6 },
    { header: "Leistung", key: "item", width: 34 },
    { header: "Rechenweg", key: "trace", width: 80 },
  ];
  input.rows.forEach((r, i) => {
    r.trace.forEach((t, j) => calc.addRow({ pos: j === 0 ? i + 1 : "", item: j === 0 ? safe(`${r.item} · ${r.detail}`) : "", trace: safe(t) }));
  });
  calc.getRow(1).font = { bold: true };

  const notes = wb.addWorksheet("Annahmen");
  notes.columns = [
    { header: "Annahme", key: "k", width: 44 },
    { header: "Wert", key: "v", width: 14 },
  ];
  notes.addRow({ k: "Zeichnung", v: safe(input.fileName) });
  notes.addRow({ k: "Geschosshöhe (m)", v: input.assumptions.storeyHeight });
  notes.addRow({ k: "Türhöhe, falls nicht gezeichnet (m)", v: input.assumptions.doorHeight });
  notes.addRow({ k: "Fensterhöhe, falls nicht gezeichnet (m)", v: input.assumptions.windowHeight });
  notes.addRow({});
  notes.addRow({ k: "Vorläufige Mengenermittlung. Vor Ausschreibung, Abrechnung oder Vertrag fachlich prüfen." });
  for (const w of input.warnings) notes.addRow({ k: safe(`Hinweis: ${w}`) });
  notes.getRow(1).font = { bold: true };

  return wb;
}
