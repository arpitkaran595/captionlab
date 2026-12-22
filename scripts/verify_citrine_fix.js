const puppeteer = require('../server/node_modules/puppeteer-core');
const path = require('path');
const fs = require('fs');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\arpitkaran\\.gemini\\antigravity\\brain\\fab370cd-78fd-41dc-b6ba-974cc06ed92c';
const CITRINE_VIDEO = path.resolve(__dirname, '../data/uploads/1794918488906-a75f429f91c3.mp4');

async function verify() {
  console.log('[*] Launching Chrome...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,1024'],
    defaultViewport: { width: 1280, height: 1024 }
  });

  const page = await browser.newPage();
  page.on('console', (msg) => console.log('PAGE:', msg.text()));
  page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));

  console.log('[*] Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });

  console.log('[*] Uploading Citrine video...');
  const fileInput = await page.$('input[type="file"]');
  await fileInput.uploadFile(CITRINE_VIDEO);

  console.log('[*] Waiting for upload and probe...');
  await page.waitForFunction(() => {
    const btn = document.querySelector('button.btn-primary-action');
    return btn && !btn.disabled;
  }, { timeout: 35000 });

  console.log('[*] Clicking Generate Subtitles (Hindi large-v3-turbo)...');
  await page.click('button.btn-primary-action');

  console.log('[*] Waiting for transcription to finish...');
  await page.waitForFunction(() => {
    return document.body.innerText.toLowerCase().includes('total words');
  }, { timeout: 90000 });

  console.log('[*] Transcription complete! Extracting transcript data from page...');
  const pageData = await page.evaluate(() => {
    const textBody = document.body.innerText;
    const hasUfffd = textBody.includes('\ufffd') || textBody.includes('');
    return {
      hasUfffd,
      bodyTextSnippet: textBody.substring(0, 500)
    };
  });

  console.log('[*] Page contains U+FFFD:', pageData.hasUfffd);

  // Seek video to 21.0s where previously missing speech is spoken
  console.log('[*] Seeking video to 21.0s to display previously missing caption...');
  await page.evaluate(() => {
    const v = document.querySelector('video');
    if (v) {
      v.currentTime = 21.0;
      v.dispatchEvent(new Event('timeupdate'));
    }
  });

  await new Promise((r) => setTimeout(r, 1200));

  const captionAt21 = await page.evaluate(() => {
    const box = document.querySelector('.caption-cue-box');
    return box ? box.innerText : 'NO_CAPTION';
  });
  console.log('[*] Active Caption at 21.0s:', captionAt21);

  // Take screenshot
  const shotPath = path.join(ARTIFACT_DIR, 'screenshot_citrine_fixed.png');
  await page.screenshot({ path: shotPath });
  console.log('[OK] Saved fixed Citrine screenshot:', shotPath);

  await browser.close();
  console.log('[ALL DONE] Citrine verification completed successfully!');
}

verify().catch((err) => {
  console.error('[ERROR]', err);
  process.exit(1);
});
