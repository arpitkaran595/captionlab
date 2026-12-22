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
  for (let i = 0; i < 35; i++) {
    await new Promise((r) => setTimeout(r, 400));
    if (await isServerRunning(port)) {
      console.log(`  [*] Isolated server ready on port ${port}`);
      return serverProc;
    }
  }
  throw new Error(`Server failed to start on port ${port} within 14s`);
}

async function runMilestone4aE2E() {
  console.log('='.repeat(80));
  console.log('  CaptionLab Milestone 4a: Projects Management & Persistence E2E Suite');
  console.log('='.repeat(80));

  let serverProc = null;
  let browser = null;
  let totalPassed = 0;
  let totalFailed = 0;
  const testPort = 3456;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_e2e_m4a_'));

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
    // 1. Seed initial project in tempDir/projects/proj_e2e_init
    const seedProjDir = path.join(tempDir, 'projects', 'proj_e2e_init');
    fs.mkdirSync(seedProjDir, { recursive: true });
    fs.mkdirSync(path.join(seedProjDir, 'backups'), { recursive: true });
    fs.mkdirSync(path.join(seedProjDir, 'exports'), { recursive: true });

    // Copy dummy source video if available
    const dummyVideoSrc = path.resolve(__dirname, '../test_speech.mp4');
    if (fs.existsSync(dummyVideoSrc)) {
      fs.copyFileSync(dummyVideoSrc, path.join(seedProjDir, 'source.mp4'));
    }

    const seedWords = [
      { word: 'नमस्ते', start: 0.0, end: 0.6, confidence: 0.95 },
      { word: 'CaptionLab', start: 0.65, end: 1.4, confidence: 0.98 },
      { word: 'प्रोजेक्ट्स', start: 1.45, end: 2.1, confidence: 0.92 },
      { word: 'में', start: 2.15, end: 2.4, confidence: 0.96 },
      { word: 'आपका', start: 2.45, end: 2.8, confidence: 0.97 },
      { word: 'हार्दिक', start: 2.85, end: 3.2, confidence: 0.95 },
      { word: 'स्वागत', start: 3.25, end: 3.6, confidence: 0.99 },
      { word: 'है', start: 3.65, end: 3.9, confidence: 0.99 },
      { word: 'आज', start: 3.95, end: 4.2, confidence: 0.98 },
      { word: 'ही', start: 4.25, end: 4.5, confidence: 0.97 }
    ];

    const seedProjectData = {
      schemaVersion: 1,
      id: 'proj_e2e_init',
      name: 'Initial E2E Project',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sourceVideo: {
        filename: 'test_speech.mp4',
        path: 'source.mp4',
        size: fs.existsSync(dummyVideoSrc) ? fs.statSync(dummyVideoSrc).size : 1024,
        duration: 3.5,
        width: 1920,
        height: 1080,
        rotation: 0,
        fps: 24
      },
      language: 'hi',
      transcription: {
        status: 'completed',
        metadata: { duration: 3.5 }
      },
      words: seedWords,
      captions: [
        { id: 'c1', start: 0.0, end: 4.5, wordIndexes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], locked: true }
      ],
      grouping: { maxWords: 15, breakSentence: false, breakPause: 10.0 },
      scriptMode: 'devanagari',
      englishInLatin: true,
      captionStyle: {
        preset: 'bold-yellow',
        fontFamily: 'Noto Sans Devanagari',
        fontSizePercent: 5.5,
        textColor: '#facc15'
      },
      exportHistory: []
    };

    fs.writeFileSync(
      path.join(seedProjDir, 'project.json'),
      JSON.stringify(seedProjectData, null, 2),
      'utf-8'
    );

    // 2. Start Isolated Server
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

    // -------------------------------------------------------------------------
    // Test 1: Projects Home Page Grid & Rendering
    // -------------------------------------------------------------------------
    console.log('\n---> Test 1: Projects Home Page Grid & Rendering');
    await page.goto(`http://localhost:${testPort}/`, { waitUntil: 'networkidle0' });

    await page.waitForSelector('.projects-grid', { timeout: 8000 });
    const projectCards = await page.$$('.project-card');
    assertPass('Projects Home renders active project cards', projectCards.length >= 1);

    const cardTitle = await page.$eval('.card-title', (el) => el.textContent.trim());
    assertPass('Project card displays correct title', cardTitle === 'Initial E2E Project');

    // -------------------------------------------------------------------------
    // Test 2: Inline Rename Project on Home Grid
    // -------------------------------------------------------------------------
    console.log('\n---> Test 2: Inline Rename Project on Home Grid');
    await page.click('.btn-rename-trigger');
    await page.waitForSelector('.inline-rename-box input', { timeout: 3000 });

    // Clear and enter new name
    await page.evaluate(() => {
      const input = document.querySelector('.inline-rename-box input');
      input.value = '';
    });
    await page.type('.inline-rename-box input', 'Renamed E2E Project');
    await page.click('.inline-rename-box .btn-icon-action.text-emerald-400');

    await new Promise((r) => setTimeout(r, 600));
    const updatedTitle = await page.$eval('.card-title', (el) => el.textContent.trim());
    assertPass('Card title updates to "Renamed E2E Project" on UI', updatedTitle === 'Renamed E2E Project');

    const diskProj = JSON.parse(fs.readFileSync(path.join(seedProjDir, 'project.json'), 'utf-8'));
    assertPass('Disk project.json reflects renamed title', diskProj.name === 'Renamed E2E Project');

    // -------------------------------------------------------------------------
    // Test 3: Open Project Editor & Back Navigation
    // -------------------------------------------------------------------------
    console.log('\n---> Test 3: Open Project Editor & Back Navigation');
    await page.click('.project-card');

    await page.waitForSelector('.btn-back-projects', { timeout: 8000 });
    const currentUrl = page.url();
    assertPass('URL updates to ?project=proj_e2e_init', currentUrl.includes('project=proj_e2e_init'));

    const topBarTitle = await page.$eval('.top-header .brand-text h1 span', (el) => el.textContent.trim());
    assertPass('Editor TopBar displays project name', topBarTitle === 'Renamed E2E Project');

    const autosaveText = await page.$eval('.autosave-pill', (el) => el.textContent.trim());
    assertPass('Editor shows "Saved" status indicator initially', autosaveText.includes('Saved'));

    // Test Back button
    await page.click('.btn-back-projects');
    await page.waitForSelector('.projects-grid', { timeout: 6000 });
    assertPass('Clicking "← Projects" navigates back to Projects Home grid', !page.url().includes('project='));

    // Re-open project for editing tests
    await page.click('.project-card');
    await page.waitForSelector('.btn-back-projects', { timeout: 6000 });

    // -------------------------------------------------------------------------
    // Test 4: Caption Editing & Debounced Autosave Verification
    // -------------------------------------------------------------------------
    console.log('\n---> Test 4: Caption Editing & Debounced Autosave Verification');

    // Switch to Captions tab
    await page.evaluate(() => {
      const tabs = Array.from(document.querySelectorAll('.transcript-tab-btn, button'));
      const capTab = tabs.find((t) => t.textContent.includes('Captions'));
      if (capTab) capTab.click();
    });
    await page.waitForSelector('.caption-item-card', { timeout: 6000 });

    // Click scissor button ✂ or press Enter on word 1 to split caption
    const splitClicked = await page.evaluate(() => {
      const splitBtn = document.querySelector('.btn-split-cue');
      if (splitBtn) {
        splitBtn.click();
        return true;
      }
      return false;
    });
    assertPass('Triggered caption split via scissor button', splitClicked);

    // Verify UI immediately shows 2 caption cards
    await new Promise((r) => setTimeout(r, 400));
    const cardCountAfterSplit = (await page.$$('.caption-item-card')).length;
    assertPass('UI shows 2 caption cards after split', cardCountAfterSplit === 2);

    // Wait for debounced autosave (~1000ms) to finish and status to settle to 'Saved'
    await new Promise((r) => setTimeout(r, 1600));
    const postSaveStatus = await page.$eval('.autosave-pill', (el) => el.textContent.trim());
    assertPass('Autosave status settles to "Saved" after caption split', postSaveStatus.includes('Saved'));

    const postDiskProj = JSON.parse(fs.readFileSync(path.join(seedProjDir, 'project.json'), 'utf-8'));
    assertPass('Disk project.json has updated split captions (2 captions)', postDiskProj.captions.length === 2);

    const backupsDir = path.join(seedProjDir, 'backups');
    const backups = fs.existsSync(backupsDir) ? fs.readdirSync(backupsDir) : [];
    assertPass('Rolling backup created in backups/ on save', backups.length >= 1);

    // -------------------------------------------------------------------------
    // Test 5: Page Reload State Preservation
    // -------------------------------------------------------------------------
    console.log('\n---> Test 5: Page Reload State Preservation');
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('.btn-back-projects', { timeout: 6000 });

    // Switch to Captions tab after reload
    await page.evaluate(() => {
      const tabs = Array.from(document.querySelectorAll('.transcript-tab-btn, button'));
      const capTab = tabs.find((t) => t.textContent.includes('Captions'));
      if (capTab) capTab.click();
    });
    await page.waitForSelector('.caption-item-card', { timeout: 6000 });

    const reloadedCards = await page.$$('.caption-item-card');
    assertPass('Reloaded page preserves 2 split caption blocks', reloadedCards.length === 2);

    // -------------------------------------------------------------------------
    // Test 6: Server Restart Persistence
    // -------------------------------------------------------------------------
    console.log('\n---> Test 6: Server Restart Persistence');
    if (serverProc) {
      serverProc.kill();
      await new Promise((r) => setTimeout(r, 800));
    }
    serverProc = await startIsolatedServer(testPort, tempDir);

    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('.btn-back-projects', { timeout: 6000 });
    const postRestartTitle = await page.$eval('.top-header .brand-text h1 span', (el) => el.textContent.trim());
    assertPass('Server restart preserves project state across restarts', postRestartTitle === 'Renamed E2E Project');

    // Return to Projects Home
    await page.click('.btn-back-projects');
    await page.waitForSelector('.projects-grid', { timeout: 6000 });

    // -------------------------------------------------------------------------
    // Test 7: Duplicate Project (Independent Clone)
    // -------------------------------------------------------------------------
    console.log('\n---> Test 7: Duplicate Project (Independent Clone)');
    const cardsBeforeDup = (await page.$$('.project-card')).length;

    await page.click('.card-btn-action[title="Duplicate project"]');
    await new Promise((r) => setTimeout(r, 1200));

    const cardsAfterDup = (await page.$$('.project-card')).length;
    assertPass('Duplicating project adds new cloned card to grid', cardsAfterDup === cardsBeforeDup + 1);

    const projectFolders = fs.readdirSync(path.join(tempDir, 'projects')).filter((f) => f !== '.trash' && !f.startsWith('.'));
    assertPass('Two project folders exist on disk', projectFolders.length === 2);

    // -------------------------------------------------------------------------
    // Test 8: Soft-Delete to .trash
    // -------------------------------------------------------------------------
    console.log('\n---> Test 8: Soft-Delete to .trash');
    const deleteBtns = await page.$$('.card-btn-action[title="Move to trash"]');
    if (deleteBtns.length > 0) {
      await deleteBtns[deleteBtns.length - 1].click(); // Delete duplicate
      await page.waitForSelector('.modal-delete', { timeout: 3000 });
      await page.click('.btn-modal-danger');
      await page.waitForFunction(
        (expected) => document.querySelectorAll('.project-card').length === expected,
        { timeout: 5000 },
        cardsBeforeDup
      );
    }

    const cardsAfterDelete = (await page.$$('.project-card')).length;
    assertPass('Soft-deleted project is removed from active grid', cardsAfterDelete === cardsBeforeDup);

    const trashDir = path.join(tempDir, 'projects', '.trash');
    const trashedEntries = fs.existsSync(trashDir) ? fs.readdirSync(trashDir) : [];
    assertPass('Soft-deleted project safely moved into data/projects/.trash/', trashedEntries.length >= 1);

    // -------------------------------------------------------------------------
    // Test 9: Legacy Job Import & Backward Compatible /?job= URL
    // -------------------------------------------------------------------------
    console.log('\n---> Test 9: Legacy Job Import & Backward Compatible /?job= URL');
    const legacyJobId = 'legacy_job_phase2';
    const legacyOutDir = path.join(tempDir, 'outputs', legacyJobId);
    fs.mkdirSync(legacyOutDir, { recursive: true });

    const legacyTranscript = {
      words: [
        { word: 'पुराना', start: 0.0, end: 1.0 },
        { word: 'जॉब', start: 1.1, end: 2.0 }
      ],
      captions: [
        { id: 'c1', start: 0.0, end: 2.0, wordIndexes: [0, 1], locked: false }
      ],
      metadata: { duration: 2.0, filename: 'legacy_sample.mp4' }
    };
    fs.writeFileSync(path.join(legacyOutDir, `${legacyJobId}.json`), JSON.stringify(legacyTranscript, null, 2), 'utf-8');

    // Navigate to legacy /?job=legacy_job_phase2
    await page.goto(`http://localhost:${testPort}/?job=${legacyJobId}`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('.btn-back-projects', { timeout: 8000 });

    const legacyTitle = await page.$eval('.top-header .brand-text h1 span', (el) => el.textContent.trim());
    assertPass('Legacy /?job= resolves, auto-imports, and renders editor', legacyTitle.includes('legacy'));

    const importedProjFolder = path.join(tempDir, 'projects', legacyJobId);
    assertPass('Legacy job imported into data/projects/<jobId>/ without modifying outputs', fs.existsSync(importedProjFolder));
    assertPass('Original legacy output file remains completely intact', fs.existsSync(path.join(legacyOutDir, `${legacyJobId}.json`)));

  } catch (err) {
    console.error('  [ERROR during E2E]:', err);
    totalFailed++;
  } finally {
    if (browser) {
      try { await browser.close(); } catch (_) {}
    }
    if (serverProc) {
      try { serverProc.kill(); } catch (_) {}
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (_) {}
  }

  console.log('\n' + '='.repeat(80));
  console.log(`Milestone 4a E2E Summary: ${totalPassed} passed, ${totalFailed} failed.`);
  console.log('='.repeat(80));

  if (totalFailed > 0) {
    process.exit(1);
  }
}

runMilestone4aE2E().catch((err) => {
  console.error('Fatal error running Milestone 4a E2E:', err);
  process.exit(1);
});
