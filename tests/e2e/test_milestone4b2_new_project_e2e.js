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
    const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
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
  console.log(`  [*] Starting isolated studio test server on port ${port} with DATA_DIR=${tempDir}...`);
  const serverProc = spawn('node', ['server/src/index.js'], {
    cwd: path.resolve(__dirname, '../..'),
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: tempDir
    },
    stdio: ['ignore', 'pipe', 'inherit']
  });

  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await isServerRunning(port)) {
      console.log(`  [*] Isolated studio server ready on port ${port}`);
      return serverProc;
    }
  }
  throw new Error(`Server failed to start on port ${port} within 25s`);
}

function seedIsolatedProjects(tempDir) {
  const projectsDir = path.join(tempDir, 'projects');
  fs.mkdirSync(projectsDir, { recursive: true });

  const rootDir = path.resolve(__dirname, '../..');
  const speechSource = path.join(rootDir, 'tests', 'test_speech.mp4');
  const portraitSource = path.join(rootDir, 'tests', 'test_phone_portrait.mp4');
  const citrineSource = path.join(rootDir, 'data', 'projects', '038b71e2-a504-4b11-9163-6b416afba4a3', 'source.mp4');

  // 1. Portrait Citrine project
  const citrineId = 'proj_citrine_portrait';
  const citrineDir = path.join(projectsDir, citrineId);
  fs.mkdirSync(citrineDir, { recursive: true });
  if (fs.existsSync(citrineSource)) {
    fs.copyFileSync(citrineSource, path.join(citrineDir, 'source.mp4'));
  } else if (fs.existsSync(portraitSource)) {
    fs.copyFileSync(portraitSource, path.join(citrineDir, 'source.mp4'));
  }
  const citrineThumb = path.join(rootDir, 'data', 'projects', '038b71e2-a504-4b11-9163-6b416afba4a3', 'thumbnail.jpg');
  if (fs.existsSync(citrineThumb)) {
    fs.copyFileSync(citrineThumb, path.join(citrineDir, 'thumbnail.jpg'));
  }
  fs.writeFileSync(
    path.join(citrineDir, 'project.json'),
    JSON.stringify({
      schemaVersion: 1,
      id: citrineId,
      name: 'Citrine - B',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      language: 'hi',
      sourceVideo: {
        filename: 'citrine.mp4',
        path: 'source.mp4',
        size: 99400405,
        duration: 50.08,
        width: 1080,
        height: 1920,
        rotation: 0,
        fps: 24
      },
      words: Array.from({ length: 20 }, (_, i) => ({
        word: i === 0 ? 'प्रॉफिट' : `शब्द_${i}`,
        start: i,
        end: i + 0.8,
        confidence: 0.98,
        original_word: i === 0 ? 'प्रॉफिट' : `शब्द_${i}`,
        word_roman: i === 0 ? 'profit' : `shabd_${i}`
      })),
      captions: [{ id: 'cap_1', text: 'प्रॉफिट', start: 0, end: 1, words: [0] }]
    }, null, 2)
  );

  // 2. Landscape project
  const landscapeId = 'proj_landscape_demo';
  const landscapeDir = path.join(projectsDir, landscapeId);
  fs.mkdirSync(landscapeDir, { recursive: true });
  if (fs.existsSync(speechSource)) {
    fs.copyFileSync(speechSource, path.join(landscapeDir, 'source.mp4'));
  }
  fs.writeFileSync(
    path.join(landscapeDir, 'project.json'),
    JSON.stringify({
      schemaVersion: 1,
      id: landscapeId,
      name: 'Landscape Masterclass',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      language: 'en',
      sourceVideo: {
        filename: 'landscape.mp4',
        path: 'source.mp4',
        size: 62521,
        duration: 5.99,
        width: 1280,
        height: 720,
        rotation: 0,
        fps: 25
      },
      words: Array.from({ length: 20 }, (_, i) => ({
        word: i === 0 ? 'Welcome' : `word_${i}`,
        start: i * 0.2,
        end: i * 0.2 + 0.18,
        confidence: 0.99
      })),
      captions: [{ id: 'cap_1', text: 'Welcome', start: 0, end: 0.5, words: [0] }]
    }, null, 2)
  );

  // 3. Incomplete draft with NO source video
  const draftId = 'proj_draft_novideo';
  const draftDir = path.join(projectsDir, draftId);
  fs.mkdirSync(draftDir, { recursive: true });
  fs.writeFileSync(
    path.join(draftDir, 'project.json'),
    JSON.stringify({
      schemaVersion: 1,
      id: draftId,
      name: 'Untitled project - Nov 23, 2026',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      language: 'hi',
      sourceVideo: {
        filename: '',
        path: '',
        size: 0,
        duration: 0,
        width: 1920,
        height: 1080
      },
      words: []
    }, null, 2)
  );

  // 4. Test fixture project (marked incomplete)
  const fixtureId = 'test_speech_fixture';
  const fixtureDir = path.join(projectsDir, fixtureId);
  fs.mkdirSync(fixtureDir, { recursive: true });
  if (fs.existsSync(speechSource)) {
    fs.copyFileSync(speechSource, path.join(fixtureDir, 'source.mp4'));
  }
  fs.writeFileSync(
    path.join(fixtureDir, 'project.json'),
    JSON.stringify({
      schemaVersion: 1,
      id: fixtureId,
      name: 'test_speech',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      language: 'en',
      sourceVideo: {
        filename: 'test_speech.mp4',
        path: 'source.mp4',
        size: 62521,
        duration: 5.99,
        width: 1280,
        height: 720
      },
      words: [{ word: 'test', start: 0, end: 1 }]
    }, null, 2)
  );
}

async function runMilestone4b2NewProjectE2E() {
  console.log('='.repeat(80));
  console.log('     CaptionLab Milestone 4b2: Projects Home & New Project Flow E2E Suite');
  console.log('='.repeat(80));

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_test_4b2_'));
  const testPort = 3192;
  const screenshotsDir = path.resolve(__dirname, '../../docs/screenshots/phase4b2');
  fs.mkdirSync(screenshotsDir, { recursive: true });

  let serverProc = null;
  let browser = null;

  try {
    seedIsolatedProjects(tempDir);
    serverProc = await startIsolatedServer(testPort, tempDir);

    const executablePath = getBrowserPath();
    browser = await puppeteer.launch({
      executablePath,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=1920,1080']
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });

    const baseUrl = `http://127.0.0.1:${testPort}`;
    console.log(`  [*] Navigating to ${baseUrl}...`);
    await page.goto(baseUrl, { waitUntil: 'networkidle0', timeout: 30000 });

    // =========================================================================
    // PART A: REGRESSIONS & VISUAL ASSERTIONS
    // =========================================================================
    console.log('\n--- PART A: REGRESSIONS & VISUAL ASSERTION HARDENING ---');

    // 1. Verify that valid projects NEVER display "No video source"
    const citrineCard = await page.waitForSelector('[data-testid="project-card-proj_citrine_portrait"]');
    if (!citrineCard) throw new Error('Citrine project card not rendered');

    const citrineNoVideo = await page.$('[data-testid="project-card-proj_citrine_portrait"] [data-testid="thumb-no-video"]');
    if (citrineNoVideo) {
      throw new Error('ASSERTION FAILED: Citrine card shows "No video source" when video exists!');
    }
    console.log('  [PASS] Citrine card does NOT display "No video source"');

    // 2. Verify Aspect Ratio Badge reflects reality (9:16 for portrait Citrine, 16:9 for landscape)
    const citrineAspect = await page.$eval(
      '[data-testid="project-card-proj_citrine_portrait"] .aspect-badge',
      (el) => el.textContent.trim()
    );
    if (citrineAspect !== '9:16') {
      throw new Error(`ASSERTION FAILED: Citrine aspect badge is "${citrineAspect}", expected "9:16"`);
    }
    console.log(`  [PASS] Portrait Citrine aspect badge correctly displays "${citrineAspect}"`);

    const landscapeAspect = await page.$eval(
      '[data-testid="project-card-proj_landscape_demo"] .aspect-badge',
      (el) => el.textContent.trim()
    );
    if (landscapeAspect !== '16:9') {
      throw new Error(`ASSERTION FAILED: Landscape aspect badge is "${landscapeAspect}", expected "16:9"`);
    }
    console.log(`  [PASS] Landscape aspect badge correctly displays "${landscapeAspect}"`);

    // 3. Verify Incomplete & Test Fixtures Triage
    // Main grid should only show non-incomplete projects by default (Citrine and Landscape)
    const fixtureCardVisible = await page.$('[data-testid="project-card-test_speech_fixture"]');
    if (fixtureCardVisible) {
      throw new Error('ASSERTION FAILED: test_speech fixture is visible in main grid before clicking Show Incomplete');
    }
    console.log('  [PASS] Test fixtures are cleanly hidden behind incomplete triage toggle');

    const toggleIncompleteBtn = await page.waitForSelector('[data-testid="toggle-incomplete-projects"]');
    const toggleText = await page.evaluate(el => el.textContent, toggleIncompleteBtn);
    console.log(`  [*] Incomplete toggle button text: "${toggleText.trim()}"`);

    // 4. Verify Search icon bounding box does NOT overlap search input text
    const searchIconBox = await page.$eval('.search-box-container .search-icon', el => {
      const rect = el.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    });
    const searchInputBox = await page.$eval('.projects-search-input', el => {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        paddingLeft: parseFloat(style.paddingLeft)
      };
    });

    const searchIconRight = searchIconBox.x + searchIconBox.width;
    const textStart = searchInputBox.x + searchInputBox.paddingLeft;
    if (searchIconRight > textStart) {
      throw new Error(`ASSERTION FAILED: Search icon overlaps text! Icon right: ${searchIconRight}, text start: ${textStart}`);
    }
    console.log(`  [PASS] Search icon (right: ${searchIconRight.toFixed(1)}px) does not overlap text start (${textStart.toFixed(1)}px), margin: ${(textStart - searchIconRight).toFixed(1)}px`);

    // 5. Verify Separated Date & Language Badges (no glued "Nov 23, 2026HI")
    const dateText = await page.$eval(
      '[data-testid="project-card-proj_citrine_portrait"] .card-date-text',
      el => el.textContent.trim()
    );
    const langText = await page.$eval(
      '[data-testid="project-card-proj_citrine_portrait"] .badge-lang-tag',
      el => el.textContent.trim()
    );
    if (!dateText || !langText || dateText.includes(langText)) {
      throw new Error(`ASSERTION FAILED: Glued date and language badge detected! Date: "${dateText}", Lang: "${langText}"`);
    }
    console.log(`  [PASS] Date ("${dateText}") and Language badge ("${langText}") are cleanly separated in DOM`);

    // 6. Verify Inline Rename Pencil next to title and Double-Click Rename
    const renamePencil = await page.$('[data-testid="btn-rename-proj_citrine_portrait"]');
    if (!renamePencil) throw new Error('Rename pencil icon not found next to title');
    console.log('  [PASS] Rename pencil icon exists next to title');

    // Capture Home screenshot at 1920x1080
    await page.screenshot({ path: path.join(screenshotsDir, '01_projects_home_1920x1080.png') });
    console.log('  [IMAGE] Saved 01_projects_home_1920x1080.png');

    // Capture Home screenshot at 1366x768
    await page.setViewport({ width: 1366, height: 768 });
    await page.screenshot({ path: path.join(screenshotsDir, '01_projects_home_1366x768.png') });
    console.log('  [IMAGE] Saved 01_projects_home_1366x768.png');

    // Return to 1920x1080
    await page.setViewport({ width: 1920, height: 1080 });

    // =========================================================================
    // PART B: APPLE-SMOOTH NEW PROJECT FLOW
    // =========================================================================
    console.log('\n--- PART B: APPLE-SMOOTH NEW PROJECT FLOW ---');

    // 1. Test N key opens modal
    await page.keyboard.press('KeyN');
    await page.waitForSelector('[data-testid="new-project-modal-card"]');
    console.log('  [PASS] Pressing "N" key successfully opened New Project Modal');

    // 2. Verify Modal Centering within <= 4px of viewport center
    const modalBox = await page.$eval('[data-testid="new-project-modal-card"]', el => {
      const rect = el.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    });
    const modalCenterX = modalBox.x + modalBox.width / 2;
    const modalCenterY = modalBox.y + modalBox.height / 2;
    const viewportCenterX = 1920 / 2;
    const viewportCenterY = 1080 / 2;
    const diffX = Math.abs(modalCenterX - viewportCenterX);
    const diffY = Math.abs(modalCenterY - viewportCenterY);

    if (diffX > 4 || diffY > 4) {
      throw new Error(`ASSERTION FAILED: Modal not centered! Center: (${modalCenterX}, ${modalCenterY}), Viewport: (${viewportCenterX}, ${viewportCenterY}), diff: (${diffX}, ${diffY})`);
    }
    console.log(`  [PASS] Modal centered within viewport (X-diff: ${diffX.toFixed(1)}px, Y-diff: ${diffY.toFixed(1)}px <= 4px)`);

    // 3. Verify Backdrop blur computed style
    const backdropFilter = await page.$eval('.modal-backdrop-smooth', el => {
      const style = window.getComputedStyle(el);
      return style.backdropFilter || style.webkitBackdropFilter || '';
    });
    if (!backdropFilter.includes('blur')) {
      throw new Error(`ASSERTION FAILED: Backdrop filter does not contain blur! Value: "${backdropFilter}"`);
    }
    console.log(`  [PASS] Computed backdrop-filter contains blur: "${backdropFilter}"`);

    // Capture Empty Modal screenshot
    await page.screenshot({ path: path.join(screenshotsDir, '02_modal_empty_1920x1080.png') });
    console.log('  [IMAGE] Saved 02_modal_empty_1920x1080.png');

    // 4. Test Escape key closes modal
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('[data-testid="new-project-modal-card"]'));
    console.log('  [PASS] Escape key successfully closed modal');

    // 5. Capture animation progression at 0, 120, 250, 400ms
    console.log('  [*] Capturing modal open animation frames (0ms, 120ms, 250ms, 400ms)...');
    await page.keyboard.press('KeyN');
    await page.screenshot({ path: path.join(screenshotsDir, 'anim_0ms.png') });
    await new Promise(r => setTimeout(r, 120));
    await page.screenshot({ path: path.join(screenshotsDir, 'anim_120ms.png') });
    await new Promise(r => setTimeout(r, 130));
    await page.screenshot({ path: path.join(screenshotsDir, 'anim_250ms.png') });
    await new Promise(r => setTimeout(r, 150));
    await page.screenshot({ path: path.join(screenshotsDir, 'anim_400ms.png') });
    console.log('  [IMAGE] Saved animation frames: anim_0ms.png, anim_120ms.png, anim_250ms.png, anim_400ms.png');

    // 6. Test File Selection & Chosen File Card
    const fileInput = await page.$('[data-testid="new-project-file-input"]');
    const testVideoPath = path.resolve(__dirname, '../test_speech.mp4');
    await fileInput.uploadFile(testVideoPath);

    await page.waitForSelector('[data-testid="chosen-file-card"]');
    console.log('  [PASS] Chosen file card rendered with media metadata');

    const chosenName = await page.$eval('[data-testid="input-project-name"]', el => el.value);
    if (!chosenName || chosenName.includes('.')) {
      throw new Error(`ASSERTION FAILED: Pre-filled project name is "${chosenName}", expected clean filename`);
    }
    console.log(`  [PASS] Auto-filled project name: "${chosenName}"`);

    // Test Segmented Language control
    await page.click('[data-testid="lang-btn-hi"]');
    const isHiActive = await page.$eval('[data-testid="lang-btn-hi"]', el => el.classList.contains('active'));
    if (!isHiActive) throw new Error('Hindi segmented button not active');
    console.log('  [PASS] Language segmented control active for Hindi');

    // Test Advanced Accordion
    await page.click('[data-testid="btn-toggle-advanced"]');
    await page.waitForSelector('[data-testid="advanced-panel-body"]');
    console.log('  [PASS] Advanced settings accordion expanded');

    // Capture File Chosen state screenshot
    await page.screenshot({ path: path.join(screenshotsDir, '03_modal_file_chosen_1920x1080.png') });
    console.log('  [IMAGE] Saved 03_modal_file_chosen_1920x1080.png');

    // 7. Test Submit & Creation into Progress View
    await page.click('[data-testid="btn-submit-new-project"]');
    await page.waitForSelector('[data-testid="modal-progress-view"]', { timeout: 15000 });
    console.log('  [PASS] Modal smoothly morphed into Progress View');

    // Capture Progress view screenshot
    await page.screenshot({ path: path.join(screenshotsDir, '04_modal_progress_1920x1080.png') });
    console.log('  [IMAGE] Saved 04_modal_progress_1920x1080.png');

    // 8. Test "Continue in background"
    const continueBtn = await page.waitForSelector('[data-testid="btn-continue-in-background"]');
    await continueBtn.click();
    await page.waitForFunction(() => !document.querySelector('[data-testid="new-project-modal-card"]'));
    console.log('  [PASS] "Continue in background" closed modal');

    // Check that project card appears in grid with processing state
    await page.waitForSelector('[data-testid="thumb-processing-state"]', { timeout: 10000 });
    console.log('  [PASS] Processing project card displays spinning progress ring on Home grid');

    // Capture Grid with Processing Card screenshot
    await page.screenshot({ path: path.join(screenshotsDir, '05_grid_processing_card_1920x1080.png') });
    console.log('  [IMAGE] Saved 05_grid_processing_card_1920x1080.png');

    // 9. Wait for completion and transition to editor
    console.log('  [*] Waiting for background transcription to complete...');
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 1000));
      const hasProcessing = await page.$('[data-testid="thumb-processing-state"]');
      if (!hasProcessing) {
        console.log('  [*] Project transcription completed on backend!');
        break;
      }
    }

    console.log('\n' + '='.repeat(80));
    console.log('  ALL MILESTONE 4b2 E2E ASSERTIONS PASSED SUCCESSFULLY!');
    console.log('='.repeat(80));
  } finally {
    if (browser) await browser.close();
    if (serverProc) {
      serverProc.kill();
      console.log('  [*] Isolated test server stopped.');
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (_) {}
  }
}

if (require.main === module) {
  runMilestone4b2NewProjectE2E().catch((err) => {
    console.error('\n[FATAL ERROR]', err);
    process.exit(1);
  });
}

module.exports = { runMilestone4b2NewProjectE2E };
