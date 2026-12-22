const puppeteer = require('../server/node_modules/puppeteer-core');
const path = require('path');
const fs = require('fs');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\arpitkaran\\.gemini\\antigravity\\brain\\fab370cd-78fd-41dc-b6ba-974cc06ed92c';
const TEST_VIDEO = path.resolve(__dirname, '../tests/test_hindi.mp4');

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function capture() {
  console.log('[*] Launching headless Chrome via puppeteer-core...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,950'],
    defaultViewport: { width: 1280, height: 950 }
  });

  const page = await browser.newPage();
  page.on('console', (msg) => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));

  console.log('[*] Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });

  // Upload video
  console.log('[*] Selecting video for upload:', TEST_VIDEO);
  const fileInput = await page.$('input[type="file"]');
  await fileInput.uploadFile(TEST_VIDEO);

  // Wait for upload & audio probe, and Generate button to become enabled
  console.log('[*] Waiting for upload verification...');
  await page.waitForFunction(() => {
    const btn = document.querySelector('button.btn-primary-action');
    return btn && !btn.disabled;
  }, { timeout: 25000 });

  // Select GPU device if auto fell back to CPU due to temporary host load
  console.log('[*] Ensuring GPU device is selected...');
  await page.evaluate(() => {
    const deviceSelects = Array.from(document.querySelectorAll('select'));
    const deviceSelect = deviceSelects.find(s => Array.from(s.options).some(o => o.value === 'gpu'));
    if (deviceSelect) {
      deviceSelect.value = 'gpu';
      deviceSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });

  await sleep(500);

  // Click Generate Subtitles
  console.log('[*] Clicking Generate Subtitles...');
  await page.click('button.btn-primary-action');

  try {
    await page.waitForFunction(() => {
      return document.body.innerText.includes('Total Words') || document.body.innerText.includes('Test Results');
    }, { timeout: 30000 });
  } catch (err) {
    const debugShot = path.join(ARTIFACT_DIR, 'screenshot_debug_timeout.png');
    await page.screenshot({ path: debugShot });
    const bodyText = await page.evaluate(() => document.body.innerText);
    console.log('PAGE TEXT ON TIMEOUT:\n', bodyText);
    throw err;
  }

  console.log('[OK] Transcription complete!');
  await sleep(1500);

  // Click a word chip in the transcript table to seek the video and display the live Remotion caption
  console.log('[*] Clicking first transcript word to display caption overlay in Remotion preview...');
  await page.evaluate(() => {
    const chip = document.querySelector('.transcript-table tr') || document.querySelector('.transcript-word-chip');
    if (chip) chip.click();
  });

  await sleep(1000);

  // Take screenshot of the Remotion Player with live caption and Styling card
  const shot1 = path.join(ARTIFACT_DIR, 'screenshot_remotion_preview_and_styles.png');
  await page.screenshot({ path: shot1 });
  console.log('[OK] Saved Remotion preview & styles screenshot:', shot1);

  // Scroll down to the Video Export card
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  await sleep(600);

  const shot2 = path.join(ARTIFACT_DIR, 'screenshot_video_export_card.png');
  await page.screenshot({ path: shot2 });
  console.log('[OK] Saved Video Export card screenshot:', shot2);

  await browser.close();
}

capture().catch((e) => {
  console.error('[FAILED]', e);
  process.exit(1);
});
