# Lokale Automatik im bestehenden Videoeditor

In Schritt 4 nach der Auswahl der Szenen „Automatisch schneiden und MP4 erstellen“ wählen. Ungespeicherte Änderungen werden zunächst als separate Kopie gesichert. Die Automatik speichert danach eine neue Schnittfassung und startet die vorhandene lokale Renderwarteschlange. Der vorhandene MP4-Player dient zur Abnahme. Keine automatische Veröffentlichung.

Bei Musik erkennt der Editor Energieanstiege für Fotoschnitte. Die Reihenfolge folgt editierbaren Raum- und Dateinamen. Bestehende Masken, Tonereignisse, Untertitel oder Zeitkurven erhalten den Schnitt. Für unbearbeitete Szenen werden lokale Belichtungsvorschläge übernommen. Quellen und Laufzeit werden vor dem Export geprüft.

Optional kann eine installierte DE/EN/TR-Stimme über den lokalen WAV-Vorschauweg verwendet werden. Sie ersetzt Musik und Clipton, belegt einen Platz in der Tonbibliothek und verlangt einen ausreichend langen Film. Ohne eigenen Text wird ein regelbasierter Entwurf aus den Szenentiteln erzeugt. Keine automatische generative Änderung an der Immobilie.

## Installation

Die Editorversion vor Ort enthält zusätzliche Bedienfunktionen. Das alte Vollpaket darf diese nicht überschreiben. Den folgenden Zusatz nach der Grundintegration aus dem Repository-Stamm mit Node 22 ausführen. Der erste Aufruf prüft den aktuellen Editor und gibt seinen SHA-256 aus.

```powershell
node villanya-integration/automatic-install.mjs '<Studio>'
node villanya-integration/automatic-install.mjs '<Studio>' --apply '<geprüfter SHA-256>'
node villanya-integration/automatic.test.mjs '<Studio>'
```

Zur Rücknahme die gesicherte video-editor.js aus dem ausgegebenen Backup nach Vergleich mit der zwischenzeitlich bearbeiteten Datei wiederherstellen. Der alte Manifest-Hash für den Editor gilt nur vor dieser Ergänzung.

Der lokale Test verwendet das freigegebene Repositoryfoto und temporäre Studio-Daten. Er prüft die echte Analyse, Speicherung, Ablehnung einer fremden Objektkennung und MP4-Warteschlange für 16:9 und 9:16 mit Dauer und Tonspur. Der Test nutzt den Orchestrierungscode direkt, ohne Browser. Keine Aussage zur visuellen Abnahme, Anbieterqualität oder realer Sprachausgabe.
