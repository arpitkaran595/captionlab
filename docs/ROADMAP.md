# CaptionLab Roadmap

> **MANDATORY WORKFLOW RULE FOR ALL SESSIONS**:
> 1. At the start of every task, read `docs/ROADMAP.md`, `docs/BACKLOG.md`, and `docs/ARCHITECTURE.md`.
> 2. Never start a feature that is not in the current phase of the roadmap.
> 3. If a new idea or feature is requested, add it to `docs/BACKLOG.md` first and specify which phase it fits into.
> 4. At the end of every task, update `docs/CHANGELOG.md`, commit with a clear message, and specify exactly which tests to perform from `docs/TEST_CHECKLIST.md`.

---

## Phases

### Phase 1: Transcription & Export (Completed)
- Windows one-click environment bootstrap (`start.bat` + `setup.py`) for Node, Python, ffmpeg, CUDA, and Whisper.
- Video audio extraction and transcription with `faster-whisper` (`large-v3-turbo` with auto VRAM fallback).
- Word-level timestamps (`word_timestamps=True`).
- Single source of truth JSON output (`[{word, start, end}]`).
- Subtitle exports: SRT (segment-level), SRT (word-level), TXT, JSON.
- Error handling for missing audio, unsupported codecs, and GPU OOM.

### Phase 1.5: Grouping, Portrait Frame, Gap Recovery, Min Caption Time (Completed)
- Live caption grouping controls: max words per caption (1-8), sentence boundary breaks (`.`, `?`, `!`, Hindi danda `।`), and pause thresholds (0.3s, 0.5s, 0.8s, off).
- Live preview matching group settings; "SRT - Phrases" uses grouped cues.
- Strict inside-video caption placement: computes rendered rectangle using `object-fit: contain` so captions never render on black pillarboxes/letterboxes.
- Portrait metadata detection: ffprobe checks rotation tags (e.g. 90° phone-recorded videos) and SAR to compute effective display dimensions.
- Gap recovery pass for Hindi & multilingual speech pauses > 2.0s.
- Sanitizer pass: 0 replacement characters (`U+FFFD` / ``) guaranteed in word outputs.
- Anti-hallucination transcription baseline: Config 3+4 with relaxed VAD + `condition_on_previous_text=False` preserving default thresholds.

### Phase 1.9: Project Foundation (Completed / Current)
- Git repository initialization and `.gitignore` safety guards.
- Project documentation system in `docs/`: `ROADMAP.md`, `BACKLOG.md`, `CHANGELOG.md`, `TEST_CHECKLIST.md`, and `ARCHITECTURE.md`.
- Automated golden regression test suite (`npm run test:golden` / `tests/golden/run_golden_test.py`) with baseline verification for Hindi accuracy, zero `U+FFFD`, word timing gaps, and portrait dimensions.
- Close-out of transcription config benchmarks.

### Phase 2: Transcript Correction & Caption Architecture (Completed)
- **Inline Word Editor & Low-Confidence Review**: Click any word to edit without altering timing; split, merge, delete, add words; undo/redo (`Ctrl+Z` / `Ctrl+Y`); low-confidence review mode.
- **Personal Glossary & Latin Loanword Normalization**: Persistent glossary with rolling backups; smart English loanword normalization to Latin script; glossary token injection into Whisper initial prompt.
- **Devanagari <-> Roman (Hinglish) Script Toggle**: Rule-based offline transliteration engine with intelligent schwa deletion; per-word dual script storage.
- **Manual Caption Editing Layer**: Dedicated caption partition layer with keyboard shortcuts (`Enter` to split, `Backspace` to merge, `Alt+Arrow` to shift words), full word timing immutability, and 200-step fuzz test validation.

### Phase 3: Caption Styles, Fonts, Animations & Transparent Exports (Completed)
- **Caption Styling Controls**: Real-time font size scaling (% of height), text alignment, position + vertical offset, text and highlight colors, outline stroke, background box, and uppercase.
- **Font Parsing & Offline Fonts**: Bundled offline fonts, registry system fonts query, TTF/OTF/WOOF2 upload with binary `cmap` parser verifying Devanagari coverage.
- **Remotion Animations & Presets**: Built-in presets, custom presets CRUD with 20-backup cap; animations (none, fade, pop, slide-up, karaoke word highlight, typewriter).
- **Trustworthy Video Exports**: Broadcast-grade ProRes 4444 MOV with 10/12-bit alpha (`yuva444p12le`), WebM VP9 with alpha, and burned-in MP4; exact source frame rate matching and NTSC fractional conforming (`24000/1001`, `30000/1001`, `60000/1001`); proportional font-relative word spacing.

### Phase 4: Project Management, Professional Studio UI & Style Gallery (Active)

#### Phase 4a: Projects (Active / Current)
- **Project Data Model**: Isolated project directories under `data/projects/<id>/` containing `project.json`, local source video copy, `thumbnail.jpg` (frame at ~1s), `exports/`, and `backups/`.
- **Comprehensive Project Schema**: `schemaVersion`, video metadata, transcription metadata, words, captions with locked states, style settings, script modes, and export history.
- **Persistence Guarantees**: Atomic saves (temp file + rename), debounced autosave (~1s), visual "Saved" / "Saving..." indicator, rolling backups (last 5 revisions), schema versioning with automatic migrations.
- **Legacy Job Migration**: Non-destructive auto-import of existing jobs from `data/outputs/<jobId>/` without deleting or moving originals.
- **Projects Management**: Projects home page grid (thumbnails, metadata, duration, language), "New Project" upload modal, inline rename, duplicate (independent clone), and soft-delete to `data/projects/.trash`. URL routing supporting both `/?project=<id>` and legacy `/?job=<id>`.

#### Phase 4b: Studio UI Redesign (Planned)
- VEED-like professional layout:
  - Left tool rail (Media, Subtitles, Styles, Brand Kit, Export)
  - Subtitle list and word-by-word editor panel
  - Central video preview stage with interactive overlays
  - Bottom caption timeline with scrubber and duration blocks
- Own distinctive visual identity (sleek dark mode, custom design tokens, zero copied VEED assets).

#### Phase 4c: Text Animation Library & Style Gallery (Planned)
- Expanded kinetic text animations (bouncy pop, smooth scale zoom, slide-reveal, multi-word karaoke wave).
- Curated style gallery featuring viral video subtitle aesthetics, customized presets, and one-click aesthetic application.
