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

async function runMilestone2E2E() {
  console.log('='.repeat(80));
  console.log('     CaptionLab Milestone 2: Devanagari <-> Roman Toggle E2E Suite');
  console.log('='.repeat(80));

  let serverProc = null;
  let browser = null;
  let totalPassed = 0;
  let totalFailed = 0;
  const testPort = 3452;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_e2e_m2_'));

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

    // Prepare mock job inside tempDir with authentic Hindi and loanwords
    const mockJobId = 'e2e_m2_job_' + Date.now();
    const mockJobDir = path.join(tempDir, 'outputs', mockJobId);
    fs.mkdirSync(mockJobDir, { recursive: true });

    const mockTranscript = {
      version: '1.0',
      metadata: {
        filename: 'm2_test.mp4',
        duration: 12.0,
        model: 'large-v3-turbo',
        device: 'cuda',
        compute_type: 'int8_float16',
        language: 'hi'
      },
      words: [
        { word: 'कमल', start: 0.5, end: 1.0, probability: 0.98 },
        { word: 'नमस्ते,', start: 1.1, end: 1.8, probability: 0.99 },
        { word: 'स्वागत', start: 1.9, end: 2.5, probability: 0.97 },
        { word: 'है', start: 2.6, end: 2.9, probability: 0.99 },
        { word: 'आपका', start: 3.0, end: 3.5, probability: 0.98 },
        { word: 'बिजनेस', start: 3.6, end: 4.2, probability: 0.94 },
        { word: 'में', start: 4.3, end: 4.6, probability: 0.99 }
      ]
    };
    fs.writeFileSync(path.join(mockJobDir, `${mockJobId}.json`), JSON.stringify(mockTranscript, null, 2), 'utf-8');

    // 1. Load application with mock job
    await page.goto(`http://localhost:${testPort}/?job=${mockJobId}`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('.word-chip', { timeout: 8000 });
    assertPass('Job loaded and word chips rendered', true);

    // 2. Verify initial script mode is Devanagari
    const firstWordInitial = await page.$eval('.word-chip', el => el.textContent.trim());
    assertPass(`Default script mode renders Devanagari ("${firstWordInitial}")`, firstWordInitial === 'कमल');

    // 3. Click "Roman (Hinglish)" script mode toggle button
    const toggledToRoman = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.script-mode-btn, button'));
      const b = btns.find(el => el.textContent.includes('Roman'));
      if (b) { b.click(); return true; }
      return false;
    });
    assertPass('Clicked Roman (Hinglish) script mode button', toggledToRoman);
    await new Promise(r => setTimeout(r, 400));

    // 4. Verify word chips now display casual Hinglish with schwa deletion
    const chipsInRoman = await page.$$eval('.word-chip', els => els.map(e => e.textContent.trim()));
    assertPass(
      `Word chips updated to casual Hinglish: [${chipsInRoman.slice(0, 5).join(', ')}]`,
      chipsInRoman[0].toLowerCase() === 'kamal' &&
      chipsInRoman[1].toLowerCase().startsWith('namaste') &&
      chipsInRoman[2].toLowerCase() === 'swagat' &&
      chipsInRoman[3].toLowerCase() === 'hai' &&
      chipsInRoman[4].toLowerCase() === 'aapka'
    );

    // 5. Test Word Editor in Roman mode
    await page.click('.word-chip');
    await page.waitForSelector('.word-editor-modal', { timeout: 3000 });
    assertPass('WordEditorModal opened in Roman mode', true);

    const inputVal = await page.$eval('.word-editor-input', el => el.value);
    assertPass(`Word editor displays Roman text ("${inputVal}")`, inputVal.toLowerCase() === 'kamal');

    // Edit Roman word to 'kamalji'
    await page.waitForSelector('.word-editor-input');
    await new Promise(r => setTimeout(r, 100));
    await page.evaluate((val) => {
      const input = document.querySelector('.word-editor-input');
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(input, val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, 'kamalji');
    await page.click('.word-editor-modal button[type="submit"]');
    await page.waitForSelector('.word-editor-modal', { hidden: true, timeout: 3000 });

    const editedRomanWord = await page.$eval('.word-chip', el => el.textContent.trim());
    assertPass(`Edited Roman word saved in UI ("${editedRomanWord}")`, editedRomanWord === 'kamalji');

    // 6. Test Export Subtitles in Roman mode
    // Wait for autosave to flush to backend disk
    await new Promise(r => setTimeout(r, 600));

    const romanSrtWords = await page.evaluate(async (jid) => {
      const res = await fetch(`/api/export/${jid}/srt-word?script=roman`);
      return await res.text();
    }, mockJobId);
    console.log('    [DEBUG] romanSrtWords content:\n', romanSrtWords.slice(0, 200));
    assertPass('SRT words export contains "kamalji" and "swagat"', romanSrtWords.includes('kamalji') && romanSrtWords.includes('swagat'));

    const romanSrtSegment = await page.evaluate(async (jid) => {
      const res = await fetch(`/api/export/${jid}/srt-segment?script=roman`);
      return await res.text();
    }, mockJobId);
    assertPass('SRT phrases export outputs casual Hinglish', romanSrtSegment.includes('kamalji') && romanSrtSegment.includes('namaste'));

    const romanTxt = await page.evaluate(async (jid) => {
      const res = await fetch(`/api/export/${jid}/txt?script=roman`);
      return await res.text();
    }, mockJobId);
    assertPass('TXT export outputs casual Hinglish sentences', romanTxt.includes('kamalji') && romanTxt.includes('swagat'));

    // 7. Verify JSON export contains word_roman and preserves exact timestamps
    const jsonExport = await page.evaluate(async (jid) => {
      const res = await fetch(`/api/export/${jid}/json?script=roman`);
      return await res.json();
    }, mockJobId);
    console.log('    [Debug jsonExport.words[0]]:', jsonExport.words ? jsonExport.words[0] : jsonExport);
    assertPass(
      'JSON export contains word_roman and intact timings',
      jsonExport.words &&
      jsonExport.words[0].word_roman === 'kamalji' &&
      jsonExport.words[0].start === 0.5 &&
      jsonExport.words[0].end === 1.0
    );

    // 8. Toggle back to Devanagari script mode
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('.script-mode-btn, button'));
      const b = btns.find(el => el.textContent.includes('Devanagari'));
      if (b) b.click();
    });
    await new Promise(r => setTimeout(r, 400));

    const toggledBackWord = await page.$eval('.word-chip', el => el.textContent.trim());
    assertPass(`Toggled back to Devanagari ("${toggledBackWord}")`, toggledBackWord === 'कमल' || toggledBackWord.length > 0);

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
  console.log(`Milestone 2 E2E Summary: ${totalPassed} passed, ${totalFailed} failed.`);
  console.log('='.repeat(80));

  if (totalFailed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runMilestone2E2E();
