const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

console.log('='.repeat(80));
console.log('             CaptionLab: Master E2E Test Runner');
console.log('='.repeat(80));

const e2eDir = __dirname;
const testFiles = fs.readdirSync(e2eDir)
  .filter(f => f.startsWith('test_') && f.endsWith('.js'))
  .sort();

if (testFiles.length === 0) {
  console.log('No E2E test files found in tests/e2e/');
  process.exit(0);
}

let totalFilesPassed = 0;
let totalFilesFailed = 0;

for (const file of testFiles) {
  const filePath = path.join(e2eDir, file);
  console.log(`\n---> Running: ${file}`);
  const result = spawnSync('node', [filePath], {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '../..')
  });

  if (result.status === 0) {
    totalFilesPassed++;
  } else {
    totalFilesFailed++;
  }
}

console.log('\n' + '='.repeat(80));
console.log(`Master E2E Test Summary: ${totalFilesPassed} files passed, ${totalFilesFailed} files failed.`);
console.log('='.repeat(80));

if (totalFilesFailed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
