# CaptionLab Manual Test Checklist

Run through these five core verification checks after making any code change or before cutting a release:

---

### Check 1: Hindi Video Transcription Accuracy
- **Test File**: `Citrine - B` (or any Hindi speech video with pauses).
- **Verification Steps**:
  1. Upload video and transcribe with Language: `Hindi` (or `Auto`).
  2. Verify that there are **zero** `` (replacement character `U+FFFD`) artifacts in the transcript.
  3. Verify the narrative between 18.6s and 30s is fully captured (story about the ring, wife, revenue growth, and opening a new branch).
  4. Ensure no dropped speech segments.

---

### Check 2: Portrait Video Inside-Frame Placement
- **Test File**: A vertical phone video (e.g. `1080x1920` portrait or a video with a 90° rotation tag).
- **Verification Steps**:
  1. Play the video in the preview panel.
  2. Confirm the caption box is positioned **strictly inside** the active video frame.
  3. Verify that captions never spill onto the side or top/bottom black pillarbox bars.
  4. Check that caption text wraps comfortably within ~85% of the video frame width.

---

### Check 3: Live Grouping Update
- **Verification Steps**:
  1. With a transcribed video loaded, adjust the **"Max words per caption"** selector (e.g., from 3 to 1, or 3 to 6).
  2. Toggle **"Break at sentence end"** or change the pause threshold.
  3. Confirm that the caption cues in the video preview and the "Text" tab update **instantly** without re-transcribing.

---

### Check 4: All Exports Download & Match Grouping
- **Verification Steps**:
  1. Click and download all 4 transcript export formats:
     - **SRT (Phrases)**: verify cues match the currently selected grouping settings.
     - **SRT (Word-level)**: verify one word per cue.
     - **TXT**: clean plain text transcript.
     - **JSON**: complete single-source-of-truth JSON format.
  2. Verify each file downloads cleanly and contains non-empty content.

---

### Check 5: Clean Cold Start (`start.bat`)
- **Verification Steps**:
  1. Run `start.bat` from terminal or double-click in Windows Explorer.
  2. Verify that all setup steps `[1/6]` through `[6/6]` pass cleanly.
  3. Confirm the browser automatically opens to `http://localhost:3000`.
  4. Verify the GPU / Hardware status pill in the top-right displays the GPU name, free VRAM, and model name.

---

### Check 6: Word Editor & Correction Tools (Phase 2a)
- **Verification Steps**:
  1. Click any word in the "Text" tab, "Table" tab, or live Video Preview caption to open the Word Editor modal.
  2. Test inline editing, split word (proportional duration split), merge with next, add word, and delete word.
  3. Test `Ctrl+Z` (Undo) and `Ctrl+Y` (Redo) to confirm history reversions.
  4. Reload the page (or restart server) and verify edits persist from disk.
  5. Open "Find & Replace" (`Ctrl+F`), search a word, verify match count and clicking matches seeks video; test "Replace All".
  6. Open "Review Uncertain" mode, test `Enter` (accept), `E` (edit), `Left`/`Right` (navigate), and check 1s audio loop.

---

### Check 7: Personal Glossary & English Latin Normalization (Phase 2a)
- **Verification Steps**:
  1. Open "Glossary" modal, verify pre-seeded rules (`जादा → ज़्यादा`, `चुपछाप → चुपचाप`, `वज़े → वजह`).
  2. Click "⚡ Apply Glossary to Transcript" and confirm replacement counter and accurate word updates.
  3. Check the "English words in Latin script" setting: verify words like "wife", "revenue", "business", "profit", "branch" display in Latin script while native Hindi words remain Devanagari.
  4. Export SRT and JSON: confirm corrected words appear in all files, with JSON retaining `original_word` and `edited: true`.
