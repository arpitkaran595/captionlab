const puppeteer = require('../server/node_modules/puppeteer-core');
const path = require('path');
const fs = require('fs');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\arpitkaran\\.gemini\\antigravity\\brain\\fab370cd-78fd-41dc-b6ba-974cc06ed92c';
const TEST_VIDEO = path.resolve(__dirname, '../tests/test_speech.mp4');

async function capture() {
  console.log('[*] Launching headless Chrome via puppeteer-core...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,920'],
    defaultViewport: { width: 1280, height: 920 }
  });

  const page = await browser.newPage();
  page.on('console', (msg) => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));

  console.log('[*] Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });

  // 1. Screenshot: Empty state
  await new Promise((r) => setTimeout(r, 1000));
  const shot1 = path.join(ARTIFACT_DIR, 'screenshot_empty.png');
  await page.screenshot({ path: shot1 });
  console.log('[OK] Saved empty state screenshot:', shot1);

  // 2. Upload video
  console.log('[*] Selecting video file for upload:', TEST_VIDEO);
  const fileInput = await page.$('input[type="file"]');
  await fileInput.uploadFile(TEST_VIDEO);

  // Wait for upload to complete, audio verified, and Generate button enabled
  console.log('[*] Waiting for upload and audio verification...');
  await page.waitForFunction(() => {
    const textOk = document.body.innerText.includes('Audio stream verified') || document.body.innerText.includes('test_speech.mp4');
    const btn = document.querySelector('button.btn-primary-action');
    return textOk && btn && !btn.disabled;
  }, { timeout: 25000 });

  await new Promise((r) => setTimeout(r, 800));
  const shot2 = path.join(ARTIFACT_DIR, 'screenshot_after_upload.png');
  await page.screenshot({ path: shot2 });
  console.log('[OK] Saved after-upload screenshot:', shot2);

  // 3. Start generation
  console.log('[*] Clicking "Generate Subtitles"...');
  await page.click('button.btn-primary-action');

  // Wait for generating state to appear (Cancel button or phase text)
  console.log('[*] Waiting for generating state (Cancel button)...');
  await page.waitForFunction(() => {
    return document.body.innerText.includes('Cancel') || document.body.innerText.includes('Extracting audio') || document.body.innerText.includes('Transcribing');
  }, { timeout: 15000 });

  await new Promise((r) => setTimeout(r, 600));
  const shot3 = path.join(ARTIFACT_DIR, 'screenshot_generating.png');
  await page.screenshot({ path: shot3 });
  console.log('[OK] Saved during-generation screenshot:', shot3);

  // 4. Wait for finished results
  console.log('[*] Awaiting transcription completion...');
  try {
    await page.waitForFunction(() => {
      const txt = document.body.innerText.toLowerCase();
      return txt.includes('total words') || txt.includes('test results') || txt.includes('welcome');
    }, { timeout: 45000 });
  } catch (err) {
    const debugText = await page.evaluate(() => document.body.innerText);
    console.log('[DEBUG PAGE TEXT]:\n', debugText);
    const debugShot = path.join(ARTIFACT_DIR, 'screenshot_debug.png');
    await page.screenshot({ path: debugShot });
    console.log('[DEBUG SHOT SAVED]:', debugShot);
    throw err;
  }

  await new Promise((r) => setTimeout(r, 1500));
  const shot4 = path.join(ARTIFACT_DIR, 'screenshot_finished.png');
  await page.screenshot({ path: shot4 });
  console.log('[OK] Saved finished results screenshot:', shot4);

  await browser.close();
  console.log('[ALL DONE] All 4 flow screenshots captured successfully!');
}

capture().catch((err) => {
  console.error('[ERROR]', err);
  process.exit(1);
});
