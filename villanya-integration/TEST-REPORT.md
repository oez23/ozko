# Development and verification report

## Scope and source identity

Actual target: local, previously non-Git `Immobilienstudio` source documented in PROJECT-ANALYSIS.md. Existing shared navigation and Videoeditor are extended, with no independent app or second product UI. Git branch `feat/ai-cinematic-suite` is based on PR #1 commit `2c406f1`; PR #1 and default branch remain unmerged and unchanged. This package does not claim the complete Studio is already hosted in `oez23/ozko`.

## Implemented

- Local, frame-mapped variable speed with manual curve/preset and safe automode selection; source bounds checked at save and render.
- Local energy-onset music analysis, beat-aware photo boundaries, editable room-label ordering, existing camera/transition/grade tools reused.
- Sampled luminance correction proposals; original media and source hashes preserved.
- Existing image-generation, original comparison and private-variant workflows linked for staging, night, renovation and removal.
- New AI video-script tool inside existing creative provider flow; free DE/EN/TR deterministic draft and existing local narration tools remain separate and accurately labelled.
- Margin/tax-aware integer-cent price calculator; existing project/theme/brand and generation-budget state reused.
- One Villanya navigation and existing production workflow. Existing server capability detection prevents new backend actions before controlled restart. No duplicate app entry point, key or service installed.
- Hash-bound installer, backups, drift protection, idempotency, checked rollback and failure rollback for source updates.

## Executed checks

| Check | Observed result |
|---|---|
| Actual integrated Studio regression suites | **69 passed, 0 failed, 0 skipped**, 11.4 seconds on final source |
| Existing GitHub PR #1 Walkthrough tests | **27 passed, 0 failed**; tested unchanged source with existing FFmpeg |
| Package / installer / rollback tests | **2 passed**: exact source-byte hashes across platforms, fresh install, reapply, backup, rollback, wrong-project rejection, drift rejection, unrelated-file preservation |
| Syntax | `node --check` on changed executable modules; successful |
| Speed-ramp video | Real FFmpeg H.264/AAC renders in 16:9 and 9:16, 60 frames, 30 FPS, 2 seconds; 1280×720 and 720×1280 |
| Time mapping | Decoded output frames 5/25/50 compared with expected source frames 10/35/55; bounded pixel error after downscaling |
| Audio | Real output audio/video durations checked within 60 ms; ramped source audio is deliberately silent |
| Source protection | Hash unchanged after renders; insufficient source length rejected |
| Real property photo | Existing repository `fotos/optimiert/4.jpg`: camera motion and grade rendered both formats, 30 frames each; original hash unchanged |
| Analysis | Real synthetic pulse audio produces expected onsets; real decoded dark-image luminance yields bounded brightness correction |
| API safety | Foreign origin, foreign object, arbitrary/non-owned media ID, changed source bytes and shared render lock rejected; locks released after failure |
| Existing safeguards | Source/revision changes, AI ancestry, private store, no-replay per-job paid consent and publication guards remain covered |
| Browser | Existing Studio navigation and editor loaded; suite opens inside step 3; calculator yielded 321.43 EUR net / 382.50 EUR gross for 3h×75 EUR at 30% margin and 19% tax |
| Mobile | Existing layout checked at 390×844; suite buttons and inputs fit, viewport reset afterwards |
| Running old server | Actual port 4817 remained running; existing UI still loads, new backend buttons disabled pending restart |
| New backend | Data-free temporary instance of same source on 4917: new buttons enabled after restart; test instance stopped afterwards |
| Source installation | All 11 final package hashes match actual target. Consolidated full original rollback checked without executing it. No source, env, media or job reset. |
| Dependency advisory check | `npm audit --json` on actual Studio lockfile: **0 known vulnerabilities**, 171 dependency entries; no dependency changes. This is advisory coverage, not a complete security audit. |

Tests cover Camera Motion, Camera Transitions, Videoeditor, Video Workflow, Image Video, sequence/finishing/branding, Walkthrough, Higgsfield consent safeguards, Creative Studio, Publication Guard, Navigation and new Cinematic module.

## Limits / explicitly unverified

- **Issue #4 is not complete.** True 3D motion tracking, temporal segmentation/occlusion masks and automatic visual room recognition remain unimplemented. UI explains the gap. No fabricated tracking feature.
- New AI script live response, staging/night/renovation/removal quality and Kling/Higgsfield live output are **not tested**. Provider tests use bounded injected test transports only to verify gates, never as proof of real integration success. No paid calls or uploads to providers were made.
- Original Studio Remotion runtime is evaluation-only with unknown production/license eligibility. Its gate remains intact; no new production Remotion claim. The actual render evidence is FFmpeg.
- Speed curve is piecewise linear in frame time. It is not motion-aware optical-flow interpolation; slow motion may repeat frames. Original ramped audio must be muted; separate soundtrack is supported.
- Beat detector finds energy onsets, not guaranteed musical bars. Existing video segments are not shortened to beats automatically. Names determine room order, not spatial geometry.
- Color preview is an approximation of the FFmpeg grade; actual MP4 remains the review artifact.
- Browser tests use an empty isolated property for new actions. Existing real property was observed read-only. Complete real-object editing, HDR/VFR phone media, speaker-language coverage and 1080p maximum-scale batches require acceptance.
- No full application build is claimed: existing Studio is Node/browser modules with no global build/lint command. All changed JS modules were syntax checked; selected behavior, render and browser tests executed. GitHub PR #1 bundle was not rebuilt because its code was not changed.
- Initial data-free test copy lacked fixture/vendor paths; after reusing existing runtime/test fixtures the regression suite passed. One early real-photo test used WebP bytes under a JPEG fixture name; it was stopped, fixed to decode a proper JPEG fixture, and the final real-photo tests passed. A partial UI initialization bug found by browser testing was corrected before installation.
- Local disk filled during a redundant development dependency install. Only newly created dependencies and partial copies were removed; existing runtimes were reused. No user data cleanup. No new production dependencies were introduced.
- The existing Studio process has **not** been restarted or deployed. New backend capabilities become available only after a controlled restart with saved work and no active jobs. No merge, deployment, secret change or purchase performed.

## Reproduce

In the actual Studio directory (Windows, existing FFmpeg and dependencies):

```powershell
$env:VILLANYA_APPROVED_PHOTO='<repository>\fotos\optimiert\4.jpg'
node --test --test-concurrency=2 cinematic-suite.test.mjs camera-motion.test.mjs camera-transitions.test.mjs video-editor.test.mjs video-workflow.test.mjs image-video.test.mjs image-video-sequence.test.mjs image-video-branding.test.mjs image-video-finish.test.mjs walkthrough.test.mjs walkthrough-higgsfield.test.mjs creative-studio.test.mjs publication-guard.test.mjs navigation.test.mjs generation-guards.test.mjs
```

Installer test from this repository needs `VILLANYA_STUDIO_SOURCE` pointing to an unchanged original Studio snapshot or the consolidated original-source backup. It creates disposable temporary test directories, not production job/media records.
