import type { Highlight, Model } from "../core/types";

interface Props {
  model: Model;
  highlight: Highlight | undefined;
}

/** Grundriss als SVG. Koordinaten in Metern; y wird gespiegelt, weil CAD nach oben zählt. */
export const PlanView = ({ model, highlight }: Props) => {
  const pts = [
    ...model.rooms.flatMap((r) => r.polygon),
    ...model.walls.flatMap((w) => w.segments.flatMap(([a, b]) => [a, b])),
  ];
  if (pts.length === 0) return <p className="muted">Noch nichts zu zeichnen. Bitte Layer zuordnen.</p>;

  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  const maxY = Math.max(...pts.map((p) => p.y));
  const pad = Math.max(maxX - minX, maxY - minY) * 0.05 + 0.3;
  const fontSize = Math.max(maxX - minX, maxY - minY) / 38;
  const active = (list: string[] | undefined, id: string): boolean => list?.includes(id) ?? false;

  return (
    <svg
      className="plan"
      viewBox={`${minX - pad} ${-maxY - pad} ${maxX - minX + 2 * pad} ${maxY - minY + 2 * pad}`}
      role="img"
      aria-label="Grundriss mit erkannten Räumen, Wänden und Öffnungen"
    >
      {model.rooms.map((r) => {
        const cx = r.polygon.reduce((s, p) => s + p.x, 0) / r.polygon.length;
        const cy = r.polygon.reduce((s, p) => s + p.y, 0) / r.polygon.length;
        return (
          <g key={r.id}>
            <polygon
              className={`room room-${r.type}${active(highlight?.roomIds, r.id) ? " is-active" : ""}`}
              points={r.polygon.map((p) => `${p.x},${-p.y}`).join(" ")}
            />
            <text x={cx} y={-cy} fontSize={fontSize} textAnchor="middle" className="room-label">
              {r.name}
            </text>
          </g>
        );
      })}
      {model.walls.flatMap((w) =>
        w.segments.map(([a, b], i) => (
          <line
            key={`${w.layer}-${i}`}
            className={`wall${active(highlight?.wallLayers, w.layer) ? " is-active" : ""}`}
            x1={a.x}
            y1={-a.y}
            x2={b.x}
            y2={-b.y}
            strokeWidth={w.thickness}
          />
        )),
      )}
      {model.openings.map((o) => {
        const cls = `opening opening-${o.kind}${active(highlight?.openingIds, o.id) ? " is-active" : ""}`;
        return o.ends ? (
          <line key={o.id} className={cls} x1={o.ends[0].x} y1={-o.ends[0].y} x2={o.ends[1].x} y2={-o.ends[1].y} strokeWidth={0.14} />
        ) : (
          <circle key={o.id} className={cls} cx={o.mid.x} cy={-o.mid.y} r={0.18} />
        );
      })}
    </svg>
  );
};
