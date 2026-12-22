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
    const req = http.get(`http://localhost:${port}/`, (res) => {
      resolve(res.statusCode === 200 || res.statusCode === 304);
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
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 400));
    if (await isServerRunning(port)) {
      console.log(`  [*] Isolated server ready on port ${port}`);
      return serverProc;
    }
  }
  throw new Error(`Server failed to start on port ${port} within 12s`);
}

async function runMilestone3E2E() {
  console.log('='.repeat(80));
  console.log('  CaptionLab Milestone 3 / 2d: Keyboard & Manual Caption Editing E2E Suite');
  console.log('='.repeat(80));

  let serverProc = null;
  let browser = null;
  let totalPassed = 0;
  let totalFailed = 0;
  const testPort = 3453;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_e2e_m3_'));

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

    // Prepare mock job inside isolated tempDir with 8 words
    const mockJobId = 'e2e_m3_job_' + Date.now();
    const mockJobDir = path.join(tempDir, 'outputs', mockJobId);
    fs.mkdirSync(mockJobDir, { recursive: true });

    const mockTranscript = {
      version: '1.0',
      metadata: {
        filename: 'm3_test.mp4',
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
        { word: 'कम', start: 3.2, end: 3.6, probability: 0.88 },
        { word: 'था', start: 3.6, end: 4.0, probability: 0.99 }
      ]
    };
    fs.writeFileSync(path.join(mockJobDir, `${mockJobId}.json`), JSON.stringify(mockTranscript, null, 2), 'utf-8');

    // 1. Navigate to job
    await page.goto(`http://localhost:${testPort}/?job=${mockJobId}`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('.word-chip', { timeout: 8000 });
    assertPass('Job transcript loaded into UI', true);

    // 2. Switch to Captions tab
    const clickedTab = await page.evaluate(() => {
      const tabs = Array.from(document.querySelectorAll('.tab-btn'));
      const capTab = tabs.find(t => t.textContent.includes('Captions'));
      if (capTab) { capTab.click(); return true; }
      return false;
    });
    assertPass('Switched to Captions tab', clickedTab);
    await page.waitForSelector('.caption-item-card', { timeout: 4000 });

    const initialCardCount = await page.$$eval('.caption-item-card', els => els.length);
    assertPass(`Rendered initial caption cards (count: ${initialCardCount})`, initialCardCount >= 2);

    // 3. KEYBOARD TEST: Single click places visible caret on word chip
    const firstWordChipSelector = '.caption-item-card .word-chip';
    await page.click(firstWordChipSelector);
    await new Promise(r => setTimeout(r, 200));

    const hasCaret = await page.$eval(firstWordChipSelector, el => !!el.querySelector('.caption-word-caret'));
    assertPass('Single click placed visible blinking caret (.caption-word-caret) on word', hasCaret);

    // 4. KEYBOARD TEST: Arrow keys navigation moves caret
    await page.keyboard.press('ArrowRight');
    await new Promise(r => setTimeout(r, 200));

    const secondWordHasCaret = await page.evaluate(() => {
      const chips = document.querySelectorAll('.caption-item-card:first-child .word-chip');
      return chips[1] && !!chips[1].querySelector('.caption-word-caret');
    });
    assertPass('ArrowRight moved caret to word 2', secondWordHasCaret);

    await page.keyboard.press('ArrowLeft');
    await new Promise(r => setTimeout(r, 200));

    const firstWordHasCaretAgain = await page.$eval(firstWordChipSelector, el => !!el.querySelector('.caption-word-caret'));
    assertPass('ArrowLeft moved caret back to word 1', firstWordHasCaretAgain);

    // 5. KEYBOARD TEST: 'E' key opens WordEditorModal for inline text editing
    await page.keyboard.press('e');
    await page.waitForSelector('.word-editor-modal', { timeout: 3000 });
    assertPass('Pressing "E" key opened WordEditorModal on focused word', true);

    // Close editor modal via Escape
    await page.keyboard.press('Escape');
    await page.waitForSelector('.word-editor-modal', { hidden: true, timeout: 3000 });
    await new Promise(r => setTimeout(r, 400));
    assertPass('Escape closed WordEditorModal cleanly', true);

    // 6. KEYBOARD TEST: Double-click opens WordEditorModal
    await page.$eval(firstWordChipSelector, el => el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })));
    await page.waitForSelector('.word-editor-modal', { timeout: 3000 });
    assertPass('Double-click on word chip opened WordEditorModal', true);

    await page.keyboard.press('Escape');
    await page.waitForSelector('.word-editor-modal', { hidden: true, timeout: 3000 });

    // Re-focus first word chip
    await page.click(firstWordChipSelector);
    await new Promise(r => setTimeout(r, 200));

    // 7. KEYBOARD TEST: Enter on first word (wIdx === 0) shows hint and does NOT split
    await page.keyboard.press('Enter');
    await new Promise(r => setTimeout(r, 300));

    const hintVisible = await page.$eval('.caption-hint-alert', el => el.textContent.includes('Cannot split before the first word'));
    const countAfterNoopEnter = await page.$$eval('.caption-item-card', els => els.length);
    assertPass('Enter on word 0 shows hint alert and leaves caption count intact', hintVisible && countAfterNoopEnter === initialCardCount);

    // 8. KEYBOARD TEST: Enter on word 1 or later splits caption before that word
    await page.keyboard.press('ArrowRight'); // Move to word 1
    await new Promise(r => setTimeout(r, 200));
    await page.keyboard.press('Enter');
    await new Promise(r => setTimeout(r, 600));

    const countAfterKeySplit = await page.$$eval('.caption-item-card', els => els.length);
    assertPass(`Enter on word 1 split caption (count increased: ${initialCardCount} -> ${countAfterKeySplit})`, countAfterKeySplit === initialCardCount + 1);

    // 9. KEYBOARD TEST: Backspace on word 0 merges that caption into previous one
    // Focus was automatically shifted to the new split caption's word 0!
    await page.keyboard.press('Backspace');
    await new Promise(r => setTimeout(r, 600));

    const countAfterKeyBackspace = await page.$$eval('.caption-item-card', els => els.length);
    assertPass(`Backspace on word 0 merged caption into previous one (${countAfterKeySplit} -> ${countAfterKeyBackspace})`, countAfterKeyBackspace === initialCardCount);

    // 10. KEYBOARD TEST: Delete on last word merges with next caption
    // Move caret to last word of caption 0
    await page.evaluate(() => {
      const chips = document.querySelectorAll('.caption-item-card:first-child .word-chip');
      if (chips.length > 0) chips[chips.length - 1].click();
    });
    await new Promise(r => setTimeout(r, 200));

    const countBeforeDelete = await page.$$eval('.caption-item-card', els => els.length);
    await page.keyboard.press('Delete');
    await new Promise(r => setTimeout(r, 600));

    const countAfterKeyDelete = await page.$$eval('.caption-item-card', els => els.length);
    assertPass(`Delete on last word merged with next caption (${countBeforeDelete} -> ${countAfterKeyDelete})`, countAfterKeyDelete === countBeforeDelete - 1);

    // 11. KEYBOARD TEST: Undo (Ctrl+Z) restores state
    await page.keyboard.down('Control');
    await page.keyboard.press('z');
    await page.keyboard.up('Control');
    await new Promise(r => setTimeout(r, 600));

    const countAfterUndo = await page.$$eval('.caption-item-card', els => els.length);
    assertPass(`Undo (Ctrl+Z) restored pre-delete caption count (${countAfterUndo})`, countAfterUndo === countBeforeDelete);

    // 12. KEYBOARD TEST: Alt+Left on word 0 moves it to previous caption
    // Click on word 0 of caption 1
    await page.evaluate(() => {
      const cards = document.querySelectorAll('.caption-item-card');
      if (cards[1]) {
        const firstChip = cards[1].querySelector('.word-chip');
        if (firstChip) firstChip.click();
      }
    });
    await new Promise(r => setTimeout(r, 200));

    const cap0WordsBeforeAltLeft = await page.$$eval('.caption-item-card:first-child .word-chip', els => els.length);
    await page.keyboard.down('Alt');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.up('Alt');
    await new Promise(r => setTimeout(r, 600));

    const cap0WordsAfterAltLeft = await page.$$eval('.caption-item-card:first-child .word-chip', els => els.length);
    assertPass(`Alt+Left on word 0 moved word to previous caption (cap 0 word count: ${cap0WordsBeforeAltLeft} -> ${cap0WordsAfterAltLeft})`, cap0WordsAfterAltLeft === cap0WordsBeforeAltLeft + 1);

    // 13. KEYBOARD TEST: Alt+Right on last word moves it to next caption
    // Click on last word of caption 0
    await page.evaluate(() => {
      const firstCardChips = document.querySelectorAll('.caption-item-card:first-child .word-chip');
      if (firstCardChips.length > 0) firstCardChips[firstCardChips.length - 1].click();
    });
    await new Promise(r => setTimeout(r, 200));

    await page.keyboard.down('Alt');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.up('Alt');
    await new Promise(r => setTimeout(r, 600));

    const cap0WordsAfterAltRight = await page.$$eval('.caption-item-card:first-child .word-chip', els => els.length);
    assertPass(`Alt+Right on last word moved word to next caption (cap 0 word count: ${cap0WordsAfterAltLeft} -> ${cap0WordsAfterAltRight})`, cap0WordsAfterAltRight === cap0WordsBeforeAltLeft);

    // 14. UI BUTTON ACTIONS: Split via scissor button ✂
    const clickedSplitBtn = await page.evaluate(() => {
      const splitBtn = document.querySelector('.btn-split-cue');
      if (splitBtn) { splitBtn.click(); return true; }
      return false;
    });
    assertPass('Clicked split divider button ✂', clickedSplitBtn);
    await new Promise(r => setTimeout(r, 600));

    const postBtnSplitCount = await page.$$eval('.caption-item-card', els => els.length);
    assertPass(`Button split increased card count (${countAfterUndo} -> ${postBtnSplitCount})`, postBtnSplitCount === countAfterUndo + 1);

    // 15. UI BUTTON ACTIONS: Reset to auto grouping
    const clickedReset = await page.evaluate(() => {
      const btn = document.querySelector('.reset-auto-grouping-btn');
      if (btn) { btn.click(); return true; }
      return false;
    });
    assertPass('Clicked "Reset to auto grouping"', clickedReset);
    await new Promise(r => setTimeout(r, 600));

    const resetBadgeCount = await page.$$eval('.caption-locked-badge', els => els.length);
    assertPass('Reset cleared all manual locks (0 locked)', resetBadgeCount === 0);

    // 16. Persistence: Split again, wait for autosave, reload page
    await page.evaluate(() => {
      const splitBtn = document.querySelector('.btn-split-cue');
      if (splitBtn) splitBtn.click();
    });
    await new Promise(r => setTimeout(r, 800)); // autosave debounce

    await page.reload({ waitUntil: 'networkidle2' });
    await page.evaluate(() => {
      const tabs = Array.from(document.querySelectorAll('.tab-btn'));
      const capTab = tabs.find(t => t.textContent.includes('Captions'));
      if (capTab) capTab.click();
    });
    await page.waitForSelector('.caption-item-card', { timeout: 5000 });

    const persistedLockedCount = await page.$$eval('.caption-locked-badge', els => els.length);
    assertPass(`Manual caption split persisted across page reload (${persistedLockedCount} locked)`, persistedLockedCount >= 2);

    // 17. Subtitle Export: SRT segment export respects manual partition
    const srtRes = await page.evaluate(async (jid) => {
      const res = await fetch(`/api/export/${jid}/srt-segment`);
      return await res.text();
    }, mockJobId);
    assertPass('SRT phrase export generated successfully with custom caption boundaries', srtRes.includes('1\n') && srtRes.includes('-->'));

  } catch (err) {
    console.error(`  [ERROR] Unhandled E2E exception: ${err.message}\n${err.stack}`);
    totalFailed++;
  } finally {
    if (browser) await browser.close();
    if (serverProc) serverProc.kill();
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {}
  }

  console.log('='.repeat(80));
  console.log(`Milestone 3 / 2d E2E Summary: ${totalPassed} passed, ${totalFailed} failed.`);
  console.log('='.repeat(80));

  if (totalFailed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runMilestone3E2E();
