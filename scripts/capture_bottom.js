const puppeteer = require('../server/node_modules/puppeteer-core');
const path = require('path');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ARTIFACT_DIR = 'C:\\Users\\arpitkaran\\.gemini\\antigravity\\brain\\fab370cd-78fd-41dc-b6ba-974cc06ed92c';

async function captureBottom() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,1050'],
    defaultViewport: { width: 1280, height: 1050 }
  });

  const page = await browser.newPage();
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });

  // Click on the completed run in Session History to load it instantly
  await page.evaluate(() => {
    const runBtn = document.querySelector('.history-item, .history-item-btn, [class*="history"]');
    if (runBtn) runBtn.click();
  });

  await new Promise(r => setTimeout(r, 1200));

  // Scroll down so Video Export Card & Styling panel are centered
  await page.evaluate(() => {
    window.scrollBy(0, 500);
  });
  await new Promise(r => setTimeout(r, 800));

  const shot = path.join(ARTIFACT_DIR, 'screenshot_export_panel.png');
  await page.screenshot({ path: shot });
  console.log('[OK] Saved export panel screenshot:', shot);

  await browser.close();
}

captureBottom().catch(console.error);
