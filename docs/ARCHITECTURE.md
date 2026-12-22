# CaptionLab Architecture

CaptionLab is a 100% local, offline Windows web application for generating accurate word-level subtitles from video, optimized for NVIDIA GPUs (RTX 4060 Ti, T400, etc.) with automatic CPU fallback.

---

## 1. Directory Structure

```
CaptionLab/
├── client/                 # React (Vite) frontend - Dark "Test Console" UI
│   ├── src/
│   │   ├── components/     # UploadCard, SettingsCard, PreviewPanel, ResultsPanel, ExportPanel
│   │   └── App.jsx         # Main application controller & state
│   └── package.json
│
├── server/                 # Node.js Express API server (port 3001)
│   ├── src/
│   │   ├── index.js        # Express app entry point
│   │   ├── routes/         # API endpoints (/api/upload, /api/transcribe, /api/export, /api/render)
│   │   └── modules/
│   │       ├── audio/      # extract.js (FFmpeg WAV extraction), probe.js (FFprobe metadata & rotation)
│   │       ├── transcribe/ # runner.js (spawns Python transcription, streams SSE progress)
│   │       ├── export/     # srt.js (grouped phrases & word-level), txt.js, json.js
│   │       └── render/     # videoRender.js (Remotion alpha overlay & FFmpeg composite)
│   └── package.json
│
├── python/                 # Python transcription & hardware acceleration backend
│   ├── cuda_helper.py      # Injects pip NVIDIA CUDA DLLs into Windows DLL search paths
│   ├── vram_detect.py      # Detects free VRAM and selects optimal model & compute type
│   └── transcribe.py       # faster-whisper engine with gap recovery and character sanitizer
│
├── remotion/               # Remotion React caption compositions
│   ├── CaptionComposition.jsx  # Exact caption renderer used in both preview & video render
│   ├── Root.jsx            # Remotion entry point
│   └── index.js
│
├── docs/                   # Documentation and project governance
│   ├── ROADMAP.md          # Multi-phase roadmap & workflow rules
│   ├── BACKLOG.md          # Unscheduled feature intake
│   ├── CHANGELOG.md        # Change log for all releases and fixes
│   ├── TEST_CHECKLIST.md   # 5-step manual verification checklist
│   └── ARCHITECTURE.md     # System architecture overview (this file)
│
├── tests/                  # Test fixtures and regression suites
│   ├── golden/             # Golden regression suite (npm run test:golden)
│   └── verify_captionlab.js
│
├── data/                   # Local storage (excluded from git)
│   ├── uploads/            # Uploaded raw videos
│   ├── temp/               # Temporary audio extracts and render assets
│   └── outputs/<jobId>/    # Single-source-of-truth JSON transcripts and exports
│
├── setup.py                # Python-based multi-step environment bootstrap
├── start.bat               # Minimal Windows launcher (calls setup.py, opens browser)
└── package.json            # Root scripts (start, test:golden, server, client)
```

---

## 2. Word JSON: Single Source of Truth

All exports (SRT phrases, SRT word-level, TXT, JSON), live UI panels, and video renders derive from a single JSON transcript saved at `data/outputs/<jobId>/<jobId>.json`:

```json
{
  "version": "1.0",
  "metadata": {
    "source_audio": "D:\\...\\data\\temp\\<jobId>.wav",
    "duration": 50.08,
    "language": "hi",
    "detected_language": "hi",
    "language_probability": 1.0,
    "model": "large-v3-turbo",
    "device": "cuda",
    "compute_type": "int8_float16",
    "elapsed_seconds": 29.57,
    "total_words": 159,
    "total_segments": 14,
    "potential_gaps": [],
    "recovered_gaps_count": 0,
    "sanitized_ufffd_count": 1,
    "width": 1080,
    "height": 1920,
    "fps": 24,
    "rotation": 0,
    "video": {
      "rawWidth": 1080,
      "rawHeight": 1920,
      "rotation": 0,
      "sar": 1.0,
      "effectiveWidth": 1080,
      "effectiveHeight": 1920,
      "isPortrait": true,
      "aspectRatio": 0.563
    }
  },
  "words": [
    {
      "word": "बिजनेस",
      "start": 0.3,
      "end": 1.0,
      "probability": 0.89
    },
    {
      "word": "चल",
      "start": 1.0,
      "end": 1.22,
      "probability": 0.998
    }
  ],
  "segments": [
    {
      "id": 0,
      "start": 0.3,
      "end": 4.16,
      "text": "बिजनेस चल तो रहा था, बट प्रॉफिट के नाम पे कुछ खास नहीं हो रहा था",
      "words": [...]
    }
  ]
}
```

---

## 3. Core Modules & Data Flow

1. **Upload & Probe**:
   - The user drops a video (`.mp4`, `.mov`, `.mkv`, `.webm`) into the client.
   - Server runs `server/src/modules/audio/probe.js` via `ffprobe` to validate audio tracks, duration, and display matrix rotation (handles 90° phone-recorded videos) to calculate `effectiveWidth` and `effectiveHeight`.

2. **Audio Extraction & Hardware Selection**:
   - Audio is extracted to 16kHz mono 16-bit PCM WAV using `ffmpeg`.
   - `python/vram_detect.py` evaluates free GPU VRAM:
     - $> 3.5\text{ GB}$: `cuda` with `large-v3-turbo` on `float16` or `int8_float16`.
     - $2.0 - 3.5\text{ GB}$: `cuda` with `int8_float16` or `small` model fallback.
     - $< 2.0\text{ GB}$ / No CUDA: `cpu` with `int8`.

3. **Transcription Pipeline (`python/transcribe.py`)**:
   - Uses `faster-whisper` with **Config 3+4**:
     - `vad_filter=True` (`threshold=0.3`, `min_silence_duration_ms=2000`, `speech_pad_ms=400`).
     - `condition_on_previous_text=False` (prevents hallucination propagation and segment dropping).
     - Default `no_speech_threshold=0.6` and `log_prob_threshold=-1.0` (prevents hallucinations in music/silence).
   - **Gap Recovery Pass**: Detects word gaps $> 2.0\text{s}$ and re-transcribes missing slices.
   - **Sanitizer Pass**: Strips/cleans any `U+FFFD` (`\ufffd`) replacement characters.

4. **Dynamic Grouping & Placement**:
   - Grouping logic runs client-side (and on export): breaks phrases by word limit, sentence-ending punctuation (`.`, `?`, `!`, `।`), or silence gaps ($> 0.3\text{s}, 0.5\text{s}, 0.8\text{s}$).
   - Preview computes rendered video rectangle (`object-fit: contain`) so captions are positioned strictly inside the active video bounds.

5. **Remotion Render & Video Export**:
   - Shared React caption component (`remotion/CaptionComposition.jsx`).
   - Renders transparent alpha video (`ProRes 4444` MOV or VP9 WebM).
   - Composites onto source video via FFmpeg using hardware encoder (NVENC `h264_nvenc`) with fallback to `libx264`.
