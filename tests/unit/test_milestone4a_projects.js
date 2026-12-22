const fs = require('fs');
const path = require('path');
const os = require('os');
const assert = require('assert');

// Test in isolated temporary DATA_DIR
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'captionlab_test_m4a_unit_'));
process.env.DATA_DIR = tempDir;

const {
  CURRENT_SCHEMA_VERSION,
  createProjectObject,
  validateProject,
  migrateProject
} = require('../../server/src/modules/projects/projectSchema');

const {
  getProjectsDir,
  getTrashDir,
  getProjectFolder,
  getProjectFilePath,
  getProjectBackupsDir,
  saveProject,
  getProject,
  listProjects,
  createProject,
  duplicateProject,
  deleteProject,
  importLegacyJobs
} = require('../../server/src/modules/projects/projectManager');

console.log('='.repeat(80));
console.log('  CaptionLab Milestone 4a: Projects Data Model & Operations Unit Tests');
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
// Test 1: Project Schema Validation
// -----------------------------------------------------------------------------
runTest('Schema validation accepts valid project and rejects invalid inputs', () => {
  const validProj = createProjectObject({
    id: 'test_proj_1',
    name: 'My Test Project',
    words: [{ word: 'Hello', start: 0, end: 1 }],
    captions: [{ id: 'c1', text: 'Hello', start: 0, end: 1, words: [] }]
  });

  const vRes = validateProject(validProj);
  assert.strictEqual(vRes.valid, true, 'Valid project must pass validation');

  assert.strictEqual(validateProject(null).valid, false);
  assert.strictEqual(validateProject({}).valid, false);
  assert.strictEqual(validateProject({ id: '123' }).valid, false); // missing name
  assert.strictEqual(validateProject({ id: '123', name: 'proj', words: 'not-an-array' }).valid, false);
});

// -----------------------------------------------------------------------------
// Test 2: Project Schema Migration (v0 legacy to v1)
// -----------------------------------------------------------------------------
runTest('Schema migration converts legacy job structure to schemaVersion 1', () => {
  const legacyJobData = {
    id: 'legacy_job_999',
    status: 'completed',
    filename: 'interview_video.mp4',
    filePath: 'data/uploads/interview_video.mp4',
    duration: 42.5,
    result: {
      metadata: { duration: 42.5, language: 'hi', model: 'large-v3-turbo' },
      words: [{ word: 'नमस्ते', start: 0.5, end: 1.2 }],
      captions: [{ id: 1, text: 'नमस्ते', start: 0.5, end: 1.2 }]
    }
  };

  const migrated = migrateProject(legacyJobData);
  assert.strictEqual(migrated.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.strictEqual(migrated.id, 'legacy_job_999');
  assert.strictEqual(migrated.name, 'interview_video');
  assert.strictEqual(migrated.sourceVideo.duration, 42.5);
  assert.strictEqual(migrated.words.length, 1);
  assert.strictEqual(migrated.captions.length, 1);
  assert.strictEqual(migrated.scriptMode, 'devanagari');
  assert.strictEqual(migrated.captionStyle.fontFamily, 'Noto Sans Devanagari');
  assert(Array.isArray(migrated.exportHistory), 'exportHistory must be initialized as an array');
});

// -----------------------------------------------------------------------------
// Test 3: Atomic Save & Persistence
// -----------------------------------------------------------------------------
runTest('Atomic save writes project.json cleanly with updated timestamps', () => {
  const proj = createProjectObject({
    id: 'proj_atomic_test',
    name: 'Atomic Project',
    words: [{ word: 'Testing', start: 0, end: 1 }]
  });

  const saved = saveProject('proj_atomic_test', proj);
  assert.strictEqual(saved.id, 'proj_atomic_test');

  const file = getProjectFilePath('proj_atomic_test');
  assert(fs.existsSync(file), 'project.json must exist');

  const loaded = getProject('proj_atomic_test');
  assert.strictEqual(loaded.name, 'Atomic Project');
  assert.strictEqual(loaded.words.length, 1);
  assert.strictEqual(loaded.words[0].word, 'Testing');
});

// -----------------------------------------------------------------------------
// Test 4: Atomic Save Crash Simulation (Original Intact on Failure)
// -----------------------------------------------------------------------------
runTest('Atomic save leaves original project.json intact if write fails before rename', () => {
  const id = 'proj_crash_sim';
  const initial = createProjectObject({
    id,
    name: 'Initial Good State',
    words: [{ word: 'Good', start: 0, end: 1 }]
  });
  saveProject(id, initial);

  const originalContent = fs.readFileSync(getProjectFilePath(id), 'utf-8');

  // Attempt to save invalid project that fails schema validation
  try {
    saveProject(id, { id, name: null }); // invalid
    assert.fail('Should have thrown validation error');
  } catch (e) {
    // Expected error
  }

  // Verify original file is 100% uncorrupted
  const postContent = fs.readFileSync(getProjectFilePath(id), 'utf-8');
  assert.strictEqual(postContent, originalContent, 'Original file must remain untouched after failed save');
});

// -----------------------------------------------------------------------------
// Test 5: Rolling Backup Rotation (Capped at 5)
// -----------------------------------------------------------------------------
runTest('Rolling backups cap revisions at 5 and rotate older backups', () => {
  const id = 'proj_backup_test';
  let proj = createProjectObject({ id, name: 'Version 0' });
  saveProject(id, proj);

  // Perform 7 consecutive updates
  for (let i = 1; i <= 7; i++) {
    // Small delay to ensure distinct mtime/timestamps
    const start = Date.now();
    while (Date.now() - start < 10) {}
    proj.name = `Version ${i}`;
    proj.words = [{ word: `Word${i}`, start: 0, end: i }];
    saveProject(id, proj);
  }

  const backupsDir = getProjectBackupsDir(id);
  const backupFiles = fs.readdirSync(backupsDir).filter(f => f.startsWith('project_') && f.endsWith('.json'));

  assert(backupFiles.length <= 5, `Backups count (${backupFiles.length}) must be capped at 5`);
  assert.strictEqual(backupFiles.length, 5, 'Should have exactly 5 backups after 7 updates');
});

// -----------------------------------------------------------------------------
// Test 6: Project Duplication
// -----------------------------------------------------------------------------
runTest('Duplicate project creates an independent clone with new ID and clean exports', () => {
  const id = 'proj_orig_dup';
  const proj = createProjectObject({
    id,
    name: 'Master Video',
    words: [{ word: 'One', start: 0, end: 1 }],
    exportHistory: [{ id: 'e1', type: 'burned-in', file: 'out.mp4' }]
  });
  saveProject(id, proj);

  const duplicated = duplicateProject(id);
  assert.notStrictEqual(duplicated.id, id, 'Duplicate must have a unique new ID');
  assert.strictEqual(duplicated.name, 'Master Video copy');
  assert.strictEqual(duplicated.words.length, 1);
  assert.strictEqual(duplicated.exportHistory.length, 0, 'Duplicate exportHistory must be reset');

  // Verify independent mutation
  duplicated.words[0].word = 'Mutated';
  saveProject(duplicated.id, duplicated);

  const origCheck = getProject(id);
  assert.strictEqual(origCheck.words[0].word, 'One', 'Original project words must not be modified');
});

// -----------------------------------------------------------------------------
// Test 7: Soft-Delete to .trash
// -----------------------------------------------------------------------------
runTest('Soft-delete moves project to .trash and removes it from active list', () => {
  const id = 'proj_delete_test';
  const proj = createProjectObject({ id, name: 'Trash Me' });
  saveProject(id, proj);

  assert(fs.existsSync(getProjectFolder(id)), 'Folder exists before delete');
  const listBefore = listProjects();
  assert(listBefore.some(p => p.id === id), 'Project is in active list before delete');

  const delRes = deleteProject(id);
  assert.strictEqual(delRes, true, 'deleteProject returned true');
  assert(!fs.existsSync(getProjectFolder(id)), 'Folder removed from active projects');

  const listAfter = listProjects();
  assert(!listAfter.some(p => p.id === id), 'Project removed from active list');

  const trashDir = getTrashDir();
  const trashEntries = fs.readdirSync(trashDir);
  assert(trashEntries.some(t => t.startsWith(`${id}_`)), 'Project exists in .trash directory');
});

// -----------------------------------------------------------------------------
// Test 8: Non-Destructive Legacy Job Import
// -----------------------------------------------------------------------------
runTest('Legacy job import non-destructively creates project without modifying original files', () => {
  const mockJobId = 'legacy_sample_job_456';
  const jobDir = path.join(tempDir, 'outputs', mockJobId);
  fs.mkdirSync(jobDir, { recursive: true });

  const mockTranscript = {
    version: '1.0',
    metadata: {
      duration: 12.34,
      language: 'hi',
      model: 'large-v3-turbo',
      device: 'gpu'
    },
    words: [
      { word: 'पहला', start: 0.1, end: 0.8 },
      { word: 'शब्द', start: 0.8, end: 1.5 }
    ]
  };

  const transcriptFile = path.join(jobDir, 'transcript.json');
  fs.writeFileSync(transcriptFile, JSON.stringify(mockTranscript, null, 2), 'utf-8');

  // Place mock video in uploads/
  const mockVideoName = `sample_${mockJobId}.mp4`;
  const uploadVideoFile = path.join(tempDir, 'uploads', mockVideoName);
  fs.writeFileSync(uploadVideoFile, 'MOCK_VIDEO_DATA', 'utf-8');

  // Run import
  const importedList = importLegacyJobs();
  assert(importedList.some(p => p.id === mockJobId), 'Imported list must contain mockJobId');

  const importedProj = getProject(mockJobId);
  assert(importedProj, 'Project must now exist in projects');
  assert.strictEqual(importedProj.id, mockJobId);
  assert.strictEqual(importedProj.words.length, 2);
  assert.strictEqual(importedProj.sourceVideo.duration, 12.34);

  // CRITICAL VERIFICATION: Originals in data/outputs and data/uploads remain intact!
  assert(fs.existsSync(transcriptFile), 'Original data/outputs transcript must be intact');
  assert(fs.existsSync(uploadVideoFile), 'Original data/uploads video must be intact');
});

// Cleanup temp dir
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
