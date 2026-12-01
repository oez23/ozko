import type { LayerConfig, LayerMapping, LayerRole } from "./types";

/** Reihenfolge zählt: der erste Treffer gewinnt. Deutsch, Türkisch, Englisch. */
const ROLE_RULES: ReadonlyArray<readonly [LayerRole, RegExp]> = [
  ["balcony", /balkon|balcon|terrass|loggia/i],
  ["door", /tuer|tür|kapi|kapı|door/i],
  ["window", /fenster|pencere|window/i],
  ["wall", /wand|waende|wände|mauer|duvar|wall/i],
  ["room", /raum|räume|raeume|zimmer|mahal|room/i],
];

export const DEFAULT_WALL_THICKNESS_CM = 20;

/** „WAND-20" → 20 cm, „WAND_115" → 11,5 cm, „MW 365" → 36,5 cm. */
export function thicknessFromLayerName(layer: string): number | undefined {
  const match = /(\d+(?:[.,]\d+)?)\s*(?:cm|mm)?\s*$/i.exec(layer);
  if (!match) return undefined;
  const n = Number(match[1]!.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const cm = n > 60 ? n / 10 : n;
  return cm >= 5 && cm <= 60 ? cm : undefined;
}

export function detectLayer(layer: string): LayerConfig {
  const role = ROLE_RULES.find(([, re]) => re.test(layer))?.[0] ?? "ignore";
  if (role !== "wall") return { role };
  const thicknessCm = thicknessFromLayerName(layer);
  return thicknessCm === undefined
    ? { role, thicknessCm: DEFAULT_WALL_THICKNESS_CM, thicknessGuessed: true }
    : { role, thicknessCm };
}

export function detectLayers(layers: string[]): LayerMapping {
  return Object.fromEntries(layers.map((l) => [l, detectLayer(l)]));
}
