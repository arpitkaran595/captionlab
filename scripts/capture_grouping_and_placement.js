const puppeteer = require('../server/node_modules/puppeteer-core');
const path = require('path');
const fs = require('fs');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\arpitkaran\\.gemini\\antigravity\\brain\\fab370cd-78fd-41dc-b6ba-974cc06ed92c';
const LANDSCAPE_VIDEO = path.resolve(__dirname, '../tests/test_speech.mp4');
const PORTRAIT_VIDEO = path.resolve(__dirname, '../tests/test_phone_portrait.mp4');

async function run() {
  console.log('[*] Launching Chrome...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,980'],
    defaultViewport: { width: 1280, height: 980 }
  });

  const page = await browser.newPage();
  page.on('console', (msg) => console.log('PAGE:', msg.text()));
  page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));

  console.log('[*] Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });

  // ==========================================
  // PART 1: TEST LANDSCAPE VIDEO
  // ==========================================
  console.log('\n--- 1. Testing Landscape Video ---');
  const fileInput1 = await page.$('input[type="file"]');
  await fileInput1.uploadFile(LANDSCAPE_VIDEO);

  console.log('[*] Waiting for landscape upload & probe...');
  await page.waitForFunction(() => {
    const textOk = document.body.innerText.includes('test_speech.mp4');
    const btn = document.querySelector('button.btn-primary-action');
    return textOk && btn && !btn.disabled;
  }, { timeout: 25000 });

  console.log('[*] Starting transcription for landscape...');
  await page.click('button.btn-primary-action');

  console.log('[*] Waiting for transcription completion...');
  await page.waitForFunction(() => {
    return document.body.innerText.toLowerCase().includes('total words');
  }, { timeout: 45000 });

  // Seek video to 1.2s where speech is spoken so caption is visible
  console.log('[*] Seeking video to 1.2s to trigger active caption...');
  await page.evaluate(() => {
    const v = document.querySelector('video');
    if (v) {
      v.currentTime = 1.2;
      v.dispatchEvent(new Event('timeupdate'));
    }
  });

  await new Promise((r) => setTimeout(r, 1200));

  // Take screenshot of landscape preview
  const landscapeShot = path.join(ARTIFACT_DIR, 'screenshot_preview_landscape.png');
  await page.screenshot({ path: landscapeShot });
  console.log('[OK] Saved Landscape preview screenshot:', landscapeShot);

  // Check caption overlay element and its coordinates
  const landscapeLayout = await page.evaluate(() => {
    const video = document.querySelector('.video-player-element');
    const captionLayer = document.querySelector('.caption-frame-layer');
    const captionBox = document.querySelector('.caption-cue-box');
    const vRect = video ? video.getBoundingClientRect() : null;
    const lRect = captionLayer ? captionLayer.getBoundingClientRect() : null;
    const bRect = captionBox ? captionBox.getBoundingClientRect() : null;
    const captionText = captionBox ? captionBox.innerText : null;

    return {
      videoElem: vRect ? { w: vRect.width, h: vRect.height } : null,
      renderedRect: lRect ? { top: lRect.top, left: lRect.left, w: lRect.width, h: lRect.height } : null,
      captionBox: bRect ? { w: bRect.width, h: bRect.height, top: bRect.top } : null,
      captionText
    };
  });
  console.log('[*] Landscape layout measurements:', JSON.stringify(landscapeLayout, null, 2));

  // ==========================================
  // PART 2: TEST CAPTION GROUPING CONTROL (LIVE)
  // ==========================================
  console.log('\n--- 2. Testing Live Caption Grouping Control ---');
  // Select Max words = 1
  await page.select('select[title="Max words per caption (1 to 8)"]', '1');
  await new Promise((r) => setTimeout(r, 600));

  const textAfterWords1 = await page.evaluate(() => {
    const box = document.querySelector('.caption-cue-box');
    return box ? box.innerText : '';
  });
  console.log('[*] Caption text with maxWords=1:', textAfterWords1);

  // Reset Max words = 3
  await page.select('select[title="Max words per caption (1 to 8)"]', '3');
  await new Promise((r) => setTimeout(r, 600));

  // ==========================================
  // PART 3: TEST PHONE PORTRAIT VIDEO
  // ==========================================
  console.log('\n--- 3. Testing Phone Portrait Video (with rotation tag) ---');
  // Click "Change video"
  const changeBtn = await page.$('button.upload-change-btn');
  if (changeBtn) {
    await changeBtn.click();
    await new Promise((r) => setTimeout(r, 800));
  }

  const fileInput2 = await page.$('input[type="file"]');
  await fileInput2.uploadFile(PORTRAIT_VIDEO);

  console.log('[*] Waiting for portrait upload & probe...');
  await page.waitForFunction(() => {
    const textOk = document.body.innerText.includes('test_phone_portrait.mp4');
    const btn = document.querySelector('button.btn-primary-action');
    return textOk && btn && !btn.disabled;
  }, { timeout: 25000 });

  console.log('[*] Starting transcription for portrait...');
  await page.click('button.btn-primary-action');

  console.log('[*] Waiting for transcription completion...');
  await page.waitForFunction(() => {
    return document.body.innerText.toLowerCase().includes('total words');
  }, { timeout: 45000 });

  // Seek video to 1.2s to trigger active caption
  console.log('[*] Seeking portrait video to 1.2s...');
  await page.evaluate(() => {
    const v = document.querySelector('video');
    if (v) {
      v.currentTime = 1.2;
      v.dispatchEvent(new Event('timeupdate'));
    }
  });

  await new Promise((r) => setTimeout(r, 1200));

  // Take screenshot of portrait preview
  const portraitShot = path.join(ARTIFACT_DIR, 'screenshot_preview_portrait.png');
  await page.screenshot({ path: portraitShot });
  console.log('[OK] Saved Portrait preview screenshot:', portraitShot);

  // Check portrait overlay element and its coordinates
  const portraitLayout = await page.evaluate(() => {
    const video = document.querySelector('.video-player-element');
    const captionLayer = document.querySelector('.caption-frame-layer');
    const captionBox = document.querySelector('.caption-cue-box');
    const vRect = video ? video.getBoundingClientRect() : null;
    const lRect = captionLayer ? captionLayer.getBoundingClientRect() : null;
    const bRect = captionBox ? captionBox.getBoundingClientRect() : null;
    const captionText = captionBox ? captionBox.innerText : null;

    return {
      videoElem: vRect ? { w: vRect.width, h: vRect.height } : null,
      renderedRect: lRect ? { top: lRect.top, left: lRect.left, w: lRect.width, h: lRect.height } : null,
      captionBox: bRect ? { w: bRect.width, h: bRect.height, top: bRect.top } : null,
      captionText
    };
  });
  console.log('[*] Portrait layout measurements:', JSON.stringify(portraitLayout, null, 2));

  await browser.close();
  console.log('\n[SUCCESS] All landscape and portrait verification completed!');
}

run().catch((err) => {
  console.error('[FAILED]', err);
  process.exit(1);
});
