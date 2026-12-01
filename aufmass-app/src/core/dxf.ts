import DxfParser from "dxf-parser";
import type { Pt, RawDrawing, RawEntity } from "./types";

export class DrawingError extends Error {}

export const MAX_FILE_BYTES = 50 * 1024 * 1024;

/** $INSUNITS → Meter je Zeichnungseinheit. */
const INSUNITS_TO_M: Record<number, number> = { 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1 };

interface LooseEntity {
  type?: string;
  layer?: string;
  vertices?: Array<{ x?: number; y?: number; bulge?: number }>;
  shape?: boolean;
  text?: string;
  startPoint?: { x?: number; y?: number };
  position?: { x?: number; y?: number };
  name?: string;
}

function pt(p: { x?: number; y?: number } | undefined): Pt | undefined {
  return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x!, y: p.y! } : undefined;
}

/** MTEXT-Formatcodes (\P, \fArial|…;, {…}) entfernen. */
function cleanText(text: string): string {
  return text
    .replace(/\\P/gi, " ")
    .replace(/\\[A-Za-z][^;\\]*;/g, "")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function toRaw(e: LooseEntity): RawEntity | undefined {
  const layer = e.layer ?? "0";
  switch (e.type) {
    case "LINE": {
      const a = pt(e.vertices?.[0]);
      const b = pt(e.vertices?.[1]);
      return a && b ? { kind: "line", layer, points: [a, b] } : undefined;
    }
    case "LWPOLYLINE":
    case "POLYLINE": {
      const points = (e.vertices ?? []).map(pt).filter((p): p is Pt => p !== undefined);
      if (points.length < 2) return undefined;
      const hasBulge = (e.vertices ?? []).some((v) => (v.bulge ?? 0) !== 0);
      return { kind: "polyline", layer, points, closed: e.shape === true, hasBulge };
    }
    case "TEXT":
    case "MTEXT": {
      const at = pt(e.startPoint ?? e.position);
      const text = cleanText(e.text ?? "");
      return at && text ? { kind: "text", layer, at, text } : undefined;
    }
    case "INSERT": {
      const at = pt(e.position);
      return at && e.name ? { kind: "insert", layer, at, blockName: e.name } : undefined;
    }
    default:
      return undefined;
  }
}

function extent(entities: RawEntity[]): number {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const e of entities) {
    const pts = e.kind === "line" || e.kind === "polyline" ? e.points : [e.at];
    for (const p of pts) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }
  return Number.isFinite(minX) ? Math.max(maxX - minX, maxY - minY) : 0;
}

/** Ohne Einheit im Header: aus der Ausdehnung schätzen (ein Gebäude ist 3–200 m groß). */
function guessUnitScale(size: number): number {
  if (size > 20000) return 0.001;
  if (size > 200) return 0.01;
  return 1;
}

export function parseDxf(text: string): RawDrawing {
  if (/^AC10\d\d/.test(text)) {
    throw new DrawingError("Das ist eine DWG-Datei. Bitte in CAD als DXF speichern („Speichern unter → DXF“) und erneut laden.");
  }
  let parsed: { header?: Record<string, unknown>; entities?: LooseEntity[]; tables?: { layer?: { layers?: Record<string, unknown> } } } | null;
  try {
    parsed = new DxfParser().parseSync(text) as typeof parsed;
  } catch {
    throw new DrawingError("Die Datei konnte nicht als DXF gelesen werden. Ist es eine ASCII-DXF-Datei?");
  }
  const skipped: Record<string, number> = {};
  const entities: RawEntity[] = [];
  for (const e of parsed?.entities ?? []) {
    const raw = toRaw(e);
    if (raw) entities.push(raw);
    else skipped[e.type ?? "?"] = (skipped[e.type ?? "?"] ?? 0) + 1;
  }
  if (entities.length === 0) throw new DrawingError("In der Datei wurden keine auswertbaren Elemente gefunden.");

  const layers = new Set<string>(Object.keys(parsed?.tables?.layer?.layers ?? {}));
  for (const e of entities) layers.add(e.layer);

  const headerScale = INSUNITS_TO_M[Number(parsed?.header?.["$INSUNITS"])];
  return {
    entities,
    layers: [...layers].sort((a, b) => a.localeCompare(b, "de")),
    unitScale: headerScale ?? guessUnitScale(extent(entities)),
    unitSource: headerScale === undefined ? "heuristic" : "header",
    skipped,
  };
}

/** DXF ist oft ANSI-kodiert; UTF-8 zuerst, sonst Windows-1252. */
export function decodeDxfBytes(bytes: ArrayBuffer): string {
  if (bytes.byteLength > MAX_FILE_BYTES) throw new DrawingError("Die Datei ist größer als 50 MB.");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
