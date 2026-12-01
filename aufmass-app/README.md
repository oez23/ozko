# Aufmaß aus dem Grundriss

Mengenermittlung aus DXF-Grundrissen: Datei laden, Mengen mit Rechenweg prüfen, als Excel exportieren.
Die Zeichnung wird vollständig im Browser gerechnet; es gibt keinen Server und keinen Upload.

## Starten

```bash
npm install
npm run dev      # Entwicklung
npm test         # Engine-Tests (von Hand nachgerechnetes Beispielhaus)
npm run build    # Typprüfung + Produktions-Build nach dist/
```

## Was gerechnet wird

| Position | Regel |
| --- | --- |
| Mauerwerk je Wandstärke | Achslänge × Geschosshöhe − Öffnungen an dieser Wand |
| Innenputz | je Raum: Umfang × Geschosshöhe − angrenzende Öffnungen |
| Decke | Summe der Innenraumflächen |
| Bodenbelag | Raumflächen, getrennt nach Trockenraum / Nassraum / Balkon |
| Sockelleiste | Umfang der Trockenräume − Türbreiten |
| Türen / Fenster | Stückzahl / Fläche |

## Was die Zeichnung liefern muss

- **Wände**: Achslinien (LINE / LWPOLYLINE) auf einem Layer je Wandstärke, z. B. `WAND-20`, `DUVAR-10`.
- **Räume**: geschlossene Polylinie der lichten Raumkontur auf einem Raum-Layer, Raumname als Text darin.
- **Türen / Fenster**: Linie in der Wandachse (Länge = Breite) oder Block mit Maß im Namen (`T-90x210`).
- Layer werden über Namen erkannt (Deutsch, Türkisch, Englisch) und lassen sich in der Oberfläche umstellen.

## Aufbau

- `src/core` – reine Rechenlogik ohne Browser-Abhängigkeit: `dxf.ts` (Einlesen, Einheiten), `layers.ts`
  (Rollenerkennung), `takeoff.ts` (Modell und Mengen), `excel.ts` (Export), `sample.ts` (Beispielhaus).
- `src/ui` – React-Oberfläche.

## Bewusst nicht enthalten

DWG-Import, Bögen in Polylinien, verschachtelte Blöcke, mehrere Geschosse, Konten, Bezahlung.
