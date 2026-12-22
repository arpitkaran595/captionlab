const { bundle } = require('../server/node_modules/@remotion/bundler');
const { renderMedia, selectComposition } = require('../server/node_modules/@remotion/renderer');
const path = require('path');
const fs = require('fs');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function testRender() {
  const entryPoint = path.resolve(__dirname, '../remotion/index.js');
  console.log('[*] Bundling...');
  const bundleLocation = await bundle({
    entryPoint,
    webpackOverride: (config) => {
      config.resolve = config.resolve || {};
      config.resolve.modules = [
        path.resolve(__dirname, '../server/node_modules'),
        path.resolve(__dirname, '../client/node_modules'),
        'node_modules'
      ];
      return config;
    }
  });

  const testCaptions = [
    {
      start: 0.2,
      end: 1.8,
      text: 'बिजनेस चल तो रहा था',
      words: [
        { word: 'बिजनेस', start: 0.2, end: 0.6 },
        { word: 'चल', start: 0.6, end: 0.9 },
        { word: 'तो', start: 0.9, end: 1.2 },
        { word: 'रहा', start: 1.2, end: 1.5 },
        { word: 'था', start: 1.5, end: 1.8 }
      ]
    }
  ];

  const inputProps = {
    captions: testCaptions,
    styleSettings: {
      preset: 'bold-yellow',
      fontFamily: 'Noto Sans Devanagari',
      fontSizePercent: 6,
      hasStroke: true,
      strokeColor: '#000000',
      strokeWidth: 3,
      position: 'bottom'
    },
    videoWidth: 1080,
    videoHeight: 1920,
    durationInFrames: 60,
    fps: 30
  };

  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: 'Captions',
    inputProps,
    chromiumOptions: {
      executablePath: CHROME_PATH
    }
  });

  // 1. Render WebM VP9 (with alpha)
  const outWebm = path.resolve(__dirname, '../data/temp/test_overlay.webm');
  console.log('[*] Rendering WebM VP9 overlay (transparent)...');
  const t0 = Date.now();
  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: 'vp9',
    imageFormat: 'png',
    pixelFormat: 'yuva420p',
    outputLocation: outWebm,
    inputProps,
    concurrency: 2,
    chromiumOptions: {
      executablePath: CHROME_PATH
    },
    onProgress: ({ progress }) => {
      process.stdout.write(`\rWebM Render: ${Math.round(progress * 100)}%`);
    }
  });
  console.log(`\n[OK] WebM rendered in ${(Date.now() - t0) / 1000}s -> ${outWebm} (Size: ${fs.statSync(outWebm).size} bytes)`);

  // 2. Render ProRes 4444 (with alpha)
  const outProRes = path.resolve(__dirname, '../data/temp/test_overlay.mov');
  console.log('[*] Rendering ProRes 4444 overlay (transparent)...');
  const t1 = Date.now();
  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: 'prores',
    proResProfile: '4444',
    imageFormat: 'png',
    pixelFormat: 'yuva444p10le',
    outputLocation: outProRes,
    inputProps,
    concurrency: 2,
    chromiumOptions: {
      executablePath: CHROME_PATH
    },
    onProgress: ({ progress }) => {
      process.stdout.write(`\rProRes Render: ${Math.round(progress * 100)}%`);
    }
  });
  console.log(`\n[OK] ProRes rendered in ${(Date.now() - t1) / 1000}s -> ${outProRes} (Size: ${fs.statSync(outProRes).size} bytes)`);
}

testRender().catch((e) => {
  console.error('[FAILED]', e);
  process.exit(1);
});
