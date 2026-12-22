const fs = require('fs');
const path = require('path');
const { groupWordsIntoCaptions } = require('../server/src/modules/export/srt');
const { renderCaptionOverlay, compositeBurnedInVideo } = require('../server/src/modules/render');

const CITRINE_JSON = path.join(__dirname, '../data/outputs/038b71e2-a504-4b11-9163-6b416afba4a3/038b71e2-a504-4b11-9163-6b416afba4a3.json');
const CITRINE_VIDEO = path.join(__dirname, '../data/uploads/1794918488906-a75f429f91c3.mp4');
const BENCH_DIR = path.join(__dirname, '../data/temp/benchmark');

async function runBenchmark() {
  console.log('='.repeat(80));
  console.log('  CaptionLab Phase 3: Export Render Time Benchmark (Citrine 1080x1920, ~50s)');
  console.log('='.repeat(80));

  fs.mkdirSync(BENCH_DIR, { recursive: true });

  const transcriptData = JSON.parse(fs.readFileSync(CITRINE_JSON, 'utf-8'));
  const captions = groupWordsIntoCaptions(transcriptData.words, {
    maxWords: 3,
    breakSentence: true,
    breakPause: 0.5,
    minDuration: 0.8
  });

  const durationInSeconds = 49.44;
  const fps = 30;
  const videoWidth = 1080;
  const videoHeight = 1920;

  console.log(`  [*] Video Specs: ${videoWidth}x${videoHeight} @ ${fps}fps | Duration: ${durationInSeconds}s | Total Frames: ${Math.round(durationInSeconds * fps)}`);
  console.log(`  [*] Total Caption Groups: ${captions.length}`);

  const styleSettings = {
    preset: 'bold-yellow',
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 5.5,
    position: 'bottom'
  };

  const results = {};

  // 1. Benchmark ProRes 4444 Transparent Overlay
  console.log('\n[1/3] Benchmarking ProRes 4444 Transparent Overlay (.mov)...');
  const proresPath = path.join(BENCH_DIR, 'citrine_prores4444.mov');
  const t0Prores = Date.now();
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
  const t1Prores = Date.now();
  const proresSec = ((t1Prores - t0Prores) / 1000).toFixed(2);
  const proresSizeMB = (fs.statSync(proresPath).size / (1024 * 1024)).toFixed(2);
  console.log(`\n  -> Finished ProRes 4444 in ${proresSec}s | File size: ${proresSizeMB} MB`);
  results.prores = { timeSec: parseFloat(proresSec), sizeMB: parseFloat(proresSizeMB) };

  // 2. Benchmark WebM VP9 Transparent Overlay
  console.log('\n[2/3] Benchmarking WebM VP9 Transparent Overlay (.webm)...');
  const webmPath = path.join(BENCH_DIR, 'citrine_vp9.webm');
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
  const t1Webm = Date.now();
  const webmSec = ((t1Webm - t0Webm) / 1000).toFixed(2);
  const webmSizeMB = (fs.statSync(webmPath).size / (1024 * 1024)).toFixed(2);
  console.log(`\n  -> Finished WebM VP9 in ${webmSec}s | File size: ${webmSizeMB} MB`);
  results.webm = { timeSec: parseFloat(webmSec), sizeMB: parseFloat(webmSizeMB) };

  // 3. Benchmark Burned-in MP4 (using rendered ProRes overlay + FFmpeg composite)
  console.log('\n[3/3] Benchmarking Burned-in MP4 composite...');
  const burnedPath = path.join(BENCH_DIR, 'citrine_burned_in.mp4');
  const t0Burned = Date.now();
  await compositeBurnedInVideo({
    sourceVideoPath: CITRINE_VIDEO,
    overlayPath: proresPath,
    outputPath: burnedPath,
    durationInSeconds,
    onProgress: ({ percent }) => {
      if (percent % 25 === 0) process.stdout.write(` ${percent}%`);
    }
  });
  const t1Burned = Date.now();
  const burnedCompositeSec = ((t1Burned - t0Burned) / 1000).toFixed(2);
  const burnedTotalSec = (parseFloat(proresSec) + parseFloat(burnedCompositeSec)).toFixed(2);
  const burnedSizeMB = (fs.statSync(burnedPath).size / (1024 * 1024)).toFixed(2);
  console.log(`\n  -> Finished Burned-in MP4 in ${burnedTotalSec}s (${proresSec}s overlay + ${burnedCompositeSec}s composite) | File size: ${burnedSizeMB} MB`);
  results.burnedIn = {
    overlayTimeSec: parseFloat(proresSec),
    compositeTimeSec: parseFloat(burnedCompositeSec),
    totalTimeSec: parseFloat(burnedTotalSec),
    sizeMB: parseFloat(burnedSizeMB)
  };

  // Clean up benchmark files
  try {
    fs.rmSync(BENCH_DIR, { recursive: true, force: true });
  } catch (e) {}

  console.log('\n' + '='.repeat(80));
  console.log('                 CITRINE ~50s 1080x1920 BENCHMARK SUMMARY                 ');
  console.log('='.repeat(80));
  console.log(`  * ProRes 4444 Transparent Overlay: ${results.prores.timeSec}s (${results.prores.sizeMB} MB)`);
  console.log(`    - Bottleneck: CPU-BOUND (Remotion headless Chromium rasterization + FFmpeg prores_ks 12-bit encoder)`);
  console.log(`  * WebM VP9 Transparent Overlay:    ${results.webm.timeSec}s (${results.webm.sizeMB} MB)`);
  console.log(`    - Bottleneck: CPU-BOUND (libvpx-vp9 multi-threaded software encoder with alpha)`);
  console.log(`  * Burned-in MP4 Video:             ${results.burnedIn.totalTimeSec}s (${results.burnedIn.sizeMB} MB)`);
  console.log(`    - Overlay stage: ${results.burnedIn.overlayTimeSec}s | FFmpeg composite: ${results.burnedIn.compositeTimeSec}s`);
  console.log(`    - Bottleneck: CPU-BOUND (Chromium render + libx264 veryfast software encoding)`);
  console.log('='.repeat(80));

  fs.writeFileSync(
    path.join(__dirname, '../docs/render_benchmark_citrine.json'),
    JSON.stringify(results, null, 2),
    'utf-8'
  );
}

runBenchmark().catch(err => {
  console.error('Fatal benchmark error:', err);
  process.exit(1);
});
