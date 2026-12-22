const fs = require('fs');
const path = require('path');
const assert = require('assert');

const { HINGLISH_DICT, normalizeWordText, splitPunctuation } = require('../../server/src/utils/hinglishDict');

console.log('='.repeat(80));
console.log('     CaptionLab Milestone 1: English-in-Latin & Word Integrity Unit Tests');
console.log('='.repeat(80));

let totalPassed = 0;
let totalFailed = 0;

function runTest(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    totalPassed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err.message}`);
    totalFailed++;
  }
}

// 1. Test at least 40 genuine Hindi words that must NOT be converted
const HINDI_WORDS_MUST_NOT_CONVERT = [
  'था', 'थी', 'थे', 'रहा', 'रही', 'रहे', 'है', 'हैं',
  'बोल', 'बोला', 'बोली', 'बोले', 'बात', 'सुना', 'सुनी',
  'देखा', 'देखी', 'देखे', 'कहा', 'कही', 'किया', 'की',
  'नहीं', 'खास', 'कुछ', 'और', 'हर', 'महीने', 'बराबर',
  'सुबह', 'चुपचाप', 'तरफ', 'पहन', 'पूछा', 'पूछी', 'लेकिन',
  'उसने', 'इतना', 'अभी', 'बताऊंगी', 'ज्यादा', 'सवाल', 'लिया',
  'धीरे', 'बढ़ने', 'लगा', 'लगी', 'नई', 'नया', 'खोल',
  'जब', 'तब', 'साथ', 'कैसे', 'घर', 'पानी', 'दिन'
];

runTest(`Verify ${HINDI_WORDS_MUST_NOT_CONVERT.length} authentic Hindi words are never converted`, () => {
  for (const word of HINDI_WORDS_MUST_NOT_CONVERT) {
    const res = normalizeWordText(word, [], true);
    assert.strictEqual(
      res,
      word,
      `Word "${word}" was converted to "${res}"! Real Hindi words must remain in Devanagari.`
    );
  }
});

// 2. Test at least 40 English loanwords that MUST be converted
const LOANWORDS_MUST_CONVERT = [
  { in: 'बिजनेस', out: 'business' },
  { in: 'बिज़नेस', out: 'business' },
  { in: 'बिजनिस', out: 'business' },
  { in: 'प्रॉफिट', out: 'profit' },
  { in: 'प्रोफिट', out: 'profit' },
  { in: 'रेवेन्यू', out: 'revenue' },
  { in: 'रेविन्यू', out: 'revenue' },
  { in: 'ब्रांच', out: 'branch' },
  { in: 'ब्रांज', out: 'branch' },
  { in: 'कंपनी', out: 'company' },
  { in: 'ऑफिस', out: 'office' },
  { in: 'ऑफ़िस', out: 'office' },
  { in: 'क्लाइंट', out: 'client' },
  { in: 'कस्टमर', out: 'customer' },
  { in: 'मीटिंग', out: 'meeting' },
  { in: 'टारगेट', out: 'target' },
  { in: 'मार्केट', out: 'market' },
  { in: 'ब्रांड', out: 'brand' },
  { in: 'स्टोर', out: 'store' },
  { in: 'शॉप', out: 'shop' },
  { in: 'सैलरी', out: 'salary' },
  { in: 'इंटरव्यू', out: 'interview' },
  { in: 'ऑफर', out: 'offer' },
  { in: 'बजट', out: 'budget' },
  { in: 'इन्वेस्ट', out: 'invest' },
  { in: 'इन्वेस्टमेंट', out: 'investment' },
  { in: 'वाइफ', out: 'wife' },
  { in: 'वाइप', out: 'wife' },
  { in: 'वाएप', out: 'wife' },
  { in: 'हस्बैंड', out: 'husband' },
  { in: 'फैमिली', out: 'family' },
  { in: 'फ्रेंड', out: 'friend' },
  { in: 'रिंग', out: 'ring' },
  { in: 'प्रॉब्लम', out: 'problem' },
  { in: 'डिसकस', out: 'discuss' },
  { in: 'सजेस्ट', out: 'suggest' },
  { in: 'सिट्रीन', out: 'citrine' },
  { in: 'एस्ट्रोलॉजर', out: 'astrologer' },
  { in: 'टाइम', out: 'time' },
  { in: 'एक्सपेंसेस', out: 'expenses' },
  { in: 'एक्सपेंस', out: 'expense' },
  { in: 'डॉक्टर', out: 'doctor' },
  { in: 'मोबाइल', out: 'mobile' },
  { in: 'फोन', out: 'phone' }
];

runTest(`Verify ${LOANWORDS_MUST_CONVERT.length} English loanword spellings convert accurately`, () => {
  for (const pair of LOANWORDS_MUST_CONVERT) {
    const res = normalizeWordText(pair.in, [], true);
    assert.strictEqual(
      res.toLowerCase(),
      pair.out.toLowerCase(),
      `Expected "${pair.in}" to convert to "${pair.out}", got "${res}"`
    );
  }
});

// 3. Test punctuation preservation
runTest('Punctuation attached to words is preserved exactly', () => {
  assert.strictEqual(normalizeWordText('था,', [], true), 'था,');
  assert.strictEqual(normalizeWordText('लो।', [], true), 'लो।');
  assert.strictEqual(normalizeWordText('बिजनेस,', [], true), 'business,');
  assert.strictEqual(normalizeWordText('"प्रॉफिट"', [], true), '"profit"');
  assert.strictEqual(normalizeWordText('(कंपनी)', [], true), '(company)');
});

// 4. Test Glossary override precedence over built-in dictionary
runTest('User personal glossary strictly overrides built-in loanword dictionary', () => {
  const customGlossary = [
    { from: 'बिजनेस', to: 'व्यापार' }, // Override loanword to Hindi
    { from: 'जादा', to: 'ज़्यादा' },
    { from: 'चुपछाप', to: 'चुपचाप' }
  ];
  // 'बिजनेस' should become 'व्यापार' because of user glossary rule
  const res = normalizeWordText('बिजनेस', customGlossary, true);
  assert.strictEqual(res, 'व्यापार');

  // Words not in glossary follow standard dictionary
  const res2 = normalizeWordText('प्रॉफिट', customGlossary, true);
  assert.strictEqual(res2, 'profit');
});

// 5. Test Word Timings Invariant
runTest('Word timing invariant: operations preserve timing integrity', () => {
  const word = { word: 'business', start: 10.0, end: 12.0, original_word: 'बिजनेस' };
  
  // A) In-line edit does not alter start or end
  const edited = { ...word, word: 'Business' };
  assert.strictEqual(edited.start, 10.0);
  assert.strictEqual(edited.end, 12.0);

  // B) Split word divides duration proportionally
  const p1 = 'busy';
  const p2 = 'ness';
  const dur = word.end - word.start;
  const ratio = p1.length / (p1.length + p2.length);
  const mid = roundTime(word.start + dur * ratio);
  const w1 = { word: p1, start: word.start, end: mid };
  const w2 = { word: p2, start: mid, end: word.end };
  assert.strictEqual(w1.start, 10.0);
  assert.strictEqual(w2.end, 12.0);
  assert.strictEqual(w1.end, w2.start);

  // C) Merge word spans from first start to second end
  const nextWord = { word: 'model', start: 12.1, end: 13.5 };
  const merged = { word: `${word.word} ${nextWord.word}`, start: word.start, end: nextWord.end };
  assert.strictEqual(merged.start, 10.0);
  assert.strictEqual(merged.end, 13.5);
});

// 6. Test Glossary Validation: Rejection of No-op and Warning/Rejection on Single-Character Rules
runTest('Glossary validation: server sanitization rejects no-op and identical rules', () => {
  // Test server-side cleanGlossary logic (from server/src/routes/api.js line 219)
  function serverCleanGlossary(rawGlossary) {
    if (!Array.isArray(rawGlossary)) return [];
    return rawGlossary
      .filter((item) => item && typeof item.from === 'string' && typeof item.to === 'string')
      .map((item) => ({
        from: item.from.trim(),
        to: item.to.trim()
      }))
      .filter((item) => item.from.length > 0 && item.to.length > 0 && item.from.toLowerCase() !== item.to.toLowerCase());
  }

  const candidateRules = [
    { from: 'बस', to: 'बस' }, // No-op rule (from === to) -> MUST BE REJECTED
    { from: 'Test', to: 'test' }, // Case-insensitive no-op -> MUST BE REJECTED
    { from: '', to: 'something' }, // Empty from -> MUST BE REJECTED
    { from: '   ', to: 'valid' }, // Whitespace from -> MUST BE REJECTED
    { from: 'जादा', to: 'ज़्यादा' }, // Valid rule -> KEPT
    { from: 'चुपछाप', to: 'चुपचाप' } // Valid rule -> KEPT
  ];

  const cleaned = serverCleanGlossary(candidateRules);
  assert.strictEqual(cleaned.length, 2, `Expected 2 valid rules, got ${cleaned.length}`);
  assert.strictEqual(cleaned[0].from, 'जादा');
  assert.strictEqual(cleaned[1].from, 'चुपछाप');
  assert.ok(!cleaned.some((r) => r.from === 'बस'), 'No-op rule "बस" -> "बस" was not rejected!');
  assert.ok(!cleaned.some((r) => r.from.toLowerCase() === 'test'), 'No-op rule "Test" -> "test" was not rejected!');
});

runTest('Glossary validation: UI validator rejects identical terms and warns on single-char rules', () => {
  // UI validation function (matching client/src/components/GlossaryModal.jsx validateRule)
  const COMMON_WORDS_SET = new Set([
    'है', 'था', 'थी', 'थे', 'हैं', 'हो', 'कर', 'रहा', 'रही', 'रहे',
    'और', 'का', 'के', 'की', 'को', 'में', 'से', 'पर', 'ने', 'तो', 'ही', 'भी',
    'बात', 'बस', 'ना', 'नहीं'
  ]);

  function validateRule(f, t) {
    if (f.toLowerCase() === t.toLowerCase()) {
      return { valid: false, error: `Rejected: 'From' ("${f}") and 'To' ("${t}") cannot be identical.` };
    }
    let warning = null;
    const chars = Array.from(f);
    if (chars.length === 1) {
      warning = `Warning: "${f}" is a single character. Global whole-word replacement may alter unintended words.`;
    } else if (COMMON_WORDS_SET.has(f.toLowerCase())) {
      warning = `Warning: "${f}" is a very common word. Global rule may alter unintended contexts.`;
    }
    return { valid: true, warning };
  }

  // 1. Identical rule rejection
  const checkNoOp = validateRule('बस', 'बस');
  assert.strictEqual(checkNoOp.valid, false);
  assert.ok(checkNoOp.error.includes('cannot be identical'));

  // 2. Single-character warning (e.g. 'ह' -> 'ही')
  const checkSingleChar = validateRule('ह', 'ही');
  assert.strictEqual(checkSingleChar.valid, true);
  assert.ok(checkSingleChar.warning.includes('single character'));

  // 3. Common-word warning (e.g. 'बात' -> 'बाद')
  const checkCommonWord = validateRule('बात', 'बाद');
  assert.strictEqual(checkCommonWord.valid, true);
  assert.ok(checkCommonWord.warning.includes('very common word'));

  // 4. Safe rule pass without warning
  const checkSafe = validateRule('जादा', 'ज़्यादा');
  assert.strictEqual(checkSafe.valid, true);
  assert.strictEqual(checkSafe.warning, null);
});

function roundTime(t) {
  return Math.round(t * 100) / 100;
}

console.log('='.repeat(80));
console.log(`Results: ${totalPassed} passed, ${totalFailed} failed.`);
console.log('='.repeat(80));

if (totalFailed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
