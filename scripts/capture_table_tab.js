const puppeteer = require('../server/node_modules/puppeteer-core');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\arpitkaran\\.gemini\\antigravity\\brain\\fab370cd-78fd-41dc-b6ba-974cc06ed92c';

async function captureTable() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,920'],
    defaultViewport: { width: 1280, height: 920 }
  });

  const page = await browser.newPage();
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });

  // Upload video
  const fileInput = await page.$('input[type="file"]');
  await fileInput.uploadFile(path.resolve(__dirname, '../tests/test_speech.mp4'));

  await page.waitForFunction(() => {
    const btn = document.querySelector('button.btn-primary');
    return btn && !btn.disabled;
  }, { timeout: 20000 });

  // Generate
  await page.click('button.btn-primary');

  // Wait for completed result
  await page.waitForFunction(() => {
    return document.body.innerText.includes('3. TEST RESULTS') || document.body.innerText.includes('TOTAL WORDS');
  }, { timeout: 60000 });

  await new Promise((r) => setTimeout(r, 1000));

  // Switch to Table tab
  const buttons = await page.$$('button.tab-btn');
  for (const b of buttons) {
    const text = await page.evaluate(el => el.innerText, b);
    if (text.trim() === 'Table') {
      await b.click();
      break;
    }
  }

  await new Promise((r) => setTimeout(r, 800));
  const shot = path.join(ARTIFACT_DIR, 'screenshot_table_tab.png');
  await page.screenshot({ path: shot });
  console.log('[OK] Saved table tab screenshot:', shot);

  await browser.close();
}

captureTable().catch(console.error);
