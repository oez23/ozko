# Villanya Studio: Objektmasken und kalibriertes 3D-Flächentracking

Stand: 12. Dezember 2026. Erweiterung des **bestehenden** Videoeditors im Studio unter `C:\Users\ozlem\Documents\Codex\2026-11-01\ich\outputs\Immobilienstudio`. Keine zusätzliche Anwendung, Navigation oder produktive Datenbank.

## Verfügbare Verfahren

**Objektmasken:** Eine Kontur mit 3–32 Punkten wird manuell markiert. Der vorhandene lokale FFmpeg-Template-Tracker kann ihre Translation verfolgen. Alternativ lässt sie sich als manuelle Maske anlegen. Frame-Keyframes erlauben das Korrigieren jeder Kontur und damit auch die Rotoskopie verformter Objekte. Zwischen Keyframes werden korrespondierende Konturpunkte interpoliert. Die Maske verdeckt ausschließlich den neuen 2D-/3D-Trackingtext; Originalpixel, bestehende Beschriftungen, Untertitel und Herkunftskennzeichnungen bleiben erhalten. Das ist keine semantische Personensegmentierung und keine automatische Erkennung unsichtbarer Konturen. Die Auswahl bezeichnet ausdrücklich den Vordergrund; dessen Tiefe wird nicht aus dem Video erraten.

**3D-Tracking:** Vier geordnete, strukturierte Ecken einer bekannten rechteckigen Referenzfläche werden tatsächlich im Clip gemessen. Eine Homographie und deren Zerlegung mit bekannter Kamerabrennweite liefern eine orthonormale 3D-Rotation sowie eine Translation. Die Tiefe und räumliche Projektion hängen von der angegebenen Flächengröße ab. Die Reprojektionsprüfung weist unpassende Geometrie/Kalibrierung oberhalb 2,5 % Bildhöhe ab. Der Text wird durch diese Kameraposen perspektivisch projiziert. Seine kleine Extrusion wird durch sieben projizierte Tiefenschichten gerastert; dies ist kein Font-Mesh oder physikalischer Schattenrenderer.

Das Verfahren setzt eine ebene, starre, rechteckige Fläche voraus. Es ist kein freier SfM-/SLAM-Kamerasolve und rekonstruiert keinen gesamten Raum. Translation, Rotation und Tiefe der kalibrierten Referenz werden im gemeinsamen relativen Koordinatensystem bestimmt; absolute Metermaße entstehen nur bei zutreffender metrischer Referenz. Verzerrte Weitwinkelaufnahmen benötigen vorab eine korrekte Entzerrung.

## Bedienung im vorhandenen Produktionsablauf

1. Videoclip wie bisher in den Videoeditor aufnehmen und Szene auf 0,5–15 Sekunden begrenzen.
2. In den Szeneneinstellungen **Cinematic · Speed Ramp → Objektmasken & kalibriertes 3D-Flächentracking** öffnen.
3. Für Masken die Kontur markieren und verfolgen oder als manuelle Maske anlegen. Keyframes enthalten Ausgabe-Frame, `found` und normierte Punkte. Gleich viele Punkte und gleichbleibende Reihenfolge verwenden. Zusammen mit dem vorhandenen 2D-Trackingtext oder dem neuen 3D-Text exportieren.
4. Für 3D vier Ecken im Uhrzeigersinn, oben links beginnend, markieren. Flächenbreite/-höhe in derselben relativen Einheit und die **kalibrierte Brennweite geteilt durch die Höhe des zugeschnittenen Ausgabebildes** eintragen. Bei bekanntem vertikalen Bildwinkel gilt `focal = 0.5 / tan(FOV_y / 2)`. Ein Standardwert ist kein Nachweis korrekter Kamerakalibrierung. Text und Extrusion wählen und lokal analysieren.
5. Im bestehenden Projekt speichern und den vorhandenen MP4-Export prüfen. Neue Funktionen sind bis zum Laden des aktualisierten Servers gesperrt.

Die ersten Flächenecken müssen zwischen 6 und 94 % Bildbreite sowie 6 und 84 % Bildhöhe liegen, damit die lokalen Suchfenster und der bestehende Tracker gültig bleiben. Starke Perspektivwechsel, Unschärfe, strukturarme Flächen oder verdeckte Ecken können eine neue Analyse oder einen kürzeren Clip erfordern.

## Validierung und Betrieb

- Maximal 15 Sekunden, vollständige 30-FPS-Frames, höchstens 151 Keyframes und 32 Konturpunkte. Bestehendes JSON-Anfragelimit von 512 KB bleibt bestehen.
- Bindung an Quellhash, Medium, Trim, Länge, Speed-Kurve, Format und Beschnitt. Änderungen erzwingen eine neue Analyse; die automatische Produktion verwirft unpassende Effektdaten.
- Verlorene Vordergrundziele blenden Text aus. Verlorene 3D-Ziele werden nicht mit scheinbar sicherer alter Pose angezeigt. Mehr als 20 % unsichere Messungen führen zum Abbruch.
- Nicht endliche Werte, gespiegelte/nicht orthonormale Posen, degenerierte oder sich selbst schneidende Konturen werden abgewiesen. Rotationen werden zwischen Messungen interpoliert und reorthonormalisiert.
- Bestehende Origin-, Immobilien-, Hash- und Ressourcensperren werden wiederverwendet. Vier Tracking-Proben laufen nacheinander; die vorhandenen Prozesszeitlimits gelten je FFmpeg-Prozess. Dies ist keine verteilte oder dauerhaft gespeicherte Analysequeue.
- Tracking und Maskenraster haben maximal 320 Pixel Kantenlänge. Der finale Film bleibt 720p/1080p; Maskenkanten und kleine Schrift sind entsprechend angenähert. Konturqualität im endgültigen Film prüfen.
- Nur vorhandenes FFmpeg, Node und PNG-Runtime. Keine neue Modellinstallation, kein API-Schlüssel, kein externer Medienupload, keine kostenpflichtige Generierung. Remotions bestehende Produktions-/Lizenzgrenze bleibt bestehen.

## Dateien und Integration

`cinematic-spatial.mjs` enthält Solver, Tracking-Orchestrierung und nichtdestruktiven Overlay-Export. `public/local-edit-plan.mjs` enthält die gemeinsam genutzte Datenvalidierung, Quellenbindung und Konturinterpolation. `video-editor.mjs` erweitert die vorhandenen Analyse-, Speicher- und Exportpfade. `public/video-editor.js` ergänzt ausschließlich die vorhandenen Szeneneinstellungen. `cinematic-spatial.test.mjs` prüft Geometrie, HTTP, Speicherung, Maskenpixel und echte MP4s.

Das Paket setzt für diese drei vorhandenen Dateien den ausdrücklich geprüften aktuellen Studio-Stand mit Branding und Musik voraus. Hashabweichungen verhindern das Überschreiben. `spatial-existing-files.patch` beschreibt diesen inkrementellen Ausbau; `existing-files.patch` bleibt der historische frühere Ausbau.

```powershell
node villanya-integration/install.mjs '<bestehendes Studio>' --check
node villanya-integration/install.mjs '<bestehendes Studio>' --apply --only=video-editor.mjs,public/video-editor.js,public/local-edit-plan.mjs,cinematic-spatial.mjs,cinematic-spatial.test.mjs
```

Der Installer erstellt eine Sicherung und startet keinen Server. Rücknahme: `node villanya-integration/rollback.mjs '<Studio>' '<Sicherungsordner>' --check` und anschließend `--apply`. Die Rücknahme prüft Dateihashes und verändert keine Originalmedien. Für neue Pakete `package-spatial.mjs` mit dem geprüften `spatial-baseline` verwenden; der alte Paketgenerator verweigert eine Rückkehr zum veralteten Editorstand.

## Nachweis und Grenzen der Abnahme

Die numerischen Tests vergleichen bekannte 3D-Rotationen/Tiefen mit dem Solver. Der Videotest misst vier bewegte Referenzen, verfolgt eine Kontur, prüft echte Overlay-Alpha-Pixel und dekodierte MP4-Pixel, testet Zielverlust und erhält den SHA-256 des Quellclips. Beide HTTP-Analysearten und die Projektspeicherung werden tatsächlich ausgeführt. Das Testmaterial ist ausdrücklich synthetisch; dies ersetzt keine Qualitätsabnahme aller realen Immobilien- und Kameratypen.

Die Browsersteuerung bleibt als separater Oberflächenabnahme-Blocker dokumentiert. Sie hat Implementierung, API-Prüfung und Rendernachweise nicht aufgehalten. Issue #4 bleibt für freie Raum-/Kamerarekonstruktion, automatische nichtstarre Videosegmentierung, zeitlich konsistentes Video-Inpainting und öffentliche SaaS-Betriebsreife weiterhin teilweise offen.
