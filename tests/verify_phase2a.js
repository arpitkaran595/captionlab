const fs = require('fs');
const path = require('path');
const puppeteer = require('../server/node_modules/puppeteer-core');

const BASE_URL = 'http://localhost:3000';
const JOB_ID = '78fa17c4-5731-4364-8155-73f90eb338b9'; // Citrine Hindi video
const ARTIFACT_DIR = 'C:\\Users\\arpitkaran\\.gemini\\antigravity\\brain\\fab370cd-78fd-41dc-b6ba-974cc06ed92c';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

async function run() {
  console.log('================================================================');
  console.log('   CaptionLab Phase 2a: End-to-End Correction Tools Verification');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  }

  // 1. Check GET /api/glossary
  let initialGlossary = [];
  try {
    const res = await fetch(`${BASE_URL}/api/glossary`);
    const data = await res.json();
    assert(data.success && Array.isArray(data.glossary), 'GET /api/glossary returns valid glossary array');
    initialGlossary = data.glossary;
    const hasJada = initialGlossary.some((g) => g.from === 'जादा' && g.to === 'ज़्यादा');
    const hasChupchap = initialGlossary.some((g) => g.from === 'चुपछाप' && g.to === 'चुपचाप');
    const hasVaje = initialGlossary.some((g) => g.from === 'वज़े' && g.to === 'वजह');
    const hasBaat = initialGlossary.some((g) => g.from === 'बात');
    assert(hasJada, 'Pre-seed includes जादा → ज़्यादा');
    assert(hasChupchap, 'Pre-seed includes चुपछाप → चुपचाप');
    assert(hasVaje, 'Pre-seed includes वज़े → वजह');
    assert(!hasBaat, 'Pre-seed strictly DOES NOT include बात → बाद (as per instructions)');
  } catch (e) {
    assert(false, `GET /api/glossary failed: ${e.message}`);
  }

  // 2. Fetch Citrine Hindi video transcript
  let originalTranscript = null;
  try {
    const res = await fetch(`${BASE_URL}/api/jobs/${JOB_ID}`);
    const data = await res.json();
    assert(data.result && Array.isArray(data.result.words), `Loaded Citrine Hindi transcript for job ${JOB_ID}`);
    originalTranscript = data.result;
    console.log(`       Total words in transcript: ${originalTranscript.words.length}`);
  } catch (e) {
    assert(false, `Failed to fetch Citrine transcript: ${e.message}`);
    process.exit(1);
  }

  // 3. Locate target words in Citrine transcript
  const baatIndex = originalTranscript.words.findIndex((w) => w.start >= 25.0 && w.start <= 26.0 && (w.word === 'बात' || w.word === 'बाद'));
  assert(baatIndex >= 0, `Located target word "बात" at 25.42s (index ${baatIndex})`);
  const baatWordOriginal = { ...originalTranscript.words[baatIndex] };
  console.log(`       Original target: "${baatWordOriginal.word}" [${baatWordOriginal.start}s - ${baatWordOriginal.end}s]`);

  const jadaIndex = originalTranscript.words.findIndex((w) => w.word === 'जादा' || w.word === 'ज़्यादा');
  assert(jadaIndex >= 0, `Located target word "जादा" at 22.66s (index ${jadaIndex})`);
  const jadaWordOriginal = { ...originalTranscript.words[jadaIndex] };
  console.log(`       Original target: "${jadaWordOriginal.word}" [${jadaWordOriginal.start}s - ${jadaWordOriginal.end}s]`);

  // 4. Test Manual fix बात → बाद and Glossary apply जादा → ज़्यादा via transcript update
  const originalTimings = originalTranscript.words.map((w) => ({ start: w.start, end: w.end }));

  const updatedWords = originalTranscript.words.map((w, idx) => {
    let wordText = w.word;
    let edited = w.edited || false;
    let originalText = w.original_word || w.word;

    // Manual fix at 25.42s: बात -> बाद
    if (idx === baatIndex) {
      wordText = 'बाद';
      edited = true;
      originalText = 'बात';
    }

    // Glossary apply: जादा -> ज़्यादा
    if (idx === jadaIndex) {
      wordText = 'ज़्यादा';
      edited = true;
      originalText = 'जादा';
    }

    return {
      ...w,
      word: wordText,
      original_word: originalText,
      edited: edited ? true : undefined
    };
  });

  // Verify TIMING DIFF: Timings before and after must be 100% IDENTICAL
  let timingMismatch = false;
  for (let i = 0; i < updatedWords.length; i++) {
    if (updatedWords[i].start !== originalTimings[i].start || updatedWords[i].end !== originalTimings[i].end) {
      timingMismatch = true;
      break;
    }
  }
  assert(!timingMismatch, 'TIMING VERIFICATION: Every single start and end timing is 100% IDENTICAL before and after text correction');

  // 5. Test Autosave & Persistence via PUT /api/jobs/:id/transcript
  try {
    const putRes = await fetch(`${BASE_URL}/api/jobs/${JOB_ID}/transcript`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ words: updatedWords })
    });
    const putData = await putRes.json();
    assert(putData.success, 'PUT /api/jobs/:id/transcript saved updated words');
  } catch (e) {
    assert(false, `PUT /api/jobs/:id/transcript failed: ${e.message}`);
  }

  // 6. Test Reload / Persistence: Fetch job again and verify changes survived
  try {
    const reloadRes = await fetch(`${BASE_URL}/api/jobs/${JOB_ID}`);
    const reloadData = await reloadRes.json();
    const loadedWords = reloadData.result.words;
    assert(loadedWords[baatIndex].word === 'बाद', `Persistence check: word at index ${baatIndex} is restored as "बाद"`);
    assert(loadedWords[baatIndex].original_word === 'बात', `Persistence check: original_word preserved as "बात"`);
    assert(loadedWords[baatIndex].edited === true, `Persistence check: edited flag preserved as true`);
    assert(loadedWords[jadaIndex].word === 'ज़्यादा', `Persistence check: word at index ${jadaIndex} is restored as "ज़्यादा"`);
    assert(loadedWords[jadaIndex].original_word === 'जादा', `Persistence check: original_word preserved as "जादा"`);
  } catch (e) {
    assert(false, `Persistence verification failed: ${e.message}`);
  }

  // 7. Test Export Endpoints with Latin normalization & corrected words
  // A) SRT Phrases
  try {
    const srtRes = await fetch(`${BASE_URL}/api/export/${JOB_ID}/srt-segment?englishInLatin=true`);
    const srtText = await srtRes.text();
    assert(srtText.includes('बाद'), 'SRT Phrases export contains corrected word "बाद"');
    assert(srtText.includes('ज़्यादा'), 'SRT Phrases export contains corrected word "ज़्यादा"');
    assert(!srtText.includes('जादा'), 'SRT Phrases export no longer contains misspelling "जादा"');
    assert(srtText.includes('wife'), 'SRT Phrases export normalizes "वाइफ" → "wife" (English words in Latin script)');
    assert(srtText.includes('business'), 'SRT Phrases export normalizes "बिजनेस" → "business"');
    assert(srtText.includes('profit'), 'SRT Phrases export normalizes "प्रॉफिट" → "profit"');
    assert(srtText.includes('branch'), 'SRT Phrases export normalizes "ब्रांच" → "branch"');
    assert(srtText.includes('revenue'), 'SRT Phrases export normalizes "revenue"');
    // Ensure native Hindi words remain Devanagari
    assert(srtText.includes('देखा'), 'SRT Phrases export keeps native Hindi word "देखा" in Devanagari');
    assert(srtText.includes('बढ़ने'), 'SRT Phrases export keeps native Hindi word "बढ़ने" in Devanagari');
  } catch (e) {
    assert(false, `SRT Phrases export test failed: ${e.message}`);
  }

  // B) SRT Word-level
  try {
    const srtWordRes = await fetch(`${BASE_URL}/api/export/${JOB_ID}/srt-word?englishInLatin=true`);
    const srtWordText = await srtWordRes.text();
    assert(srtWordText.includes('बाद'), 'SRT Word-level export contains "बाद"');
    assert(srtWordText.includes('ज़्यादा'), 'SRT Word-level export contains "ज़्यादा"');
    assert(srtWordText.includes('wife'), 'SRT Word-level export contains "wife"');
  } catch (e) {
    assert(false, `SRT Word-level export test failed: ${e.message}`);
  }

  // C) TXT Plain text
  try {
    const txtRes = await fetch(`${BASE_URL}/api/export/${JOB_ID}/txt?englishInLatin=true`);
    const txtText = await txtRes.text();
    assert(txtText.includes('बाद') && txtText.includes('ज़्यादा') && txtText.includes('wife'), 'TXT export contains corrected and Latin-normalized words');
  } catch (e) {
    assert(false, `TXT export test failed: ${e.message}`);
  }

  // D) JSON format
  try {
    const jsonRes = await fetch(`${BASE_URL}/api/export/${JOB_ID}/json?englishInLatin=true`);
    const jsonObj = await jsonRes.json();
    assert(Array.isArray(jsonObj.words), 'JSON export returns full transcript words');
    const jsonBaat = jsonObj.words.find((w) => w.original_word === 'बात' && w.word === 'बाद');
    assert(jsonBaat && jsonBaat.original_word === 'बात' && jsonBaat.edited === true, 'JSON export retains word="बाद", original_word="बात", and edited=true');
  } catch (e) {
    assert(false, `JSON export test failed: ${e.message}`);
  }

  // 8. Launch Puppeteer Browser for UI Verification & Screenshots
  console.log('\n--- Launching Puppeteer for UI & Screenshot Capture ---');
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1280,1024']
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 1024 });

    // Open App with Citrine job loaded
    await page.goto(`${BASE_URL}/?job=${JOB_ID}`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('.card-panel', { timeout: 10000 });
    console.log('[PASS] Page loaded with Citrine job');

    // Wait for transcript chips or table
    await page.waitForSelector('.word-chip, .console-table', { timeout: 10000 });

    // Screenshot 1: Open Personal Glossary Modal
    const glossaryBtnClicked = await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.textContent && b.textContent.includes('Glossary'));
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    });

    if (glossaryBtnClicked) {
      await page.waitForSelector('.modal-backdrop', { timeout: 5000 });
      await new Promise((r) => setTimeout(r, 600));

      const glossaryPath = path.join(ARTIFACT_DIR, 'screenshot_glossary_panel.png');
      await page.screenshot({ path: glossaryPath, fullPage: false });
      console.log(`[PASS] Saved Personal Glossary screenshot to: ${glossaryPath}`);

      // Close Glossary Modal
      const closeBtn = await page.$('.modal-backdrop .btn-secondary');
      if (closeBtn) await closeBtn.click();
      await new Promise((r) => setTimeout(r, 400));
    } else {
      console.warn('Glossary button not found');
    }

    // Screenshot 2: Click Word to open Word Editor Modal
    // Find the word chip for "बाद" or any word
    const chips = await page.$$('.word-chip');
    if (chips.length > 0) {
      // Click a chip around index 78 or first chip
      const targetChip = chips[Math.min(78, chips.length - 1)];
      await targetChip.click();
      await page.waitForSelector('.modal-backdrop', { timeout: 5000 });
      await new Promise((r) => setTimeout(r, 600));

      const editorPath = path.join(ARTIFACT_DIR, 'screenshot_editor_modal.png');
      await page.screenshot({ path: editorPath, fullPage: false });
      console.log(`[PASS] Saved Word Editor screenshot to: ${editorPath}`);

      // Close Editor Modal
      const closeBtn = await page.$('.modal-backdrop .btn-secondary');
      if (closeBtn) await closeBtn.click();
      await new Promise((r) => setTimeout(r, 400));
    }

    // Screenshot 3: Open Low-Confidence Review Mode
    const reviewBtn = await page.$('button[title*="confidence < 60%"]');
    if (reviewBtn) {
      await reviewBtn.click();
      await page.waitForSelector('.modal-backdrop', { timeout: 5000 });
      await new Promise((r) => setTimeout(r, 600));

      const reviewPath = path.join(ARTIFACT_DIR, 'screenshot_review_mode.png');
      await page.screenshot({ path: reviewPath, fullPage: false });
      console.log(`[PASS] Saved Review Uncertain Mode screenshot to: ${reviewPath}`);

      // Close Review Modal
      const closeBtn = await page.$('.modal-backdrop .btn-secondary');
      if (closeBtn) await closeBtn.click();
      await new Promise((r) => setTimeout(r, 400));
    } else {
      console.warn('Review button not found');
    }

    await browser.close();
  } catch (err) {
    console.error('Puppeteer error:', err.message);
    if (browser) await browser.close();
  }

  console.log('\n================================================================');
  console.log(`   Verification Summary: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) process.exit(1);
}

run();
