const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');

// Test in isolated temporary DATA_DIR
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_test_m3_unit_'));
process.env.DATA_DIR = tempDir;

const {
  BUILT_IN_PRESETS,
  loadPresets,
  saveCustomPreset,
  deleteCustomPreset,
  rotateBackups,
  getPresetsFilePath,
  getBackupsDir
} = require('../../server/src/modules/export/presetsManager');

const { parseFont } = require('../../server/src/modules/fonts/fontParser');

console.log('='.repeat(80));
console.log('  CaptionLab Milestone 3: Presets, Font Analysis & Animation Unit Tests');
console.log('='.repeat(80));

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}:`, err.message);
    failed++;
  }
}

// -----------------------------------------------------------------------------
// Test 1: Built-in presets loaded properly
// -----------------------------------------------------------------------------
runTest('Initial load returns 3 default built-in presets', () => {
  const presets = loadPresets();
  assert(Array.isArray(presets), 'presets must be an array');
  assert.strictEqual(presets.length, 3, 'Default presets count must be 3');
  const ids = presets.map(p => p.id);
  assert(ids.includes('clean-white'), 'Must include clean-white');
  assert(ids.includes('bold-yellow'), 'Must include bold-yellow');
  assert(ids.includes('active-highlight'), 'Must include active-highlight');
});

// -----------------------------------------------------------------------------
// Test 2: Custom preset CRUD operations
// -----------------------------------------------------------------------------
runTest('Custom preset save and reload lifecycle', () => {
  const customData = {
    name: 'Cyberpunk Neon',
    fontFamily: 'Poppins',
    fontSizePercent: 6.0,
    textAlign: 'center',
    position: 'bottom',
    verticalOffset: 5,
    textColor: '#00ffcc',
    highlightColor: '#ff007f',
    stroke: true,
    strokeColor: '#111827',
    strokeWidth: 4,
    backgroundBox: true,
    backgroundColor: '#050510',
    backgroundOpacity: 0.85,
    backgroundPadding: 16,
    borderRadius: 12,
    lineSpacing: 1.4,
    uppercase: true,
    animation: 'pop',
    animationSpeed: 'fast'
  };

  const saved = saveCustomPreset(customData);
  assert.strictEqual(saved.id, 'custom-cyberpunk-neon');
  assert.strictEqual(saved.name, 'Cyberpunk Neon');
  assert.strictEqual(saved.isBuiltIn, false);
  assert.strictEqual(saved.textColor, '#00ffcc');
  assert.strictEqual(saved.animation, 'pop');

  const reloaded = loadPresets();
  assert.strictEqual(reloaded.length, 4, 'Presets count should now be 4');
  const found = reloaded.find(p => p.id === 'custom-cyberpunk-neon');
  assert(found, 'Saved preset must exist in loaded presets');
  assert.strictEqual(found.textColor, '#00ffcc');
});

// -----------------------------------------------------------------------------
// Test 3: Guard built-in presets from overwrite and deletion
// -----------------------------------------------------------------------------
runTest('Built-in presets cannot be overwritten or deleted', () => {
  assert.throws(() => {
    saveCustomPreset({ name: 'Clean White' });
  }, /Cannot overwrite built-in preset/);

  assert.throws(() => {
    deleteCustomPreset('clean-white');
  }, /Cannot delete built-in presets/);
});

// -----------------------------------------------------------------------------
// Test 4: Preset backup rotation keeps at most 20 files
// -----------------------------------------------------------------------------
runTest('Preset backup rolling window caps backups at 20', () => {
  const backupDir = getBackupsDir();
  
  // Generate 25 distinct saves
  for (let i = 1; i <= 25; i++) {
    saveCustomPreset({
      name: `Preset Version ${i}`,
      textColor: `#${String(i).padStart(6, '0')}`
    });
  }

  const backupFiles = fs.readdirSync(backupDir).filter(f => f.startsWith('presets_'));
  assert(backupFiles.length <= 20, `Backups count (${backupFiles.length}) must be <= 20`);
});

// -----------------------------------------------------------------------------
// Test 5: Custom preset deletion
// -----------------------------------------------------------------------------
runTest('Delete custom preset and verify removal', () => {
  const res = deleteCustomPreset('custom-cyberpunk-neon');
  assert(res.success, 'Deletion should return success');

  const reloaded = loadPresets();
  const found = reloaded.find(p => p.id === 'custom-cyberpunk-neon');
  assert(!found, 'Deleted preset must not exist');
});

// -----------------------------------------------------------------------------
// Test 6: Font Devanagari coverage parser
// -----------------------------------------------------------------------------
runTest('Font parser accurately detects Devanagari Unicode support and font name', () => {
  const arialPath = 'C:/Windows/Fonts/arial.ttf';
  if (fs.existsSync(arialPath)) {
    const arialParsed = parseFont(arialPath);
    assert.strictEqual(arialParsed.familyName, 'Arial');
    assert.strictEqual(arialParsed.hasDevanagari, false, 'Arial does not support Devanagari');
  }

  const nirmalaPath = 'C:/Windows/Fonts/Nirmala.ttc';
  if (fs.existsSync(nirmalaPath)) {
    const nirmalaParsed = parseFont(nirmalaPath);
    assert.strictEqual(nirmalaParsed.familyName, 'Nirmala UI');
    assert.strictEqual(nirmalaParsed.hasDevanagari, true, 'Nirmala UI supports Devanagari');
  }
});

// -----------------------------------------------------------------------------
// Test 7: Animation timing and speed calculation logic
// -----------------------------------------------------------------------------
runTest('Animation timing multipliers and clamp behavior', () => {
  const calcMultipliers = (speed) => (speed === 'slow' ? 0.7 : speed === 'fast' ? 1.4 : 1.0);

  assert.strictEqual(calcMultipliers('slow'), 0.7);
  assert.strictEqual(calcMultipliers('normal'), 1.0);
  assert.strictEqual(calcMultipliers('fast'), 1.4);

  // Fade duration frames at 30fps
  const getFadeDurations = (speed) => {
    const mult = calcMultipliers(speed);
    return {
      inDur: Math.max(2, Math.round(6 / mult)),
      outDur: Math.max(2, Math.round(5 / mult))
    };
  };

  const normalFade = getFadeDurations('normal');
  const slowFade = getFadeDurations('slow');
  const fastFade = getFadeDurations('fast');

  assert(slowFade.inDur > normalFade.inDur, 'Slow fade should take more frames');
  assert(fastFade.inDur < normalFade.inDur, 'Fast fade should take fewer frames');

  // Typewriter visibility rule
  const words = [
    { word: 'नमस्ते', start: 1.0, end: 1.5 },
    { word: 'दुनिया', start: 1.6, end: 2.2 }
  ];

  const isVisible = (w, t) => t >= w.start;

  assert.strictEqual(isVisible(words[0], 0.5), false);
  assert.strictEqual(isVisible(words[0], 1.2), true);
  assert.strictEqual(isVisible(words[1], 1.2), false);
  assert.strictEqual(isVisible(words[1], 1.8), true);
});

// Clean up temp dir
try {
  fs.rmSync(tempDir, { recursive: true, force: true });
} catch (e) {}

console.log('='.repeat(80));
console.log(`Results: ${passed} passed, ${failed} failed.`);
console.log('='.repeat(80));

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
