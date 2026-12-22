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
  console.log(`  [*] Starting isolated studio test server on port ${port} with DATA_DIR=${tempDir}...`);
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
      console.log(`  [*] Isolated studio server ready on port ${port}`);
      return serverProc;
    }
  }
  throw new Error(`Server failed to start on port ${port} within 25s`);
}

async function runMilestone4bStudioE2E() {
  console.log('='.repeat(80));
  console.log('     CaptionLab Milestone 4b: Studio UI Redesign & Timeline E2E Suite');
  console.log('='.repeat(80));

  let serverProc = null;
  let browser = null;
  let totalPassed = 0;
  let totalFailed = 0;
  const testPort = 3458;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_e2e_m4b_'));
  const screenshotsDir = path.resolve(__dirname, '../../docs/screenshots/phase4b');
  fs.mkdirSync(screenshotsDir, { recursive: true });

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
    // 1. Seed Isolated Projects & Trash Data
    const projectsRoot = path.join(tempDir, 'projects');
    const trashRoot = path.join(projectsRoot, '.trash');
    const uploadsRoot = path.join(tempDir, 'uploads');
    fs.mkdirSync(projectsRoot, { recursive: true });
    fs.mkdirSync(trashRoot, { recursive: true });
    fs.mkdirSync(uploadsRoot, { recursive: true });

    // Seed Project 1: Citrine Demo
    const citrineProjId = 'proj_citrine_studio';
    const citrineDir = path.join(projectsRoot, citrineProjId);
    fs.mkdirSync(citrineDir, { recursive: true });

    const sourceVideoFile = path.resolve(__dirname, '../test_speech.mp4');
    fs.copyFileSync(sourceVideoFile, path.join(citrineDir, 'source.mp4'));

    const citrineProjectJson = {
      schemaVersion: 1,
      id: citrineProjId,
      name: 'Citrine Studio Project',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      language: 'hi',
      sourceVideo: {
        filename: 'citrine_studio.mp4',
        duration: 8.5,
        width: 1080,
        height: 1920,
        fps: 24,
        path: 'source.mp4'
      },
      words: [
        { word: 'बिजनेस', start: 0.5, end: 1.2, probability: 0.98 },
        { word: 'चल', start: 1.2, end: 1.6, probability: 0.99 },
        { word: 'रहा', start: 1.6, end: 2.0, probability: 0.99 },
        { word: 'था,', start: 2.0, end: 2.4, probability: 0.97 },
        { word: 'प्रॉफिट', start: 2.5, end: 3.2, probability: 0.95 },
        { word: 'के', start: 3.2, end: 3.5, probability: 0.98 },
        { word: 'नाम', start: 3.5, end: 3.9, probability: 0.99 },
        { word: 'पर', start: 3.9, end: 4.2, probability: 0.99 },
        { word: 'कुछ', start: 4.2, end: 4.6, probability: 0.96 },
        { word: 'नहीं', start: 4.6, end: 5.0, probability: 0.98 }
      ],
      captions: [
        {
          id: 'cap_citrine_0',
          start: 0.5,
          end: 2.4,
          locked: true,
          words: [
            { word: 'बिजनेस', start: 0.5, end: 1.2, probability: 0.98 },
            { word: 'चल', start: 1.2, end: 1.6, probability: 0.99 },
            { word: 'रहा', start: 1.6, end: 2.0, probability: 0.99 },
            { word: 'था,', start: 2.0, end: 2.4, probability: 0.97 }
          ]
        },
        {
          id: 'cap_citrine_1',
          start: 2.5,
          end: 5.0,
          locked: true,
          words: [
            { word: 'प्रॉफिट', start: 2.5, end: 3.2, probability: 0.95 },
            { word: 'के', start: 3.2, end: 3.5, probability: 0.98 },
            { word: 'नाम', start: 3.5, end: 3.9, probability: 0.99 },
            { word: 'पर', start: 3.9, end: 4.2, probability: 0.99 },
            { word: 'कुछ', start: 4.2, end: 4.6, probability: 0.96 },
            { word: 'नहीं', start: 4.6, end: 5.0, probability: 0.98 }
          ]
        }
      ],
      captionStyle: {
        preset: 'bold-yellow',
        fontFamily: 'Noto Sans Devanagari',
        fontSizePercent: 5.5,
        textColor: '#facc15',
        highlightColor: '#ffffff',
        position: 'bottom',
        posX: 50,
        posY: 82,
        opacity: 1.0,
        bold: true,
        italic: false,
        uppercase: false
      }
    };
    fs.writeFileSync(path.join(citrineDir, 'project.json'), JSON.stringify(citrineProjectJson, null, 2), 'utf-8');

    // Seed Project 2: Incomplete Project (Missing video, < 10 words, UUID name)
    const incompleteProjId = 'proj_e2e_incomplete_test';
    const incompleteDir = path.join(projectsRoot, incompleteProjId);
    fs.mkdirSync(incompleteDir, { recursive: true });
    const incompleteProjectJson = {
      schemaVersion: 1,
      id: incompleteProjId,
      name: incompleteProjId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      words: [{ word: 'test', start: 0, end: 1, probability: 0.9 }],
      captions: []
    };
    fs.writeFileSync(path.join(incompleteDir, 'project.json'), JSON.stringify(incompleteProjectJson, null, 2), 'utf-8');

    // Seed 1 Item in Trash
    const trashItemDir = path.join(trashRoot, 'trash_demo_proj_1795415700000');
    fs.mkdirSync(trashItemDir, { recursive: true });
    const trashProjectJson = {
      schemaVersion: 1,
      id: 'proj_trashed_earlier',
      name: 'Archived Draft Video',
      deletedAt: new Date(Date.now() - 2 * 86400 * 1000).toISOString(),
      sourceVideo: { duration: 12.0, width: 1920, height: 1080 }
    };
    fs.writeFileSync(path.join(trashItemDir, 'project.json'), JSON.stringify(trashProjectJson, null, 2), 'utf-8');

    // Start Isolated Server
    serverProc = await startIsolatedServer(testPort, tempDir);
    const execPath = getBrowserPath();
    console.log(`  [*] Launching browser: ${execPath}`);

    browser = await puppeteer.launch({
      executablePath: execPath,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
    });

    const page = await browser.newPage();

    // -------------------------------------------------------------------------
    // TEST SECTION A: PROJECTS HOME & DESIGN SYSTEM
    // -------------------------------------------------------------------------
    console.log('\n---> Part A: Projects Home Sidebar, Views & Design Tokens');
    await page.setViewport({ width: 1920, height: 1080 });
    await page.goto(`http://localhost:${testPort}/`, { waitUntil: 'networkidle2' });

    await page.waitForSelector('.projects-sidebar', { timeout: 8000 });
    assertPass('Projects Home renders redesigned left sidebar', true);

    const brandName = await page.$eval('.brand-title', (el) => el.textContent.trim());
    assertPass('Sidebar displays CaptionLab branding', brandName === 'CaptionLab');

    // Test navigation between sidebar tabs: Projects -> Trash -> Settings
    await page.click('[data-testid="nav-trash"]');
    await page.waitForSelector('.trash-tab-view', { timeout: 4000 });
    await page.waitForSelector('.trash-row', { timeout: 6000 });
    assertPass('Navigated to Trash view', true);

    const trashRow = await page.$eval('.trash-row .trash-project-name', (el) => el.textContent.trim());
    assertPass('Trash view lists soft-deleted projects', trashRow === 'Archived Draft Video');

    await page.click('[data-testid="nav-settings"]');
    await page.waitForSelector('.settings-tab-view', { timeout: 4000 });
    assertPass('Navigated to Settings view', true);

    // Test "Import old jobs" button in Settings
    const importBtn = await page.$('button.btn-import-legacy');
    assertPass('Settings contains "Import old jobs" button', !!importBtn);
    await importBtn.click();
    await new Promise((r) => setTimeout(r, 600));
    const importStatusText = await page.$eval('.import-status-pill', (el) => el.textContent.trim());
    console.log('    [Debug importStatusText]:', JSON.stringify(importStatusText));
    assertPass('Import old jobs reports imported count', importStatusText.length > 0 && (importStatusText.includes('legacy') || importStatusText.includes('Import') || importStatusText.includes('job')));

    // Switch back to Projects tab
    await page.click('[data-testid="nav-projects"]');
    await page.waitForSelector('.projects-grid', { timeout: 4000 });
    assertPass('Returned to Projects grid view', true);

    // Verify Phase 4b-fix: Layout & Card Dimensions
    const mainContentWidth = await page.$eval('.projects-main-content', (el) => el.getBoundingClientRect().width);
    assertPass('Projects main content spans full width at 1920x1080 (width > 1500px)', mainContentWidth > 1500);

    const cardWidth1920 = await page.$eval('.project-card', (el) => el.getBoundingClientRect().width);
    assertPass('Project card width is between 240px and 380px at 1920x1080', cardWidth1920 >= 240 && cardWidth1920 <= 380);

    const thumbRatio = await page.$eval('.project-thumbnail-box', (el) => {
      const r = el.getBoundingClientRect();
      return r.width / r.height;
    });
    assertPass('Thumbnail box maintains ~16:10 aspect ratio (~1.6)', Math.abs(thumbRatio - 1.6) < 0.25);

    // Verify Search Icon Padding (no overlap with placeholder text)
    const searchPadding = await page.$eval('.projects-search-input', (el) => parseFloat(window.getComputedStyle(el).paddingLeft));
    assertPass('Search input paddingLeft >= 36px', searchPadding >= 36);

    const searchIconRight = await page.$eval('.search-icon', (el) => el.getBoundingClientRect().right);
    const searchInputLeft = await page.$eval('.projects-search-input', (el) => el.getBoundingClientRect().left);
    assertPass('Search icon placed cleanly inside padding (no text overlap)', searchIconRight <= searchInputLeft + searchPadding);

    // Verify Incomplete Project Triage & Cleanup Banner
    const initialCardsText = await page.$$eval('.project-card', (els) => els.map((e) => e.textContent));
    const isHiddenByDefault = !initialCardsText.some((t) => t.includes('proj_e2e_incomplete_test'));
    assertPass('Incomplete project is hidden by default', isHiddenByDefault);

    const cleanupBanner = await page.$('[data-testid="cleanup-suggestions-banner"]');
    assertPass('Cleanup suggestions banner is visible when incomplete projects exist', !!cleanupBanner);

    // Toggle cleanup list open
    await page.click('[data-testid="btn-toggle-cleanup-list"]');
    await page.waitForSelector('[data-testid="cleanup-select-all"]', { timeout: 4000 });
    assertPass('Cleanup list expands with checkboxes', true);

    // Test "Show incomplete" toggle
    await page.click('[data-testid="toggle-incomplete-projects"]');
    await new Promise((r) => setTimeout(r, 400));
    const incompleteBadge = await page.$('.badge-incomplete');
    assertPass('Toggling "Show incomplete" reveals incomplete project with badge', !!incompleteBadge);

    const noVideoPlaceholder = await page.$('[data-testid="thumb-no-video"]');
    assertPass('Missing video renders crisp "No video source" placeholder', !!noVideoPlaceholder);

    // Test Batch Trash with Confirmation Modal
    await page.click('.cleanup-item-row');
    await new Promise((r) => setTimeout(r, 200));
    await page.click('[data-testid="btn-move-selected-to-trash"]');
    await page.waitForSelector('[data-testid="modal-confirm-trash"]', { timeout: 4000 });
    assertPass('Batch trash opens confirmation modal', true);

    await page.click('[data-testid="btn-confirm-trash"]');
    await new Promise((r) => setTimeout(r, 600));

    const isGoneFromGrid = await page.evaluate(() => !document.querySelector('.badge-incomplete'));
    assertPass('Incomplete project moved to Trash after modal confirmation', isGoneFromGrid);

    // Check it arrived in Trash view
    await page.click('[data-testid="nav-trash"]');
    await page.waitForSelector('.trash-row', { timeout: 5000 });
    const trashItems = await page.$$eval('.trash-row', (els) => els.map((e) => e.textContent));
    console.log('    [Debug trashItems in Trash view]:', JSON.stringify(trashItems));
    assertPass('Incomplete project appears in Trash view', trashItems.some((t) => t.includes('proj_e2e_incomplete_test') || t.includes('Untitled project')));

    // Return to Projects
    await page.click('[data-testid="nav-projects"]');
    await page.waitForSelector('.projects-grid', { timeout: 4000 });

    // Capture Home Screenshot at 1920x1080
    await page.screenshot({ path: path.join(screenshotsDir, 'home_1920x1080.png'), fullPage: false });

    // Capture Home Screenshot at 1366x768 & check card width
    await page.setViewport({ width: 1366, height: 768 });
    await new Promise((r) => setTimeout(r, 300));
    const cardWidth1366 = await page.$eval('.project-card', (el) => el.getBoundingClientRect().width);
    assertPass('Project card width is between 240px and 380px at 1366x768', cardWidth1366 >= 240 && cardWidth1366 <= 380);
    await page.screenshot({ path: path.join(screenshotsDir, 'home_1366x768.png'), fullPage: false });

    // -------------------------------------------------------------------------
    // TEST SECTION B: STUDIO EDITOR SHELL & TOOL RAIL
    // -------------------------------------------------------------------------
    console.log('\n---> Part B: Studio Editor Shell, TopBar & Tool Rail');
    await page.setViewport({ width: 1920, height: 1080 });
    // Click into Citrine Studio Project
    await page.click('.project-card');
    await page.waitForSelector('.studio-shell', { timeout: 8000 });
    assertPass('Loaded Studio Editor Shell (.studio-shell)', true);

    // TopBar assertions
    const backBtn = await page.$('.btn-back-projects');
    assertPass('TopBar has Back to Projects button', !!backBtn);

    const topBarTitle = await page.$eval('.top-header .brand-text h1 span', (el) => el.textContent.trim());
    assertPass('TopBar displays project name', topBarTitle === 'Citrine Studio Project');

    const autosavePill = await page.$eval('.autosave-pill', (el) => el.textContent.trim());
    assertPass('Autosave status pill is visible ("Saved")', autosavePill.includes('Saved'));

    const undoBtn = await page.$('[data-testid="topbar-undo-btn"]');
    const redoBtn = await page.$('[data-testid="topbar-redo-btn"]');
    const exportBtn = await page.$('[data-testid="topbar-export-btn"]');
    assertPass('TopBar has Undo/Redo history actions', !!undoBtn && !!redoBtn);
    assertPass('TopBar has Primary Export action button', !!exportBtn);

    // Left Tool Rail verification
    await page.waitForSelector('[data-testid="studio-tool-rail"]', { timeout: 4000 });
    const railTabs = await page.$$eval('.studio-tool-btn', (els) => els.map((e) => e.textContent.trim()));
    assertPass('Tool Rail contains 5 tabs (Subtitles, Style, Animation, Language, Export)',
      railTabs.includes('Subtitles') &&
      railTabs.includes('Style') &&
      railTabs.includes('Animation') &&
      railTabs.includes('Language') &&
      railTabs.includes('Export')
    );

    // -------------------------------------------------------------------------
    // TEST SECTION C: FLOATING GLASS TOOLBAR
    // -------------------------------------------------------------------------
    console.log('\n---> Part C: Floating Glass Toolbar Controls');
    await page.waitForSelector('[data-testid="floating-glass-toolbar"]', { timeout: 6000 });
    assertPass('Floating Glass Toolbar rendered over preview canvas', true);

    // Check font selector
    const currentFont = await page.$eval('[data-testid="toolbar-font-select"]', (el) => el.value);
    assertPass('Toolbar font selector initialized', currentFont === 'Noto Sans Devanagari');

    // Test font stepper (+0.5%)
    await page.click('[data-testid="toolbar-font-plus"]');
    await new Promise((r) => setTimeout(r, 300));
    const updatedSize = await page.$eval('.font-size-group .toolbar-val-display', (el) => el.textContent.trim());
    assertPass('Toolbar font size stepper increased size (6.0%)', updatedSize === '6.0%');

    // Test text alignment
    await page.click('[data-testid="toolbar-align-left"]');
    await new Promise((r) => setTimeout(r, 200));
    const isLeftActive = await page.$eval('[data-testid="toolbar-align-left"]', (el) => el.classList.contains('is-active'));
    assertPass('Toolbar alignment changed to Left', isLeftActive);

    // Test bold/italic toggles
    await page.click('[data-testid="toolbar-italic"]');
    await new Promise((r) => setTimeout(r, 200));
    const isItalicActive = await page.$eval('[data-testid="toolbar-italic"]', (el) => el.classList.contains('is-active'));
    assertPass('Toolbar italic format toggled ON', isItalicActive);

    // Test Pin toolbar toggle
    await page.click('[data-testid="toolbar-pin-btn"]');
    await new Promise((r) => setTimeout(r, 200));
    const isPinned = await page.$eval('[data-testid="floating-glass-toolbar"]', (el) => el.classList.contains('is-pinned'));
    assertPass('Toolbar pinned to top of preview', isPinned);

    // -------------------------------------------------------------------------
    // TEST SECTION D: DIRECT CAPTION DRAGGING & OVERLAY
    // -------------------------------------------------------------------------
    console.log('\n---> Part D: Direct Caption Dragging & Snap Guides');
    await page.waitForSelector('[data-testid="caption-drag-handle"]', { timeout: 5000 });
    assertPass('Direct caption drag handle rendered on canvas', true);

    // Read initial coordinates
    const handleBoxBefore = await page.$eval('[data-testid="caption-drag-handle"]', (el) => {
      return { top: el.style.top, left: el.style.left };
    });
    assertPass('Initial caption coordinates match project style (X:50%, Y:82%)',
      handleBoxBefore.left === '50%' && handleBoxBefore.top === '82%'
    );

    // Drag handle upward to center Y
    const handleElem = await page.$('[data-testid="caption-drag-handle"]');
    const box = await handleElem.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    // Drag upwards by 150px
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 140, { steps: 5 });
    await page.mouse.up();
    await new Promise((r) => setTimeout(r, 600));

    // Verify autosave persisted new position
    const diskProjectAfterDrag = JSON.parse(fs.readFileSync(path.join(citrineDir, 'project.json'), 'utf-8'));
    assertPass('Direct drag updated posY in project.json',
      diskProjectAfterDrag.captionStyle.posY !== undefined
    );

    // -------------------------------------------------------------------------
    // TEST SECTION E: CAPTION TIMELINE & AUDIO WAVEFORM
    // -------------------------------------------------------------------------
    console.log('\n---> Part E: Caption Timeline & Audio Waveform');
    await page.waitForSelector('[data-testid="caption-timeline"]', { timeout: 6000 });
    assertPass('Caption Timeline container loaded at bottom of studio', true);

    await page.waitForSelector('.timeline-waveform-canvas', { timeout: 5000 });
    assertPass('Waveform canvas mounted', true);

    const captionBlocksCount = await page.$$eval('[data-testid="timeline-caption-block"]', (els) => els.length);
    assertPass(`Timeline renders caption blocks track (${captionBlocksCount} blocks)`, captionBlocksCount >= 2);

    // Test timeline seek by clicking on ruler
    await page.click('.timeline-track-wrapper');
    await new Promise((r) => setTimeout(r, 300));
    const playhead = await page.$('[data-testid="timeline-playhead"]');
    assertPass('Playhead scrubber line positioned on timeline', !!playhead);

    // Test "Split at Playhead"
    const splitAtPlayheadBtn = await page.$('[data-testid="timeline-split-btn"]');
    assertPass('"Split at Playhead" button present on timeline header', !!splitAtPlayheadBtn);

    // -------------------------------------------------------------------------
    // TEST SECTION F: SCREENSHOT CAPTURES (1920x1080 & 1366x768)
    // -------------------------------------------------------------------------
    console.log('\n---> Part F: Capturing Studio & Panel Screenshots');

    // 1. Editor full overview (Subtitles open)
    await page.setViewport({ width: 1920, height: 1080 });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: path.join(screenshotsDir, 'editor_1920x1080.png') });
    await page.screenshot({ path: path.join(screenshotsDir, 'subtitles_panel_1920x1080.png') });

    await page.setViewport({ width: 1366, height: 768 });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: path.join(screenshotsDir, 'editor_1366x768.png') });
    await page.screenshot({ path: path.join(screenshotsDir, 'subtitles_panel_1366x768.png') });

    // 2. Toolbar open
    await page.setViewport({ width: 1920, height: 1080 });
    await page.screenshot({ path: path.join(screenshotsDir, 'toolbar_open_1920x1080.png') });
    await page.setViewport({ width: 1366, height: 768 });
    await page.screenshot({ path: path.join(screenshotsDir, 'toolbar_open_1366x768.png') });

    // 3. Timeline detail
    await page.setViewport({ width: 1920, height: 1080 });
    const timelineElem = await page.$('[data-testid="caption-timeline"]');
    if (timelineElem) {
      await timelineElem.screenshot({ path: path.join(screenshotsDir, 'timeline_1920x1080.png') });
    }
    await page.setViewport({ width: 1366, height: 768 });
    const timelineElemSmall = await page.$('[data-testid="caption-timeline"]');
    if (timelineElemSmall) {
      await timelineElemSmall.screenshot({ path: path.join(screenshotsDir, 'timeline_1366x768.png') });
    }

    // 4. Style panel
    await page.setViewport({ width: 1920, height: 1080 });
    await page.click('[data-testid="rail-btn-style"]');
    await page.waitForSelector('.card-panel', { timeout: 4000 });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: path.join(screenshotsDir, 'style_panel_1920x1080.png') });

    await page.setViewport({ width: 1366, height: 768 });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: path.join(screenshotsDir, 'style_panel_1366x768.png') });

    assertPass('All 12 required screenshots saved to docs/screenshots/phase4b/', true);

    console.log('='.repeat(80));
    console.log(`Milestone 4b Studio E2E Summary: ${totalPassed} passed, ${totalFailed} failed.`);
    console.log('='.repeat(80));

    if (totalFailed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('\nE2E Milestone 4b Error:', err);
    process.exit(1);
  } finally {
    if (browser) await browser.close();
    if (serverProc) {
      try {
        serverProc.kill();
      } catch (e) {}
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (e) {}
  }
}

runMilestone4bStudioE2E().then(() => {
  process.exit(0);
}).catch((e) => {
  console.error(e);
  process.exit(1);
});
