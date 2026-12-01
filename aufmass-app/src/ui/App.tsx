import { useMemo, useState, type ChangeEvent, type DragEvent } from "react";
import { DrawingError, decodeDxfBytes, parseDxf } from "../core/dxf";
import { fmtQty } from "../core/format";
import { detectLayers } from "../core/layers";
import { sampleDxf } from "../core/sample";
import { buildModel, computeTakeoff } from "../core/takeoff";
import {
  DEFAULT_ASSUMPTIONS,
  type Assumptions,
  type LayerMapping,
  type LayerRole,
  type RawDrawing,
  type RoomType,
} from "../core/types";
import { PlanView } from "./PlanView";

const ROLE_LABELS: Record<LayerRole, string> = {
  ignore: "nicht auswerten",
  wall: "Wand (Achse)",
  room: "Raum",
  balcony: "Balkon / Terrasse",
  door: "Tür",
  window: "Fenster",
};

const ROOM_TYPE_LABELS: Record<RoomType, string> = { dry: "Trockenraum", wet: "Nassraum", balcony: "Balkon" };

const ASSUMPTION_FIELDS: Array<{ key: keyof Assumptions; label: string; min: number; max: number }> = [
  { key: "storeyHeight", label: "Geschosshöhe", min: 2, max: 6 },
  { key: "doorHeight", label: "Türhöhe", min: 1.5, max: 3.5 },
  { key: "windowHeight", label: "Fensterhöhe", min: 0.3, max: 3.5 },
];

interface Drawing {
  fileName: string;
  raw: RawDrawing;
}

export const App = () => {
  const [drawing, setDrawing] = useState<Drawing>();
  const [mapping, setMapping] = useState<LayerMapping>({});
  const [roomTypes, setRoomTypes] = useState<Record<string, RoomType>>({});
  const [assumptions, setAssumptions] = useState<Assumptions>(DEFAULT_ASSUMPTIONS);
  const [selected, setSelected] = useState<string>();
  const [error, setError] = useState<string>();
  const [dragging, setDragging] = useState(false);
  const [exporting, setExporting] = useState(false);

  const model = useMemo(() => (drawing ? buildModel(drawing.raw, mapping) : undefined), [drawing, mapping]);
  const rows = useMemo(() => (model ? computeTakeoff(model, assumptions, roomTypes) : []), [model, assumptions, roomTypes]);
  const selectedRow = rows.find((r) => r.id === selected);

  const load = (fileName: string, text: string) => {
    try {
      const raw = parseDxf(text);
      setDrawing({ fileName, raw });
      setMapping(detectLayers(raw.layers));
      setRoomTypes({});
      setSelected(undefined);
      setError(undefined);
    } catch (e) {
      setError(e instanceof DrawingError ? e.message : "Die Datei konnte nicht verarbeitet werden.");
    }
  };

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      load(file.name, decodeDxfBytes(await file.arrayBuffer()));
    } catch (e) {
      setError(e instanceof DrawingError ? e.message : "Die Datei konnte nicht gelesen werden.");
    }
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    void loadFile(e.dataTransfer.files[0]);
  };

  const setRole = (layer: string, role: LayerRole) =>
    setMapping((m) => ({ ...m, [layer]: role === "wall" ? { role, thicknessCm: m[layer]?.thicknessCm ?? 20 } : { role } }));

  const setThickness = (layer: string, e: ChangeEvent<HTMLInputElement>) => {
    const cm = Number(e.target.value);
    if (Number.isFinite(cm) && cm >= 5 && cm <= 60) setMapping((m) => ({ ...m, [layer]: { role: "wall", thicknessCm: cm } }));
  };

  const setAssumption = (key: keyof Assumptions, min: number, max: number, e: ChangeEvent<HTMLInputElement>) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v) && v >= min && v <= max) setAssumptions((a) => ({ ...a, [key]: v }));
  };

  const exportExcel = async () => {
    if (!drawing || !model) return;
    setExporting(true);
    try {
      const { buildWorkbook } = await import("../core/excel");
      const wb = await buildWorkbook({ fileName: drawing.fileName, rows, assumptions, warnings: model.warnings });
      const blob = new Blob([await wb.xlsx.writeBuffer()], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${drawing.fileName.replace(/\.dxf$/i, "")}-aufmass.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError("Der Excel-Export ist fehlgeschlagen.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="page">
      <header className="masthead">
        <p className="eyebrow">Aufmaß · Vorabzug</p>
        <h1>Mengen aus dem Grundriss, mit Rechenweg.</h1>
        <p className="lede">
          DXF laden, Mengen prüfen, als Excel mitnehmen. Jede Zahl zeigt, woraus sie entstanden ist. Die Zeichnung
          wird im Browser gerechnet und verlässt dieses Gerät nicht.
        </p>
      </header>

      <section className="upload" aria-label="Zeichnung laden">
        <label
          className={`dropzone${dragging ? " is-dragging" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <input type="file" accept=".dxf" onChange={(e) => void loadFile(e.target.files?.[0])} />
          <strong>{drawing ? drawing.fileName : "DXF-Datei wählen oder hierher ziehen"}</strong>
          <span>ASCII-DXF bis 50 MB. DWG bitte in CAD als DXF speichern.</span>
        </label>
        <button type="button" className="ghost" onClick={() => load("beispielhaus.dxf", sampleDxf())}>
          Beispielhaus laden
        </button>
      </section>

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}

      {drawing && model && (
        <>
          {model.warnings.length > 0 && (
            <section className="warnings" aria-label="Hinweise zur Zeichnung">
              <h2>Bitte prüfen</h2>
              <ul>
                {model.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </section>
          )}

          <div className="workspace">
            <section className="panel" aria-label="Grundriss">
              <PlanView model={model} highlight={selectedRow?.highlight} />
              <p className="legend">
                <span className="key key-door" /> Tür <span className="key key-window" /> Fenster
                <span className="key key-wet" /> Nassraum <span className="key key-active" /> gewählte Position
              </p>
              <div className="assumptions">
                <h2>Annahmen</h2>
                {ASSUMPTION_FIELDS.map(({ key, label, min, max }) => (
                  <label key={key}>
                    {label}
                    <span className="field">
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.05"
                        min={min}
                        max={max}
                        value={assumptions[key]}
                        onChange={(e) => setAssumption(key, min, max, e)}
                      />
                      m
                    </span>
                  </label>
                ))}
              </div>
            </section>

            <section className="panel" aria-label="Aufmaß">
              <div className="panel-head">
                <h2>Aufmaß</h2>
                <button type="button" onClick={() => void exportExcel()} disabled={rows.length === 0 || exporting}>
                  {exporting ? "Wird erstellt …" : "Excel herunterladen"}
                </button>
              </div>
              {rows.length === 0 ? (
                <p className="muted">Keine Mengen. Bitte unten die Layer zuordnen.</p>
              ) : (
                <table className="takeoff">
                  <thead>
                    <tr>
                      <th>Leistung</th>
                      <th>Quelle</th>
                      <th className="num">Menge</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className={r.id === selected ? "is-selected" : undefined}>
                        <td>
                          <button
                            type="button"
                            className="row-button"
                            aria-expanded={r.id === selected}
                            onClick={() => setSelected(r.id === selected ? undefined : r.id)}
                          >
                            {r.item} <span className="muted">· {r.detail}</span>
                            {r.assumed && <span className="tag">mit Annahme</span>}
                          </button>
                          {r.id === selected && (
                            <ol className="trace">
                              {r.trace.map((t, i) => (
                                <li key={i}>{t}</li>
                              ))}
                            </ol>
                          )}
                        </td>
                        <td className="source">{r.source}</td>
                        <td className="num">{fmtQty(r.quantity, r.unit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="disclaimer">
                Vorläufige Mengenermittlung. Vor Ausschreibung, Abrechnung oder Vertrag fachlich prüfen.
              </p>
            </section>
          </div>

          <div className="workspace">
            <section className="panel" aria-label="Layer zuordnen">
              <h2>Layer</h2>
              <p className="muted">Automatisch erkannt. Falsch zugeordnete Layer hier korrigieren.</p>
              <ul className="rows">
                {drawing.raw.layers.map((layer) => {
                  const cfg = mapping[layer] ?? { role: "ignore" as const };
                  return (
                    <li key={layer}>
                      <span className="layer-name">{layer}</span>
                      <select aria-label={`Rolle für Layer ${layer}`} value={cfg.role} onChange={(e) => setRole(layer, e.target.value as LayerRole)}>
                        {Object.entries(ROLE_LABELS).map(([role, label]) => (
                          <option key={role} value={role}>
                            {label}
                          </option>
                        ))}
                      </select>
                      {cfg.role === "wall" && (
                        <span className="field">
                          <input
                            type="number"
                            aria-label={`Wandstärke für Layer ${layer} in cm`}
                            min={5}
                            max={60}
                            step="0.5"
                            value={cfg.thicknessCm ?? 20}
                            onChange={(e) => setThickness(layer, e)}
                          />
                          cm
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="panel" aria-label="Räume">
              <h2>Räume</h2>
              <p className="muted">Der Raumtyp bestimmt Bodenbelag und Sockelleiste.</p>
              <ul className="rows">
                {model.rooms.map((r) => (
                  <li key={r.id}>
                    <span className="layer-name">{r.name}</span>
                    <span className="muted">{fmtQty(r.area, "m²")}</span>
                    <select
                      aria-label={`Raumtyp für ${r.name}`}
                      value={roomTypes[r.id] ?? r.type}
                      onChange={(e) => setRoomTypes((t) => ({ ...t, [r.id]: e.target.value as RoomType }))}
                    >
                      {Object.entries(ROOM_TYPE_LABELS).map(([type, label]) => (
                        <option key={type} value={type}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
