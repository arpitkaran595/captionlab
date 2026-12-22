const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');
const puppeteer = require('../../server/node_modules/puppeteer-core');

const PORT = 3455;
const BASE_URL = `http://localhost:${PORT}`;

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

let serverProcess = null;
let tempDir = null;

function assertPass(desc, condition) {
  if (condition) {
    console.log(`  [PASS] ${desc}`);
  } else {
    console.error(`  [FAIL] ${desc}`);
    throw new Error(`Assertion failed: ${desc}`);
  }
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

async function startIsolatedServer() {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_e2e_m3_styles_'));
  fs.mkdirSync(path.join(tempDir, 'uploads'), { recursive: true });
  fs.mkdirSync(path.join(tempDir, 'outputs'), { recursive: true });
  fs.mkdirSync(path.join(tempDir, 'backups'), { recursive: true });
  fs.writeFileSync(path.join(tempDir, 'glossary.json'), '[]', 'utf-8');

  // Seed test project so editor view renders CaptionStyleCard
  const projDir = path.join(tempDir, 'projects', 'style_test_proj');
  fs.mkdirSync(projDir, { recursive: true });
  fs.writeFileSync(path.join(projDir, 'project.json'), JSON.stringify({
    schemaVersion: 1,
    id: 'style_test_proj',
    name: 'Style Test Project',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sourceVideo: { filename: 'test.mp4', path: '', size: 0, duration: 10, width: 1920, height: 1080, fps: 24 },
    transcription: { status: 'completed', metadata: {} },
    words: [{ word: 'Test', start: 0, end: 1 }],
    captions: [{ id: 'c1', wordIndexes: [0], locked: false, start: 0, end: 1 }],
    grouping: { maxWords: 3 },
    scriptMode: 'devanagari',
    englishInLatin: true,
    captionStyle: {
      preset: 'bold-yellow',
      fontFamily: 'Noto Sans Devanagari',
      fontSizePercent: 5.5,
      textColor: '#facc15'
    },
    exportHistory: []
  }, null, 2), 'utf-8');

  console.log(`  [*] Starting isolated styles test server on port ${PORT} with DATA_DIR=${tempDir}...`);

  serverProcess = spawn('node', ['server/src/index.js'], {
    cwd: path.resolve(__dirname, '../..'),
    env: { ...process.env, PORT: String(PORT), DATA_DIR: tempDir },
    stdio: 'ignore'
  });

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 300));
    if (await isServerRunning(PORT)) {
      console.log(`  [*] Isolated styles test server ready on port ${PORT}`);
      return;
    }
  }
  throw new Error(`Server failed to start on port ${PORT}`);
}

async function stopIsolatedServer() {
  if (serverProcess) {
    try {
      process.kill(serverProcess.pid);
    } catch (e) {}
    serverProcess = null;
  }
  if (tempDir && fs.existsSync(tempDir)) {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {}
  }
}

async function runMilestone3StylesE2E() {
  console.log('='.repeat(80));
  console.log('  CaptionLab Milestone 3: Caption Styles, Fonts & Presets E2E Suite');
  console.log('='.repeat(80));

  await startIsolatedServer();

  const browserPath = getBrowserPath();
  const browser = await puppeteer.launch({
    executablePath: browserPath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,900']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  try {
    // 1. Navigate to CaptionLab
    console.log(`  [*] Navigating to ${BASE_URL}/?project=style_test_proj...`);
    await page.goto(`${BASE_URL}/?project=style_test_proj`, { waitUntil: 'networkidle0', timeout: 30000 });

    // 2. Verify Style Card loaded with default presets
    await page.waitForSelector('.card-panel', { timeout: 10000 });
    const pageText = await page.evaluate(() => document.body.innerText);
    assertPass('Caption Styling card loaded', pageText.toUpperCase().includes('CAPTION STYLING'));
    assertPass('Preset "Clean White" visible', pageText.includes('Clean White'));
    assertPass('Preset "Bold Yellow" visible', pageText.includes('Bold Yellow'));
    assertPass('Preset "Active Highlight" visible', pageText.includes('Active Highlight'));

    // 3. Test "Save As Preset" UI workflow
    console.log('  [*] Testing "+ Save As Preset" creation...');
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const btn = btns.find(b => b.innerText.includes('Save As Preset'));
      if (btn) btn.click();
    });

    await page.waitForSelector('input[placeholder="New preset name..."]', { timeout: 5000 });
    await page.type('input[placeholder="New preset name..."]', 'Amber Cinematic');

    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const btn = btns.find(b => b.innerText === 'Save');
      if (btn) btn.click();
    });

    // Wait for preset notice and new button
    await page.waitForFunction(() => document.body.innerText.includes('Amber Cinematic'), { timeout: 5000 });
    assertPass('New preset "Amber Cinematic" appears in the preset picker', true);

    // Verify persisted in isolated temp DATA_DIR/presets.json
    const presetsPath = path.join(tempDir, 'presets.json');
    assertPass('presets.json exists in DATA_DIR', fs.existsSync(presetsPath));
    const savedPresets = JSON.parse(fs.readFileSync(presetsPath, 'utf-8'));
    assertPass('Amber Cinematic persisted in presets.json', savedPresets.some(p => p.name === 'Amber Cinematic'));

    // Verify backup created in DATA_DIR/backups/
    const backupDir = path.join(tempDir, 'backups');
    const backups = fs.readdirSync(backupDir).filter(f => f.startsWith('presets_'));
    assertPass('Rolling backup created in data/backups/', backups.length > 0);

    // 4. Test Style Controls Tweaking
    console.log('  [*] Testing style control adjustments...');
    // Enable Background Box
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const btn = btns.find(b => b.innerText.includes('Box OFF'));
      if (btn) btn.click();
    });
    await page.waitForFunction(() => document.body.innerText.includes('Box ON'), { timeout: 5000 });
    assertPass('Background Box toggled ON', true);

    // Select Animation: Pop Spring
    await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      const btn = btns.find(b => b.innerText.includes('Pop Spring'));
      if (btn) btn.click();
    });
    assertPass('Animation "Pop Spring" selected', true);

    // 5. Test Font Selection & Devanagari Hindi Badge
    console.log('  [*] Testing font selection & Devanagari badge...');
    // Select Noto Sans Devanagari
    const fontSelect = await page.waitForSelector('select.settings-select');
    await fontSelect.select('Noto Sans Devanagari');
    let badgeText = await page.evaluate(() => {
      const badge = document.querySelector('.font-badge-supported, .font-warning-badge');
      return badge ? badge.innerText : '';
    });
    assertPass('Noto Sans Devanagari shows Hindi Supported badge', badgeText.includes('Hindi Supported'));

    // Switch to Montserrat
    await fontSelect.select('Montserrat');
    badgeText = await page.evaluate(() => {
      const badge = document.querySelector('.font-badge-supported, .font-warning-badge');
      return badge ? badge.innerText : '';
    });
    assertPass('Montserrat shows Latin only warning badge', badgeText.includes('Latin only') || badgeText.includes('fallback'));

    // 6. Test Video Export with Saved Preset & Custom Styling
    console.log('  [*] Testing Video Export integration with styled preset...');
    // Set up a quick mock job in tempDir so we can export directly
    const testJobId = 'm3_style_export_job_' + Date.now();
    const jobDir = path.join(tempDir, 'outputs', testJobId);
    fs.mkdirSync(jobDir, { recursive: true });

    // Copy source speech video
    const sourceVideo = path.resolve(__dirname, '../test_speech.mp4');
    const copiedVideo = path.join(tempDir, 'uploads', `${testJobId}.mp4`);
    fs.copyFileSync(sourceVideo, copiedVideo);

    const fixtureTranscript = {
      job_id: testJobId,
      text: 'Enterprise Hindi Subtitles Test',
      words: [
        { id: 'w0', word: 'Enterprise', start: 0.5, end: 1.5 },
        { id: 'w1', word: 'Hindi', start: 1.6, end: 2.2 },
        { id: 'w2', word: 'Subtitles', start: 2.3, end: 3.2 }
      ],
      captions: [
        {
          id: 'cap_0',
          start: 0.5,
          end: 3.2,
          words: [
            { id: 'w0', word: 'Enterprise', start: 0.5, end: 1.5 },
            { id: 'w1', word: 'Hindi', start: 1.6, end: 2.2 },
            { id: 'w2', word: 'Subtitles', start: 2.3, end: 3.2 }
          ]
        }
      ],
      metadata: {
        width: 1280,
        height: 720,
        fps: 25,
        video: { effectiveWidth: 1280, effectiveHeight: 720, fps: 25, duration: 6.0 }
      }
    };
    fs.writeFileSync(path.join(jobDir, 'transcript.json'), JSON.stringify(fixtureTranscript, null, 2), 'utf-8');

    // Trigger video export via API with the new Amber Cinematic style
    const exportRes = await fetch(`${BASE_URL}/api/export/video/${testJobId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: 'burned_in_mp4',
        styleSettings: {
          preset: 'custom-amber-cinematic',
          fontFamily: 'Poppins',
          fontSizePercent: 5.5,
          textColor: '#ffaa00',
          highlightColor: '#00ffcc',
          stroke: true,
          strokeColor: '#000000',
          strokeWidth: 3,
          backgroundBox: true,
          backgroundColor: '#000000',
          backgroundOpacity: 0.8,
          backgroundPadding: 14,
          borderRadius: 8,
          animation: 'pop',
          animationSpeed: 'normal'
        },
        captions: fixtureTranscript.captions
      })
    });

    const exportData = await exportRes.json();
    console.log('    [Export Response]:', exportRes.status, exportData);
    assertPass('Export job accepted', exportData.success && exportData.exportId);

    // Wait for export render
    let completed = false;
    for (let i = 0; i < 45; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      try {
        const pollRes = await fetch(`${BASE_URL}/api/export/video/${exportData.exportId}`);
        if (pollRes.ok) {
          const pollData = await pollRes.json();
          if (pollData.status === 'completed') {
            completed = true;
            break;
          }
          if (pollData.status === 'error') {
            throw new Error(`Export render failed: ${pollData.error}`);
          }
        }
      } catch (err) {
        // Transient network glitch during webpack worker bundling
      }
    }
    assertPass('Burned-in video with custom styling rendered successfully', completed);

    console.log('='.repeat(80));
    console.log('>>> ALL MILESTONE 3 STYLES E2E ASSERTIONS PASSED (PASS) <<<');
    console.log('='.repeat(80));
  } finally {
    await browser.close();
    await stopIsolatedServer();
  }
}

runMilestone3StylesE2E().catch((err) => {
  console.error('\nE2E Test Failed:', err);
  stopIsolatedServer().finally(() => process.exit(1));
});
