const path = require('path');
const fs = require('fs');
const puppeteer = require('../server/node_modules/puppeteer-core');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOTS_DIR = path.resolve(__dirname, '../docs/screenshots/phase2');
const ARTIFACTS_DIR = 'C:\\Users\\arpitkaran\\.gemini\\antigravity\\brain\\fab370cd-78fd-41dc-b6ba-974cc06ed92c';

fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

async function capture() {
  console.log('Launching Puppeteer to capture Phase 2 verification screenshots...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 960 });

  // Prepare a realistic demo job
  const jobId = 'screenshot_demo_job';
  const jobDir = path.resolve(__dirname, '../data/outputs', jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  const transcript = {
    version: '1.0',
    metadata: {
      filename: 'Citrine_Sample.mp4',
      duration: 50.08,
      model: 'large-v3-turbo',
      device: 'cuda',
      compute_type: 'int8_float16',
      language: 'hi',
      total_words: 10
    },
    words: [
      { word: 'बिजनेस', start: 0.3, end: 1.0, probability: 0.95 },
      { word: 'चल', start: 1.0, end: 1.3, probability: 0.98 },
      { word: 'रहा', start: 1.3, end: 1.6, probability: 0.99 },
      { word: 'था,', start: 1.6, end: 2.0, probability: 0.97 },
      { word: 'बट', start: 2.1, end: 2.5, probability: 0.85 },
      { word: 'प्रॉफिट', start: 2.5, end: 3.2, probability: 0.92 },
      { word: 'कम', start: 3.2, end: 3.6, probability: 0.45 },
      { word: 'था', start: 3.6, end: 4.0, probability: 0.99 },
      { word: 'और', start: 4.1, end: 4.5, probability: 0.98 },
      { word: 'खर्चे', start: 4.5, end: 5.0, probability: 0.96 }
    ],
    captions: [
      { id: 'c1', wordIndexes: [0, 1, 2, 3], locked: false },
      { id: 'c2', wordIndexes: [4, 5], locked: true },
      { id: 'c3', wordIndexes: [6, 7, 8, 9], locked: false }
    ]
  };
  fs.writeFileSync(path.join(jobDir, `${jobId}.json`), JSON.stringify(transcript, null, 2), 'utf-8');

  await page.goto(`http://localhost:3000/?job=${jobId}`, { waitUntil: 'networkidle2' });
  await page.waitForSelector('.word-chip', { timeout: 8000 });
  await new Promise(r => setTimeout(r, 600));

  // 1. Screenshot: Word Editor Modal
  await page.click('.word-chip');
  await page.waitForSelector('.word-editor-modal', { timeout: 3000 });
  await new Promise(r => setTimeout(r, 300));
  const s1Path = path.join(SCREENSHOTS_DIR, 'word_editor_inline.png');
  await page.screenshot({ path: s1Path });
  fs.copyFileSync(s1Path, path.join(ARTIFACTS_DIR, 'word_editor_inline.png'));
  console.log('Saved:', s1Path);

  // Close modal
  await page.keyboard.press('Escape');
  await page.waitForSelector('.word-editor-modal', { hidden: true });
  await new Promise(r => setTimeout(r, 300));

  // 2. Screenshot: Personal Glossary Modal
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(el => el.textContent.includes('Glossary'));
    if (b) b.click();
  });
  await page.waitForSelector('.glossary-modal', { timeout: 3000 });
  await new Promise(r => setTimeout(r, 300));
  const s2Path = path.join(SCREENSHOTS_DIR, 'personal_glossary.png');
  await page.screenshot({ path: s2Path });
  fs.copyFileSync(s2Path, path.join(ARTIFACTS_DIR, 'personal_glossary.png'));
  console.log('Saved:', s2Path);

  // Close modal by clicking ✕ button
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.glossary-modal button'));
    const b = btns.find(el => el.textContent.includes('✕'));
    if (b) b.click();
  });
  await page.waitForSelector('.glossary-modal', { hidden: true, timeout: 3000 });
  await new Promise(r => setTimeout(r, 300));

  // 3. Screenshot: Roman (Hinglish) Mode
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.script-mode-btn, button'));
    const b = btns.find(el => el.textContent.includes('Roman'));
    if (b) b.click();
  });
  await new Promise(r => setTimeout(r, 400));
  const s3Path = path.join(SCREENSHOTS_DIR, 'roman_hinglish_toggle.png');
  await page.screenshot({ path: s3Path });
  fs.copyFileSync(s3Path, path.join(ARTIFACTS_DIR, 'roman_hinglish_toggle.png'));
  console.log('Saved:', s3Path);

  // 4. Screenshot: Caption List View tab
  await page.evaluate(() => {
    const tabs = Array.from(document.querySelectorAll('.tab-btn'));
    const capTab = tabs.find(t => t.textContent.includes('Captions'));
    if (capTab) capTab.click();
  });
  await page.waitForSelector('.caption-item-card', { timeout: 4000 });
  await new Promise(r => setTimeout(r, 400));
  const s4Path = path.join(SCREENSHOTS_DIR, 'caption_list_view.png');
  await page.screenshot({ path: s4Path });
  fs.copyFileSync(s4Path, path.join(ARTIFACTS_DIR, 'caption_list_view.png'));
  console.log('Saved:', s4Path);

  // 5. Screenshot: Low-Confidence Review Modal
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const b = btns.find(el => el.textContent.includes('Review'));
    if (b) b.click();
  });
  await page.waitForSelector('.review-modal', { timeout: 3000 });
  await new Promise(r => setTimeout(r, 300));
  const s5Path = path.join(SCREENSHOTS_DIR, 'low_confidence_review.png');
  await page.screenshot({ path: s5Path });
  fs.copyFileSync(s5Path, path.join(ARTIFACTS_DIR, 'low_confidence_review.png'));
  console.log('Saved:', s5Path);

  await browser.close();
  console.log('All 5 screenshots captured successfully!');
}

capture().catch(err => {
  console.error('Screenshot capture failed:', err);
  process.exit(1);
});
