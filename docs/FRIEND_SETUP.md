# CaptionLab: Friend PC Setup & Quick-Start Guide

Welcome to **CaptionLab**! This guide gets you up and running on your Windows PC in 5 simple steps. Everything runs 100% locally and privately on your machine.

---

### Prerequisites & System Requirements
- **Operating System:** Windows 10 or Windows 11 (64-bit).
- **Python & Node.js:** Python 3.10+ and Node.js 18+ installed on your computer.
- **Disk Space:** ~10 GB free space (to store model weights and temporary video rendering files).
- **GPU (Optional):** NVIDIA GPU with CUDA driver is detected automatically. If you don't have an NVIDIA GPU or driver, CaptionLab automatically runs on your CPU (`int8`) without errors.
- **Internet Access:** Required **only on first run** to download Python packages, node modules, and Whisper model weights (~1.6 GB). After setup, it works completely offline.

---

### 5-Step Quick Setup

#### Step 1: Unzip CaptionLab
Extract `CaptionLab_release.zip` into any folder on your computer (e.g. `C:\CaptionLab` or `D:\Tools\CaptionLab`). Avoid extremely deep paths with special symbols.

#### Step 2: (First Run Only) Double-Click `start.bat`
Navigate to the extracted folder and double-click **`start.bat`**.
- CaptionLab will automatically verify Node.js, create an isolated Python virtual environment (`venv`), install dependencies, and download the `large-v3-turbo` model.
- If you have an NVIDIA GPU, it enables CUDA acceleration; if you have an Intel or AMD GPU, it gracefully defaults to high-efficiency CPU mode.
- *Tip: The first-time setup takes 2–5 minutes depending on your internet connection.*

#### Step 3: Open in Your Browser
Once setup finishes, your default web browser (Chrome, Edge, or Brave) will automatically launch to:
```
http://localhost:3000
```
If it doesn't open automatically, simply open your browser and navigate to `http://localhost:3000`.

#### Step 4: Transcribe Your Video
1. Drag and drop your video file (`.mp4`, `.mov`, `.mkv`, `.webm`) into the upload area.
2. Choose your language (**Hindi**, **English**, or **Auto**).
3. (Optional) Check or uncheck **"Use glossary words to guide transcription"** or **"English words in Latin script"**.
4. Click **"Generate Subtitles"**.
5. When complete, use the **Word Editor**, **Find & Replace**, or **Captions** tab to polish words or adjust timing.

#### Step 5: Export Your Subtitles & Rendered Overlays
1. Head to the **Export** tab.
2. Select your desired format:
   - **Burned-in Video (.mp4):** Complete video with permanent, animated subtitles rendered directly onto your video.
   - **ProRes 4444 (.mov):** Transparent alpha video overlay for Premiere Pro, Final Cut, and DaVinci Resolve.
   - **WebM VP9 (.webm):** Lightweight transparent overlay.
   - **SRT / VTT / JSON:** Standard subtitle text files.
3. Click **Export**.
4. All exported videos, overlays, and transcript files are saved directly on your disk at:
   ```
   <CaptionLab-Folder>\data\outputs\<job-id>\
   ```

---

### Video Frame Rates & Export Format Notes

- **Source Frame Rate Matching**: CaptionLab probes your source video and automatically exports overlays and burned-in videos matching the exact source frame rate (24, 25, 30, 60 fps).
- **NTSC Fractional Frame Rates (23.976, 29.97, 59.94 fps)**:
  - Remotion's underlying Chromium render engine produces integer frame rates (24, 30, 60 fps). Over a 60-second video, uncorrected rendering at integer 24 fps against a 23.976 fps source drifts by ~60 ms (1.44 frames).
  - CaptionLab automatically detects NTSC fractional rates and conforms the exported ProRes 4444 and WebM overlays to the exact rational timebase (`24000/1001`, `30000/1001`, `60000/1001`) via FFmpeg. The overlay duration matches your source video within 1 frame with zero cumulative drift.
- **Export Format Limitations**:
  - **ProRes 4444 (.mov)**: The gold standard for desktop video editing software (Adobe Premiere Pro, Apple Final Cut Pro, DaVinci Resolve). Includes full 10/12-bit per channel alpha transparency.
  - **WebM VP9 (.webm)**: Lightweight transparent overlay (~95% smaller than ProRes). Verified for web previews and Chromium browsers. *Limitation*: Many Windows desktop NLE versions lack native VP9 alpha decoders and may display WebM overlays with an opaque black background. Use ProRes 4444 for NLE timeline overlays.
  - **Variable Frame Rate (VFR) Phone Clips**: Phone videos with fluctuating frame rates are conformed to their probed average frame rate. For extreme VFR clips with dramatic framerate swings (e.g. 15–30 fps), convert the clip to Constant Frame Rate (CFR) first for frame-accurate editing.

---

### Troubleshooting
- **No NVIDIA GPU?** You don't need one! CaptionLab will display `turbo on CPU (int8)` and process audio using high-performance CPU int8 quantization.
- **Setup Interrupted?** Just run `start.bat` again; it resumes and will not redownload completed files.
- **Check Logs:** All startup messages and diagnostics are recorded in `start_log.txt` in the root folder.
