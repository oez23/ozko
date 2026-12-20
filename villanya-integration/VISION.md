# Villanya Videoeditor – lokale Bildanalyse

Inkrement für ein bestehendes Studio mit cinematic-spatial, public/local-edit-plan, FFmpeg, Node 22 und tools/portrait-1214/selfie.tflite. Im Studio-Stamm mit Python 3.12 ausführen.

    python -m pip install --only-binary=:all: --target tools/vision-deps mediapipe==1.5.0 numpy==2.5.5 opencv-contrib-python==5.1.0.95
    node <repo>/villanya-integration/vision-install.mjs

VILLANYA_PYTHON auf die lokale python.exe setzen, falls die Codex-Laufzeit fehlt. Installer prüft eindeutige Anker und Syntax, sichert beide Editordateien unter backups/vision-* und verweigert Wiederholung. Erst nach Abschluss anderer Jobs neu starten. Zum Zurücksetzen die beiden Originaldateien an den jeweiligen Ort zurückkopieren. Keine Testmedien oder Modelle im Git.

Unter Objektmasken in der Videoszene (0,5 bis 15 s, 30 fps) stehen folgende Optionen bereit.

* Größte Person ersetzt eine vorhandene Kontur. MediaPipe Selfie liefert den Vordergrund, 32 Konturpunkte alle drei Frames, mindestens fünf aufeinanderfolgende Treffer. Zusammenhängende Menschen können verschmelzen. Keine Identitätsverfolgung. Kontur vor Verwendung prüfen.
* Freie Kamera exportiert JSON mit K, Rotation Welt zu Kamera, Kamerazentrum und triangulierten Punkten. Lucas-Kanade, Essentialmatrix und PnP mit RANSAC. Nur relative Skala, angenommene Brennweite, keine metrische Vermessung. Parallaxe nötig. Keine automatische Einbettung in 3D-Text. Generierte Clips können plausible fiktive Geometrie liefern.
* Maskiertes Objekt entfernen verwendet die vorhandenen Keyframes. Telea-Inpainting arbeitet bildweise vor Text und Effekten. Keine zeitliche Konsistenzgarantie. Unter 25 % Fläche, keine Trackingausfälle. Export trägt einen sichtbaren Hinweis. FFV1-Zwischendateien benötigen freien Speicher, vor allem bei hoher Auflösung.

## Lokale Testläufe

Im Studio mit vorhandenem separatem Testordner ausführen. Der Test legt eine Quellkopie und ggf. Renderdateien an.

    node <repo>/villanya-integration/vision-check.mjs realtor.mp4 <testordner> 16:9 2 person
    node <repo>/villanya-integration/vision-check.mjs room.mp4 <testordner> 16:9 2 camera
    node <repo>/villanya-integration/vision-check.mjs room.mp4 <testordner> 16:9 0.5 remove switch

[Pexels 7647567](https://www.pexels.com/video/a-realtor-showing-an-apartment-to-a-couple-7647567/) lieferte 21 gefundene Konturen in 21 Stichproben, Projektvalidierung erfolgreich. [Pexels 3769951](https://www.pexels.com/video/modern-living-room-3769951/) lieferte 13 Posen und 204 Punkte. Beim separaten Halbsekundenexport wurde ein Lichtschalter mit zwei manuell vorgegebenen Konturen entfernt. Originalhash unverändert. Sichtprüfung des ersten Exportbildes. Keine Referenzdaten für Pose oder Maskengenauigkeit. Zusätzlich abgewiesener personenfreier Studio-Treppenclip nach zeitlicher Filterung. Bestehende Video-Tests 22 bestanden, einer übersprungen.
