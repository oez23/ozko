# Villanya Studio: verbindlicher Integrationspunkt

Stand: 2026-12-10. Issue: https://github.com/oez23/ozko/issues/4

## Verifizierte Quellen

- Bestehendes Studio: `C:\Users\ozlem\Documents\Codex\2026-11-01\ich\outputs\Immobilienstudio`.
- Laufende gemeinsame Oberfläche: `http://127.0.0.1:4817/video-editor`; im Browser geprüft. Navigation verbindet Bild & Film, Bild-zu-Video, Raumtour, Staging, Videoeditor und Immobilienbestand.
- Das Studioverzeichnis besitzt kein Git-Repository. Es ist nicht identisch mit `oez23/ozko`.
- GitHub Default: `claude/youthful-hawking-0cleig`, `8fc03ad`. PR #1: `claude/exciting-keller-l2a4zy`, `2c406f1`. Isolierter Arbeitsbranch auf PR #1, kein Merge.
- Andere Remote-Branches betreffen CRM/Matching, DXF, Self-Hosting, Werbeanalyse und Vercel Analytics. Kein zweites vorhandenes Villanya-Video-Studio in diesen Branches.

## Vorhandene Module wiederverwenden

`server.mjs`: bestehender lokaler Server, Origin-Prüfung, gemeinsame Medienressourcen.
`public/studio-navigation.mjs`, `navigation-model.mjs`: gemeinsame Navigation.
`video-editor.mjs`, `video-effects.mjs`, `camera-motion.mjs`: produktiver FFmpeg-Schnitt, Farbkorrektur, Kamerabewegungen, Ton, Texte, Übergänge, gespeicherte Projekte und Aufträge.
`image-video.mjs`, `image-video-model.mjs`: Bildserien, Branding, Untertitel und Sprecher.
`creative-studio.mjs`, `creative-provider.mjs`: vorhandene Bildbearbeitungsaufträge, Vergleich/Prüfung, Budget und OpenAI-Anbieter.
`walkthrough.mjs`, `walkthrough-higgsfield.mjs`: vorhandene Raumtour mit Higgsfield-Transport und Kling-Modell, Kostenfreigabe und Ergebnisprüfung.
`remotion-runtime/worker.mjs`: Remotion 4.0.543, momentan nur feste Evaluierungskomposition; keine vorhandene allgemeine Produktions-Engine.

## Entscheidung vor weiterer Implementierung

Die Erweiterung erfolgt im bestehenden Videoeditor und seinem Produktionsworkflow. Keine neue Anwendung, kein zweiter Server und kein zusätzlicher React-Studio-Einstieg. Bestehende Provider werden benutzt; die unverbundenen Adapter aus GitHub PR #1 ersetzen sie nicht.

Der vor der Klarstellung begonnene eigenständige Prototyp wurde aus dem Arbeitsbranch entfernt und außerhalb des Repositorys unveröffentlicht abgelegt. Keine Veränderung vorhandener Studiofunktionen dadurch.

Da die lokale Studioquelle nicht versioniert ist, enthält dieser Integrationsordner ausschließlich gezielt geänderte Dateien, Vorher-Hashes, Tests und einen prüfbaren Installationsweg. Keine private Medienbibliothek, Zugangsdaten, lokalen Originale, Abhängigkeiten oder Laufzeitdaten werden in GitHub übernommen. Tests laufen zunächst auf einer datenfreien Arbeitskopie dieser bestehenden Quellen.
