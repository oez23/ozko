import type { Pt, Segment } from "./types";

export const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

export const midpoint = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export const scalePt = (p: Pt, f: number): Pt => ({ x: p.x * f, y: p.y * f });

/** Fläche nach Gauß (Schnürsenkelformel), immer positiv. */
export function polygonArea(poly: Pt[]): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

export function polygonEdges(poly: Pt[]): Segment[] {
  return poly.map((p, i) => [p, poly[(i + 1) % poly.length]!] as const);
}

export function polygonPerimeter(poly: Pt[]): number {
  return polygonEdges(poly).reduce((s, [a, b]) => s + dist(a, b), 0);
}

export function pathSegments(points: Pt[], closed: boolean): Segment[] {
  const segs: Segment[] = [];
  for (let i = 0; i + 1 < points.length; i++) segs.push([points[i]!, points[i + 1]!]);
  if (closed && points.length > 2) segs.push([points[points.length - 1]!, points[0]!]);
  return segs;
}

export function pointInPolygon(p: Pt, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    const crosses = a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function distPointSegment(p: Pt, [a, b]: Segment): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
}

export function distPointSegments(p: Pt, segs: readonly Segment[]): number {
  let best = Infinity;
  for (const s of segs) best = Math.min(best, distPointSegment(p, s));
  return best;
}
