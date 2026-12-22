const assert = require('assert');
const {
  transliterateDevanagariToHinglish,
  transliterateWords
} = require('../../server/src/utils/transliterate');

console.log('='.repeat(80));
console.log('     CaptionLab Milestone 2: Devanagari to Casual Hinglish Unit Tests');
console.log('='.repeat(80));

let passed = 0;
let failed = 0;

function assertTest(desc, fn) {
  try {
    fn();
    console.log(`  [PASS] ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${desc}`);
    console.error(`         ${err.message}`);
    failed++;
  }
}

// 1. Table of 70+ common Hindi words asserting expected casual Hinglish spelling
const TEST_WORDS_TABLE = [
  // Schwa deletion & core benchmark words
  { dev: 'कमल', expected: 'kamal', desc: 'Schwa deletion at word end: kamal not kamala' },
  { dev: 'नमस्ते', expected: 'namaste', desc: 'Conjuncts & vowel e: namaste' },
  { dev: 'स्वागत', expected: 'swagat', desc: 'Initial cluster sw: swagat' },
  { dev: 'भारत', expected: 'bharat', desc: 'Aspirated bh with schwa deletion: bharat' },

  // Auxiliary & Verbs
  { dev: 'है', expected: 'hai', desc: 'Auxiliary present singular: hai' },
  { dev: 'हैं', expected: 'hain', desc: 'Auxiliary present plural nasal: hain' },
  { dev: 'हो', expected: 'ho', desc: 'Verb ho: ho' },
  { dev: 'था', expected: 'tha', desc: 'Past singular: tha' },
  { dev: 'थी', expected: 'thi', desc: 'Past feminine: thi' },
  { dev: 'थे', expected: 'the', desc: 'Past plural: the' },
  { dev: 'कर', expected: 'kar', desc: 'Verb root: kar' },
  { dev: 'करना', expected: 'karna', desc: 'Verb infinitive with medial schwa deletion: karna' },
  { dev: 'करते', expected: 'karte', desc: 'Verb habitual plural: karte' },
  { dev: 'रहा', expected: 'raha', desc: 'Continuous aspect masculine: raha' },
  { dev: 'रही', expected: 'rahi', desc: 'Continuous aspect feminine: rahi' },
  { dev: 'रहे', expected: 'rahe', desc: 'Continuous aspect plural: rahe' },
  { dev: 'गया', expected: 'gaya', desc: 'Past aspect: gaya' },
  { dev: 'सकता', expected: 'sakta', desc: 'Modal verb: sakta' },
  { dev: 'देखा', expected: 'dekha', desc: 'Past transitive: dekha' },
  { dev: 'सुना', expected: 'suna', desc: 'Past hearing: suna' },
  { dev: 'कहा', expected: 'kaha', desc: 'Past saying: kaha' },
  { dev: 'बोल', expected: 'bol', desc: 'Imperative: bol' },
  { dev: 'होके', expected: 'hoke', desc: 'Absolutive informal: hoke' },
  { dev: 'आया', expected: 'aaya', desc: 'Past coming: aaya' },

  // Pronouns
  { dev: 'यह', expected: 'yeh', desc: 'Proximal pronoun: yeh' },
  { dev: 'ये', expected: 'ye', desc: 'Casual proximal: ye' },
  { dev: 'वह', expected: 'woh', desc: 'Distal pronoun: woh' },
  { dev: 'वो', expected: 'wo', desc: 'Casual distal: wo' },
  { dev: 'मैं', expected: 'main', desc: 'First person: main' },
  { dev: 'मेरा', expected: 'mera', desc: 'Possessive 1s: mera' },
  { dev: 'मुझे', expected: 'mujhe', desc: 'Dative 1s: mujhe' },
  { dev: 'हम', expected: 'hum', desc: 'First person plural: hum' },
  { dev: 'आप', expected: 'aap', desc: 'Formal 2nd person: aap' },
  { dev: 'आपका', expected: 'aapka', desc: 'Possessive 2nd person: aapka' },
  { dev: 'तुम', expected: 'tum', desc: 'Familiar 2nd person: tum' },
  { dev: 'उसका', expected: 'uska', desc: 'Possessive 3s: uska' },
  { dev: 'उन्हें', expected: 'unhe', desc: 'Dative 3p: unhe' },
  { dev: 'अपना', expected: 'apna', desc: 'Reflexive possessive: apna' },

  // Particles & Conjunctions
  { dev: 'नहीं', expected: 'nahi', desc: 'Negation: nahi' },
  { dev: 'ना', expected: 'na', desc: 'Short negation: na' },
  { dev: 'और', expected: 'aur', desc: 'Conjunction and: aur' },
  { dev: 'भी', expected: 'bhi', desc: 'Additive focus: bhi' },
  { dev: 'तो', expected: 'to', desc: 'Topic marker: to' },
  { dev: 'ही', expected: 'hi', desc: 'Emphatic particle: hi' },
  { dev: 'बस', expected: 'bas', desc: 'Adverb: bas' },
  { dev: 'लेकिन', expected: 'lekin', desc: 'Adversative: lekin' },
  { dev: 'अगर', expected: 'agar', desc: 'Conditional: agar' },
  { dev: 'जब', expected: 'jab', desc: 'Temporal correlative: jab' },

  // Questions & Quantifiers
  { dev: 'क्या', expected: 'kya', desc: 'Interrogative what: kya' },
  { dev: 'क्यों', expected: 'kyu', desc: 'Interrogative why: kyu' },
  { dev: 'कैसे', expected: 'kaise', desc: 'Interrogative how: kaise' },
  { dev: 'कहाँ', expected: 'kahan', desc: 'Interrogative where: kahan' },
  { dev: 'कौन', expected: 'kaun', desc: 'Interrogative who: kaun' },
  { dev: 'कोई', expected: 'koi', desc: 'Indefinite someone: koi' },
  { dev: 'कुछ', expected: 'kuch', desc: 'Indefinite something: kuch' },
  { dev: 'बहुत', expected: 'bahut', desc: 'Quantifier much: bahut' },
  { dev: 'ज़्यादा', expected: 'zyada', desc: 'Adverb more (nukta): zyada' },
  { dev: 'ज्यादा', expected: 'zyada', desc: 'Adverb more (plain): zyada' },
  { dev: 'जादा', expected: 'zyada', desc: 'Phonetic dialect: zyada' },
  { dev: 'कम', expected: 'kam', desc: 'Quantifier less: kam' },
  { dev: 'सब', expected: 'sab', desc: 'Universal all: sab' },

  // Common Nouns, Adjectives & Dialect
  { dev: 'अच्छा', expected: 'achha', desc: 'Adjective good: achha' },
  { dev: 'बुरा', expected: 'bura', desc: 'Adjective bad: bura' },
  { dev: 'बात', expected: 'baat', desc: 'Noun talk/matter: baat' },
  { dev: 'बाद', expected: 'baad', desc: 'Preposition after: baad' },
  { dev: 'वजह', expected: 'wajah', desc: 'Noun reason: wajah' },
  { dev: 'वज़े', expected: 'wajah', desc: 'Phonetic dialect reason: wajah' },
  { dev: 'चुपचाप', expected: 'chupchap', desc: 'Adverb silently: chupchap' },
  { dev: 'चुपछाप', expected: 'chupchap', desc: 'Phonetic dialect silently: chupchap' },
  { dev: 'दोस्त', expected: 'dost', desc: 'Noun friend: dost' },
  { dev: 'पैसा', expected: 'paisa', desc: 'Noun money: paisa' },
  { dev: 'पैसे', expected: 'paise', desc: 'Noun money plural: paise' },
  { dev: 'समय', expected: 'samay', desc: 'Noun time: samay' },
  { dev: 'दिन', expected: 'din', desc: 'Noun day: din' },
  { dev: 'रात', expected: 'raat', desc: 'Noun night: raat' },
  { dev: 'जिंदगी', expected: 'zindagi', desc: 'Noun life: zindagi' }
];

assertTest(`Test Table of ${TEST_WORDS_TABLE.length} common Hindi words for casual Hinglish transliteration`, () => {
  assert.ok(TEST_WORDS_TABLE.length >= 60, `Test table must contain >= 60 words, found ${TEST_WORDS_TABLE.length}`);
  for (const item of TEST_WORDS_TABLE) {
    const actual = transliterateDevanagariToHinglish(item.dev);
    assert.strictEqual(
      actual.toLowerCase(),
      item.expected.toLowerCase(),
      `Transliteration mismatch for '${item.dev}': expected '${item.expected}', got '${actual}' (${item.desc})`
    );
  }
});

// 2. Test Latin script passthrough (never corrupt English words)
assertTest('Latin words and mixed tokens pass through intact without corruption', () => {
  const englishWords = ['business', 'profit', 'Citrine', 'wife', 'ring', 'problem', 'Anytime', 'Astro', '100%'];
  for (const word of englishWords) {
    const res = transliterateDevanagariToHinglish(word);
    assert.strictEqual(res, word, `Latin word '${word}' was unexpectedly altered to '${res}'`);
  }
});

// 3. Test punctuation preservation
assertTest('Preserve attached punctuation and marks', () => {
  const punctuated = [
    { in: 'कमल,', out: 'kamal,' },
    { in: 'नमस्ते!', out: 'namaste!' },
    { in: '"स्वागत"', out: '"swagat"' },
    { in: 'बात?', out: 'baat?' },
    { in: 'है।', out: 'hai।' },
    { in: '(नहीं)', out: '(nahi)' }
  ];
  for (const item of punctuated) {
    const res = transliterateDevanagariToHinglish(item.in);
    assert.strictEqual(res, item.out, `Punctuation mismatch for '${item.in}': got '${res}', expected '${item.out}'`);
  }
});

// 4. Test transliterateWords array utility and timing preservation
assertTest('transliterateWords populates word_roman and preserves exact start/end timings', () => {
  const sampleWords = [
    { word: 'बिजनेस', start: 0.3, end: 1.0, probability: 0.95 },
    { word: 'चल', start: 1.0, end: 1.3, probability: 0.98 },
    { word: 'रहा', start: 1.3, end: 1.6, probability: 0.99 },
    { word: 'था,', start: 1.6, end: 2.0, probability: 0.97 }
  ];

  const processed = transliterateWords(sampleWords);
  assert.strictEqual(processed.length, sampleWords.length);
  for (let i = 0; i < sampleWords.length; i++) {
    const orig = sampleWords[i];
    const proc = processed[i];
    assert.strictEqual(proc.start, orig.start, `Word ${i} start timing altered!`);
    assert.strictEqual(proc.end, orig.end, `Word ${i} end timing altered!`);
    assert.ok(proc.word_roman && proc.word_roman.length > 0, `Word ${i} missing word_roman`);
  }
  assert.strictEqual(processed[2].word_roman, 'raha');
  assert.strictEqual(processed[3].word_roman, 'tha,');
});

// 5. Test hand-edited word_roman preservation
assertTest('Pre-existing hand edited word_roman is preserved without overwrite', () => {
  const wordWithCustomRoman = [
    { word: 'कमल', word_roman: 'kammu', start: 1.0, end: 1.5 }
  ];
  const processed = transliterateWords(wordWithCustomRoman);
  assert.strictEqual(processed[0].word_roman, 'kammu', 'Hand edited word_roman was overwritten!');
});

console.log('='.repeat(80));
console.log(`Results: ${passed} passed, ${failed} failed.`);
console.log('='.repeat(80));

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
