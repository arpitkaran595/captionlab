const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const { renderCaptionOverlay, compositeBurnedInVideo } = require('../server/src/modules/render');
const { groupWordsIntoCaptions } = require('../server/src/modules/export/srt');
const { deriveCaptionObjects } = require('../server/src/modules/export/captionModel');
const { probeAudio } = require('../server/src/modules/audio/probe');

async function runCitrineExports() {
  console.log('='.repeat(80));
  console.log('   CaptionLab: Citrine Hindi Video End-to-End Export Verification Suite');
  console.log('='.repeat(80));

  const videoPath = path.join(ROOT_DIR, 'data', 'uploads', '1794918488906-a75f429f91c3.mp4');
  const transcriptPath = path.join(ROOT_DIR, 'data', 'temp', 'citrine_run1.json');
  const tempDir = path.join(ROOT_DIR, 'data', 'temp');
  const screenshotsDir = path.join(ROOT_DIR, 'docs', 'screenshots', 'phase3');
  fs.mkdirSync(tempDir, { recursive: true });
  fs.mkdirSync(screenshotsDir, { recursive: true });

  if (!fs.existsSync(videoPath)) {
    throw new Error(`Citrine source video not found at: ${videoPath}`);
  }
  if (!fs.existsSync(transcriptPath)) {
    throw new Error(`Citrine transcript not found at: ${transcriptPath}`);
  }

  const transcript = JSON.parse(fs.readFileSync(transcriptPath, 'utf-8'));
  const words = transcript.words || [];
  console.log(`  [*] Loaded Citrine transcript: ${words.length} words, duration ${transcript.metadata?.duration}s`);

  // Probe source video for exact frame rate and orientation
  const probeRes = await probeAudio(videoPath);
  const videoWidth = probeRes.video?.effectiveWidth || 1080;
  const videoHeight = probeRes.video?.effectiveHeight || 1920;
  const fps = probeRes.video?.fps || 24;
  console.log(`  [*] Probed Citrine video: ${videoWidth}x${videoHeight} @ ${fps} fps (source: ${probeRes.video?.fpsSource}, r_frame_rate: ${probeRes.video?.r_frame_rate}, avg: ${probeRes.video?.avg_frame_rate})`);

  // Group into captions with default grouping and Devanagari script (English in Latin OFF)
  const grouping = { maxWords: 3, breakSentence: true, breakPause: 0.5 };
  const rawCaptions = groupWordsIntoCaptions(words, grouping);
  const captions = deriveCaptionObjects(rawCaptions, words, 'devanagari');
  console.log(`  [*] Derived ${captions.length} captions using default grouping (maxWords=3, Devanagari script)`);

  const durationInSeconds = transcript.metadata?.duration || 50.09;

  // Default style settings (bold-yellow preset, Devanagari font)
  const styleSettings = {
    preset: 'bold-yellow',
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 5.5,
    textColor: '#facc15',
    highlightColor: '#ffffff',
    hasStroke: true,
    strokeColor: '#000000',
    strokeWidth: 3,
    position: 'bottom',
    animation: 'none',
    scriptMode: 'devanagari'
  };

  const proresPath = path.join(tempDir, 'citrine_prores_4444.mov');
  const webmPath = path.join(tempDir, 'citrine_webm_vp9.webm');
  const burnedInPath = path.join(tempDir, 'citrine_burned_in.mp4');

  // 1. Export ProRes 4444 Alpha Overlay
  console.log('\n[1/3] Rendering ProRes 4444 Transparent Overlay (1080x1920)...');
  const t0ProRes = Date.now();
  await renderCaptionOverlay({
    captions,
    styleSettings,
    videoWidth,
    videoHeight,
    durationInSeconds,
    fps,
    format: 'prores',
    outputPath: proresPath,
    onProgress: ({ percent }) => {
      if (percent % 25 === 0) process.stdout.write(` ${percent}%`);
    }
  });
  const proresTime = ((Date.now() - t0ProRes) / 1000).toFixed(2);
  const proresSize = (fs.statSync(proresPath).size / (1024 * 1024)).toFixed(2);
  console.log(`\n  => ProRes 4444 Done: ${proresTime}s | Size: ${proresSize} MB`);

  // 2. Export WebM VP9 Alpha Overlay
  console.log('\n[2/3] Rendering WebM VP9 Transparent Overlay (1080x1920)...');
  const t0Webm = Date.now();
  await renderCaptionOverlay({
    captions,
    styleSettings,
    videoWidth,
    videoHeight,
    durationInSeconds,
    fps,
    format: 'webm',
    outputPath: webmPath,
    onProgress: ({ percent }) => {
      if (percent % 25 === 0) process.stdout.write(` ${percent}%`);
    }
  });
  const webmTime = ((Date.now() - t0Webm) / 1000).toFixed(2);
  const webmSize = (fs.statSync(webmPath).size / (1024 * 1024)).toFixed(2);
  console.log(`\n  => WebM VP9 Done: ${webmTime}s | Size: ${webmSize} MB`);

  // 3. Composite Burned-in MP4 with FFmpeg
  console.log('\n[3/3] Compositing Burned-in MP4 Video (1080x1920)...');
  const t0Burned = Date.now();
  await compositeBurnedInVideo({
    sourceVideoPath: videoPath,
    overlayPath: proresPath,
    outputPath: burnedInPath,
    durationInSeconds,
    onProgress: ({ percent }) => {
      if (percent % 25 === 0) process.stdout.write(` ${percent}%`);
    }
  });
  const burnedTime = ((Date.now() - t0Burned) / 1000).toFixed(2);
  const burnedSize = (fs.statSync(burnedInPath).size / (1024 * 1024)).toFixed(2);
  console.log(`\n  => Burned-in MP4 Done: ${burnedTime}s | Size: ${burnedSize} MB`);

  // 4. Run FFprobe checks on all 3 outputs
  console.log('\n' + '='.repeat(80));
  console.log('                          FFPROBE TECHNICAL CHECKS                           ');
  console.log('='.repeat(80));

  function probe(file) {
    const raw = execSync(`ffprobe -v error -show_streams -show_format -of json "${file}"`, { encoding: 'utf-8' });
    return JSON.parse(raw);
  }

  const pProres = probe(proresPath);
  const pWebm = probe(webmPath);
  const pBurned = probe(burnedInPath);

  const report = [
    {
      format: 'ProRes 4444 MOV',
      path: proresPath,
      renderTime: `${proresTime}s`,
      bound: 'CPU-bound (Chromium render + prores_ks 10-bit encoder)',
      fileSize: `${proresSize} MB`,
      videoStream: pProres.streams.find((s) => s.codec_type === 'video'),
      audioStreams: pProres.streams.filter((s) => s.codec_type === 'audio')
    },
    {
      format: 'WebM VP9',
      path: webmPath,
      renderTime: `${webmTime}s`,
      bound: 'CPU-bound (Chromium render + libvpx-vp9 software encoder)',
      fileSize: `${webmSize} MB`,
      videoStream: pWebm.streams.find((s) => s.codec_type === 'video'),
      audioStreams: pWebm.streams.filter((s) => s.codec_type === 'audio')
    },
    {
      format: 'Burned-in MP4',
      path: burnedInPath,
      renderTime: `${burnedTime}s (composite only; total: ${(parseFloat(proresTime) + parseFloat(burnedTime)).toFixed(2)}s)`,
      bound: 'CPU-bound (FFmpeg libx264 fast overlay composite)',
      fileSize: `${burnedSize} MB`,
      videoStream: pBurned.streams.find((s) => s.codec_type === 'video'),
      audioStreams: pBurned.streams.filter((s) => s.codec_type === 'audio')
    }
  ];

  for (const r of report) {
    const vs = r.videoStream;
    console.log(`\n--- ${r.format} ---`);
    console.log(`  Render Time:       ${r.renderTime}`);
    console.log(`  Compute Bound:     ${r.bound}`);
    console.log(`  File Size:         ${r.fileSize}`);
    console.log(`  Display Resolution:${vs.width}x${vs.height}`);
    console.log(`  Frame Rate (FPS):  ${vs.r_frame_rate} (avg: ${vs.avg_frame_rate})`);
    console.log(`  Pixel / Alpha:     ${vs.pix_fmt} (codec: ${vs.codec_name})`);
    console.log(`  Audio Streams:     ${r.audioStreams.length > 0 ? r.audioStreams.map((a) => `${a.codec_name} (${a.channels} ch, ${a.sample_rate} Hz)`).join(', ') : 'None (Video Overlay Only)'}`);
  }

  // 5. Save frames at 5 representative timestamps (including Hindi conjuncts)
  console.log('\n' + '='.repeat(80));
  console.log('              EXTRACTING 5 KEYFRAMES & CHECKERBOARD COMPOSITES               ');
  console.log('='.repeat(80));

  const timestamps = [
    { label: 't1_profit_conjunct', time: 2.45, word: 'प्रॉफिट (pra conjunct ligature)' },
    { label: 't2_kya_conjunct', time: 15.35, word: 'क्या (kya conjunct ligature)' },
    { label: 't3_kya2_conjunct', time: 16.30, word: 'क्या (kya conjunct ligature)' },
    { label: 't4_branch_conjunct', time: 30.00, word: 'ब्रांच (bra conjunct ligature)' },
    { label: 't5_unhone_conjunct', time: 45.40, word: 'उन्होंने (nh-one conjunct ligature)' }
  ];

  for (const ts of timestamps) {
    const burnedOut = path.join(screenshotsDir, `citrine_burned_in_${ts.label}.png`);
    const proresCbOut = path.join(screenshotsDir, `citrine_prores_checkerboard_${ts.label}.png`);

    // Extract burned-in frame
    execSync(`ffmpeg -y -v error -ss ${ts.time} -i "${burnedInPath}" -vframes 1 "${burnedOut}"`);

    // Extract ProRes overlay composited over checkerboard
    execSync(
      `ffmpeg -y -v error -f lavfi -i "nullsrc=size=1080x1920:d=1,geq=r='255*mod(floor(X/48)+floor(Y/48),2)':g='255*mod(floor(X/48)+floor(Y/48),2)':b='255*mod(floor(X/48)+floor(Y/48),2)'" -ss ${ts.time} -i "${proresPath}" -filter_complex "[0:v][1:v]overlay=0:0" -vframes 1 "${proresCbOut}"`
    );

    console.log(`  [PASS] Frame at ${ts.time}s [${ts.word}]:`);
    console.log(`         Burned-in:    docs/screenshots/phase3/${path.basename(burnedOut)} (${(fs.statSync(burnedOut).size / 1024).toFixed(1)} KB)`);
    console.log(`         Checkerboard: docs/screenshots/phase3/${path.basename(proresCbOut)} (${(fs.statSync(proresCbOut).size / 1024).toFixed(1)} KB)`);
  }

  // Save summary JSON
  const summaryOut = path.join(tempDir, 'citrine_export_summary.json');
  fs.writeFileSync(summaryOut, JSON.stringify(report, null, 2), 'utf-8');
  console.log(`\n  [*] Saved complete export summary report to: ${summaryOut}`);
  console.log('='.repeat(80));
}

runCitrineExports().catch((err) => {
  console.error('\n[FAIL] Export execution error:', err);
  process.exit(1);
});
