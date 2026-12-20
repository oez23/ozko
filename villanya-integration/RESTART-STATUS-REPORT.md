# Controlled restart and status repair — 2026-12-11

The actual existing Studio at `C:\Users\ozlem\Documents\Codex\2026-11-01\ich\outputs\Immobilienstudio` was restarted with its existing Node 22 executable and `.env`, after checking all nine job endpoints and process identity/children. Final verified process: 45760, serving port 4817. All four cinematic capability flags are true. No paid provider request, deployment, merge or original-media change was performed.

## Defect and correction

Normal local-task status GETs awaited model capability probing indefinitely. Room staging and generative edit reproduced the timeout. The existing background query made safe restart checks possible. Normal GETs now wait at most two seconds for capability results, then return current jobs and `capabilitiesChecking: true`; unknown capabilities remain empty. The single shared probe continues and updates its snapshot. Validation at job submission remains unchanged. This restores status visibility without falsely declaring models ready.

Nine installed-source tests passed, zero failures/skips: queue/access/CSRF checks, cleanup boundaries, stalled and shared capability probes, actual tracking-text MP4 rendering, sound-effect offset/non-looping/duration and source preservation. Post-restart normal GET measurements: room staging 2794 ms including request overhead, generative edit 2061 ms, reconstruction 74 ms; all returned zero jobs. A JS timer does not guarantee a wall-clock SLA under event-loop saturation.

## Concurrent-source protection

The full installer correctly refused a concurrently changed `public/video-editor.js` containing independent branding/music work. No overwrite occurred. The installer now supports explicit `--only=local-tasks.mjs,local-tasks.test.mjs`, validates names against the hash-bound manifest and backs up only selected files. These two files were installed, preserving all unrelated changes. Backup: `backups/cinematic-2026-12-11T13-17-54-837Z-9896d0e3-e892-4f48-a2c1-9815c5321c01`.

The package's editor snapshot must not be force-installed over the advanced live source. Future integration must reconcile concurrent changes first; this report does not claim full current-source equivalence.

## UI acceptance and remaining Issue 4 scope

A separate Chrome window was opened, leaving the user's Higgsfield window untouched. Native Computer Use failed to capture that returned window even after fresh selection. The browser-control alternative also timed out. Therefore UI acceptance remains **unverified**, despite successful installed-source tests and actual renders. No clicks, upload or render completion through the UI are claimed.

True 3D perspective tracking, temporally consistent foreground masks/text occlusion and video object removal remain open. Existing measured 2D tracking is not a substitute. Provider-backed features remain subject to access, quality and explicit paid-call approval. Remotion production rendering retains its existing license gate; FFmpeg render evidence is real. Public SaaS tenant isolation, quotas, distributed queue and billing still require implementation before internet exposure.
