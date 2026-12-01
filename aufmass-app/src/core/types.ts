export interface Pt {
  x: number;
  y: number;
}

export type Segment = readonly [Pt, Pt];

/** Welche Bedeutung ein Layer für die Mengenermittlung hat. */
export type LayerRole = "wall" | "room" | "balcony" | "door" | "window" | "ignore";

export type RoomType = "dry" | "wet" | "balcony";

export type RawEntity =
  | { kind: "line"; layer: string; points: [Pt, Pt] }
  | { kind: "polyline"; layer: string; points: Pt[]; closed: boolean; hasBulge: boolean }
  | { kind: "text"; layer: string; at: Pt; text: string }
  | { kind: "insert"; layer: string; at: Pt; blockName: string };

/** Zeichnung in Zeichnungseinheiten, so wie sie in der Datei steht. */
export interface RawDrawing {
  entities: RawEntity[];
  layers: string[];
  /** Faktor Zeichnungseinheit → Meter. */
  unitScale: number;
  unitSource: "header" | "heuristic";
  skipped: Record<string, number>;
}

export interface LayerConfig {
  role: LayerRole;
  /** Nur für Wand-Layer: Wandstärke in cm. */
  thicknessCm?: number;
  /** true, wenn die Wandstärke nicht aus dem Layernamen gelesen werden konnte. */
  thicknessGuessed?: boolean;
}

export type LayerMapping = Record<string, LayerConfig>;

export interface Assumptions {
  /** Lichte Geschosshöhe in m. */
  storeyHeight: number;
  /** Türhöhe in m, wenn die Zeichnung keine nennt. */
  doorHeight: number;
  /** Fensterhöhe in m, wenn die Zeichnung keine nennt. */
  windowHeight: number;
}

export const DEFAULT_ASSUMPTIONS: Assumptions = {
  storeyHeight: 2.8,
  doorHeight: 2.1,
  windowHeight: 1.5,
};

export interface Wall {
  layer: string;
  thickness: number;
  segments: Segment[];
  length: number;
}

export interface Room {
  id: string;
  name: string;
  layer: string;
  polygon: Pt[];
  area: number;
  perimeter: number;
  type: RoomType;
}

export interface Opening {
  id: string;
  kind: "door" | "window";
  layer: string;
  mid: Pt;
  ends?: Segment;
  width: number;
  /** Höhe aus der Zeichnung (Blockname), sonst undefined → Annahme. */
  drawnHeight?: number;
  wallLayer?: string;
  roomIds: string[];
}

export interface Model {
  walls: Wall[];
  rooms: Room[];
  openings: Opening[];
  warnings: string[];
}

export interface Highlight {
  roomIds: string[];
  wallLayers: string[];
  openingIds: string[];
}

export interface TakeoffRow {
  id: string;
  item: string;
  detail: string;
  source: string;
  quantity: number;
  unit: "m²" | "m" | "Stk";
  /** true, wenn eine editierbare Annahme in die Menge eingeht. */
  assumed: boolean;
  /** Rechenweg, Zeile für Zeile. */
  trace: string[];
  highlight: Highlight;
}
