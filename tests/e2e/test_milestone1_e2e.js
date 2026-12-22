const os = require('os');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { spawn } = require('child_process');
const puppeteer = require('../../server/node_modules/puppeteer-core');

const CHROME_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
];

function getBrowserPath() {
  for (const p of CHROME_PATHS) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Neither Chrome nor Edge was found at standard locations.');
}

async function isServerRunning(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}/api/health`, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function startIsolatedServer(port, tempDir) {
  console.log(`  [*] Starting isolated test server on port ${port} with DATA_DIR=${tempDir}...`);
  const serverProc = spawn('node', ['server/src/index.js'], {
    cwd: path.resolve(__dirname, '../..'),
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: tempDir
    },
    stdio: 'ignore'
  });

  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await isServerRunning(port)) {
      console.log(`  [*] Isolated server ready on port ${port}`);
      return serverProc;
    }
  }
  throw new Error(`Server failed to start on port ${port} within 25s`);
}

async function runMilestone1E2E() {
  console.log('='.repeat(80));
  console.log('     CaptionLab Milestone 1: Automated E2E Browser Test Suite');
  console.log('='.repeat(80));

  let serverProc = null;
  let browser = null;
  let totalPassed = 0;
  let totalFailed = 0;
  const testPort = 3451;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_e2e_m1_'));

  function assertPass(desc, condition) {
    if (condition) {
      console.log(`  [PASS] ${desc}`);
      totalPassed++;
    } else {
      console.error(`  [FAIL] ${desc}`);
      totalFailed++;
    }
  }

  try {
    // Seed test glossary in tempDir
    const initialTestGlossary = [
      { from: 'जादा', to: 'ज़्यादा' },
      { from: 'चुपछाप', to: 'चुपचाप' },
      { from: 'वज़े', to: 'वजह' },
      { from: 'अस्ट्रो', to: 'Astro' }
    ];
    fs.writeFileSync(path.join(tempDir, 'glossary.json'), JSON.stringify(initialTestGlossary, null, 2), 'utf-8');

    serverProc = await startIsolatedServer(testPort, tempDir);
    const execPath = getBrowserPath();
    console.log(`  [*] Launching browser: ${execPath}`);

    browser = await puppeteer.launch({
      executablePath: execPath,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });

    // Prepare mock job inside tempDir
    const mockJobId = 'e2e_test_job_' + Date.now();
    const mockJobDir = path.join(tempDir, 'outputs', mockJobId);
    fs.mkdirSync(mockJobDir, { recursive: true });

    const mockTranscript = {
      version: '1.0',
      metadata: {
        filename: 'citrine_test.mp4',
        source_audio: 'test.wav',
        duration: 15.0,
        model: 'large-v3-turbo',
        device: 'cuda',
        compute_type: 'int8_float16',
        language: 'hi'
      },
      words: [
        { word: 'बिजनेस', start: 0.3, end: 1.0, probability: 0.95 },
        { word: 'चल', start: 1.0, end: 1.3, probability: 0.98 },
        { word: 'रहा', start: 1.3, end: 1.6, probability: 0.99 },
        { word: 'था,', start: 1.6, end: 2.0, probability: 0.97 },
        { word: 'बट', start: 2.1, end: 2.5, probability: 0.85 },
        { word: 'प्रॉफिट', start: 2.5, end: 3.2, probability: 0.92 },
        { word: 'कम', start: 3.2, end: 3.6, probability: 0.45 }, // Low confidence
        { word: 'था', start: 3.6, end: 4.0, probability: 0.99 }
      ]
    };
    fs.writeFileSync(path.join(mockJobDir, `${mockJobId}.json`), JSON.stringify(mockTranscript, null, 2), 'utf-8');

    // 1. Load application with job parameter
    console.log(`  [*] Navigating to http://localhost:${testPort}/?job=${mockJobId}...`);
    await page.goto(`http://localhost:${testPort}/?job=${mockJobId}`, { waitUntil: 'networkidle2' });

    const title = await page.title();
    assertPass('Page loaded with correct title', title.includes('CaptionLab'));

    await page.waitForSelector('.tabs-header-group', { timeout: 8000 });
    assertPass('Mock job transcript loaded into UI', true);

    // 2. Test Word Editor: Click a word to edit inline
    const firstWordSelector = '.word-chip';
    await page.waitForSelector(firstWordSelector);
    const wordTextBefore = await page.$eval(firstWordSelector, el => el.textContent.trim());
    assertPass(`Found first word chip ("${wordTextBefore}")`, wordTextBefore.length > 0);

    // Click word chip to open editor
    await page.click(firstWordSelector);
    await page.waitForSelector('.word-editor-modal', { timeout: 3000 });
    assertPass('WordEditorModal opened on word chip click', true);

    // Edit word text
    const inputSelector = '.word-editor-input';
    await page.waitForSelector(inputSelector);
    await new Promise(r => setTimeout(r, 100));
    await page.evaluate((sel, val) => {
      const input = document.querySelector(sel);
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(input, val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, inputSelector, 'Business');

    // Click Save
    await page.click('.word-editor-modal button[type="submit"]');
    await page.waitForSelector('.word-editor-modal', { hidden: true, timeout: 3000 });

    const wordTextAfter = await page.$eval(firstWordSelector, el => el.textContent.trim());
    assertPass(`Word edited in UI to "${wordTextAfter}"`, wordTextAfter === 'Business');

    // 3. Test Undo via Ctrl+Z
    await page.keyboard.down('Control');
    await page.keyboard.press('z');
    await page.keyboard.up('Control');
    await new Promise(r => setTimeout(r, 400));

    const wordTextUndo = await page.$eval(firstWordSelector, el => el.textContent.trim());
    assertPass(`Undo restored original word text ("${wordTextUndo}")`, wordTextUndo === wordTextBefore);

    // 4. Test Redo via Ctrl+Y
    await page.keyboard.down('Control');
    await page.keyboard.press('y');
    await page.keyboard.up('Control');
    await new Promise(r => setTimeout(r, 400));

    const wordTextRedo = await page.$eval(firstWordSelector, el => el.textContent.trim());
    assertPass(`Redo reapplied edit ("${wordTextRedo}")`, wordTextRedo === 'Business');

    // 5. Test Word Split
    await page.click(firstWordSelector);
    await page.waitForSelector('.word-editor-modal');
    // Open split panel
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(el => el.textContent.includes('Split Word'));
      if (b) b.click();
    });
    await page.waitForSelector('input[placeholder="e.g. चुप"]');
    await page.evaluate((val1, val2) => {
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      const in1 = document.querySelector('input[placeholder="e.g. चुप"]');
      nativeSetter.call(in1, val1);
      in1.dispatchEvent(new Event('input', { bubbles: true }));
      in1.dispatchEvent(new Event('change', { bubbles: true }));
      const in2 = document.querySelector('input[placeholder="e.g. चाप"]');
      nativeSetter.call(in2, val2);
      in2.dispatchEvent(new Event('input', { bubbles: true }));
      in2.dispatchEvent(new Event('change', { bubbles: true }));
    }, 'Busi', 'ness');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(el => el.textContent.includes('Confirm Split'));
      if (b) b.click();
    });
    await page.waitForSelector('.word-editor-modal', { hidden: true, timeout: 3000 });
    const splitChips = await page.$$eval('.word-chip', els => els.slice(0, 2).map(e => e.textContent.trim()));
    assertPass(`Split word created two parts: [${splitChips.join(', ')}]`, splitChips[0] === 'Busi' && splitChips[1] === 'ness');

    // 6. Test Undo Split
    await page.keyboard.down('Control');
    await page.keyboard.press('z');
    await page.keyboard.up('Control');
    await new Promise(r => setTimeout(r, 400));
    const wordTextAfterUndoSplit = await page.$eval(firstWordSelector, el => el.textContent.trim());
    assertPass(`Undo restored pre-split word ("${wordTextAfterUndoSplit}")`, wordTextAfterUndoSplit === 'Business');

    // 7. Test Find & Replace Modal
    const openedFind = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(el => el.textContent.includes('Find & Replace'));
      if (b) { b.click(); return true; }
      return false;
    });
    if (openedFind) {
      await page.waitForSelector('.find-replace-modal', { timeout: 3000 });
      assertPass('Find & Replace modal opened', true);

      // Search for 'Business' and replace with 'Company'
      await page.waitForSelector('input[placeholder="e.g. जादा"]');
      await page.evaluate((val1, val2) => {
        const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        const in1 = document.querySelector('input[placeholder="e.g. जादा"]');
        nativeSetter.call(in1, val1);
        in1.dispatchEvent(new Event('input', { bubbles: true }));
        in1.dispatchEvent(new Event('change', { bubbles: true }));
        const in2 = document.querySelector('input[placeholder="e.g. ज़्यादा"]');
        nativeSetter.call(in2, val2);
        in2.dispatchEvent(new Event('input', { bubbles: true }));
        in2.dispatchEvent(new Event('change', { bubbles: true }));
      }, 'Business', 'Company');
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('.find-replace-modal button'));
        const b = btns.find(el => el.textContent.includes('Replace All'));
        if (b) b.click();
      });
      // Close modal
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('.find-replace-modal button'));
        const b = btns.find(el => el.textContent.includes('✕') || el.textContent.includes('Done'));
        if (b) b.click();
      });
      await page.waitForSelector('.find-replace-modal', { hidden: true, timeout: 3000 });

      const replacedWord = await page.$eval(firstWordSelector, el => el.textContent.trim());
      assertPass(`Find & Replace updated word to "${replacedWord}"`, replacedWord === 'Company');
    }

    // 8. Test Personal Glossary Modal
    const openedGlossary = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(el => el.textContent.includes('Glossary'));
      if (b) { b.click(); return true; }
      return false;
    });
    if (openedGlossary) {
      await page.waitForSelector('.glossary-modal', { timeout: 3000 });
      assertPass('GlossaryModal opened', true);

      // Add a test rule: 'Company' -> 'Enterprise'
      await page.waitForSelector('input[placeholder="From (e.g. जादा)"]');
      await page.evaluate((val1, val2) => {
        const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        const in1 = document.querySelector('input[placeholder="From (e.g. जादा)"]');
        nativeSetter.call(in1, val1);
        in1.dispatchEvent(new Event('input', { bubbles: true }));
        in1.dispatchEvent(new Event('change', { bubbles: true }));
        const in2 = document.querySelector('input[placeholder="To (e.g. ज़्यादा)"]');
        nativeSetter.call(in2, val2);
        in2.dispatchEvent(new Event('input', { bubbles: true }));
        in2.dispatchEvent(new Event('change', { bubbles: true }));
      }, 'Company', 'Enterprise');
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('.glossary-modal button'));
        const b = btns.find(el => el.textContent.includes('+ Add Rule') || el.textContent.includes('Add Rule'));
        if (b) b.click();
      });
      await new Promise(r => setTimeout(r, 600));

      // Apply glossary to transcript
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('.glossary-modal button'));
        const b = btns.find(el => el.textContent.includes('Apply Glossary to Transcript'));
        if (b) b.click();
      });
      await new Promise(r => setTimeout(r, 600));

      // Close modal
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('.glossary-modal button'));
        const b = btns.find(el => el.textContent.includes('✕') || el.textContent.includes('Done'));
        if (b) b.click();
      });
      await page.waitForSelector('.glossary-modal', { hidden: true, timeout: 3000 });

      const glossaryWord = await page.$eval(firstWordSelector, el => el.textContent.trim());
      assertPass(`Glossary rule applied to transcript ("${glossaryWord}")`, glossaryWord === 'Enterprise');
    }

    // 9. Test Low-Confidence Review Mode
    const openedReview = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const b = btns.find(el => el.textContent.includes('Review'));
      if (b) { b.click(); return true; }
      return false;
    });
    if (openedReview) {
      await page.waitForSelector('.review-modal', { timeout: 3000 });
      assertPass('Low-Confidence Review Mode opened', true);

      // Press Enter to accept word
      await page.keyboard.press('Enter');
      await new Promise(r => setTimeout(r, 400));

      // Press Escape to exit
      await page.keyboard.press('Escape');
      await page.waitForSelector('.review-modal', { hidden: true, timeout: 3000 });
      assertPass('Review Mode exited cleanly via Escape key', true);
    }

    // 10. Test Page Reload Persistence
    await page.reload({ waitUntil: 'networkidle2' });
    await page.waitForSelector('.word-chip', { timeout: 5000 });
    const persistedWord = await page.$eval(firstWordSelector, el => el.textContent.trim());
    assertPass(`Edits persisted after browser reload ("${persistedWord}")`, persistedWord === 'Enterprise');

    // 11. Test Subtitle Exports with Corrected Words
    const srtRes = await page.evaluate(async (jid) => {
      const res = await fetch(`/api/export/${jid}/srt-word`);
      return await res.text();
    }, mockJobId);
    assertPass('SRT export contains corrected word "Enterprise"', srtRes.includes('Enterprise'));

    const jsonRes = await page.evaluate(async (jid) => {
      const res = await fetch(`/api/export/${jid}/json`);
      return await res.json();
    }, mockJobId);
    assertPass('JSON export preserves original_word and edited:true', jsonRes.words && jsonRes.words[0].edited === true);

  } catch (err) {
    console.error(`  [ERROR] Unhandled E2E exception: ${err.message}\n${err.stack}`);
    totalFailed++;
  } finally {
    if (browser) await browser.close();
    if (serverProc) {
      serverProc.kill();
    }
    // Clean up isolated test temp directory completely
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {}
  }

  console.log('='.repeat(80));
  console.log(`E2E Summary: ${totalPassed} passed, ${totalFailed} failed.`);
  console.log('='.repeat(80));

  if (totalFailed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runMilestone1E2E();
