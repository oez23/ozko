# Lokale Automatik im bestehenden Videoeditor

Die Option „Raumfolge aus Bildmotiven ableiten“ nutzt den vorhandenen lokalen CLIP-Worker. Die Analyse läuft in Gruppen mit höchstens zwölf Medien. Nur akzeptierte Ergebnisse mit passender Medienkennung und passendem Quellhash fließen als Sortierhilfe ein. Manuelle Szenenbezeichnungen haben Vorrang. Vermutete Raumnamen werden weder als Objektangabe noch als Sprechertext gespeichert. Fehlt das Modell, bleiben die Dateinamen verfügbar. Bei einem Analysefehler lässt sich die Option abschalten. Bestehende zeitgebundene Effekte schützen die Szenenreihenfolge.

Der Oberflächentest startet ein getrenntes Headless-Chrome-Profil. Er lädt die installierte Editor-Oberfläche und verwendet ein temporäres Testobjekt, die echten Analyse- und Renderhandler und das Repositoryfoto. Der Test klickt auf Hinzufügen, Schritt 4 und die Automatik, prüft den Start der Bildanalyse und wartet auf eine fortschreitende Wiedergabe. Das separate Testobjekt ersetzt weder eine produktive Anmeldung noch eine Prüfung sämtlicher Abteilungsrechte.

```powershell
node villanya-integration/automatic-browser.test.mjs '<Studio>'
```

Das Update von Version 1 benötigt den Git-Stand 5e7f160 zur Prüfung auf parallele Änderungen. Die aktuelle Version erhält die übrigen Editor-Erweiterungen.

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
