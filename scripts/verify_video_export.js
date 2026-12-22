const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BASE_URL = 'http://localhost:3000';
const ARTIFACT_DIR = 'C:\\Users\\arpitkaran\\.gemini\\antigravity\\brain\\fab370cd-78fd-41dc-b6ba-974cc06ed92c';

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function uploadVideo(filePath) {
  const filename = path.basename(filePath);
  console.log(`\n============================================================`);
  console.log(`[*] Uploading: ${filename}...`);
  const fileBytes = fs.readFileSync(filePath);
  const boundary = '----WebKitFormBoundary' + Math.random().toString(16).substring(2);

  const header = `--${boundary}\r\nContent-Disposition: form-data; name="video"; filename="${filename}"\r\nContent-Type: video/mp4\r\n\r\n`;
  const footer = `\r\n--${boundary}--\r\n`;

  const body = Buffer.concat([
    Buffer.from(header, 'utf8'),
    fileBytes,
    Buffer.from(footer, 'utf8')
  ]);

  const res = await fetch(`${BASE_URL}/api/upload`, {
    method: 'POST',
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`
    },
    body
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(`Upload failed: ${JSON.stringify(data)}`);
  }
  console.log(`[OK] Uploaded. JobId: ${data.jobId}, Duration: ${data.duration}s, Video:`, data.video);
  return data.jobId;
}

async function transcribeJob(jobId, language = 'hi') {
  console.log(`[*] Starting transcription for JobId: ${jobId} (lang: ${language})...`);
  const res = await fetch(`${BASE_URL}/api/transcribe/${jobId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      language,
      model: 'large-v3-turbo',
      device: 'cuda',
      computeType: 'int8_float16'
    })
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(`Transcribe failed to start: ${JSON.stringify(data)}`);
  }

  // Poll until completed
  while (true) {
    await sleep(800);
    const pollRes = await fetch(`${BASE_URL}/api/jobs/${jobId}`);
    const pollData = await pollRes.json();
    process.stdout.write(`\rTranscribing: ${pollData.progress}% (${pollData.stage})`);

    if (pollData.status === 'completed') {
      console.log(`\n[OK] Transcription complete! Words: ${pollData.result?.words?.length || 0}`);
      return pollData.result;
    }
    if (pollData.status === 'error') {
      throw new Error(`Transcription failed: ${pollData.error}`);
    }
  }
}

async function exportVideo(jobId, format, styleSettings) {
  console.log(`\n[*] Requesting Video Export: format=${format}, preset=${styleSettings.preset}...`);
  const t0 = Date.now();
  const res = await fetch(`${BASE_URL}/api/export/video/${jobId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      format,
      styleSettings,
      grouping: { maxWords: 3, breakSentence: true, breakPause: 0.5, minDuration: 0.8 }
    })
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(`Export request failed: ${JSON.stringify(data)}`);
  }

  const exportId = data.exportId;

  // Poll until export is complete
  while (true) {
    await sleep(600);
    const pollRes = await fetch(`${BASE_URL}/api/export/video/${exportId}`);
    const pollData = await pollRes.json();
    process.stdout.write(`\rRender [${format}]: ${pollData.progress}% (${pollData.stage})`);

    if (pollData.status === 'completed') {
      const renderTimeSec = ((Date.now() - t0) / 1000).toFixed(2);
      console.log(`\n[OK] Export completed in ${renderTimeSec}s! File size: ${pollData.fileSize} bytes`);
      return {
        exportId,
        format,
        renderTimeSec,
        fileSize: pollData.fileSize,
        downloadFilename: pollData.downloadFilename
      };
    }
    if (pollData.status === 'error') {
      throw new Error(`Export failed: ${pollData.error}`);
    }
  }
}

async function downloadExportFile(exportId, destPath) {
  const res = await fetch(`${BASE_URL}/api/export/video/${exportId}/download`);
  if (!res.ok) throw new Error(`Download failed with status ${res.status}`);
  const arrayBuffer = await res.arrayBuffer();
  fs.writeFileSync(destPath, Buffer.from(arrayBuffer));
  console.log(`[OK] Saved export to: ${destPath} (${fs.statSync(destPath).size} bytes)`);
}

async function main() {
  console.log('============================================================');
  console.log('    CaptionLab Phase 2 Video Export Verification Suite      ');
  console.log('============================================================');

  const resultsSummary = [];

  // ============================================================
  // TEST 1: LANDSCAPE VIDEO (tests/test_hindi.mp4)
  // ============================================================
  const landscapeVideo = path.resolve(__dirname, '../tests/test_hindi.mp4');
  const landscapeJobId = await uploadVideo(landscapeVideo);
  await transcribeJob(landscapeJobId, 'hi');

  // Export 1.1: Burned-in MP4 (Bold Yellow preset)
  const exp1_1 = await exportVideo(landscapeJobId, 'burned-in', {
    preset: 'bold-yellow',
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 5.5,
    hasStroke: true,
    strokeColor: '#000000',
    strokeWidth: 3,
    position: 'bottom'
  });
  const landscapeBurnedInPath = path.resolve(__dirname, '../data/outputs', landscapeJobId, exp1_1.downloadFilename);
  resultsSummary.push({
    test: 'Landscape (1280x720)',
    type: 'Burned-in MP4',
    preset: 'Bold Yellow + Stroke',
    time: `${exp1_1.renderTimeSec}s`,
    size: `${(exp1_1.fileSize / 1024).toFixed(1)} KB`,
    path: landscapeBurnedInPath
  });

  // Export 1.2: ProRes 4444 Overlay (Active Highlight preset)
  const exp1_2 = await exportVideo(landscapeJobId, 'overlay-prores', {
    preset: 'active-highlight',
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 5.5,
    textColor: '#ffffff',
    highlightColor: '#38bdf8',
    hasStroke: true,
    strokeColor: '#000000',
    strokeWidth: 2,
    position: 'bottom'
  });
  const landscapeProResPath = path.resolve(__dirname, '../data/outputs', landscapeJobId, exp1_2.downloadFilename);
  resultsSummary.push({
    test: 'Landscape (1280x720)',
    type: 'ProRes 4444 MOV',
    preset: 'Active Word Highlight',
    time: `${exp1_2.renderTimeSec}s`,
    size: `${(exp1_2.fileSize / (1024 * 1024)).toFixed(2)} MB`,
    path: landscapeProResPath
  });

  // Export 1.3: WebM VP9 Overlay (Clean White preset)
  const exp1_3 = await exportVideo(landscapeJobId, 'overlay-webm', {
    preset: 'clean-white',
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 5,
    textColor: '#ffffff',
    hasStroke: false,
    position: 'bottom'
  });
  const landscapeWebmPath = path.resolve(__dirname, '../data/outputs', landscapeJobId, exp1_3.downloadFilename);
  resultsSummary.push({
    test: 'Landscape (1280x720)',
    type: 'WebM VP9',
    preset: 'Clean White',
    time: `${exp1_3.renderTimeSec}s`,
    size: `${(exp1_3.fileSize / 1024).toFixed(1)} KB`,
    path: landscapeWebmPath
  });

  // ============================================================
  // TEST 2: PORTRAIT VIDEO (tests/test_phone_portrait.mp4)
  // ============================================================
  const portraitVideo = path.resolve(__dirname, '../tests/test_phone_portrait.mp4');
  const portraitJobId = await uploadVideo(portraitVideo);
  await transcribeJob(portraitJobId, 'en');

  // Export 2.1: Burned-in MP4 (Bold Yellow preset, 9:16 portrait)
  const exp2_1 = await exportVideo(portraitJobId, 'burned-in', {
    preset: 'bold-yellow',
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 5,
    hasStroke: true,
    strokeColor: '#000000',
    strokeWidth: 3,
    position: 'bottom'
  });
  const portraitBurnedInPath = path.resolve(__dirname, '../data/outputs', portraitJobId, exp2_1.downloadFilename);
  resultsSummary.push({
    test: 'Portrait (720x1280)',
    type: 'Burned-in MP4',
    preset: 'Bold Yellow + Stroke',
    time: `${exp2_1.renderTimeSec}s`,
    size: `${(exp2_1.fileSize / 1024).toFixed(1)} KB`,
    path: portraitBurnedInPath
  });

  // Export 2.2: ProRes 4444 Overlay (Active Highlight preset)
  const exp2_2 = await exportVideo(portraitJobId, 'overlay-prores', {
    preset: 'active-highlight',
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 5,
    textColor: '#ffffff',
    highlightColor: '#facc15',
    hasStroke: true,
    strokeColor: '#000000',
    strokeWidth: 2,
    position: 'bottom'
  });
  const portraitProResPath = path.resolve(__dirname, '../data/outputs', portraitJobId, exp2_2.downloadFilename);
  resultsSummary.push({
    test: 'Portrait (720x1280)',
    type: 'ProRes 4444 MOV',
    preset: 'Active Word Highlight',
    time: `${exp2_2.renderTimeSec}s`,
    size: `${(exp2_2.fileSize / (1024 * 1024)).toFixed(2)} MB`,
    path: portraitProResPath
  });

  // Export 2.3: WebM VP9 Overlay (Clean White preset)
  const exp2_3 = await exportVideo(portraitJobId, 'overlay-webm', {
    preset: 'clean-white',
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 5,
    textColor: '#ffffff',
    hasStroke: false,
    position: 'bottom'
  });
  const portraitWebmPath = path.resolve(__dirname, '../data/outputs', portraitJobId, exp2_3.downloadFilename);
  resultsSummary.push({
    test: 'Portrait (720x1280)',
    type: 'WebM VP9',
    preset: 'Clean White',
    time: `${exp2_3.renderTimeSec}s`,
    size: `${(exp2_3.fileSize / 1024).toFixed(1)} KB`,
    path: portraitWebmPath
  });

  // ============================================================
  // FRAME GRABS & TRANSPARENCY PROOF
  // ============================================================
  console.log('\n============================================================');
  console.log('[*] Generating Frame Grabs & Alpha Proof Screenshots...');
  console.log('============================================================');

  // Frame grab 1: Landscape Burned-in MP4 with Hindi glyphs
  const fgLandscapeBurned = path.join(ARTIFACT_DIR, 'proof_landscape_burned_in.png');
  execSync(`ffmpeg -y -ss 00:00:01.200 -i "${landscapeBurnedInPath}" -vframes 1 "${fgLandscapeBurned}"`, { stdio: 'inherit' });
  console.log(`[OK] Frame grab saved: ${fgLandscapeBurned}`);

  // Frame grab 2: Landscape ProRes 4444 composited over Magenta background (proving alpha channel)
  const fgLandscapeProResAlpha = path.join(ARTIFACT_DIR, 'proof_landscape_prores_alpha.png');
  execSync(`ffmpeg -y -f lavfi -i color=c=0x0ea5e9:s=1280x720:d=2 -i "${landscapeProResPath}" -filter_complex "[0:v][1:v]overlay=0:0" -vframes 1 -ss 00:00:01.200 "${fgLandscapeProResAlpha}"`, { stdio: 'inherit' });
  console.log(`[OK] Alpha proof saved: ${fgLandscapeProResAlpha}`);

  // Frame grab 3: Landscape WebM VP9 composited over Checkerboard pattern (proving alpha channel)
  const fgLandscapeWebmAlpha = path.join(ARTIFACT_DIR, 'proof_landscape_webm_alpha.png');
  execSync(`ffmpeg -y -f lavfi -i smptebars=s=1280x720:d=2 -i "${landscapeWebmPath}" -filter_complex "[0:v][1:v]overlay=0:0" -vframes 1 -ss 00:00:01.200 "${fgLandscapeWebmAlpha}"`, { stdio: 'inherit' });
  console.log(`[OK] Alpha proof saved: ${fgLandscapeWebmAlpha}`);

  // Frame grab 4: Portrait Burned-in MP4 (captions inside frame)
  const fgPortraitBurned = path.join(ARTIFACT_DIR, 'proof_portrait_burned_in.png');
  execSync(`ffmpeg -y -ss 00:00:01.500 -i "${portraitBurnedInPath}" -vframes 1 "${fgPortraitBurned}"`, { stdio: 'inherit' });
  console.log(`[OK] Frame grab saved: ${fgPortraitBurned}`);

  // Frame grab 5: Portrait ProRes 4444 composited over Purple background (proving alpha channel)
  const fgPortraitProResAlpha = path.join(ARTIFACT_DIR, 'proof_portrait_prores_alpha.png');
  execSync(`ffmpeg -y -f lavfi -i color=c=0x7c3aed:s=720x1280:d=2 -i "${portraitProResPath}" -filter_complex "[0:v][1:v]overlay=0:0" -vframes 1 -ss 00:00:01.500 "${fgPortraitProResAlpha}"`, { stdio: 'inherit' });
  console.log(`[OK] Alpha proof saved: ${fgPortraitProResAlpha}`);

  // Print Summary Table
  console.log('\n============================================================');
  console.log('                  RENDER BENCHMARK SUMMARY                  ');
  console.log('============================================================');
  console.table(resultsSummary);

  fs.writeFileSync(
    path.join(ARTIFACT_DIR, 'render_summary.json'),
    JSON.stringify(resultsSummary, null, 2),
    'utf-8'
  );
}

main().catch((e) => {
  console.error('[FATAL ERROR]', e);
  process.exit(1);
});
