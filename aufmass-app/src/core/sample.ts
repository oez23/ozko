/** Eigenes Beispielhaus (10 × 8 m Achsmaß), gezeichnet in cm. Dient als Demo und als Testgrundlage. */

type P = readonly [number, number];

const line = (layer: string, a: P, b: P): string =>
  ["0", "LINE", "8", layer, "10", a[0], "20", a[1], "11", b[0], "21", b[1]].join("\n");

const poly = (layer: string, pts: P[], closed = true): string =>
  ["0", "LWPOLYLINE", "8", layer, "90", pts.length, "70", closed ? 1 : 0, ...pts.flatMap(([x, y]) => ["10", x, "20", y])].join("\n");

const text = (layer: string, at: P, value: string): string =>
  ["0", "TEXT", "8", layer, "10", at[0], "20", at[1], "40", 20, "1", value].join("\n");

const rect = (x1: number, y1: number, x2: number, y2: number): P[] => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];

export function sampleDxf(): string {
  const entities = [
    poly("WAND-20", rect(0, 0, 1000, 800)),
    line("WAND-10", [600, 0], [600, 800]),
    line("WAND-10", [600, 450], [1000, 450]),
    poly("RAUM", rect(10, 10, 595, 790)),
    text("RAUM", [250, 400], "Wohnen"),
    poly("RAUM", rect(605, 10, 990, 445)),
    text("RAUM", [760, 220], "Schlafen"),
    poly("RAUM", rect(605, 455, 990, 790)),
    text("RAUM", [780, 620], "Bad"),
    poly("BALKON", rect(0, -150, 300, -10)),
    line("TUER", [0, 350], [0, 450]),
    line("TUER", [100, 0], [200, 0]),
    line("TUER", [600, 200], [600, 290]),
    line("TUER", [600, 600], [600, 680]),
    line("FENSTER", [200, 800], [400, 800]),
    line("FENSTER", [1000, 150], [1000, 300]),
    line("FENSTER", [1000, 580], [1000, 640]),
  ];
  return ["0", "SECTION", "2", "HEADER", "9", "$INSUNITS", "70", "5", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES", ...entities, "0", "ENDSEC", "0", "EOF", ""].join("\n");
}
