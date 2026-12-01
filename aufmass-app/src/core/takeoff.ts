import { fmt } from "./format";
import {
  dist,
  distPointSegments,
  midpoint,
  pathSegments,
  pointInPolygon,
  polygonArea,
  polygonEdges,
  polygonPerimeter,
  scalePt,
} from "./geometry";
import type {
  Assumptions,
  Highlight,
  LayerMapping,
  Model,
  Opening,
  RawDrawing,
  Room,
  RoomType,
  Segment,
  TakeoffRow,
  Wall,
} from "./types";

/** Eine Öffnung gehört zu einer Wand, wenn ihr Mittelpunkt so nah an der Wandachse liegt (m). */
const WALL_SNAP_TOLERANCE = 0.1;
/** Spiel zwischen Wandoberfläche und Raumpolygon (m). */
const ROOM_SLACK = 0.05;
const WET_ROOM = /bad|wc|dusch|waschk|hwr|banyo|duş|dus|bath|toilet|shower/i;
const LOOKS_LIKE_NUMBER = /^[\d\s.,]+(m²|m2|qm|m)?$/i;

/** „T-90x210", „F 120X150" → Breite/Höhe in cm. */
function sizeFromBlockName(name: string): { width: number; height: number } | undefined {
  const m = /(\d{2,3})\s*[xX×]\s*(\d{2,3})/.exec(name);
  return m ? { width: Number(m[1]) / 100, height: Number(m[2]) / 100 } : undefined;
}

function roomName(raw: RawDrawing, polygonRaw: { x: number; y: number }[], layer: string): string | undefined {
  const inside = raw.entities.filter(
    (e): e is Extract<typeof e, { kind: "text" }> =>
      e.kind === "text" && !LOOKS_LIKE_NUMBER.test(e.text) && pointInPolygon(e.at, polygonRaw),
  );
  return (inside.find((t) => t.layer === layer) ?? inside[0])?.text;
}

export function buildModel(raw: RawDrawing, mapping: LayerMapping): Model {
  const f = raw.unitScale;
  const warnings: string[] = [];
  const wallsByLayer = new Map<string, Wall>();
  const rooms: Room[] = [];
  const openings: Opening[] = [];
  let unclosed = 0;
  let bulges = 0;
  let unsizedInserts = 0;

  for (const e of raw.entities) {
    const cfg = mapping[e.layer];
    if (!cfg || cfg.role === "ignore") continue;

    if (cfg.role === "wall" && (e.kind === "line" || e.kind === "polyline")) {
      const pts = e.points.map((p) => scalePt(p, f));
      const segs = pathSegments(pts, e.kind === "polyline" && e.closed);
      if (e.kind === "polyline" && e.hasBulge) bulges++;
      const wall = wallsByLayer.get(e.layer) ?? {
        layer: e.layer,
        thickness: (cfg.thicknessCm ?? 20) / 100,
        segments: [],
        length: 0,
      };
      wall.segments.push(...segs);
      wall.length += segs.reduce((s, [a, b]) => s + dist(a, b), 0);
      wallsByLayer.set(e.layer, wall);
    } else if ((cfg.role === "room" || cfg.role === "balcony") && e.kind === "polyline") {
      if (!e.closed || e.points.length < 3) {
        unclosed++;
        continue;
      }
      if (e.hasBulge) bulges++;
      const polygon = e.points.map((p) => scalePt(p, f));
      const id = `R${rooms.length + 1}`;
      const name = roomName(raw, e.points, e.layer) ?? (cfg.role === "balcony" ? "Balkon" : `Raum ${rooms.length + 1}`);
      const type: RoomType = cfg.role === "balcony" ? "balcony" : WET_ROOM.test(name) ? "wet" : "dry";
      rooms.push({ id, name, layer: e.layer, polygon, area: polygonArea(polygon), perimeter: polygonPerimeter(polygon), type });
    } else if (cfg.role === "door" || cfg.role === "window") {
      const id = `${cfg.role === "door" ? "T" : "F"}${openings.length + 1}`;
      if (e.kind === "line" || (e.kind === "polyline" && e.points.length === 2)) {
        const a = scalePt(e.points[0]!, f);
        const b = scalePt(e.points[1]!, f);
        openings.push({ id, kind: cfg.role, layer: e.layer, mid: midpoint(a, b), ends: [a, b], width: dist(a, b), roomIds: [] });
      } else if (e.kind === "insert") {
        const size = sizeFromBlockName(e.blockName);
        if (!size) {
          unsizedInserts++;
          continue;
        }
        openings.push({ id, kind: cfg.role, layer: e.layer, mid: scalePt(e.at, f), width: size.width, drawnHeight: size.height, roomIds: [] });
      }
    }
  }

  const walls = [...wallsByLayer.values()];
  let unassigned = 0;
  for (const o of openings) {
    let best: { wall: Wall; d: number } | undefined;
    for (const wall of walls) {
      const d = distPointSegments(o.mid, wall.segments);
      if (d <= WALL_SNAP_TOLERANCE && (!best || d < best.d)) best = { wall, d };
    }
    if (best) o.wallLayer = best.wall.layer;
    else unassigned++;
    const reach = (best?.wall.thickness ?? 0.3) / 2 + ROOM_SLACK;
    o.roomIds = rooms
      .filter((r) => distPointSegments(o.mid, polygonEdges(r.polygon) as Segment[]) <= reach)
      .map((r) => r.id);
  }

  if (walls.length === 0) warnings.push("Kein Wand-Layer erkannt. Bitte unten einem Layer die Rolle „Wand“ zuweisen.");
  if (rooms.length === 0) warnings.push("Keine geschlossenen Raumpolygone gefunden. Räume müssen als geschlossene Polylinie auf einem Raum-Layer liegen.");
  if (unclosed > 0) warnings.push(`${unclosed} Polylinie(n) auf Raum-Layern sind nicht geschlossen und wurden nicht gezählt.`);
  if (bulges > 0) warnings.push(`${bulges} Polylinie(n) enthalten Bögen; sie wurden als gerade Strecken gerechnet.`);
  if (unassigned > 0) warnings.push(`${unassigned} Öffnung(en) liegen an keiner Wandachse und wurden von keiner Wand abgezogen.`);
  if (unsizedInserts > 0) warnings.push(`${unsizedInserts} Tür-/Fensterblock/-blöcke ohne Maß im Blocknamen (z. B. „T-90x210“) wurden übersprungen.`);
  for (const [layer, cfg] of Object.entries(mapping)) {
    if (cfg.role === "wall" && cfg.thicknessGuessed) warnings.push(`Wandstärke für Layer „${layer}“ nicht im Namen gefunden; ${cfg.thicknessCm} cm angenommen.`);
  }
  if (raw.unitSource === "heuristic") {
    const unit = raw.unitScale === 1 ? "Meter" : raw.unitScale === 0.01 ? "Zentimeter" : "Millimeter";
    warnings.push(`Die Datei nennt keine Einheit; aus der Größe wurde ${unit} geschätzt. Bitte die Maße prüfen.`);
  }
  return { walls, rooms, openings, warnings };
}

const none: Highlight = { roomIds: [], wallLayers: [], openingIds: [] };

export function computeTakeoff(
  model: Model,
  a: Assumptions,
  roomTypes: Record<string, RoomType> = {},
): TakeoffRow[] {
  const rows: TakeoffRow[] = [];
  const typeOf = (r: Room): RoomType => roomTypes[r.id] ?? r.type;
  const heightOf = (o: Opening): number => o.drawnHeight ?? (o.kind === "door" ? a.doorHeight : a.windowHeight);
  const label = (o: Opening): string => (o.kind === "door" ? "Tür" : "Fenster");
  const areaOf = (o: Opening): number => o.width * heightOf(o);
  const deduction = (o: Opening): string => `− ${label(o)} ${o.id}: ${fmt(o.width)} × ${fmt(heightOf(o))} = ${fmt(areaOf(o))} m²`;

  for (const wall of model.walls) {
    const ops = model.openings.filter((o) => o.wallLayer === wall.layer);
    const gross = wall.length * a.storeyHeight;
    const minus = ops.reduce((s, o) => s + areaOf(o), 0);
    rows.push({
      id: `wall:${wall.layer}`,
      item: "Mauerwerk",
      detail: `${fmt(wall.thickness * 100).replace(",00", "")} cm`,
      source: wall.layer,
      quantity: Math.max(0, gross - minus),
      unit: "m²",
      assumed: true,
      trace: [
        `Wandachse ${fmt(wall.length)} m × Geschosshöhe ${fmt(a.storeyHeight)} m = ${fmt(gross)} m²`,
        ...ops.map(deduction),
      ],
      highlight: { ...none, wallLayers: [wall.layer], openingIds: ops.map((o) => o.id) },
    });
  }

  const interior = model.rooms.filter((r) => typeOf(r) !== "balcony");
  const sourceOf = (rs: Room[]): string => [...new Set(rs.map((r) => r.layer))].join(", ");

  if (interior.length > 0) {
    let total = 0;
    const trace: string[] = [];
    const openingIds = new Set<string>();
    for (const r of interior) {
      const ops = model.openings.filter((o) => o.roomIds.includes(r.id));
      const net = Math.max(0, r.perimeter * a.storeyHeight - ops.reduce((s, o) => s + areaOf(o), 0));
      total += net;
      trace.push(`${r.name}: Umfang ${fmt(r.perimeter)} m × ${fmt(a.storeyHeight)} m = ${fmt(r.perimeter * a.storeyHeight)} m²`);
      for (const o of ops) {
        trace.push(`  ${deduction(o)}`);
        openingIds.add(o.id);
      }
      trace.push(`  = ${fmt(net)} m²`);
    }
    rows.push({
      id: "plaster",
      item: "Innenputz Wände",
      detail: "Innenräume",
      source: sourceOf(interior),
      quantity: total,
      unit: "m²",
      assumed: true,
      trace,
      highlight: { ...none, roomIds: interior.map((r) => r.id), openingIds: [...openingIds] },
    });
    rows.push({
      id: "ceiling",
      item: "Decke",
      detail: "Innenräume",
      source: sourceOf(interior),
      quantity: interior.reduce((s, r) => s + r.area, 0),
      unit: "m²",
      assumed: false,
      trace: interior.map((r) => `${r.name}: ${fmt(r.area)} m²`),
      highlight: { ...none, roomIds: interior.map((r) => r.id) },
    });
  }

  const floors: Array<[RoomType, string]> = [
    ["dry", "Trockenräume"],
    ["wet", "Nassräume"],
    ["balcony", "Balkon"],
  ];
  for (const [type, detail] of floors) {
    const rs = model.rooms.filter((r) => typeOf(r) === type);
    if (rs.length === 0) continue;
    rows.push({
      id: `floor:${type}`,
      item: "Bodenbelag",
      detail,
      source: sourceOf(rs),
      quantity: rs.reduce((s, r) => s + r.area, 0),
      unit: "m²",
      assumed: false,
      trace: rs.map((r) => `${r.name}: ${fmt(r.area)} m²`),
      highlight: { ...none, roomIds: rs.map((r) => r.id) },
    });
  }

  const dry = model.rooms.filter((r) => typeOf(r) === "dry");
  if (dry.length > 0) {
    let total = 0;
    const trace: string[] = [];
    for (const r of dry) {
      const doors = model.openings.filter((o) => o.kind === "door" && o.roomIds.includes(r.id));
      const minus = doors.reduce((s, o) => s + o.width, 0);
      const net = Math.max(0, r.perimeter - minus);
      total += net;
      trace.push(`${r.name}: Umfang ${fmt(r.perimeter)} m − Türen ${fmt(minus)} m = ${fmt(net)} m`);
    }
    rows.push({
      id: "skirting",
      item: "Sockelleiste",
      detail: "Trockenräume",
      source: sourceOf(dry),
      quantity: total,
      unit: "m",
      assumed: false,
      trace,
      highlight: { ...none, roomIds: dry.map((r) => r.id) },
    });
  }

  const doors = model.openings.filter((o) => o.kind === "door");
  if (doors.length > 0) {
    rows.push({
      id: "doors",
      item: "Türen",
      detail: "alle",
      source: [...new Set(doors.map((o) => o.layer))].join(", "),
      quantity: doors.length,
      unit: "Stk",
      assumed: false,
      trace: doors.map((o) => `${o.id}: Breite ${fmt(o.width)} m`),
      highlight: { ...none, openingIds: doors.map((o) => o.id) },
    });
  }
  const windows = model.openings.filter((o) => o.kind === "window");
  if (windows.length > 0) {
    rows.push({
      id: "windows",
      item: "Fenster",
      detail: "alle",
      source: [...new Set(windows.map((o) => o.layer))].join(", "),
      quantity: windows.reduce((s, o) => s + areaOf(o), 0),
      unit: "m²",
      assumed: windows.some((o) => o.drawnHeight === undefined),
      trace: windows.map((o) => `${o.id}: ${fmt(o.width)} × ${fmt(heightOf(o))} = ${fmt(areaOf(o))} m²`),
      highlight: { ...none, openingIds: windows.map((o) => o.id) },
    });
  }
  return rows;
}
