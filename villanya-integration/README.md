# Villanya Studio · Cinematic Integration

**Update 12 December 2026:** [Object masks and calibrated 3D plane tracking](SPATIAL-TRACKING.md) are integrated into the existing scene workflow. This package now requires the reviewed advanced Studio baseline for the three edited source files; it refuses an older or concurrently changed editor. See the linked document for exact capabilities, local render proof, installation and remaining limits. Earlier reports below describe their respective historical checkpoints.

This extends the **existing Villanya Studio**, not `villa-reel` with a second app. Read [PROJECT-ANALYSIS.md](PROJECT-ANALYSIS.md) first. The existing Studio is a local non-Git source tree; GitHub PR #1 is a different, smaller Remotion application. This integration package is bound to the verified Studio file hashes. It is not a standalone application and does not migrate the whole Studio into GitHub.

The supplementary course-technique review and SaaS boundaries are documented in [VSM-FUNCTION-MAPPING.md](VSM-FUNCTION-MAPPING.md). The current package targets thirteen source/test files, including the shared status-response correction. Server, shared navigation, HTML shell and creative catalogue have advanced independently and are deliberately excluded from replacement. Their current workspace and Higgsfield integration are preserved.

## Installation into existing Studio source

The existing Studio Node runtime and dependencies are reused; the running instance currently uses Node 22.24.0. Its installed FFmpeg provides local production rendering. No additional installation, API key, service, deployment or schema reset is required.

```powershell
node villanya-integration/install.mjs 'C:\Users\ozlem\Documents\Codex\2026-11-01\ich\outputs\Immobilienstudio' --check
node villanya-integration/install.mjs 'C:\Users\ozlem\Documents\Codex\2026-11-01\ich\outputs\Immobilienstudio' --apply
```

The installer verifies every old/new SHA-256 before writing; changed files fail closed. It backs up replaced source into `backups/cinematic-<timestamp>-<id>/`, stages replacements and restores completed writes on failure. Reapplying is idempotent. It never touches `.env`, private data, original media or dependencies. **It does not restart a running Studio.** Server changes require a controlled restart after saving open work and checking active jobs; this is separate from source integration. No automatic restart/deployment/merge.

Rollback, after checking the exact backup printed by the installer:

```powershell
node villanya-integration/rollback.mjs '<Studio path>' '<exact backup path>' --check
node villanya-integration/rollback.mjs '<Studio path>' '<exact backup path>' --apply
```

Rollback refuses source changed after installation. It restores replaced files and removes only newly installed integration files. Restart handling remains separate.

## One production workflow

Existing navigation → **Video schneiden · Cinematic Suite** → select stored object media → per-scene speed curve/camera/color settings → step **3 · Aussehen & Ton** → **Villanya Studio · AI Cinematic Suite** → analyze/prepare → existing save, MP4 preview/export, review and store workflow.

| Issue #4 feature | Implementation / limits |
|---|---|
| P1 Camera motion | Reuses existing local pan/tilt/push/pull and camera pace. Not reconstructed 3D; no depth parallax claim. Generative motion uses existing Walkthrough/Kling/Higgsfield flow. |
| P1 Speed ramps | Piecewise frame-defined source/output time mapping, bounded rates .25–4, monotonicity, 30-FPS duration and actual source-duration checks. Preset and manual JSON settings. Automode applies only when probed source length is sufficient. Ramped original audio is explicitly muted; separate soundtrack remains synchronized. |
| P1 Transitions / room order | Existing transitions reused; automatic sequence based on editable room/file labels. Short existing white transition is used for Flash Cut. Beat-based cuts use hard cuts to preserve timing. No automatic geometric connection or semantic match-cut detector. |
| P1 Color | Existing deterministic presets/sliders; local sampled FFmpeg luminance analysis proposes bounded correction. Thumbnail color preview is approximate; MP4 is authoritative. |
| P1 Music sync | Local mono 8 kHz energy-onset detection with 20 ms windows, 300-second bound and manual review. Photo scene boundaries snap to nearby onsets; video trims are retained. Not a guaranteed downbeat/tempo detector. Uses existing owned music catalogue. |
| P1 Virtual staging / day-night | Existing image workflows, original comparison, private variant store and AI provenance. Direct links within same navigation. Existing provider enablement, budget, transfer and per-job consent apply. No new live generation tested. |
| P2 Renovation / removal | Existing creative workflows reused with scene-production links. No new live generation tested. |
| P2 3D tracking / text behind objects | Implemented for a calibrated rectangular plane: four measured targets, 3D rotation/translation, reprojection gate, projected text with raster depth layers. Explicit contour masks have local translation tracking and editable rotoscoping keyframes; they occlude 2D/3D text in actual MP4s. Free-room reconstruction and automatic deformable semantic segmentation remain outside this implementation. See [procedure and limits](SPATIAL-TRACKING.md). |
| Local 2D object tracking | Real FFmpeg template matching after user selects a textured target; automatically tracked text in the actual MP4. Bounded 15-second/320-pixel analysis, source/time/crop binding, loss detection and explicit review. This does not satisfy 3D camera solving or object masking. |
| Scene sound effects | Existing owned audio catalogue reused; separate effect per scene with gain and offset. Audio is hash-bound, mixed once and does not loop. Existing background soundtrack remains separate. |
| Recording readiness | Read-only FPS/HDR/crop/source-length hints and actual render-frame count. Uses video-track duration rather than a longer audio/container duration. No automatic certified quality or cloud capacity claim. |
| P2 Script / multilingual voice | New `video-script` text tool through existing provider/approval flow. Also free deterministic scene text draft in DE/EN/TR. Existing image-to-video installed-voice/narration/subtitle engine linked; no new automatic voice claim or additional paid call. Voice availability depends on installed languages. |
| P2 Automatic room recognition | Filename/room-label ordering only, fully editable. No vision classification claim. |
| P3 Calculator / branding / cost | Margin-based price calculator with integer cents and configurable tax. Existing saved projects, 31 theme/brand presets and provider job budget reservations reused. Reservations are not verified provider invoices. |

## Safety and architecture

- Scene settings extend existing `validateVideoProject`; absent ramp data preserves legacy behavior.
- Existing optimistic revisions, source hashes, object ownership, render lock, CSRF and publication checks remain.
- Analysis endpoints accept owned media IDs, never arbitrary filesystem paths or remote URLs. Object identity/revision and hashes are verified; existing shared processing lock bounds concurrent work. Decode, duration, output and timeout limits apply.
- No API keys in client or source package. Existing Higgsfield/Kling and creative providers remain server-side; their production availability is not inferred from mocked tests.
- Original files are read-only. Outputs remain new job files and object variants, retaining AI ancestry and publication review gates.
- Existing Remotion runtime remains evaluation-only because the Studio's license/production gate is unresolved. No license configuration is changed. FFmpeg provides the actual tested production path.

## Verification

See [TEST-REPORT.md](TEST-REPORT.md). The latest installed-source run passed 39/39 tests without skips, including actual tracking/mask renders and decoded output pixels. Modified modules are syntax checked. Current UI acceptance remains blocked by browser automation; earlier UI checks do not prove the new controls. Full source-repository migration, unrestricted tracking/semantic masks and live-provider/device acceptance remain open; this package does not complete all of Issue #4.
