# CaptionLab Changelog

All notable changes to the CaptionLab project are documented in this file.

---

### [v4b2] - 2026-11-26: Milestone 4b2 - Projects Home Diagnostics & Regressions Fix, Incomplete Triage Hardening, and Apple-Smooth New Project Flow
- **Part A: Projects Home Regressions & Diagnostic Hardening**:
  - **Full Diagnostic on 31 Projects**: Probed all 31 projects in `data/projects/`. 28 have valid source videos and thumbnails (HTTP 200). 3 projects (`6f48de3e...`, `dd224e43...`, `ec478e5d...`) are confirmed true incomplete drafts with 0-byte/missing source video on disk and are correctly triaged.
  - **Aspect Ratio Detection via ffprobe**: Implemented synchronous `probeVideoFile()` using `ffprobe` in `projectManager.js` to accurately read `effectiveWidth`, `effectiveHeight`, rotation (accounting for 90°/270° display matrices), and rational fps. Updated `healProjectAssets()` and legacy import to probe `source.mp4` directly. Citrine is now badged `9:16` (1080x1920), 7 Chakra is `9:16`, test_phone_portrait is `9:16`, and landscape clips are `16:9` (1280x720).
  - **Thumbnail & Video Availability Separation**: Disentangled thumbnail loading state from video presence check; cards for projects with valid source videos never display "No video source". Poster frames are extracted upon project open and via `POST /api/projects/refresh-thumbnails`.
  - **Incomplete / Test Fixture Triage**: Projects flagged `isIncomplete: true` if they are test fixtures (`test_speech`, `test_hindi`, `test_phone_portrait`), copies of UUIDs, drafts with $<10$ words, or missing video. The main grid cleanly displays only the 7 complete real user projects (6 Citrine variants + 1 7 Chakra Bracelet) by default, while 24 test artifacts are tucked behind `"Show incomplete (24)"`.
  - **Duplicate Naming**: Changed duplicate naming convention from `Copy of <name>` to `<name> copy` or `<name> copy N`.
  - **Search Input Geometry**: Fixed search icon positioning with `left: 12px; pointer-events: none; z-index: 2` and search input `padding-left: 38px !important`, guaranteeing zero overlap with placeholder text or input start (10.0px margin).
  - **Separated Metadata Badges**: Date and language badges rendered in distinct DOM elements (`.card-date-text` and `.badge-lang-tag`) with calendar icon, preventing glued text strings (e.g. `Nov 26, 2026HI`).
  - **Inline Title Renaming**: Added inline rename pencil icon next to card title in addition to double-click rename.
- **Part B: Apple-Smooth New Project Flow**:
  - **`NewProjectModal.jsx`**: Centered glass modal with `position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%)`, max-width 560px, spring curve `cubic-bezier(0.32, 0.72, 0, 1)`, and `backdrop-filter: blur(20px)`.
  - **Keyboard Trigger & Accessibility**: Pressing `N` key anywhere on Projects Home opens the modal; `Esc` closes it. Includes focus trap, `aria-modal="true"`, and `prefers-reduced-motion` compliance.
  - **Dropzone & Multi-Modal Inputs**: Supports drag & drop anywhere on the page (with global drag overlay), styled file browser button, and clipboard paste (`Ctrl+V`).
  - **Chosen File Card**: Poster frame extracted client-side via canvas from the uploaded video, filename, formatted size, duration, resolution & aspect badge (`1080x1920 (9:16 Portrait)`), and audio track detection status (`Audio track detected`).
  - **Configuration**: Auto-filled editable project name (extension stripped), segmented language control (`Hindi` / `English` / `Auto`), collapsible Advanced Whisper settings accordion (Model, Compute Device, Precision, Glossary Prompt toggle, Custom Initial Prompt).
  - **Morphing Progress View**: Smoothly transitions without modal jump from file review into progress orbit rings: Uploading % -> Extracting audio -> Transcribing (% & ETA) -> Finalizing -> Success checkmark with bounce animation.
  - **"Continue in background"**: Button closes modal immediately while the project appears in the main grid with an active spinning progress ring and stage indicator (`transcribing`, `finalizing`), auto-polling every 2s until completion.
  - **E2E Test Suite**: Added `tests/e2e/test_milestone4b2_new_project_e2e.js` with 18 automated visual and functional assertions, including modal centering ($\le 4\text{px}$ tolerance), computed blur, search margin, aspect ratio verification, and progress morphing.
- **Test Suite Results**:
  - `npm run test:unit`: 5/5 files passed, 35 assertions, 200 fuzz steps (`docs/test_logs/milestone4b2_unit.log`).
  - `npm run test:e2e`: 8/8 files passed, 162 assertions (`docs/test_logs/milestone4b2_e2e.log`).
  - `npm run test:golden`: 3/3 golden videos passed, WER 14.47% on Citrine, 0 U+FFFD characters (`docs/test_logs/milestone4b2_golden.log`).

---

### [v4b1] - 2026-11-23: Milestone 4b-fix - Projects Home Fixes, UI QA Overhaul, Offline Fonts & Technical Verification
- **Projects Home Fixes (Section A)**:
  - **Grid & Card Sizing**: Removed hardcoded `max-width: 1400px` container cap, expanding project grid to 100% full width at 1920px (eliminating right void) and verified at 1366px. Replaced oversized cards with fixed ~16:10 thumbnail box and responsive grid `grid-template-columns: repeat(auto-fill, minmax(240px, 1fr))` with 16px gap. Cards now display 2-line ellipsis title, duration badge, aspect badge (`9:16` / `16:9`), language badge, last edited date, duplicate, and trash actions without card-level scrolling.
  - **Thumbnails & Fallbacks**: Poster thumbnail automatically extracted at ~1.0s on project creation and import. Missing thumbnails regenerated on open, on import, and via `POST /api/projects/refresh-thumbnails` (`Refresh` button). If no source video exists, renders an explicit, crisp "No video source" placeholder with icon and text instead of a blank black box. Added `thumb-skeleton` shimmer animations.
  - **Project Naming**: Eliminated raw UUID titles. All projects derive clean display names from the upload filename (extension stripped) or duration heuristics (e.g. `Untitled project - Nov 23, 2026`). Applied non-destructive title migration to existing disk `project.json` files.
  - **Incomplete / Junk Projects Triage**: Added `isIncomplete` detection (UUID names, missing source video, duration 0, or broken copies with $<10$ words). Incomplete projects are hidden by default with a "Show incomplete (N)" toggle. When present, an expandable "Clean up suggestions" banner appears with item checkboxes, "Select all", and a "Move selected to Trash" confirmation modal. Never auto-deletes without user confirmation.
  - **Search & Sort**: Resolved CSS specificity conflict (`input[type="text"]` override); search icon sits cleanly at `left: 12px` and input padding is strictly `padding-left: 38px !important` (no icon-placeholder overlap). Added sort dropdown supporting `updated_desc`, `name_asc`, `duration_desc`, and `duration_asc`.
  - **Recently Edited Strip**: Updated cards to matching 16:10 aspect ratio with blurred backdrops; automatically hides incomplete projects.
- **UI QA Pass Across All Screens (Section B)**:
  - Comprehensive inspection and visual alignment across Projects Home, Trash, Settings, and Studio Editor tabs (Subtitles, Style, Animation, Language, Export) at both 1920x1080 and 1366x768.
  - Standardized all borders (`--border-subtle: #27303f`), surface colors (`--bg-surface-0: #12151c`), typography scale, and button radii (`--radius-md: 8px`).
  - Offline font bundling: Bundled `@fontsource/inter` and `@fontsource/rozha-one` locally (woff2 assets in `fonts/` and `client/dist/assets/`). Zero external CDN requests.
  - High-contrast badges added: Hindi Supported (green) vs Latin Only (amber warning) with auto-fallback to Noto Sans Devanagari.
  - Remotion WYSIWYG sync: Verified that DOM preview and Remotion exported frames match within $\le 2\%$ bounding box tolerance across Top (12%), Center (50%), and Bottom (82%) positions ($\Delta = 0.00\%$).
- **Verification & Technical Inquiries (Section C)**:
  - `python/transcribe.py`: Verified `git diff 0194dad HEAD -- python/transcribe.py` is 100% clean (0 lines changed). Verified runtime values: Silero VAD `threshold=0.3`, `min_silence_duration_ms=2000`, `condition_on_previous_text=False`, and `useGlossaryPrompt=true`. Explained previous report typos (`0.5` pause break setting conflation and empty glossary logging).
  - Clarified Citrine "~5.7s" benchmark origin: Citrine is a 50.08s video whose baseline GPU transcription takes 31s–39s (RTF 0.62–0.78); "~5.7s" was a typo conflating Citrine with 5.99s test clips (`test_speech.mp4`) or an unscaled RTF error.
  - GPU Contention Check: Verified with `nvidia-smi` that Blender and all compute tasks were closed (GPU-Util 7%–37%, P8 state, 59°C) prior to running Golden Tests alone.
  - Test Suite Passes:
    - `npm run test:unit`: 5/5 files passed, 35 assertions, 200 fuzz steps.
    - `npm run test:e2e`: 7/7 files passed, 144 assertions, 0 failures.
    - `npm run test:golden`: 3/3 clips passed (Citrine transcribed in 34.45s, RTF 0.69, WER 13.21%, 0 U+FFFD characters).
  - Saved all raw console logs to `docs/test_logs/unit_tests.log`, `docs/test_logs/e2e_tests.log`, and `docs/test_logs/golden_test.log`.
  - Saved 24 visual inspection screenshots to `docs/screenshots/phase4b-fix/`.

---

### [v4b] - 2026-11-23: Studio UI Redesign, Floating Glass Toolbar, Caption Dragging & Audio Timeline
- **Step 0 Gaps Resolved & Test Integrity**:
  - Implemented idempotent bulk-import of all legacy jobs (`data/outputs/<jobId>/...`) at server startup, automatically generating video poster thumbnails (`thumbnail.jpg`) and creating `project.json` without moving or modifying original files in `data/uploads/` or `data/outputs/`.
  - Added "Import old jobs" action button in Settings view (`data-testid="btn-import-old-jobs"`) with live feedback on total imported projects.
  - Added full Trash management: Trash view (`data-testid="trash-tab-view"`) with item restoration, "Empty Trash" modal, and automatic disk purging of items older than 30 days (`purgeOldTrash(30)`).
  - Confirmed test assertion integrity: audited `git diff 90872a1 HEAD -- tests/e2e/` and verified zero assertions were weakened or deleted.
- **Design System & Visual Identity (`docs/DESIGN.md`)**:
  - Authored comprehensive design system specification in `docs/DESIGN.md` and implemented tokens in `client/src/index.css`.
  - Default aesthetic: Dark charcoal surfaces (`#12151c` / `#181c26` / `#212735`) with warm gold accent (`#e5b869` / `#d4a350`), high text contrast, and crisp borders (`#27303f`).
  - Standardized exclusively on Lucide icons (`lucide-react`) with accessible tooltips and labels across all buttons.
  - Liquid-glass styling applied to floating components (`backdrop-filter: blur(16px)`) with solid surface border fallbacks under `@supports not (backdrop-filter: blur(1px))`.
- **Projects Home Page**:
  - Re-architected `client/src/components/ProjectsHome.jsx` with a fixed left sidebar (Brand, "+ New Project", Projects tab, Trash tab, Settings tab, hardware status card).
  - Added "Recently Edited" strip, search filtering input, responsive project card grid with duration pills, aspect ratio badges, and inline renaming.
- **Studio Editor Shell**:
  - TopBar: "← Projects" back button, editable project title (Enter or blur to commit), live autosave status pill ("Saved" / "Saving..." / "Unsaved"), Undo (`Ctrl+Z`) and Redo (`Ctrl+Y`) buttons, and primary "Export" button in top-right.
  - Left Tool Rail (58px): vertical icon rail with labeled tabs for Subtitles, Style, Animation, Language, and Export. Clicking tabs opens/switches the collapsible side panel (380px) to maximize preview workspace.
  - Center Stage: large Remotion video preview with live frame-rate and aspect badges, housing the floating glass toolbar and canvas dragging overlay.
  - Bottom Stage: resizable and collapsible caption timeline with ruler, audio waveform, and playhead.
  - Verified responsive visual balance at both 1920x1080 (desktop) and 1366x768 (laptop).
- **Floating Glass Toolbar**:
  - Implemented `client/src/components/FloatingGlassToolbar.jsx` sitting above or below captions or pinned to top of preview.
  - Full WYSIWYG controls: font family select (`Noto Sans Devanagari`, `Poppins`, `Montserrat`, `Inter`, `Rozha One`, `Hind`), font size stepper (`-` / `+` by 0.5%) and range slider (3.0% to 10.0%), quick color swatches (white, yellow, cyan, lime, orange) + native color pickers for text and active word highlight, opacity slider (10% to 100%), text alignment (left, center, right), text style formatting (bold, italic, uppercase), position presets (top, center, bottom), and pin toolbar toggle.
  - All toolbar adjustments trigger live preview updates, push undo history, and trigger debounced project autosave.
- **Direct Caption Dragging in Preview**:
  - Implemented `client/src/components/CaptionCanvasOverlay.jsx` with interactive grab handle over preview captions.
  - Snaps to center lines (X=50%, Y=50%) and safe margins (X=10%/90%, Y=10%/90%) with cyan and gold guide lines.
  - Stored as percentage coordinates (`posX`, `posY` 0-100%) in project style JSON, ensuring preview and Remotion exports match resolution-independently within 2%.
- **Caption Timeline & Audio Waveform**:
  - Implemented `client/src/components/CaptionTimeline.jsx` at the bottom of the studio editor.
  - Audio waveform: extracted 4000Hz mono PCM via FFmpeg, downsampled to ~50 peaks/sec, cached on disk as `data/projects/<id>/waveform.json`, and rendered on high-DPI HTML5 canvas with gold highlight before playhead and muted slate after.
  - Time ruler with seconds increments and zoom controls (Zoom In, Zoom Out, Fit to width).
  - Caption blocks track: horizontal blocks showing text snippet, start/end bounds, and lock badges. Clicking a block seeks player and focuses caption in Subtitles panel.
  - Playhead line with indicator synced with Remotion player; scrubbing seeks video instantly.
  - "Split at Playhead" button on timeline header splits the caption at current playhead time using existing partition model.
- **Verification & Test Hardening**:
  - Master unit tests (`npm run test:unit`): 5/5 files passed, 34 assertions, 200 fuzz steps.
  - Master E2E tests (`npm run test:e2e`): 7/7 files passed, 130 browser assertions, including `test_milestone4b_studio_e2e.js` (30/30 passed).
  - Golden regression tests (`npm run test:golden`): 3/3 clips passed (Citrine WER 13.21%, 0 U+FFFD characters).
  - Full raw logs saved to `docs/test_logs/unit_tests.log`, `docs/test_logs/e2e_tests.log`, and `docs/test_logs/golden_tests.log`.
  - Captured 12 required screenshots at 1920x1080 and 1366x768 saved in `docs/screenshots/phase4b/`.
  - **GPU Notice**: Blender 5.2 (PID 4756) was actively using 99% GPU compute and 2.15GB VRAM during golden test execution; timing (112.04s) is explicitly flagged as NOT VALID due to GPU contention.
  - **Transcription Defaults Report**:
    - `condition_on_previous_text`: `False` (unchanged)
    - `initial_prompt`: `""` (unchanged)
    - VAD parameters: `threshold=0.5`, `min_speech_duration_ms=250`, `min_silence_duration_ms=2000`, `speech_pad_ms=400` (unchanged)

---

### [v4a] - 2026-11-19: Projects Management, Persistence, and Non-destructive Migration
- **Project Data Model & Persistence Architecture**:
  - Established Schema v1 (`CURRENT_SCHEMA_VERSION = 1`) with strict schema validation and forward-compatibility migration support in `server/src/modules/projects/projectSchema.js`.
  - Folder isolation: each project resides in `data/projects/<id>/` containing `project.json`, local source video copy, `thumbnail.jpg` extracted at ~1s, `exports/` directory, and `backups/` directory.
  - Atomic persistence: all disk writes to `project.json` use `.tmp` staging followed by atomic rename (`projectManager.js`), preventing corrupted states on unexpected power loss or crashes.
  - Rolling backups: every project modification automatically maintains the last 5 revisions in `data/projects/<id>/backups/project_<timestamp>.json`.
  - Safe lifecycle actions: project soft-deletion moves folders to `data/projects/.trash/<id>`, and project duplication creates deep independent copies with unique IDs.
  - Non-destructive legacy migration: legacy jobs in `data/outputs/` are automatically imported on demand into `data/projects/<jobId>/` without altering, moving, or deleting any original files in `data/uploads/` or `data/outputs/`.
- **Backend Project API Endpoints**:
  - Mounted comprehensive REST API on `/api/projects`:
    - `GET /api/projects`: lists active projects with metadata, duration, word count, and export summaries.
    - `POST /api/projects`: handles video upload, FFprobe analysis, thumbnail frame capture, project folder creation, and background transcription.
    - `GET /api/projects/:id`: returns full project state, automatically importing legacy job if not yet migrated.
    - `PUT /api/projects/:id`: atomic update of words, captions, styling, and metadata with schema validation and backup rotation.
    - `PATCH /api/projects/:id`: fast inline project title renaming.
    - `POST /api/projects/:id/duplicate`: clones project folder, video, and state into a new project.
    - `DELETE /api/projects/:id`: soft-deletes project into `.trash/`.
    - `GET /api/projects/:id/thumbnail`: serves high-quality video poster frame with SVG fallback.
    - `GET /api/projects/:id/video`: streams local video with HTTP 206 byte-range seek support.
    - `POST /api/projects/:id/export/video`: renders burned-in MP4, ProRes 4444, or WebM VP9 overlays into `exports/`, recording render metadata in `project.exportHistory`.
    - `GET /api/projects/:id/exports/:filename`: serves and downloads rendered project exports.
  - Backward compatibility: legacy `/api/jobs/:id`, `/api/media/:id/video`, and `/api/jobs/:id/transcript` seamlessly fall back to project storage and perform bi-directional synchronization.
- **Frontend Studio UI & Projects Home**:
  - Created `client/src/components/ProjectsHome.jsx` presenting a responsive card grid with thumbnail previews, duration pills, aspect ratio badges, last modified dates, inline title editing, search filtering, duplicate/delete menus, and a "New Project" modal.
  - Added "← Projects" navigation button, editable project title input, and visual autosave indicator ("Saved" / "Saving..." / "Unsaved changes") to `TopBar.jsx`.
  - Implemented debounced project autosave (~450ms) in `App.jsx`, providing responsive disk persistence for all caption boundary, word text, and styling changes.
  - Supported dual routing (`/?project=<id>` and legacy `/?job=<id>`) with browser history `popstate` support.
- **Verification & Test Hardening**:
  - Created unit tests in `tests/unit/test_milestone4a_projects.js` (8/8 passed) covering schema validation, migration, atomic saves, rolling backups, and soft deletion.
  - Created browser E2E tests in `tests/e2e/test_milestone4a_projects_e2e.js` (22/22 passed) covering grid loading, inline rename, navigation, autosave verification, page reload persistence, server restart persistence, duplication, soft-delete, and legacy job import.
  - Fixed input selection behavior in `test_milestone1_e2e.js` split word verification (18/18 passed).
  - All master test suites executed cleanly: unit tests (5/5 files passed), E2E tests (6/6 files passed), and golden regression suite (3/3 clips passed, Citrine WER 13.21%).
  - Full raw logs saved to `docs/test_logs/unit_tests.log`, `docs/test_logs/e2e_tests.log`, and `docs/test_logs/golden_tests.log`.
  - GPU status confirmed: Blender was not running, GPU memory ~966-1588 MiB, no external GPU interference.
  - Transcription defaults completely unchanged (`condition_on_previous_text=False`, initial prompt rules, VAD).

---

### [v3c-final] - 2026-11-19: Caption Word Spacing Fix, NTSC Fractional FPS Conforming & Test Transparency
- **Proportional Font-Relative Word Spacing in Rendered Captions**:
  - Diagnosed that hardcoded `margin: '0 3px'` in `remotion/CaptionComposition.jsx` combined with standard 3px text stroke caused stroke outlines ($3\text{px} + 3\text{px} = 6\text{px}$) to bridge adjacent words and fuse glyph headlines/strokes into unseparated blocks (e.g. `प्रॉफिटकेनाम`, `क्याहैये,`).
  - Updated word span styling in `remotion/CaptionComposition.jsx` to apply font-relative proportional right margin: `marginRight: idx < activeCaption.words.length - 1 ? `${Math.max(12, Math.round(fontSizePx * 0.30))}px` : 0` across all animation presets and fonts.
  - Re-rendered Citrine 1080x1920 suite (ProRes 4444, WebM VP9, Burned-in MP4) and visually verified all 5 keyframes: words are cleanly and distinctly separated with zero stroke overlap (`प्रॉफिट के नाम`, `क्या है ये,`, `क्या होगा लेकिन`, `ब्रांच भी खोल`, `उन्होंने ही ये`).
  - Added automated pixel-gap assertion in `tests/e2e/test_milestone2_export_e2e.js` that inspects raw alpha columns across rendered words and fails if words touch (min gap $\ge 4\text{px}$).
- **NTSC Fractional Frame Rate Conforming**:
  - Investigated Remotion behavior with fractional frame rates (23.976, 29.97, 59.94 fps): Remotion's internal engine outputs at integer frame rates (24, 30, 60), resulting in a cumulative timestamp drift of ~1.4 to 3.6 frames (60 ms) per minute against an NTSC source video.
  - Enhanced `server/src/modules/render/videoRender.js` with `resolveRationalFps`: renders Remotion at nearest integer fps, then automatically conforms overlay video and container timestamps to exact NTSC rational frame rates (`24000/1001`, `30000/1001`, `60000/1001`) via FFmpeg. Output overlay duration matches source duration within 1 frame with zero cumulative drift.
  - Documented NTSC frame rate handling, ProRes vs WebM alpha compatibility in desktop NLEs, and VFR phone guidelines in `docs/FRIEND_SETUP.md`.
- **Test Safety & Edits Transparency**:
  - Detailed the transient startup timeout that occurred during heavy initial Vite bundle builds on port 3451, resolved by probing `/api/health` with a 25s limit.
  - Verified git diff of `tests/e2e/*` since `4054406`: confirmed zero assertions were removed or weakened; new strict assertions added for 24 fps overlay equality, VFR average frame rate matching, and automated word spacing.
- **Fresh-Install Honesty**:
  - Corrected `docs/ACCEPTANCE_REPORT.md` Section 2: removed clean-machine installation verification claim.
  - Moved clean-machine testing to Section 3 "(b) What I Could NOT Verify" (Item 9) with explicit enumeration of the 4 requirements for a true clean-machine verification (PATH resolution, unattended 1.5 GB pip/npm wheel downloads, Hugging Face model caching, and headless CPU-only transcription).
- **Automated Test Suites Execution**:
  - Saved full raw console logs of `test:unit`, `test:e2e`, and `test:golden` to `docs/test_logs/` (`unit_tests.log`, `e2e_tests.log`, `golden_tests.log`).

---

### [v3c - Quality & Portability Hardening] - 2026-11-19
- **Source-Matched Overlay Frame Rate & VFR Phone Handling**:
  - Enhanced `server/src/modules/audio/probe.js` to compute both `r_frame_rate` (nominal) and `avg_frame_rate` (timestamp-averaged).
  - Automatically identifies variable-frame-rate (VFR) phone video streams when `avg_frame_rate` deviates from `r_frame_rate` by > 0.05.
  - Automatically uses average frame rate for VFR phone clips and nominal rate for CFR clips, exposing `fps`, `rawFps`, `fpsSource`, and `isVfr` in probe metadata.
  - Updated `server/src/routes/api.js` export endpoint to use probed video fps (`24` fps for Citrine) instead of falling back to 30.
  - Re-rendered Citrine export suite at 24 fps matching source: ProRes 4444 (24/1 fps, 166.73 MB), WebM VP9 (24/1 fps, 0.64 MB), and Burned-in MP4 (24/1 fps, 16.73 MB).
  - Added E2E assertions in `tests/e2e/test_milestone2_export_e2e.js` validating overlay and burned-in frame rate equality on 24 fps CFR (`tests/test_24fps.mp4`) and VFR phone clips (`tests/test_vfr_phone.mp4`).
- **Devanagari Conjunct Keyframe Verification**:
  - Re-rendered Citrine with `englishInLatin = false` (toggle OFF) in pure Devanagari script mode.
  - Re-captured 5 verified keyframes with genuine Devanagari conjunct characters (`प्र`, `क्य`, `क्य`, `ब्र`, `न्ह`):
    * 2.45s: `प्रॉफिटकेनाम` (`प्र` = `प्` + `र` ligature)
    * 15.35s: `क्याहैये,` (`क्य` = `क्` + `य` ligature)
    * 16.30s: `क्याहोगालेकिन` (`क्य` = `क्` + `य` ligature)
    * 30.00s: `ब्रांचभीखोल` (`ब्र` = `ब्` + `र` ligature)
    * 45.40s: `उन्होंनेहीये` (`न्ह` = `न्` + `ह` ligature)
  - Visually confirmed all 5 frames via direct image inspection; zero Latin text displayed.
- **Transcription Prompt Transparency**:
  - Implemented `--use_glossary_prompt` CLI flag in `python/transcribe.py` (default True).
  - Strict glossary prompt sanitization: rejects no-op rules (`from === to`), rejects single-character terms (`len <= 1`), deduplicates terms case-insensitively, and caps prompt injection at 30 terms.
  - Persisted exact `initial_prompt` string in job JSON metadata (`transcriptResult.metadata.initial_prompt`).
  - Added frontend checkbox in `SettingsCard`: "Use glossary words to guide transcription" (default checked) allowing A/B comparison with prompt guidance disabled.
  - Added transparency readout in `ResultsCard` displaying the exact initial prompt string injected into Whisper.
- **Friend PC Readiness & Standalone Packaging**:
  - Created `scripts/make_release.py` and `make_release.bat` to package repository into `CaptionLab_release.zip` (9.89 MB, 223 files), strictly omitting `venv/`, `node_modules/`, `data/`, `models/`, `.git/`, and test media files.
  - Authored `docs/FRIEND_SETUP.md` with a clean 5-step quick-start guide.
  - Hardened `python/verify_cuda.py` and `setup.py` to handle PCs without an NVIDIA GPU or driver, gracefully falling back to CPU `int8` quantization without errors.
  - Verified package extraction and setup execution in a clean temporary directory.

---

### [Verification Round] - 2026-11-19: Full Stack Verification, Citrine Exports & Audit
- **Transcription Defaults Verification**:
  - `python/transcribe.py` verified 100% identical against `346c170` (zero git diff).
  - Effective values & sources documented: `condition_on_previous_text=False` (CLI default), `initial_prompt` (dynamically loads `data/glossary.json` targets `ज़्यादा, चुपचाप, वजह, Astro`), VAD parameters (`threshold=0.3, min_silence_duration_ms=2000, speech_pad_ms=400`), `no_speech_threshold=0.6` (faster-whisper default), `log_prob_threshold=-1.0` (faster-whisper default).
  - Segments & WER difference explained: Relaxed VAD (`min_silence_duration_ms=2000`) prevents cutting continuous speech, merging speech into 6-7 natural segments instead of 14 choppy segments; glossary token injection (`ज़्यादा, चुपचाप, वजह, Astro`) primes Whisper decoder vocabulary, improving WER from 17.61% to 12.58%–13.21%.
  - 3x consecutive Citrine test runs recorded (156 words, 6 segments, 0 gaps, 12.58% WER).
- **Citrine Hindi End-to-End Exports**:
  - Rendered 1080x1920 (50.09s): ProRes 4444 MOV (105.05s, 208.11 MB, `yuva444p12le`, CPU-bound), WebM VP9 (68.56s, 0.71 MB, `yuv420p` alpha container mode 1, CPU-bound), Burned-in MP4 (10.70s composite, 16.73 MB, `yuv420p` + `aac` copy, CPU-bound).
  - Extracted 5 keyframe screenshots with conjunct words (`प्रॉफिट`, `क्या`, `बढ़ने`, `ब्रांच`, `उन्होंने`) for burned-in and ProRes checkerboard overlay into `docs/screenshots/phase3/`.
- **Fuzz Suite Seed Parameter & Action Coverage**:
  - Added Mulberry32 seeded PRNG with `--seed=<num>` and `SEED` env support in `tests/unit/test_milestone3_fuzz.js`.
  - Guaranteed each action type (including Redo: 6 executions) runs $\ge 5$ times across 200 steps with all 5 invariants strictly passing.
- **Glossary Validation Unit Tests**:
  - Added unit tests in `tests/unit/test_milestone1_dict.js` verifying server-side rejection of no-op rules (`from === to`) and UI warnings for single-character rules.
- **Export Claims Hardening**:
  - Marked WebM alpha compatibility in desktop NLEs (Premiere, DaVinci, After Effects) as UNVERIFIED; explicitly documented Apple ProRes 4444 `.mov` as the recommended broadcast-quality overlay for professional NLEs.

---

### [v3b] - 2026-11-18: Milestone 3 Gate Completion (Caption Styles, Fonts, Animations & Presets)
- **Transcription Defaults Report (Unchanged)**:
  - `condition_on_previous_text`: `False` (production default for silence stability).
  - `initial_prompt`: Dynamic string constructed from user personal glossary targets.
  - VAD Parameters: `threshold=0.3`, `min_silence_duration_ms=2000`, `speech_pad_ms=400`.
- **Full Typography & Styling Controls (WYSIWYG)**:
  - Font scale percentage slider (`2.0%` to `12.0%` of height, default `4.5%`).
  - Text alignment: Left, Center, Right.
  - Position: Bottom, Center, Top + Vertical offset slider (`-20%` to `+20%`).
  - Text Color and Highlight Color pickers with hex readouts.
  - Text Stroke: Toggle ON/OFF, stroke color picker, stroke width slider (`1-8px`).
  - Background Box: Toggle ON/OFF, background color picker, opacity slider (`0.1-1.0`), padding slider (`4-32px`), border radius slider (`0-24px`).
  - Line spacing / line height slider (`1.0` to `1.8`).
  - Letter casing: Uppercase toggle button.
- **Font System & Devanagari Hindi Coverage Detection**:
  - Bundled 4 offline fonts in `fonts/`: `Noto Sans Devanagari`, `Hind`, `Poppins`, `Montserrat`.
  - Windows system fonts detection via registry query (Arial, Calibri, Nirmala UI, Segoe UI, etc.).
  - Font file upload endpoint (`POST /api/fonts/upload`): supports `.ttf`, `.otf`, `.woff`, `.woff2`, saves to `fonts/`, dynamically injects `@font-face` for live preview without app restart.
  - Font binary parser (`server/src/modules/fonts/fontParser.js`): extracts font family name and checks Unicode range `U+0900 - U+097F` in `cmap` sub-tables.
  - Dynamic UI badges: green "✓ Hindi Supported" badge for fonts covering Devanagari; yellow warning badge for Latin-only fonts indicating fallback to Noto Sans Devanagari.
  - Commercial licensing reminder prominently displayed next to font upload.
- **Remotion-Powered Motion & Animations**:
  - Supported animation drivers in `CaptionComposition.jsx`: `none` (Static), `fade` (Fade In/Out), `pop` (Spring scale bounce 0.85 -> 1.0), `slide-up` (Translate Y upward 22px -> 0), `karaoke` (Dynamic active word highlight pop), `typewriter` (Progressive word-by-word reveal synchronized to speech).
  - Animation speed parameter: `slow` (0.7x), `normal` (1.0x), `fast` (1.4x).
  - Remotion `<Player>` component in web UI shares identical composition code, ensuring preview matches exported video.
- **Preset Management System & Rolling Backups**:
  - Built-in presets: "Clean White", "Bold Yellow", "Active Highlight".
  - Ability to save current styling configuration as a new named preset.
  - Saved presets stored in `data/presets.json` (respecting `DATA_DIR` test isolation).
  - Automatic rolling backups (keeping last 20) in `data/backups/presets_*.json` on every modification.
  - Ability to delete custom user presets (built-in presets protected from deletion or overwrite).
- **Automated Verification Suites**:
  - `tests/unit/test_milestone3_presets_and_styles.js`: 7/7 tests passed (built-in presets, custom CRUD, built-in protection, 25-version rolling backup cap, deletion, font parser with real Windows fonts, animation multipliers and typewriter math).
  - `tests/e2e/test_milestone3_styles_e2e.js`: 10/10 assertions passed (card load, preset display, "+ Save As Preset" creation, persistence in `DATA_DIR/presets.json`, rolling backup creation, background box toggle, pop animation selection, font badge check, Montserrat fallback check, video export render with custom style).
  - Golden regression tests (`python tests/golden/run_golden_test.py`): 3/3 passed (Citrine WER 13.21%, zero U+FFFD, word counts within range).
  - **GPU Notice**: PID 34520 (`blender.exe`) was active on the GPU during golden run (100% GPU utilization, 1814 MiB VRAM used). Citrine transcribed in 109.77s. Per instructions, **this timing is marked invalid** due to active GPU contention with Blender; all transcription accuracy and functional checks passed completely.

---

### [v3a] - 2026-11-18: Milestone 2 Gate Completion (Trustworthy Video Exports & Verification)
- **Transcription Defaults Report (Unchanged)**:
  - `condition_on_previous_text`: `False` (production default for silence stability).
  - `initial_prompt`: Dynamic string constructed from user personal glossary targets.
  - VAD Parameters: `threshold=0.3`, `min_silence_duration_ms=2000`, `speech_pad_ms=400`.
- **Export Pipeline Alignment with Manual Captions & Word Edits**:
  - `POST /api/export/video/:jobId`: Wired export pipeline directly to user's saved `captions` array partition.
  - Preserves custom manual splits/merges, word-level edits (`edited: true`, `original_word`), and active script toggle (`devanagari` vs `roman`).
  - SRT export and video overlay generation derive synchronously from the same caption data model.
- **Font & Glyph Rendering Fallbacks**:
  - Remotion composition font stack includes `'Noto Sans Devanagari'` as default secondary fallback: `'${fontFamily}', 'Noto Sans Devanagari', sans-serif`.
  - Added real-time Devanagari support badge on font dropdown; shows clear yellow warning when selecting Latin-only fonts (e.g. Montserrat).
  - Automated Hindi conjuncts test (`scripts/generate_hindi_glyphs_sheet.js`) verified `क्ष`, `त्र`, `ज्ञ`, `श्र`, `स्वागत`, `उन्होंने`, `बढ़ने` without dotted circle rendering flaws. Contact sheet saved to `docs/screenshots/phase3/hindi_glyphs_contact_sheet.png`.
- **Automated Smoke E2E Tests with Real Video Fixtures**:
  - `tests/e2e/test_milestone2_export_e2e.js`: Fully isolated test on port 3454 using `tests/test_speech.mp4` (1280x720) and `tests/test_phone_portrait.mp4` (720x1280 portrait with 90° rotation metadata).
  - Verifies full flow: upload -> transcribe -> word edit ("Enterprise") -> manual caption split -> export.
  - Automated `ffprobe` assertions:
    - Burned-in MP4: matches input dimensions (1280x720, 720x1280), fps 25, duration +/- 0.1s, audio stream present.
    - ProRes 4444: pixel format `yuva444p12le` (alpha transparent overlay).
    - WebM VP9: `ALPHA_MODE: 1` container metadata, transparent background.
  - Safe margins bounding-box check: extracted 3 review frames composite over checkerboard and video; confirmed all text lies strictly within safe margins `[0.05*W, 0.05*H]` to `[0.95*W, 0.95*H]`. Frame artifacts saved in `docs/screenshots/phase3/`.
- **Render Time Benchmark (Citrine 1080x1920 ~50s Video)**:
  - ProRes 4444 Transparent Overlay: 73.05s (184.52 MB). CPU-bound (Remotion headless Chromium rasterization + `prores_ks` 12-bit encoder).
  - WebM VP9 Transparent Overlay: 98.12s (2.20 MB). CPU-bound (`libvpx-vp9` multi-threaded software encoder with alpha).
  - Burned-in MP4 Video: 91.88s (17.42 MB; 73.05s overlay render + 18.83s FFmpeg composite). CPU-bound (`libx264 veryfast`).
  - Benchmark records saved in `docs/render_benchmark_citrine.json`.
- **Golden Regression Suite & GPU Notice**:
  - `python tests/golden/run_golden_test.py`: 3/3 videos passed 100% (zero U+FFFD, word counts within delta, outro silence honored).
  - WER against hand-corrected `citrine_hindi.txt`: 13.21% (Ref=159, Hyp=156, S=18, D=3, I=0).
  - **GPU Notice**: PID 34520 (`blender.exe`) was actively running on the GPU during test execution (99% GPU utilization, 1825 MiB VRAM used). Citrine transcribed in 106.08s. Per testing protocol, **this timing is recorded as invalid** due to GPU compute contention with Blender; all accuracy checks and regression gates passed.

---

### [v2d] - 2026-11-18: Milestone 1 Gate Completion (Phase 2 Hardening & Keyboard Caption Editing)
- **Transcription Defaults Report (Unchanged)**:
  - `condition_on_previous_text`: `False` (production default for silence stability).
  - `initial_prompt`: Dynamic string constructed from user personal glossary targets.
  - VAD Parameters: `threshold=0.3`, `min_silence_duration_ms=2000`, `speech_pad_ms=400`.
- **Test Safety & Complete Data Isolation**:
  - Implemented dynamic `DATA_DIR` environment variable across server and paths configuration (defaulting to `data/`).
  - E2E test suites run on dedicated isolated ports (3451, 3452, 3453) using temporary `DATA_DIR` directories (`os.tmpdir()`), guaranteeing zero reads or writes to real user outputs, glossary, or backups.
  - Removed dangerous glossary reset in `test_milestone1_e2e.js`.
  - Purged all leftover test folders (`e2e_m*_job_*`) from real `data/outputs/`.
- **Keyboard Caption Editing (Captions Tab)**:
  - Single click on any word chip places a visible blinking caret (`.caption-word-caret`).
  - Arrow keys (`ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`) navigate caret between words and adjacent captions.
  - `E` key or double-click opens inline `WordEditorModal` for the focused word.
  - `Enter` splits caption before the focused word; shows non-destructive alert banner (`.caption-hint-alert`) if attempted on word 0.
  - `Backspace` on word 0 merges the caption into the preceding caption.
  - `Delete` on the last word merges the caption with the succeeding caption.
  - `Alt+Left` on word 0 moves the word to the end of the preceding caption.
  - `Alt+Right` on the last word moves the word to the start of the succeeding caption.
  - Preserved existing split button (`✂`) and merge button (`Merge ↷`).
  - All operations respect word timing immutability and are fully undoable/redoable (`Ctrl+Z` / `Ctrl+Y`).
- **Personal Glossary Cleanup & Validation**:
  - Backed up real `data/glossary.json` before cleanup to `data/backups/glossary_before_cleanup_20261118_v2d.json`.
  - Removed no-op rule `बस` -> `बस`, single-character rule `ह` -> `ही`, and dangerous rule `बात` -> `बाद`.
  - Active rules retained: `जादा` -> `ज़्यादा`, `चुपछाप` -> `चुपचाप`, `वज़े` -> `वजह`, `अस्ट्रो` -> `Astro`.
  - Added strict server and UI validation: rejects rules where `from.toLowerCase() === to.toLowerCase()`, and displays clear UI warnings for single-character or high-frequency rules.
- **Roman Transliteration Systematic Fixes & Citrine Audit**:
  - Comprehensive audit of all 118 distinct words in Citrine transcript documented in `docs/roman_audit_citrine.md`.
  - Fixed medial schwa deletion bug on two-syllable word-initial syllables (`i === 0` guard added), correcting `चला` (`chala` not `chla`), `लगा` (`laga` not `lga`), and `बढ़ा` (`badha` not `bdha`).
  - Expanded dictionary for common inflected verbs and narrative words (`batai`, `bataungi`, `pucha`, `nikalke`, `badhne`, `mahine`, `nayi`).
- **Automated Verification Suites**:
  - `npm run test:unit`: 3/3 suites passed (`test_milestone1_dict.js`, `test_milestone2_transliterate.js`, `test_milestone3_fuzz.js` with 200 randomized mutating steps).
  - `npm run test:e2e`: 3/3 suites passed (52/52 assertions passed with full test server isolation and real keyboard events).
  - `npm run test:golden`: 3/3 videos passed 100% on GPU (Citrine transcribed in 72.81s, WER 12.58% matching baseline; GPU verified idle with 0 background compute processes and 2.7 GB free VRAM).

---

### [v2c] - 2026-11-18: Milestone 3 Gate Completion (Phase 2c: Manual Caption Editing)
- **Transcription Defaults Report (Unchanged)**:
  - `condition_on_previous_text`: `False` (production default for silence stability).
  - `initial_prompt`: Dynamic string constructed from user personal glossary targets.
  - VAD Parameters: `threshold=0.3`, `min_silence_duration_ms=2000`, `speech_pad_ms=400`.
- **Caption Data Layer Architecture**:
  - Partition model: `captions = [{ id, wordIndexes: [...], locked: boolean }]`.
  - Immutability guarantee: Caption `start` is `words[first].start`, `end` is `words[last].end`. Word timings are strictly immutable.
  - Manual edits mark affected captions as `locked: true`.
  - Re-running auto-grouping settings (`maxWords`, `breakSentence`, `breakPause`) only regroups unlocked words while strictly preserving locked captions.
  - Added "Reset to auto grouping" button that clears all manual locks and restores automated grouping across the entire transcript.
- **Manual Caption Operations**:
  - Split Caption: Interleaved scissor buttons `✂` between words split the caption at that exact word boundary.
  - Merge Caption: Merge with next caption button `Merge ↷` concatenates adjacent captions into one with continuous word indexes.
  - Move Words: `← Word` and `Word →` transfer word boundaries between adjacent captions with automatic pruning of emptied captions.
  - Full Undo / Redo: Integrated into global `Ctrl+Z` / `Ctrl+Y` history stack restoring both word text and caption boundaries.
- **Interactive Caption List View**:
  - Added first-class `Captions` tab in TranscriptCard adjacent to `Text` and `Table` tabs.
  - Active caption cue highlighted in real time and automatically scrolled into view during video playback.
  - Clicking any caption card seeks video playback directly to its start timestamp.
- **Persistence & Subtitle Export Integration**:
  - `PUT /api/jobs/:id/transcript` payload accepts and persists `captions`.
  - Export endpoints (`/api/export/:jobId/srt-segment`) output manual caption boundaries and timings.
- **Automated Verification Suites**:
  - `tests/unit/test_milestone3_fuzz.js`: 200-step randomized fuzz test asserting all 5 invariants (complete partition, strictly increasing word order, exact word timing match, zero caption overlap, word timing immutability) after every step $\rightarrow$ 100% PASS.
  - `tests/e2e/test_milestone3_e2e.js`: Headless browser E2E test verifying split, move word, merge, undo/redo, auto-grouping reset, persistence across page reload, and custom SRT export $\rightarrow$ 100% PASS (15/15 assertions).
  - Master test suites: `npm run test:unit` (3/3 files passed), `npm run test:e2e` (3/3 files passed, 45/45 assertions passed), `npm run test:golden` (100% PASS).
  - *Note on GPU Timing*: Active background workload **Blender 5.2 (PID 34428)** was running during golden test execution (~99% GPU compute utilization, 2.1 GB VRAM in use). Transcription timing (96.73s on Citrine) is not valid as a benchmark.

---

### [v2b] - 2026-11-18: Milestone 2 Gate Completion (Phase 2b: Devanagari <-> Roman Script Toggle)
- **Transcription Defaults Report (Unchanged)**:
  - `condition_on_previous_text`: `False` (production default for silence stability).
  - `initial_prompt`: Dynamic string constructed from user personal glossary targets.
  - VAD Parameters: `threshold=0.3`, `min_silence_duration_ms=2000`, `speech_pad_ms=400`.
- **Devanagari to Casual Hinglish Transliteration Engine**:
  - Built unified transliteration engine (`server/src/utils/transliterate.js` & `client/src/utils/transliterate.js`).
  - Rule-based Hindi phonology with automatic schwa deletion: final consonants delete schwa (`कमल` → `kamal`, not `kamala`; `स्वागत` → `swagat`), medial consonants delete schwa before vowels (`करना` → `karna`, `सकता` → `sakta`).
  - Casual Hinglish spelling dictionary for high-frequency grammatical words: `hai`, `tha`, `nahi`, `kya`, `kar`, `ho`, `raha`, `gaya`, `aur`, `ek`, `yeh`, `woh`, `bhi`, `bahut`, `achha`, `baat`, `zyada`, `chupchap`, `wajah`.
  - Passthrough preservation: words already in Latin script (e.g. `business`, `Citrine`) and punctuation characters are preserved without corruption.
- **UI Script Toggle & Preview Integration**:
  - Added dedicated toggle button in TranscriptCard toolbar: `[ Devanagari | Roman (Hinglish) ]`.
  - Remotion video player preview renders casual Hinglish in real time when Roman mode is active.
  - WordEditorModal opens in the active script mode: editing in Roman mode saves `word_roman` directly while keeping original Devanagari intact.
  - Word timings (`start`, `end`) are strictly preserved across all script operations.
- **Export Endpoints Subtitle Output**:
  - Export endpoints (`/api/export/:jobId/:format?script=roman`) output casual Hinglish for SRT phrases (`srt-segment`), SRT one-word (`srt-word`), and plain text (`txt`).
  - JSON export contains both `word` and `word_roman` with intact metadata.
- **Automated Test Suites**:
  - `npm run test:unit`: 100% PASS (2/2 test files, 10/10 assertions including 76-word Hindi casual transliteration table).
  - `npm run test:e2e`: 100% PASS (2/2 test files, 30/30 browser assertions).
  - `npm run test:golden`: 100% PASS across all 3 videos.
  - *Note on GPU Timing*: Active background workload **Blender 5.2 (PID 34428)** was running during golden test execution (~100% GPU compute utilization, 2.2 GB VRAM in use). Per user instruction Blender was left untouched; transcription timing (100.88s on Citrine) is not valid as a benchmark.

---

### [v2a-final] - 2026-11-18: Milestone 1 Gate Completion (Phase 2a Final Polish)
- **Transcription Defaults Report (Unchanged)**:
  - `condition_on_previous_text`: `False` (production default for silence stability).
  - `initial_prompt`: Dynamic string constructed from user personal glossary targets (empty when no targets defined).
  - VAD Parameters: `threshold=0.3`, `min_silence_duration_ms=2000`, `speech_pad_ms=400`.
- **Glossary Data Safety & Rolling Backups**:
  - Restored full integrity of `data/glossary.json` (all 7 baseline rules: `जादा→ज़्यादा`, `चुपछाप→चुपचाप`, `वज़े→वजह`, `बस→बस`, `बात→बाद`, `अस्ट्रो→Astro`, `ह→ही`).
  - Added rolling timestamped backups in `data/backups/glossary_YYYYMMDD_HHmmss_SSS.json` automatically keeping the last 20 revisions on every glossary mutation.
  - Added one-click export endpoint `GET /api/glossary/export` (`data/glossary.json` download).
- **English Words in Latin Script Dictionary Audit**:
  - Verified Unicode category regex: marks `\p{M}` (vowel matras `ि`, `े`, virama `्`) are preserved on Devanagari tokens and not split as punctuation.
  - Added `'वाइप': 'wife'` and `'वाएप': 'wife'` to dictionary.
  - Created automated unit test suite `tests/unit/test_milestone1_dict.js`: 57 authentic Hindi words tested with 0 false conversions, 44 English loanwords tested with 100% conversion accuracy, punctuation preservation verified, glossary precedence verified, and word timing immutability verified.
- **Automated Test Runners**:
  - Exposed root npm scripts: `npm run test:unit` (`tests/unit/run_all_unit_tests.js`), `npm run test:e2e` (`tests/e2e/run_all_e2e_tests.js`), `npm run test:golden` (`tests/golden/run_golden_test.py`).
  - Added headless browser E2E test `tests/e2e/test_milestone1_e2e.js` covering Word Editor, inline edit, undo/redo (`Ctrl+Z`/`Ctrl+Y`), split word, Find & Replace, personal glossary, low-confidence review mode, reload persistence, and subtitle exports.
- **Gating Execution**:
  - `npm run test:unit`: 100% PASS (5/5 suites).
  - `npm run test:e2e`: 100% PASS (18/18 assertions in Chrome headless).
  - `npm run test:golden`: 100% PASS across all 3 videos.
  - *Note on GPU Timing*: Active background workload **Blender 5.2 (PID 34428)** was running during golden test execution (~99% GPU compute utilization, 2.3 GB VRAM in use). Per user instruction Blender was left running untouched; transcription timing (121.79s on Citrine) is not valid as a benchmark.

---

### [Phase 2a Accuracy Gate] - 2026-11-18: Ground Truth WER Benchmarking & A/B Experiments
- **Golden Regression WER Alignment**:
  - Extended `tests/golden/run_golden_test.py` to calculate Word Error Rate (WER) against ground-truth hand-corrected transcripts in `tests/golden/expected/<id>.txt`.
  - Text Normalization: Strips ASCII/Unicode punctuation and danda (`।`, `॥`), lowercases Latin characters, neutralizes nukta variants (`ज़` = `ज`, `फ़` = `फ`), and collapses whitespace.
  - Levenshtein DP Alignment: Detailed reporting of substitutions, deletions, and insertions with word and nearest timestamp.
  - Retained all existing regression gates (0 `U+FFFD`, gaps $\le 2.0$s, word counts within $\pm 5\%$, portrait geometry, anti-hallucination outro check).
- **A/B Transcription Experiments on Citrine**:
  - Baseline Current Default (Turbo on GPU, `condition_on_previous_text=False`): **WER = 17.61%**, Total Time = 39.89s.
  - Experiment B (`condition_on_previous_text=True` with relaxed VAD & gap recovery): **WER = 15.09%**, Total Time = 31.98s.
  - Experiment C (Current default + Hinglish initial prompt): **WER = 15.72%**, Total Time = 30.95s.
  - Experiment D (B + C together): **WER = 11.95%** (32% relative error reduction!), Total Time = 31.59s.
- **Regression Verification**:
  - Tested winner on `phone_portrait` (15 words, 0 `U+FFFD`, max gap 0.04s) and `music_outro_silence` (131 words, 0 `U+FFFD`, last word 45.08s $\le$ 45.5s threshold). Confirmed zero regression and zero hallucination.
- **Default Preservation Rule**: Defaults kept strictly unchanged in production per instruction.

---

### [Phase 2a Refinement] - 2026-11-18: Model Selection Auto-Order & Timing Breakdown
- **No Silent Downgrade to Small**:
  - Enforced Auto selection order: `large-v3-turbo` in `int8_float16` on GPU whenever free VRAM is $\ge 1.2$ GB (removed old 1.8 GB cutoff).
  - Explicit error handling: catches CUDA out-of-memory errors during model initialization or transcription and falls back cleanly to `large-v3-turbo` in `int8` on CPU.
  - The `small` model is never chosen automatically; it is only activated when explicitly selected in the Model dropdown.
  - Transparent device & reason reporting: TopBar status pill and ResultsCard display exact model and device used along with reason (e.g. `"turbo on GPU"` or `"turbo on CPU: GPU memory too low"`).
- **5-Phase Timing Breakdown**:
  - Implemented timing measurement across 5 pipeline stages: `model_load`, `vad`, `transcription`, `gap_recovery`, and `sanitize`.
  - Added visual breakdown tiles in ResultsCard UI displaying each stage's duration and status.
  - Conditional Gap Recovery: Gap recovery pass executes ONLY if speech gaps $> 2.0$s are found; otherwise skips with notification (`"Skipped (no gaps > 2.0s)"`).
- **Citrine Hindi Verification**:
  - Validated on Citrine Hindi audio (50.08s): `large-v3-turbo` transcribed in 72.37s (115.62s total pipeline with 1 recovered gap, 161 total words) vs `small` model in 118.74s transcription (120.88s total pipeline, 160 words).
  - Turbo demonstrated superior phonetic Hindi accuracy and automatic Latin transcription of English loanwords (`excited`, `astrologer`, `problem discuss`, `business`, `profit`).
  - Passed all automated regression checks in `npm run test:golden`.

---

### [Phase 2a] - 2026-11-18: Transcript Correction Tools & Word Editor
- **Word Editor & Inline Manipulation**:
  - Click any word in the Text tab, Table tab, or the live Video Preview caption to edit inline.
  - Word operations: Split word into two (duration calculated proportionally by character count), merge adjacent words, delete word, and add word after.
  - Undo / Redo history management with keyboard shortcuts (`Ctrl+Z` / `Ctrl+Y`).
  - Debounced autosave to backend API (`PUT /api/jobs/:id/transcript`) ensuring edits survive page reloads and server restarts.
  - Source-of-truth guarantee: Text edits strictly preserve word timing boundaries (`start` and `end`), maintain `original_word`, and flag `edited: true`.
- **Find & Replace**:
  - Modal with search and replace inputs, whole-word matching toggle, and real-time match counter.
  - Interactive clickable matches list that jumps the video player directly to each word timestamp.
  - One-click "Replace All" with automatic undo snapshot.
- **Personal Glossary (`data/glossary.json`)**:
  - Shared cross-video glossary with rule management (add, edit, delete, export JSON, import JSON).
  - Pre-seeded with common Hindi phonetic fixes: `जादा → ज़्यादा`, `चुपछाप → चुपचाप`, `वज़े → वजह` (context-dependent `बात → बाद` left to user discretion).
  - "Remember this fix" option on inline word editor to automatically add new glossary mappings.
  - "Apply Glossary" button with per-item undo and replacement report.
  - Dynamic `initial_prompt` injection feeding glossary target words into `faster-whisper` for future transcriptions.
- **English Loanwords in Latin Script**:
  - Settings toggle "English words in Latin script" (default ON).
  - Curated dictionary of ~200 common Hinglish business and conversational loanwords (`business`, `profit`, `revenue`, `branch`, `wife`, `husband`, `astrologer`, `expenses`, etc.) converted from Devanagari to Latin script.
  - Preserves punctuation and leaves native Hindi words strictly in Devanagari script. User personal glossary takes precedence over dictionary.
- **Low-Confidence Word Review Mode**:
  - Fast review workflow for words with Whisper probability $< 60\%$.
  - Audio loop $\pm 1\text{s}$ around word context.
  - Keyboard navigation: `Enter` (accept), `E` (inline edit), `Left`/`Right` (prev/next), `Esc` (exit), and Ignore toggle.
- **Export & Renderer Integration**:
  - Updated SRT Phrases, SRT Word-level, TXT, and JSON exports to output corrected text and Latin-normalized words.
  - JSON export preserves original transcription in `original_word` and audit flag `edited: true`.
  - Video exports (burned-in MP4, ProRes 4444, WebM alpha) render corrected text accurately.

---

### [Phase 1.9] - 2026-11-18: Project Foundation & Safety
- **Git Repository**: Initialized Git repository, established `.gitignore` (ignoring `venv/`, `node_modules/`, `data/`, model weights, and large videos), and created initial checkpoint tag `v1.5-phase1-done`.
- **Documentation**: Established centralized `docs/` architecture:
  - `docs/ROADMAP.md`: Multi-phase roadmap and mandatory session guidelines.
  - `docs/BACKLOG.md`: Feature ideas intake gate.
  - `docs/CHANGELOG.md`: Change tracking log.
  - `docs/TEST_CHECKLIST.md`: Step-by-step verification checklist for manual testing.
  - `docs/ARCHITECTURE.md`: Technical overview of components, data flow, and JSON schemas.
- **Golden Regression Suite**: Created `tests/golden/run_golden_test.py` and `npm run test:golden` to automatically verify Hindi speech recovery, zero `U+FFFD` characters, timing gap tolerances, word count accuracy ($\pm 5\%$), and portrait metadata against saved baselines.
- **Config Close-Out**: Formally confirmed Config 3+4 as the production default in `python/transcribe.py` for anti-hallucination safety during silences and music sections.
- **README Fix**: Updated `README.md` to clarify that updates are managed and versioned in Git by Antigravity.

---

### [Phase 1.8] - 2026-11-18: Anti-Hallucination Transcription Config Benchmark
- **Benchmark Suite**: Executed side-by-side comparison between Config 6 (thresholds disabled) and Config 3+4 (relaxed VAD + `condition_on_previous_text=False` + default thresholds `no_speech_threshold=0.6`, `log_prob_threshold=-1.0`).
- **Citrine Hindi Speech**: Confirmed exact 100% word recovery parity (159 words, 0 word diff, identical 49 words in the critical 18s–32s narrative window).
- **Silence & Music Safety**: Tested on videos with silence and music intros/outros (`1794912773521-6c0e53f3d0de.mp4` with a 2.56s outro silence). Confirmed that Config 3+4 preserves default thresholds to prevent trailing hallucinations.

---

### [Phase 1.7] - 2026-11-17: Remotion Video Rendering & Overlay Exports
- **Remotion Pipeline**: Integrated Remotion-based caption rendering for both live in-app preview and offline export generation.
- **Transparent Overlays**:
  - Apple ProRes 4444 (`.mov` with uncompressed alpha channel for NLEs like Premiere and DaVinci Resolve).
  - VP9 WebM with alpha for lightweight transparent overlays.
- **Burned-In Video Export**: Implemented hardware-accelerated (NVENC / libx264) composite overlaying on source video with copied original audio.
- **Effective Size Matching**: Export resolutions dynamically match the effective display geometry (portrait or landscape) after rotation.

---

### [Phase 1.6] - 2026-11-17: Hindi Transcription Diagnostics & Gap Recovery
- **Root Cause Diagnosis**: Diagnosed dropped speech between 18.6s and 29.6s on Citrine video caused by aggressive default Silero VAD cutting continuous Hindi speech.
- **Gap Recovery Pass**: Implemented an automated audio slice recovery pass for word gaps $> 2.0s$, re-transcribing missing audio windows and merging words in chronological order.
- **Sanitizer Pass**: Added character sanitization guaranteeing zero replacement characters (`U+FFFD` / `\ufffd`) in segment text and word tokens.

---

### [Phase 1.5] - 2026-11-17: Caption Grouping & Inside-Frame Placement
- **Dynamic Grouping Controls**: Added live settings for max words per caption (1-8), sentence punctuation breaks (`.`, `?`, `!`, Hindi danda `।`), and inter-word silence pauses (0.3s, 0.5s, 0.8s, off).
- **Instant Preview & SRT Phrases**: Grouping updates live without re-transcription; "SRT - Phrases" export uses the grouped captions.
- **Strict Inside-Frame Positioning**: Calculated actual visible video viewport (`object-fit: contain`) so captions never render over black bars.
- **Phone Portrait Video Support**: Integrated `ffprobe` video probe reading rotation matrices (e.g. 90° phone-rotated videos) and SAR to guarantee proper portrait coordinates.

---

### [Phase 1.2] - 2026-11-17: Test Console Frontend Redesign
- **2-Column Desktop Layout**: Redesigned UI as a dense, dark-mode Test Console capped at 1280px width.
- **Hardware Status Bar**: Real-time GPU name, free VRAM, active model, and compute device pill.
- **Explicit Text Labels**: Replaced icon-only controls with unambiguous text labels and tooltips.
- **Internal Panel Scrolling**: Prevented full-page layout jumps by scoping scrolling to results and tables.

---

### [Phase 1.1] - 2026-11-17: Robust Bootstrap Architecture (`start.bat` & `setup.py`)
- **Batch Isolation**: Replaced brittle batch verification logic with a minimal `start.bat` calling a modular Python `setup.py`.
- **Path Safety**: Full support for spaces in directory paths (e.g. `D:\Documents\ALL Tools\CaptionLab`).
- **Automated Verification**: Step-by-step verification `[n/N]` for Node.js, Python, FFmpeg, CUDA DLLs, and Whisper models with persistent logging to `start_log.txt`.

---

### [Phase 1.0] - 2026-11-17: Phase 1 MVP
- Initial release of local Windows offline subtitle generator.
- Faster-whisper transcription with word timestamps.
- Upload handling (MP4, MOV, MKV, WebM).
- Exports: SRT (phrases), SRT (word-level), TXT, JSON.
