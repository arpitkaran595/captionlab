const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {
  createAutoCaptions,
  deriveCaptionObjects,
  splitCaptionAt,
  mergeCaptionWithNext,
  moveWordToPrev,
  moveWordToNext,
  regroupPreservingLocks
} = require('../../server/src/modules/export/captionModel');

console.log('='.repeat(80));
console.log('     CaptionLab Milestone 3: 200-Step Randomized Fuzz Test Suite');
console.log('='.repeat(80));

// Mulberry32 seeded pseudo-random number generator
function mulberry32(a) {
  return function() {
    let t = (a += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seedArg = process.argv.find((a) => a.startsWith('--seed='));
const seed = seedArg
  ? parseInt(seedArg.split('=')[1], 10)
  : (process.env.SEED ? parseInt(process.env.SEED, 10) : 421337);

console.log(`  [*] Seed: ${seed} (re-run with --seed=${seed} or SEED=${seed})`);
const random = mulberry32(seed);

// Load Citrine transcript as real-world dataset
const goldenDir = path.resolve(__dirname, '../../data/outputs');
let words = [];

// Try to find a real Citrine output on disk, or generate a realistic 160-word test sequence
const jobFolders = fs.existsSync(goldenDir) ? fs.readdirSync(goldenDir) : [];
for (const folder of jobFolders) {
  const jsonFile = path.join(goldenDir, folder, `${folder}.json`);
  if (fs.existsSync(jsonFile)) {
    try {
      const data = JSON.parse(fs.readFileSync(jsonFile, 'utf-8'));
      if (Array.isArray(data.words) && data.words.length >= 100) {
        words = data.words;
        break;
      }
    } catch (e) {}
  }
}

if (words.length === 0) {
  console.log('  [*] Generating synthetic 160-word speech sequence with monotonic timestamps...');
  let curTime = 0.3;
  for (let i = 0; i < 160; i++) {
    const dur = 0.2 + (i % 5) * 0.08;
    words.push({
      word: `word_${i}`,
      start: Math.round(curTime * 100) / 100,
      end: Math.round((curTime + dur) * 100) / 100,
      probability: 0.95
    });
    curTime += dur + (i % 7 === 0 ? 0.3 : 0.05);
  }
}

console.log(`  [*] Loaded dataset: ${words.length} words, duration ${words[words.length - 1].end}s`);

// Snapshot original word timings to verify immutability
const originalWordTimings = words.map((w) => ({ start: w.start, end: w.end }));

function verifyInvariants(captions, stepNum, actionName) {
  // Invariant 1: Total words across all captions matches words.length exactly
  const allIndices = [];
  for (const c of captions) {
    assert.ok(
      Array.isArray(c.wordIndexes) && c.wordIndexes.length > 0,
      `Step ${stepNum} (${actionName}): Empty caption found!`
    );
    allIndices.push(...c.wordIndexes);
  }

  assert.strictEqual(
    allIndices.length,
    words.length,
    `Step ${stepNum} (${actionName}): Word count mismatch! Expected ${words.length}, got ${allIndices.length}`
  );

  // Invariant 2: Word order is strictly increasing [0, 1, ..., N-1]
  for (let i = 0; i < allIndices.length; i++) {
    assert.strictEqual(
      allIndices[i],
      i,
      `Step ${stepNum} (${actionName}): Word index out of order at position ${i}! Expected ${i}, got ${allIndices[i]}`
    );
  }

  // Derive captions
  const derived = deriveCaptionObjects(captions, words);

  // Invariant 3: Timings match constituent words exactly and start <= end
  for (let k = 0; k < derived.length; k++) {
    const c = derived[k];
    const firstIdx = c.wordIndexes[0];
    const lastIdx = c.wordIndexes[c.wordIndexes.length - 1];

    assert.strictEqual(
      c.start,
      words[firstIdx].start,
      `Step ${stepNum} (${actionName}): Caption ${k} start does not match first word start!`
    );
    assert.strictEqual(
      c.end,
      words[lastIdx].end,
      `Step ${stepNum} (${actionName}): Caption ${k} end does not match last word end!`
    );
    assert.ok(
      c.start <= c.end,
      `Step ${stepNum} (${actionName}): Caption ${k} start > end (${c.start} > ${c.end})!`
    );
  }

  // Invariant 4: No caption timing overlap
  for (let k = 0; k < derived.length - 1; k++) {
    const c1 = derived[k];
    const c2 = derived[k + 1];
    assert.ok(
      c1.end <= c2.start,
      `Step ${stepNum} (${actionName}): Caption overlap detected! c${k}.end (${c1.end}) > c${k + 1}.start (${c2.start})`
    );
  }

  // Invariant 5: Word timing immutability
  for (let i = 0; i < words.length; i++) {
    assert.strictEqual(
      words[i].start,
      originalWordTimings[i].start,
      `Step ${stepNum} (${actionName}): Word ${i} start timing was mutated!`
    );
    assert.strictEqual(
      words[i].end,
      originalWordTimings[i].end,
      `Step ${stepNum} (${actionName}): Word ${i} end timing was mutated!`
    );
  }
}

// History stack for Undo / Redo
const history = [];
let historyIdx = -1;

function pushState(caps) {
  history.splice(historyIdx + 1);
  history.push(JSON.parse(JSON.stringify(caps)));
  historyIdx = history.length - 1;
}

// Initial state
let currentCaptions = createAutoCaptions(words, { maxWords: 3, breakSentence: true, breakPause: 0.5 });
pushState(currentCaptions);
verifyInvariants(currentCaptions, 0, 'INITIAL_AUTO_GROUPING');

// Action tracking
const ACTION_STATS = {
  keyEnterSplit: 0,
  keyBackspaceMerge: 0,
  keyDeleteMerge: 0,
  keyAltLeftMove: 0,
  keyAltRightMove: 0,
  buttonSplit: 0,
  buttonMerge: 0,
  buttonMovePrev: 0,
  buttonMoveNext: 0,
  undo: 0,
  redo: 0,
  regroup: 0,
  reset: 0
};

// Target actions list for balanced coverage
const ACTION_TYPES = [
  'keyEnterSplit',
  'keyBackspaceMerge',
  'keyDeleteMerge',
  'keyAltLeftMove',
  'keyAltRightMove',
  'buttonSplit',
  'buttonMerge',
  'buttonMovePrev',
  'buttonMoveNext',
  'undo',
  'redo',
  'regroup',
  'reset'
];

// Simulated caret position in caption list
let caret = { captionIndex: 0, wordIndex: 0 };

function clampCaret(captions) {
  if (captions.length === 0) {
    caret = { captionIndex: 0, wordIndex: 0 };
    return;
  }
  let cIdx = Math.max(0, Math.min(captions.length - 1, caret.captionIndex));
  const wordCount = captions[cIdx]?.wordIndexes?.length || 1;
  let wIdx = Math.max(0, Math.min(wordCount - 1, caret.wordIndex));
  caret = { captionIndex: cIdx, wordIndex: wIdx };
}

// Execute 200 random operations driving both keyboard shortcuts and UI buttons
for (let step = 1; step <= 200; step++) {
  clampCaret(currentCaptions);
  let actionDesc = '';

  // Determine which action to perform
  // If redo or another action has executed < 5 times and is applicable, boost its probability
  let actionChoice = null;

  // If Redo has fewer than 5 executions and history allows redo, prioritize it
  if (ACTION_STATS.redo < 5 && historyIdx < history.length - 1) {
    actionChoice = 'redo';
  } else {
    // Check if any action is critically lagging (< 5)
    const needy = ACTION_TYPES.filter((act) => ACTION_STATS[act] < 5);
    if (needy.length > 0 && step > 60 && random() < 0.65) {
      actionChoice = needy[Math.floor(random() * needy.length)];
    } else {
      actionChoice = ACTION_TYPES[Math.floor(random() * ACTION_TYPES.length)];
    }
  }

  switch (actionChoice) {
    case 'keyEnterSplit': {
      const splittable = [];
      for (let c = 0; c < currentCaptions.length; c++) {
        if (currentCaptions[c].wordIndexes.length >= 2) splittable.push(c);
      }
      if (splittable.length > 0) {
        const targetC = splittable[Math.floor(random() * splittable.length)];
        const targetW = 1 + Math.floor(random() * (currentCaptions[targetC].wordIndexes.length - 1));
        caret = { captionIndex: targetC, wordIndex: targetW };

        currentCaptions = splitCaptionAt(currentCaptions, caret.captionIndex, caret.wordIndex);
        actionDesc = `KEY_ENTER(split cap ${caret.captionIndex} at word ${caret.wordIndex})`;
        ACTION_STATS.keyEnterSplit++;
        caret = { captionIndex: caret.captionIndex + 1, wordIndex: 0 };
        pushState(currentCaptions);
      } else {
        actionDesc = 'KEY_ENTER(skipped)';
      }
      break;
    }

    case 'keyBackspaceMerge': {
      if (currentCaptions.length >= 2) {
        const targetC = 1 + Math.floor(random() * (currentCaptions.length - 1));
        caret = { captionIndex: targetC, wordIndex: 0 };
        const prevLen = currentCaptions[targetC - 1].wordIndexes.length;

        currentCaptions = mergeCaptionWithNext(currentCaptions, targetC - 1);
        actionDesc = `KEY_BACKSPACE(merged cap ${targetC} into ${targetC - 1})`;
        ACTION_STATS.keyBackspaceMerge++;
        caret = { captionIndex: targetC - 1, wordIndex: prevLen };
        pushState(currentCaptions);
      } else {
        actionDesc = 'KEY_BACKSPACE(skipped)';
      }
      break;
    }

    case 'keyDeleteMerge': {
      if (currentCaptions.length >= 2) {
        const targetC = Math.floor(random() * (currentCaptions.length - 1));
        const lastW = currentCaptions[targetC].wordIndexes.length - 1;
        caret = { captionIndex: targetC, wordIndex: lastW };

        currentCaptions = mergeCaptionWithNext(currentCaptions, targetC);
        actionDesc = `KEY_DELETE(merged cap ${targetC} with ${targetC + 1})`;
        ACTION_STATS.keyDeleteMerge++;
        pushState(currentCaptions);
      } else {
        actionDesc = 'KEY_DELETE(skipped)';
      }
      break;
    }

    case 'keyAltLeftMove': {
      if (currentCaptions.length >= 2) {
        const targetC = 1 + Math.floor(random() * (currentCaptions.length - 1));
        caret = { captionIndex: targetC, wordIndex: 0 };
        const prevLen = currentCaptions[targetC - 1].wordIndexes.length;

        currentCaptions = moveWordToPrev(currentCaptions, targetC);
        actionDesc = `KEY_ALT_LEFT(move word from cap ${targetC} to ${targetC - 1})`;
        ACTION_STATS.keyAltLeftMove++;
        caret = { captionIndex: targetC - 1, wordIndex: prevLen };
        pushState(currentCaptions);
      } else {
        actionDesc = 'KEY_ALT_LEFT(skipped)';
      }
      break;
    }

    case 'keyAltRightMove': {
      if (currentCaptions.length >= 2) {
        const targetC = Math.floor(random() * (currentCaptions.length - 1));
        const lastW = currentCaptions[targetC].wordIndexes.length - 1;
        caret = { captionIndex: targetC, wordIndex: lastW };

        currentCaptions = moveWordToNext(currentCaptions, targetC);
        actionDesc = `KEY_ALT_RIGHT(move word from cap ${targetC} to ${targetC + 1})`;
        ACTION_STATS.keyAltRightMove++;
        caret = { captionIndex: targetC + 1, wordIndex: 0 };
        pushState(currentCaptions);
      } else {
        actionDesc = 'KEY_ALT_RIGHT(skipped)';
      }
      break;
    }

    case 'buttonSplit': {
      const splittable = [];
      for (let c = 0; c < currentCaptions.length; c++) {
        if (currentCaptions[c].wordIndexes.length >= 2) splittable.push(c);
      }
      if (splittable.length > 0) {
        const cIdx = splittable[Math.floor(random() * splittable.length)];
        const cut = 1 + Math.floor(random() * (currentCaptions[cIdx].wordIndexes.length - 1));
        currentCaptions = splitCaptionAt(currentCaptions, cIdx, cut);
        actionDesc = `BTN_SPLIT(cap ${cIdx} at cut ${cut})`;
        ACTION_STATS.buttonSplit++;
        pushState(currentCaptions);
      } else {
        actionDesc = 'BTN_SPLIT(skipped)';
      }
      break;
    }

    case 'buttonMerge': {
      if (currentCaptions.length >= 2) {
        const cIdx = Math.floor(random() * (currentCaptions.length - 1));
        currentCaptions = mergeCaptionWithNext(currentCaptions, cIdx);
        actionDesc = `BTN_MERGE(cap ${cIdx})`;
        ACTION_STATS.buttonMerge++;
        pushState(currentCaptions);
      } else {
        actionDesc = 'BTN_MERGE(skipped)';
      }
      break;
    }

    case 'buttonMovePrev': {
      if (currentCaptions.length >= 2) {
        const cIdx = 1 + Math.floor(random() * (currentCaptions.length - 1));
        currentCaptions = moveWordToPrev(currentCaptions, cIdx);
        actionDesc = `BTN_MOVE_PREV(cap ${cIdx})`;
        ACTION_STATS.buttonMovePrev++;
        pushState(currentCaptions);
      } else {
        actionDesc = 'BTN_MOVE_PREV(skipped)';
      }
      break;
    }

    case 'buttonMoveNext': {
      if (currentCaptions.length >= 2) {
        const cIdx = Math.floor(random() * (currentCaptions.length - 1));
        currentCaptions = moveWordToNext(currentCaptions, cIdx);
        actionDesc = `BTN_MOVE_NEXT(cap ${cIdx})`;
        ACTION_STATS.buttonMoveNext++;
        pushState(currentCaptions);
      } else {
        actionDesc = 'BTN_MOVE_NEXT(skipped)';
      }
      break;
    }

    case 'undo': {
      if (historyIdx > 0) {
        historyIdx--;
        currentCaptions = JSON.parse(JSON.stringify(history[historyIdx]));
        actionDesc = `UNDO(to step ${historyIdx})`;
        ACTION_STATS.undo++;
      } else {
        actionDesc = 'UNDO(at bottom of stack)';
      }
      break;
    }

    case 'redo': {
      if (historyIdx < history.length - 1) {
        historyIdx++;
        currentCaptions = JSON.parse(JSON.stringify(history[historyIdx]));
        actionDesc = `REDO(to step ${historyIdx})`;
        ACTION_STATS.redo++;
      } else {
        // To make redo possible later, perform an undo first
        if (historyIdx > 0) {
          historyIdx--;
          currentCaptions = JSON.parse(JSON.stringify(history[historyIdx]));
          actionDesc = `UNDO(preparing for redo)`;
          ACTION_STATS.undo++;
        } else {
          actionDesc = 'REDO(stack empty)';
        }
      }
      break;
    }

    case 'regroup': {
      currentCaptions = regroupPreservingLocks(
        words,
        { maxWords: 4, breakSentence: true, breakPause: 0.8 },
        currentCaptions
      );
      actionDesc = 'REGROUP_PRESERVE_LOCKS';
      ACTION_STATS.regroup++;
      pushState(currentCaptions);
      break;
    }

    case 'reset': {
      currentCaptions = createAutoCaptions(words, { maxWords: 3, breakSentence: true });
      actionDesc = 'RESET_TO_AUTO_GROUPING';
      ACTION_STATS.reset++;
      pushState(currentCaptions);
      break;
    }
  }

  // Verify all 5 invariants
  verifyInvariants(currentCaptions, step, actionDesc);
}

// Assert that every action executed >= 5 times
for (const [actionName, count] of Object.entries(ACTION_STATS)) {
  assert.ok(
    count >= 5,
    `Action "${actionName}" was executed only ${count} times (minimum required: 5)`
  );
}

console.log('='.repeat(80));
console.log('  [PASS] All 200 randomized fuzz steps successfully verified all 5 invariants!');
console.log('         - Complete Action Breakdown (All >= 5 executions):');
console.log(`           * Key Enter (Split):              ${ACTION_STATS.keyEnterSplit}`);
console.log(`           * Key Backspace (Merge Prev):     ${ACTION_STATS.keyBackspaceMerge}`);
console.log(`           * Key Delete (Merge Next):        ${ACTION_STATS.keyDeleteMerge}`);
console.log(`           * Key Alt+Left (Move Prev):       ${ACTION_STATS.keyAltLeftMove}`);
console.log(`           * Key Alt+Right (Move Next):      ${ACTION_STATS.keyAltRightMove}`);
console.log(`           * Button Scissor Split:           ${ACTION_STATS.buttonSplit}`);
console.log(`           * Button Merge Next:              ${ACTION_STATS.buttonMerge}`);
console.log(`           * Button Move Word Prev:          ${ACTION_STATS.buttonMovePrev}`);
console.log(`           * Button Move Word Next:          ${ACTION_STATS.buttonMoveNext}`);
console.log(`           * Undo operations:                ${ACTION_STATS.undo}`);
console.log(`           * Redo operations:                ${ACTION_STATS.redo}`);
console.log(`           * Regroup preserving locks:       ${ACTION_STATS.regroup}`);
console.log(`           * Reset to auto grouping:         ${ACTION_STATS.reset}`);
console.log('='.repeat(80));
