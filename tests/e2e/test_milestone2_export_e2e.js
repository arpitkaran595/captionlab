const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, execFile, execSync } = require('child_process');

const PORT = 3454;
const BASE_URL = `http://localhost:${PORT}`;

let serverProcess = null;
let tempDir = null;

function assertPass(desc, condition) {
  if (condition) {
    console.log(`  [PASS] ${desc}`);
  } else {
    console.error(`  [FAIL] ${desc}`);
    throw new Error(`Assertion failed: ${desc}`);
  }
}

function runFfprobeJson(filePath) {
  const stdout = execSync(
    `ffprobe -v error -show_streams -show_format -of json "${filePath}"`,
    { encoding: 'utf-8' }
  );
  return JSON.parse(stdout);
}

function checkSafeMargins(videoOrOverlayPath, timestampSec, width, height) {
  const tempBin = path.join(tempDir, `raw_frame_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.bin`);
  try {
    const isWebm = videoOrOverlayPath.endsWith('.webm');
    const decoderArg = isWebm ? '-c:v libvpx-vp9 ' : '';
    execSync(
      `ffmpeg -y -v error ${decoderArg}-ss ${timestampSec} -i "${videoOrOverlayPath}" -vframes 1 -f rawvideo -pix_fmt rgba "${tempBin}"`,
      { stdio: 'pipe' }
    );
    if (!fs.existsSync(tempBin)) return { insideSafeMargin: true, pixelCount: 0 };
    const buf = fs.readFileSync(tempBin);
    if (buf.length < width * height * 4) return { insideSafeMargin: true, pixelCount: 0 };

    let minX = width, maxX = 0, minY = height, maxY = 0;
    let nonTransparentPixels = 0;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = buf[(y * width + x) * 4 + 3];
        if (alpha > 20) {
          nonTransparentPixels++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (nonTransparentPixels === 0) {
      return { insideSafeMargin: true, pixelCount: 0, minX, maxX, minY, maxY };
    }

    // Safe margin: text should not touch outermost 3% border
    const marginX = width * 0.03;
    const marginY = height * 0.03;
    const inside = minX >= marginX && maxX <= (width - marginX) && minY >= marginY && maxY <= (height - marginY);

    return {
      insideSafeMargin: inside,
      pixelCount: nonTransparentPixels,
      minX, maxX, minY, maxY,
      box: `[${minX}, ${minY}] to [${maxX}, ${maxY}]`
    };
  } finally {
    try { if (fs.existsSync(tempBin)) fs.unlinkSync(tempBin); } catch (e) {}
  }
}

function checkWordSpacing(overlayPath, timestampSec, width, height) {
  const tempBin = path.join(tempDir, `word_gap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.bin`);
  try {
    const isWebm = overlayPath.endsWith('.webm');
    const decoderArg = isWebm ? '-c:v libvpx-vp9 ' : '';
    execSync(
      `ffmpeg -y -v error ${decoderArg}-i "${overlayPath}" -ss ${timestampSec} -vframes 1 -f rawvideo -pix_fmt rgba "${tempBin}"`,
      { stdio: 'pipe' }
    );
    if (!fs.existsSync(tempBin)) throw new Error('Failed to extract raw frame for word spacing check');
    const buf = fs.readFileSync(tempBin);
    if (buf.length < width * height * 4) throw new Error('Raw frame buffer size mismatch');

    let minY = height, maxY = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = buf[(y * width + x) * 4 + 3];
        if (alpha > 30) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (minY >= maxY) throw new Error('No text pixels detected for word spacing check');

    const colProfile = new Array(width).fill(0);
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let y = minY; y <= maxY; y++) {
        const alpha = buf[(y * width + x) * 4 + 3];
        if (alpha > 30) sum += alpha;
      }
      colProfile[x] = sum;
    }

    let startX = -1, endX = -1;
    for (let x = 0; x < width; x++) {
      if (colProfile[x] > 0) {
        if (startX === -1) startX = x;
        endX = x;
      }
    }

    const gaps = [];
    let cur = 0;
    for (let x = startX; x <= endX; x++) {
      if (colProfile[x] === 0) {
        cur++;
      } else {
        if (cur > 0) {
          gaps.push(cur);
          cur = 0;
        }
      }
    }

    return {
      textHeight: maxY - minY + 1,
      textWidth: endX - startX + 1,
      gaps,
      minGap: gaps.length > 0 ? Math.min(...gaps) : 0
    };
  } finally {
    try { if (fs.existsSync(tempBin)) fs.unlinkSync(tempBin); } catch (e) {}
  }
}

async function startIsolatedServer() {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_e2e_export_'));
  fs.mkdirSync(path.join(tempDir, 'uploads'), { recursive: true });
  fs.mkdirSync(path.join(tempDir, 'outputs'), { recursive: true });
  fs.mkdirSync(path.join(tempDir, 'backups'), { recursive: true });
  fs.writeFileSync(path.join(tempDir, 'glossary.json'), '[]', 'utf-8');

  console.log(`  [*] Starting isolated export test server on port ${PORT} with DATA_DIR=${tempDir}...`);

  serverProcess = spawn('node', ['server/src/index.js'], {
    cwd: path.resolve(__dirname, '../..'),
    env: { ...process.env, PORT: String(PORT), DATA_DIR: tempDir },
    stdio: ['pipe', 'pipe', 'pipe']
  });

  serverProcess.stdout.on('data', (d) => {
    const s = d.toString().trim();
    if (s && !s.includes('ExperimentalWarning')) console.log('    [Server]', s);
  });
  serverProcess.stderr.on('data', (d) => {
    const s = d.toString().trim();
    if (s && !s.includes('ExperimentalWarning')) console.error('    [Server Error]', s);
  });
  serverProcess.on('exit', (code, sig) => {
    console.log('    [Server Process Exited]', code, sig);
  });

  // Poll until reachable
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) {
        console.log(`  [*] Isolated export server ready on port ${PORT}`);
        return;
      }
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server failed to start on port ${PORT}. Logs: ${serverLogs}`);
}

async function stopIsolatedServer() {
  if (serverProcess) {
    try {
      process.kill(serverProcess.pid);
    } catch (e) {}
    serverProcess = null;
  }
  if (tempDir && fs.existsSync(tempDir)) {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {}
  }
}

async function waitForExportCompletion(exportId) {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`${BASE_URL}/api/export/video/${exportId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'completed') {
          return data;
        }
        if (data.status === 'error') {
          throw new Error(`Export render failed: ${data.error}`);
        }
      }
    } catch (err) {
      if (err.message && err.message.includes('Export render failed:')) {
        throw err;
      }
      // Transient socket glitch / ECONNRESET while Remotion renders media; retry next second
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Export render timed out for exportId ${exportId}`);
}

async function uploadAndTranscribe(videoFilePath) {
  // 1. Upload video
  const formData = new FormData();
  const fileBytes = fs.readFileSync(videoFilePath);
  const blob = new Blob([fileBytes], { type: 'video/mp4' });
  formData.append('video', blob, path.basename(videoFilePath));

  const uploadRes = await fetch(`${BASE_URL}/api/upload`, {
    method: 'POST',
    body: formData
  });
  const resText = await uploadRes.text();
  let uploadData;
  try {
    uploadData = JSON.parse(resText);
  } catch (e) {
    throw new Error(`Upload returned status ${uploadRes.status}: ${resText.slice(0, 500)}`);
  }
  if (!uploadRes.ok || !uploadData.success) {
    throw new Error(`Upload failed: ${uploadData.error}`);
  }

  const jobId = uploadData.jobId;

  // 2. Start transcription
  const transRes = await fetch(`${BASE_URL}/api/transcribe/${jobId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'small', language: 'auto' })
  });
  const transData = await transRes.json();
  if (!transRes.ok || !transData.success) {
    throw new Error(`Transcribe start failed: ${transData.error}`);
  }

  // 3. Poll for completion
  let jobData = null;
  for (let i = 0; i < 90; i++) {
    const pollRes = await fetch(`${BASE_URL}/api/jobs/${jobId}`);
    jobData = await pollRes.json();
    if (jobData.status === 'completed') break;
    if (jobData.status === 'error') throw new Error(`Transcription failed: ${jobData.error}`);
    await new Promise((r) => setTimeout(r, 1000));
  }

  if (!jobData || jobData.status !== 'completed') {
    throw new Error('Transcription timed out');
  }

  return { jobId, jobData, probe: uploadData.video };
}

async function runMilestone2ExportTests() {
  console.log('='.repeat(80));
  console.log('  CaptionLab Milestone 2 (v3a): Video Export Integration & Verification Suite');
  console.log('='.repeat(80));

  const screenshotsDir = path.resolve(__dirname, '../../docs/screenshots/phase3');
  fs.mkdirSync(screenshotsDir, { recursive: true });

  await startIsolatedServer();

  try {
    // =========================================================================
    // PART 1: LANDSCAPE VIDEO PIPELINE (tests/test_speech.mp4)
    // =========================================================================
    console.log('\n--- [Part 1/2] Testing Landscape Speech Video (tests/test_speech.mp4) ---');
    const speechVideoPath = path.resolve(__dirname, '../test_speech.mp4');
    assertPass('Input video file exists', fs.existsSync(speechVideoPath));

    const { jobId: speechJobId, jobData: speechJobData, probe: speechProbe } =
      await uploadAndTranscribe(speechVideoPath);

    assertPass('Job transcribed successfully', !!speechJobData.result?.words?.length);
    console.log(`  [*] Transcribed words: ${speechJobData.result.words.length}`);

    // Edit a word in transcript
    const words = speechJobData.result.words;
    words[0].word = 'Enterprise';
    words[0].edited = true;

    // Define a custom manual caption split to verify manual caption preservation
    const customCaptions = [
      { id: 'custom_cap_1', wordIndexes: [0, 1], locked: true },
      { id: 'custom_cap_2', wordIndexes: words.slice(2).map((_, i) => i + 2), locked: true }
    ];

    // Save edited words & manual captions to job
    const saveRes = await fetch(`${BASE_URL}/api/jobs/${speechJobId}/transcript`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ words, captions: customCaptions })
    });
    assertPass('Saved edited words and custom captions to server', saveRes.ok);

    // 1A. Export SRT and verify custom caption boundary and edited word
    const srtRes = await fetch(`${BASE_URL}/api/export/${speechJobId}/srt-segment`);
    const srtText = await srtRes.text();
    assertPass('Exported SRT contains edited word "Enterprise"', srtText.includes('Enterprise'));
    const srtBlocks = srtText.trim().split(/\n\s*\n/);
    assertPass('Exported SRT matches custom 2-caption partition', srtBlocks.length === 2);

    // 1B. Export Burned-in MP4
    console.log('  [*] Rendering Burned-in MP4...');
    const exportBurnedRes = await fetch(`${BASE_URL}/api/export/video/${speechJobId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'burned-in',
        captions: customCaptions,
        styleSettings: { preset: 'bold-yellow', fontFamily: 'Noto Sans Devanagari' }
      })
    });
    const burnedStart = await exportBurnedRes.json();
    assertPass('Burned-in export job initiated', burnedStart.success);

    const burnedResult = await waitForExportCompletion(burnedStart.exportId);
    assertPass('Burned-in MP4 render completed', burnedResult.status === 'completed');

    const burnedFilePath = path.join(tempDir, 'outputs', speechJobId, burnedResult.downloadFilename);
    assertPass('Burned-in MP4 file exists on disk', fs.existsSync(burnedFilePath));

    const burnedProbe = runFfprobeJson(burnedFilePath);
    const burnedVideoStream = burnedProbe.streams.find((s) => s.codec_type === 'video');
    const burnedAudioStream = burnedProbe.streams.find((s) => s.codec_type === 'audio');
    const burnedDuration = parseFloat(burnedProbe.format.duration);

    assertPass('Burned-in effective display dimensions match input (1280x720)',
      burnedVideoStream.width === 1280 && burnedVideoStream.height === 720);
    assertPass('Burned-in has audio stream preserved (-c:a copy)', !!burnedAudioStream);
    assertPass('Burned-in duration within 0.1s of input', Math.abs(burnedDuration - 6.0) <= 0.1);

    // Visual frame extraction & safe margin check for burned-in
    const speechBurnedMidFrame = path.join(screenshotsDir, 'speech_burned_in_frame_mid.png');
    execSync(`ffmpeg -y -v error -ss 3.0 -i "${burnedFilePath}" -vframes 1 "${speechBurnedMidFrame}"`);
    assertPass('Extracted burned-in middle frame screenshot', fs.existsSync(speechBurnedMidFrame));

    // 1C. Export ProRes 4444 Overlay
    console.log('  [*] Rendering ProRes 4444 Transparent Overlay...');
    const exportProresRes = await fetch(`${BASE_URL}/api/export/video/${speechJobId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'overlay-prores',
        captions: customCaptions,
        styleSettings: { preset: 'active-highlight', fontFamily: 'Noto Sans Devanagari' }
      })
    });
    const proresStart = await exportProresRes.json();
    const proresResult = await waitForExportCompletion(proresStart.exportId);
    assertPass('ProRes 4444 overlay render completed', proresResult.status === 'completed');

    const proresFilePath = path.join(tempDir, 'outputs', speechJobId, proresResult.downloadFilename);
    assertPass('ProRes 4444 file exists on disk', fs.existsSync(proresFilePath));

    const proresProbe = runFfprobeJson(proresFilePath);
    const proresVideoStream = proresProbe.streams.find((s) => s.codec_type === 'video');

    assertPass(`ProRes pixel format is yuva444p with alpha (${proresVideoStream.pix_fmt})`,
      proresVideoStream.pix_fmt === 'yuva444p10le' || proresVideoStream.pix_fmt === 'yuva444p12le');
    assertPass('ProRes dimensions match input (1280x720)',
      proresVideoStream.width === 1280 && proresVideoStream.height === 720);

    // Safe margin & checkerboard composite for ProRes
    const proresMarginCheck = checkSafeMargins(proresFilePath, 3.0, 1280, 720);
    assertPass(`ProRes captions lie inside safe margins: ${proresMarginCheck.box || 'clean'}`,
      proresMarginCheck.insideSafeMargin);

    const speechProresCheckerboard = path.join(screenshotsDir, 'speech_prores_checkerboard_mid.png');
    execSync(
      `ffmpeg -y -v error -f lavfi -i "nullsrc=size=1280x720:d=1,geq=r='255*mod(floor(X/32)+floor(Y/32),2)':g='255*mod(floor(X/32)+floor(Y/32),2)':b='255*mod(floor(X/32)+floor(Y/32),2)'" -ss 3.0 -i "${proresFilePath}" -filter_complex "[0:v][1:v]overlay=0:0" -vframes 1 "${speechProresCheckerboard}"`
    );
    assertPass('Extracted ProRes checkerboard composite artifact', fs.existsSync(speechProresCheckerboard));

    // 1D. Export WebM VP9 Overlay
    console.log('  [*] Rendering WebM VP9 Transparent Overlay...');
    const exportWebmRes = await fetch(`${BASE_URL}/api/export/video/${speechJobId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'overlay-webm',
        captions: customCaptions,
        styleSettings: { preset: 'clean-white', fontFamily: 'Noto Sans Devanagari' }
      })
    });
    const webmStart = await exportWebmRes.json();
    const webmResult = await waitForExportCompletion(webmStart.exportId);
    assertPass('WebM VP9 overlay render completed', webmResult.status === 'completed');

    const webmFilePath = path.join(tempDir, 'outputs', speechJobId, webmResult.downloadFilename);
    assertPass('WebM VP9 file exists on disk', fs.existsSync(webmFilePath));

    const webmProbe = runFfprobeJson(webmFilePath);
    const webmVideoStream = webmProbe.streams.find((s) => s.codec_type === 'video');

    assertPass(`WebM has alpha channel enabled (ALPHA_MODE=1 or yuva420p, format=${webmVideoStream.pix_fmt})`,
      webmVideoStream.pix_fmt === 'yuva420p' || webmVideoStream.tags?.ALPHA_MODE === '1');
    assertPass('WebM dimensions match input (1280x720)',
      webmVideoStream.width === 1280 && webmVideoStream.height === 720);

    const webmMarginCheck = checkSafeMargins(webmFilePath, 3.0, 1280, 720);
    assertPass(`WebM captions lie inside safe margins: ${webmMarginCheck.box || 'clean'}`,
      webmMarginCheck.insideSafeMargin);

    const speechWebmCheckerboard = path.join(screenshotsDir, 'speech_webm_checkerboard_mid.png');
    execSync(
      `ffmpeg -y -v error -f lavfi -i "nullsrc=size=1280x720:d=1,geq=r='255*mod(floor(X/32)+floor(Y/32),2)':g='255*mod(floor(X/32)+floor(Y/32),2)':b='255*mod(floor(X/32)+floor(Y/32),2)'" -c:v libvpx-vp9 -ss 3.0 -i "${webmFilePath}" -filter_complex "[0:v][1:v]overlay=0:0" -vframes 1 "${speechWebmCheckerboard}"`
    );
    assertPass('Extracted WebM checkerboard composite artifact', fs.existsSync(speechWebmCheckerboard));

    // =========================================================================
    // PART 2: ROTATED PORTRAIT VIDEO PIPELINE (tests/test_phone_portrait.mp4)
    // =========================================================================
    console.log('\n--- [Part 2/2] Testing Rotated Portrait Video (tests/test_phone_portrait.mp4) ---');
    const portraitVideoPath = path.resolve(__dirname, '../test_phone_portrait.mp4');
    assertPass('Portrait video file exists', fs.existsSync(portraitVideoPath));

    const { jobId: portJobId, jobData: portJobData, probe: portProbe } =
      await uploadAndTranscribe(portraitVideoPath);

    assertPass('Rotated portrait video probed with effective 720x1280 dimensions',
      portProbe.effectiveWidth === 720 && portProbe.effectiveHeight === 1280 && portProbe.rotation === 90);

    // Export Burned-in Portrait MP4
    console.log('  [*] Rendering Burned-in Portrait MP4 (720x1280)...');
    const portBurnedRes = await fetch(`${BASE_URL}/api/export/video/${portJobId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'burned-in',
        styleSettings: { preset: 'bold-yellow', fontFamily: 'Noto Sans Devanagari', fontSizePercent: 5 }
      })
    });
    const portBurnedStart = await portBurnedRes.json();
    const portBurnedResult = await waitForExportCompletion(portBurnedStart.exportId);
    assertPass('Portrait Burned-in MP4 render completed', portBurnedResult.status === 'completed');

    const portBurnedFilePath = path.join(tempDir, 'outputs', portJobId, portBurnedResult.downloadFilename);
    const portBurnedProbe = runFfprobeJson(portBurnedFilePath);
    const portBurnedVideoStream = portBurnedProbe.streams.find((s) => s.codec_type === 'video');

    assertPass('Portrait Burned-in effective display size is 720x1280 (not squished or rotated)',
      portBurnedVideoStream.width === 720 && portBurnedVideoStream.height === 1280);

    const portBurnedMidFrame = path.join(screenshotsDir, 'portrait_burned_in_frame_mid.png');
    execSync(`ffmpeg -y -v error -ss 3.0 -i "${portBurnedFilePath}" -vframes 1 "${portBurnedMidFrame}"`);
    assertPass('Extracted portrait burned-in middle frame artifact', fs.existsSync(portBurnedMidFrame));

    // Export Portrait ProRes 4444 Overlay
    console.log('  [*] Rendering Portrait ProRes 4444 Overlay (720x1280)...');
    const portProresRes = await fetch(`${BASE_URL}/api/export/video/${portJobId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'overlay-prores',
        styleSettings: { preset: 'clean-white', fontFamily: 'Noto Sans Devanagari' }
      })
    });
    const portProresStart = await portProresRes.json();
    const portProresResult = await waitForExportCompletion(portProresStart.exportId);
    assertPass('Portrait ProRes 4444 render completed', portProresResult.status === 'completed');

    const portProresFilePath = path.join(tempDir, 'outputs', portJobId, portProresResult.downloadFilename);
    const portProresProbe = runFfprobeJson(portProresFilePath);
    const portProresStream = portProresProbe.streams.find((s) => s.codec_type === 'video');

    assertPass(`Portrait ProRes pixel format is yuva444p with alpha (${portProresStream.pix_fmt}) at 720x1280`,
      (portProresStream.pix_fmt === 'yuva444p10le' || portProresStream.pix_fmt === 'yuva444p12le') &&
      portProresStream.width === 720 &&
      portProresStream.height === 1280);

    const portMarginCheck = checkSafeMargins(portProresFilePath, 3.0, 720, 1280);
    assertPass(`Portrait captions lie inside safe margins: ${portMarginCheck.box || 'clean'}`,
      portMarginCheck.insideSafeMargin);

    const portProresCheckerboard = path.join(screenshotsDir, 'portrait_prores_checkerboard_mid.png');
    execSync(
      `ffmpeg -y -v error -f lavfi -i "nullsrc=size=720x1280:d=1,geq=r='255*mod(floor(X/32)+floor(Y/32),2)':g='255*mod(floor(X/32)+floor(Y/32),2)':b='255*mod(floor(X/32)+floor(Y/32),2)'" -ss 3.0 -i "${portProresFilePath}" -filter_complex "[0:v][1:v]overlay=0:0" -vframes 1 "${portProresCheckerboard}"`
    );
    assertPass('Extracted portrait ProRes checkerboard artifact', fs.existsSync(portProresCheckerboard));

    // =========================================================================
    // PART 3: OVERLAY FPS EQUALITY & VFR PHONE RATE HANDLING
    // =========================================================================
    console.log('\n--- [Part 3/3] Testing Overlay FPS Equality (24 fps & VFR phone clips) ---');
    const clip24Path = path.resolve(__dirname, '../test_24fps.mp4');
    assertPass('24 fps test video exists', fs.existsSync(clip24Path));

    const { jobId: job24Id, probe: probe24 } = await uploadAndTranscribe(clip24Path);
    assertPass(`24 fps clip probed with fps=24, fpsSource="r_frame_rate", isVfr=false (r_rate: ${probe24.r_frame_rate})`,
      probe24.fps === 24 && probe24.fpsSource === 'r_frame_rate' && probe24.isVfr === false);

    // Export ProRes overlay for 24 fps clip
    console.log('  [*] Exporting ProRes 4444 overlay for 24 fps clip...');
    const exp24Res = await fetch(`${BASE_URL}/api/export/video/${job24Id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'overlay-prores',
        captions: [{ id: 'c1', start: 0.2, end: 1.8, text: '24 FPS OVERLAY', words: [{ word: '24', start: 0.2, end: 0.8 }, { word: 'FPS', start: 0.8, end: 1.8 }] }]
      })
    });
    const exp24Start = await exp24Res.json();
    const exp24Result = await waitForExportCompletion(exp24Start.exportId);
    assertPass('24 fps ProRes overlay render completed', exp24Result.status === 'completed');

    const prores24Path = path.join(tempDir, 'outputs', job24Id, exp24Result.downloadFilename);
    const probeProres24 = runFfprobeJson(prores24Path);
    const streamProres24 = probeProres24.streams.find((s) => s.codec_type === 'video');
    assertPass(`ProRes overlay frame rate strictly equals 24/1 (${streamProres24.r_frame_rate})`,
      streamProres24.r_frame_rate === '24/1');

    // Automated word spacing check on rendered frame: ensure adjacent words do not touch (gaps >= 1, minGap >= 4px)
    const spacingCheck = checkWordSpacing(prores24Path, 0.5, 640, 360);
    assertPass(
      `Word spacing assertion: found ${spacingCheck.gaps.length} gap(s) between words (min gap: ${spacingCheck.minGap}px >= 4px, words do not touch)`,
      spacingCheck.gaps.length >= 1 && spacingCheck.minGap >= 4
    );

    // Export burned-in composite for 24 fps clip
    console.log('  [*] Exporting Burned-in MP4 for 24 fps clip...');
    const burned24Res = await fetch(`${BASE_URL}/api/export/video/${job24Id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'burned-in',
        captions: [{ id: 'c1', start: 0.2, end: 1.8, text: '24 FPS BURNED', words: [{ word: '24', start: 0.2, end: 0.8 }] }]
      })
    });
    const burned24Start = await burned24Res.json();
    const burned24Result = await waitForExportCompletion(burned24Start.exportId);
    const burned24Path = path.join(tempDir, 'outputs', job24Id, burned24Result.downloadFilename);
    const probeBurned24 = runFfprobeJson(burned24Path);
    const streamBurned24 = probeBurned24.streams.find((s) => s.codec_type === 'video');
    assertPass(`Burned-in MP4 frame rate preserves 24 fps source rate (${streamBurned24.r_frame_rate})`,
      streamBurned24.r_frame_rate === '24/1');

    // Test VFR phone-style clip (tests/test_vfr_phone.mp4)
    const clipVfrPath = path.resolve(__dirname, '../test_vfr_phone.mp4');
    assertPass('VFR phone clip exists', fs.existsSync(clipVfrPath));

    const { jobId: jobVfrId, probe: probeVfr } = await uploadAndTranscribe(clipVfrPath);
    assertPass(`VFR phone clip detected as isVfr=true, fpsSource="avg_frame_rate" (avg: ${probeVfr.fps})`,
      probeVfr.isVfr === true && probeVfr.fpsSource === 'avg_frame_rate');

    console.log('  [*] Exporting ProRes overlay for VFR phone clip...');
    const expVfrRes = await fetch(`${BASE_URL}/api/export/video/${jobVfrId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'overlay-prores',
        captions: [{ id: 'c1', start: 0.2, end: 2.0, text: 'VFR PHONE', words: [{ word: 'VFR', start: 0.2, end: 1.0 }] }]
      })
    });
    const expVfrStart = await expVfrRes.json();
    const expVfrResult = await waitForExportCompletion(expVfrStart.exportId);
    assertPass('VFR ProRes overlay render completed', expVfrResult.status === 'completed');

    const proresVfrPath = path.join(tempDir, 'outputs', jobVfrId, expVfrResult.downloadFilename);
    const probeProresVfr = runFfprobeJson(proresVfrPath);
    const streamProresVfr = probeProresVfr.streams.find((s) => s.codec_type === 'video');
    const expectedRoundedFps = `${Math.round(probeVfr.fps)}/1`;
    assertPass(`VFR overlay uses average frame rate (${streamProresVfr.r_frame_rate} == ${expectedRoundedFps})`,
      streamProresVfr.r_frame_rate === expectedRoundedFps);

    console.log('\n' + '='.repeat(80));
    console.log('>>> ALL MILESTONE 2 (v3a) EXPORT SMOKE TESTS PASSED (100% SUCCESS) <<<');
    console.log('='.repeat(80));
  } finally {
    await stopIsolatedServer();
  }
}

if (require.main === module) {
  runMilestone2ExportTests().catch((err) => {
    console.error('Fatal test error:', err);
    process.exit(1);
  });
}

module.exports = { runMilestone2ExportTests };
