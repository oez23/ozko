# VSM Mobile → Villanya Studio: geprüfter Funktionsabgleich

**Aktualisierung 12. Dezember 2026:** Kalibriertes, flächengebundenes 3D-Pose-Tracking und Objektkonturmasken sind jetzt im bestehenden Szeneneditor implementiert, installiert und durch echte MP4s geprüft. Konturen können lokal in Translation verfolgt oder durch Masken-Keyframes rotoskopiert werden; sie verdecken 2D-/3D-Text. Dies ersetzt weder freie Raumrekonstruktion noch automatische semantische Videosegmentierung. [Bedienung, Verfahren und Grenzen](SPATIAL-TRACKING.md), [aktueller Testbericht](TEST-REPORT.md). Die untenstehende Tabelle dokumentiert den vorherigen Stand vom 11. Dezember.

Öffentliche Quelle: https://cursovsmmobile.lovable.app/ — im Browser erneut gelesen. Die Seite beschreibt einen Kurs, keine öffentlich bedienbare Videobearbeitungssoftware. Es wurden keine Kursvideos gekauft, heruntergeladen oder kopiert. Die Implementierung basiert auf selbst entwickelter Software und vorhandenen Studio-Modulen.

## Abgleich und konkrete Umsetzung

| Öffentlich beschriebenes Thema | Bestehendes Villanya Studio | Ergänzung / Ergebnis dieses Ausbaus |
|---|---|---|
| Positionierung, Portfolio, Ausrüstung | Immobilien-, Medien- und Vermarktungsarbeitsplätze | Kein Kurs-/Verkaufsplattform-Nachbau. Diese Schulungsthemen benötigen keinen weiteren Videoeditor. |
| FPS, Kameraeinstellungen, Bildkomposition | 30-FPS-Export, Formate, Kameravorlagen, Aufnahmefunktionen | Neue lokale Aufnahmeprüfung für Quell-FPS, HDR-Hinweise, Beschnitt, Videospurdauer und Renderframes. Keine Kameraeinstellungen ohne Gerätezugriff behauptet. |
| KI-Aufnahmeskript | Vorhandene Textanbieter, lokale Textentwürfe und Sprecher-/Untertitel-Engine | Vorhandener `video-script`-Auftragstyp bleibt; DE/EN/TR-Entwurf bleibt kostenlos. Keine zusätzliche parallele KI-Anbindung. |
| Kamerabewegungen mit/ohne Gimbal | Lokale Pan-/Zoom-/Tilt-Bewegungen, generative Raumtour, 3D-Arbeitsplatz | Vorhandene Komponenten wiederverwendet. Eine Fotobewegung wird weiterhin nicht als rekonstruierter Durchflug bezeichnet. |
| Schnitt, Musikrhythmus und Übergänge | Szenenreihenfolge, Speed Ramps, Energie-Onsets, Übergänge, Vorschau/Export | Automatik auf wiederholte Anwendung geprüft; Tracking wird bei unpassender neuer Zeitkurve verworfen statt unbemerkt falsch weiterverwendet. |
| Farbe und Untertitel | Farbregler/-presets, lokale Helligkeitsanalyse, Wort-/Zeilenuntertitel | Wiederverwendet; kein zweiter Caption- oder Farbkorrektur-Stack. |
| Soundeffekte | Bisher Originalton und globale Musik-/Sprecherdatei | Neu: eigene gespeicherte Sounddatei pro Szene, Einsatzzeit und Lautstärke; echtes lokales Mischen ins MP4, ohne Wiederholung des Effekts. Quelle per SHA-256 gebunden. |
| Speed Ramp | Bereits implementierte, begrenzte Quell-/Ausgabezeitkurven | Bestehende Funktion erhalten; Quellzeitprüfung gegen tatsächliche Videospurdauer verbessert. |
| Perspektivischer Text | Statische Einblendungen vorhanden; kein geprüfter 3D-Tracker | Neu: echtes lokales **2D-Template-Tracking** mit automatischer Textbewegung nach Zielauswahl. Ausdrücklich keine Perspektiv-/3D-Rekonstruktion. |
| Text hinter Personen/Objekten | Keine verifizierte temporale Objektmaskierung | Bleibt offen. Kein Rechteck oder einfacher Ebenentrick wird als echte Objektsegmentierung ausgegeben. |
| Verschwinde-Effekt | Bestehende Objektentfernung für Bilder | Bildbearbeitungsworkflow erhalten. Zeitlich konsistentes Entfernen im Video bleibt offen; kein ungetesteter Video-Inpainting-Adapter. |
| Flash Cut | Vorhandener kurzer Weißübergang | Bereits integriert, bleibt im selben Produktionsablauf. |
| Tag/Nacht und KI für Immobilienvideos | Bestehende generative Bildwerkzeuge und Provider-Gates | Bestehende Workflows erhalten. Keine neuen kostenpflichtigen Aufrufe zur Demonstration. |
| Preiskalkulator | Marginen-/Steuerkalkulator bereits umgesetzt | Bestehende Kalkulation erhalten; nicht mit tatsächlichen Anbieterabrechnungen verwechselt. |

Virtual Staging wurde zuvor zusätzlich im verknüpften Checkout beschrieben. Renovierungsvisualisierung und Objektentfernung gehören zum erweiterten GitHub-Auftrag; sie werden hier nicht als eigenständige öffentlich nutzbare VSM-Softwarefunktionen dargestellt.

## Neue Bedienung innerhalb des bestehenden Studios

Im vorhandenen Videoeditor unter den Szeneneinstellungen: **Cinematic · Speed Ramp → Text an Objekt verfolgen**. Ziel im ersten Szenenbild markieren oder Prozentwerte eingeben, Text setzen und lokal analysieren. Danach den bisherigen MP4-Vorschauexport verwenden. Der Tracker berücksichtigt Format, Beschnitt, Trim und Speed-Kurve; Änderungen daran verlangen eine neue Analyse.

Soundeffekte werden in denselben Szeneneinstellungen aus der bestehenden Tonbibliothek ausgewählt. Unter Schritt 3 steht zusätzlich **Aufnahmen & Renderaufwand prüfen**. Es gibt keine neue Anwendung und keinen weiteren produktiven Server.

## Betriebskosten, Erweiterbarkeit und spätere SaaS-Nutzung

- Neue Analyse und Effekte laufen vollständig lokal mit installiertem FFmpeg; keine Modellinstallation, kein Upload und kein API-Schlüssel erforderlich. Rechenzeit und Speicher sind weiterhin reale Betriebsmittel.
- Tracking ist auf 15 Sekunden, maximal 320 Pixel Analyse-Kantenlänge, begrenzte Metadaten und feste Prozesszeitlimits beschränkt. Vorhandene Ressourcensperre verhindert parallele lokale Medienjobs. Strukturarme/verlorene Ziele werden abgewiesen; menschliche Ergebnisprüfung bleibt erforderlich.
- Serienproduktion ist deterministisch aus nichtdestruktiven Einstellungen, Quellhashes und Zeitdaten ableitbar. Tracking besitzt einen expliziten Methodenbezeichner und eine Quellen-/Zeit-/Zuschnittbindung. Das erlaubt späteres Wiederverwenden oder Invalidieren von Ergebnissen, ohne alte Koordinaten still zu übernehmen.
- Tracker, Analyse und reine Projektvalidierung sind voneinander getrennt. Ein späterer Worker kann dieselben geprüften Projektmetadaten verwenden; andere Tracker können mit eigenem Methodenbezeichner ergänzt werden. Ein lokaler JSON-Dateispeicher oder Prozess-Lock wird nicht als verteilte Jobplattform ausgegeben.
- Vor einer öffentlichen SaaS-Freigabe fehlen weiterhin belastbare Mandanten-/Benutzergrenzen für Medien und Jobs, serverseitige Kontingente, persistente Queue/Worker-Leases, privater Objektspeicher, Abrechnung, Monitoring und Provider-/Remotion-Lizenzabnahme. Das vorhandene lokale Studio darf nicht lediglich ins Internet gestellt werden.
- Generative Veränderungen bleiben im bestehenden Herkunfts-/Freigabeworkflow. Neue lokale Effekte erteilen keine Eigentümer-, Veröffentlichungs- oder Kostenfreigaben.

Diese Ergänzung ist funktionierende lokale Software mit tatsächlichen Tests und Rendernachweisen; sie ist weder eine Kopie der Kursplattform noch eine vollständige Erledigung aller offenen 3D-/Maskenfunktionen aus Issue #4.
