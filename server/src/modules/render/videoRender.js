const path = require('path');
const fs = require('fs');
const { spawn, execSync } = require('child_process');
const { bundle } = require('@remotion/bundler');
const {
  renderMedia,
  selectComposition,
  ensureBrowser,
  makeCancelSignal
} = require('@remotion/renderer');

const { TEMP_DIR, OUTPUTS_DIR } = require('../../utils/paths');

// Locate Chrome / Chromium / Edge executable for offline Remotion rendering
function getBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    path.join(process.env.PROGRAMFILES || '', 'Google\\Chrome\\Application\\chrome.exe')
  ];

  for (const p of candidates) {
    if (p && fs.existsSync(p)) {
      return p;
    }
  }

  // Fallback to Remotion local browser cache
  try {
    const localRemotion = path.resolve(
      __dirname,
      '../../../../node_modules/.remotion/chrome-headless-shell/win64/chrome-headless-shell-win64/chrome-headless-shell.exe'
    );
    if (fs.existsSync(localRemotion)) return localRemotion;
  } catch (e) {}

  return null;
}

// Cached bundle location to avoid re-bundling on every render
let cachedBundleLocation = null;
let bundlingPromise = null;

async function getOrBuildBundle() {
  if (cachedBundleLocation && fs.existsSync(cachedBundleLocation)) {
    return cachedBundleLocation;
  }

  if (bundlingPromise) {
    return await bundlingPromise;
  }

  bundlingPromise = (async () => {
    const entryPoint = path.resolve(__dirname, '../../../../remotion/index.js');
    console.log('[Remotion] Bundling composition entry:', entryPoint);

    const bundleLocation = await bundle({
      entryPoint,
      webpackOverride: (config) => {
        config.resolve = config.resolve || {};
        config.resolve.modules = [
          path.resolve(__dirname, '../../../node_modules'),
          path.resolve(__dirname, '../../../../client/node_modules'),
          path.resolve(__dirname, '../../../../node_modules'),
          'node_modules'
        ];
        return config;
      }
    });

    console.log('[Remotion] Bundle ready at:', bundleLocation);
    cachedBundleLocation = bundleLocation;
    bundlingPromise = null;
    return bundleLocation;
  })();

  return await bundlingPromise;
}

/**
 * Detects whether an input frame rate or container rational rate represents
 * a fractional NTSC rate (23.976, 29.97, 59.94) or other non-integer rate.
 */
function resolveRationalFps(fpsInput, rFrameRate) {
  if (typeof rFrameRate === 'string' && rFrameRate.includes('/')) {
    const [num, den] = rFrameRate.split('/').map(Number);
    if (den > 1 && num > 0) {
      if (Math.abs(num / den - Math.round(num / den)) > 0.001) {
        return rFrameRate;
      }
    }
  }

  const numericFps = typeof fpsInput === 'number' ? fpsInput : parseFloat(fpsInput);
  if (!numericFps || isNaN(numericFps)) return null;

  // If already an integer (e.g. 24.0, 25.0, 30.0, 60.0), no rational conforming needed
  if (Math.abs(numericFps - Math.round(numericFps)) < 0.001) {
    return null;
  }

  if (Math.abs(numericFps - 23.976) < 0.01) return '24000/1001';
  if (Math.abs(numericFps - 29.97) < 0.01) return '30000/1001';
  if (Math.abs(numericFps - 59.94) < 0.01) return '60000/1001';

  return null;
}

/**
 * Renders the transparent caption overlay using Remotion.
 * format: 'webm' (VP9 + alpha) | 'prores' (ProRes 4444 + alpha)
 */
async function renderCaptionOverlay({
  captions,
  styleSettings,
  videoWidth,
  videoHeight,
  durationInSeconds,
  fps = 30,
  rationalFps = null,
  format = 'webm',
  outputPath,
  onProgress = () => {},
  cancelSignalToken = null
}) {
  const bundleLocation = await getOrBuildBundle();
  const browserExecutable = getBrowserExecutable();

  const numericFps = typeof fps === 'number' ? fps : parseFloat(fps);
  const targetRationalFps = resolveRationalFps(numericFps, rationalFps);
  const renderFps = Math.max(1, Math.round(numericFps) || 30);
  const totalFrames = Math.max(1, Math.round(durationInSeconds * renderFps));

  const inputProps = {
    captions,
    styleSettings: styleSettings || {},
    videoWidth: Math.round(videoWidth),
    videoHeight: Math.round(videoHeight),
    durationInFrames: totalFrames,
    fps: renderFps,
    showBaseVideo: false
  };

  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: 'Captions',
    inputProps,
    chromiumOptions: browserExecutable ? { executablePath: browserExecutable } : {}
  });

  const { cancelSignal, cancel } = makeCancelSignal();
  if (cancelSignalToken) {
    cancelSignalToken.onCancel = () => {
      cancelSignalToken.isCancelled = true;
      cancel();
    };
  }

  const isProRes = format === 'prores';
  const outDir = path.dirname(outputPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  // If rational conforming is required, render to temp file then conform with FFmpeg
  const remotionOutputFile = targetRationalFps
    ? path.join(TEMP_DIR, `remotion_raw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_${path.basename(outputPath)}`)
    : outputPath;

  const renderOptions = {
    composition,
    serveUrl: bundleLocation,
    outputLocation: remotionOutputFile,
    inputProps,
    concurrency: 2, // Concurrency capped at 2 for memory safety (4GB GPU / 16GB RAM)
    imageFormat: 'png', // Strictly PNG for alpha transparency
    chromiumOptions: browserExecutable ? { executablePath: browserExecutable } : {},
    cancelSignal,
    onProgress: ({ progress, renderedFrames }) => {
      onProgress({
        progress: Math.min(1, Math.max(0, progress)),
        percent: Math.round(progress * 100),
        renderedFrames,
        totalFrames
      });
    }
  };

  if (isProRes) {
    renderOptions.codec = 'prores';
    renderOptions.proResProfile = '4444';
    renderOptions.pixelFormat = 'yuva444p10le';
  } else {
    renderOptions.codec = 'vp9';
    renderOptions.pixelFormat = 'yuva420p';
  }

  const startTime = Date.now();
  await renderMedia(renderOptions);

  if (targetRationalFps) {
    // Conform overlay to exact rational frame rate with FFmpeg
    try {
      if (isProRes) {
        execSync(
          `ffmpeg -y -v error -i "${remotionOutputFile}" -r ${targetRationalFps} -c:v prores_ks -profile:v 4 -pix_fmt yuva444p10le "${outputPath}"`
        );
      } else {
        execSync(
          `ffmpeg -y -v error -i "${remotionOutputFile}" -r ${targetRationalFps} -c:v libvpx-vp9 -pix_fmt yuva420p "${outputPath}"`
        );
      }
    } finally {
      try {
        if (fs.existsSync(remotionOutputFile)) fs.unlinkSync(remotionOutputFile);
      } catch (e) {}
    }
  }

  const durationMs = Date.now() - startTime;

  return {
    outputPath,
    durationMs,
    fileSize: fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0
  };
}

/**
 * Composite overlay over source video with FFmpeg.
 * - Copies original audio with -c:a copy
 * - Auto-detects NVENC vs libx264
 * - Preserves video resolution and respects orientation
 */
async function compositeBurnedInVideo({
  sourceVideoPath,
  overlayPath,
  outputPath,
  durationInSeconds,
  onProgress = () => {},
  cancelToken = { isCancelled: false }
}) {
  return new Promise((resolve, reject) => {
    // Check if output dir exists
    const outDir = path.dirname(outputPath);
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }

    // Try libx264 with veryfast preset for guaranteed stability and quality
    const filterComplex = '[0:v][1:v]overlay=0:0';

    const args = [
      '-y',
      '-i', sourceVideoPath,
      '-i', overlayPath,
      '-filter_complex', filterComplex,
      '-c:a', 'copy',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '20',
      '-pix_fmt', 'yuv420p',
      outputPath
    ];

    const proc = spawn('ffmpeg', args, { windowsHide: true });
    let stderrData = '';

    proc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      stderrData += text;

      // Parse FFmpeg time progress: time=00:00:05.42
      const timeMatch = text.match(/time=(\d+):(\d+):(\d+\.\d+)/);
      if (timeMatch && durationInSeconds > 0) {
        const hours = parseFloat(timeMatch[1]);
        const minutes = parseFloat(timeMatch[2]);
        const seconds = parseFloat(timeMatch[3]);
        const currentSeconds = hours * 3600 + minutes * 60 + seconds;
        const pct = Math.min(100, Math.round((currentSeconds / durationInSeconds) * 100));
        onProgress({ percent: pct, currentSeconds, totalSeconds: durationInSeconds });
      }
    });

    proc.on('error', (err) => {
      reject(new Error(`Failed to launch FFmpeg composite: ${err.message}`));
    });

    proc.on('close', (code) => {
      if (cancelToken.isCancelled) {
        try {
          if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
        } catch (e) {}
        return reject(new Error('Burned-in composite cancelled by user'));
      }

      if (code === 0) {
        resolve({
          outputPath,
          fileSize: fs.existsSync(outputPath) ? fs.statSync(outputPath).size : 0
        });
      } else {
        reject(
          new Error(`FFmpeg composite failed with exit code ${code}. Stderr: ${stderrData.slice(-500)}`)
        );
      }
    });

    if (cancelToken) {
      cancelToken.onCancel = () => {
        cancelToken.isCancelled = true;
        try {
          proc.kill('SIGKILL');
        } catch (e) {}
      };
    }
  });
}

module.exports = {
  getBrowserExecutable,
  getOrBuildBundle,
  renderCaptionOverlay,
  compositeBurnedInVideo
};
