/**
 * CaptionLab Caption Data Layer & Grouping Logic
 * Manages sentence/phrase-level captions with lock support:
 * caption = { id, wordIndexes: [...], locked: boolean }
 */

/**
 * Creates initial captions from words using auto-grouping settings.
 */
function createAutoCaptions(words, grouping = {}) {
  if (!Array.isArray(words) || words.length === 0) return [];

  const maxWords = Math.max(1, Math.min(8, Number(grouping.maxWords) || 3));
  const breakSentence = grouping.breakSentence !== false;
  let breakPause = null;
  if (grouping.breakPause !== 'off' && grouping.breakPause !== null && grouping.breakPause !== undefined) {
    const p = parseFloat(grouping.breakPause);
    if (!isNaN(p) && p > 0) breakPause = p;
  }

  const isSentenceEnd = (w) => {
    if (!w) return false;
    const trimmed = String(w).trim();
    return /[.?!।]$/.test(trimmed) || trimmed.endsWith('\u0964');
  };

  const captions = [];
  let currentWordIndexes = [];

  for (let i = 0; i < words.length; i++) {
    currentWordIndexes.push(i);

    const isLastWord = (i === words.length - 1);
    if (isLastWord) {
      break;
    }

    const currentWord = words[i];
    const nextWord = words[i + 1];
    let shouldBreak = false;

    // 1. Max words reached
    if (currentWordIndexes.length >= maxWords) {
      shouldBreak = true;
    }

    // 2. Break at sentence end
    if (!shouldBreak && breakSentence && isSentenceEnd(currentWord.word)) {
      shouldBreak = true;
    }

    // 3. Break at pause
    if (!shouldBreak && breakPause !== null) {
      const pauseDuration = (nextWord.start ?? 0) - (currentWord.end ?? 0);
      if (pauseDuration >= breakPause) {
        shouldBreak = true;
      }
    }

    if (shouldBreak) {
      captions.push({
        id: `cap_${Date.now()}_${captions.length + 1}`,
        wordIndexes: [...currentWordIndexes],
        locked: false
      });
      currentWordIndexes = [];
    }
  }

  if (currentWordIndexes.length > 0) {
    captions.push({
      id: `cap_${Date.now()}_${captions.length + 1}`,
      wordIndexes: [...currentWordIndexes],
      locked: false
    });
  }

  return captions;
}

/**
 * Derives full caption objects with start, end, text, and word list from wordIndexes.
 */
function deriveCaptionObjects(captions, words, scriptMode = 'devanagari') {
  if (!Array.isArray(captions) || !Array.isArray(words)) return [];

  return captions.map((c, idx) => {
    let wordObjs = [];
    if (Array.isArray(c.wordIndexes) && c.wordIndexes.length > 0) {
      wordObjs = c.wordIndexes
        .map((wIdx) => (words[wIdx] ? { ...words[wIdx], globalIndex: wIdx } : null))
        .filter(Boolean);
    } else if (Array.isArray(c.words) && c.words.length > 0) {
      wordObjs = c.words;
    }

    if (wordObjs.length === 0) {
      return {
        id: c.id || `cap_${idx + 1}`,
        wordIndexes: c.wordIndexes || [],
        locked: !!c.locked,
        start: c.start ?? 0,
        end: c.end ?? 0,
        text: c.text || '',
        text_roman: c.text_roman || '',
        words: []
      };
    }

    const firstWord = wordObjs[0];
    const lastWord = wordObjs[wordObjs.length - 1];

    const textDevanagari = wordObjs.map((w) => (w.word || '').trim()).join(' ').trim();
    const textRoman = wordObjs.map((w) => (w.word_roman || w.word || '').trim()).join(' ').trim();

    return {
      id: c.id || `cap_${idx + 1}`,
      wordIndexes: c.wordIndexes || wordObjs.map((w) => (w.globalIndex !== undefined ? w.globalIndex : -1)),
      locked: !!c.locked,
      start: c.start !== undefined && c.start <= firstWord.start ? c.start : firstWord.start,
      end: c.end !== undefined && c.end >= lastWord.end ? c.end : lastWord.end,
      text: scriptMode === 'roman' ? textRoman : textDevanagari,
      text_devanagari: textDevanagari,
      text_roman: textRoman,
      words: wordObjs
    };
  });
}

/**
 * Splits caption at relative index inside wordIndexes (0 < cutPoint < wordIndexes.length).
 */
function splitCaptionAt(captions, captionIndex, cutPoint) {
  if (captionIndex < 0 || captionIndex >= captions.length) return captions;
  const target = captions[captionIndex];
  if (!target.wordIndexes || target.wordIndexes.length <= 1) return captions;
  if (cutPoint <= 0 || cutPoint >= target.wordIndexes.length) return captions;

  const part1 = {
    id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    wordIndexes: target.wordIndexes.slice(0, cutPoint),
    locked: true
  };
  const part2 = {
    id: `cap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    wordIndexes: target.wordIndexes.slice(cutPoint),
    locked: true
  };

  const next = [...captions];
  next.splice(captionIndex, 1, part1, part2);
  return next;
}

/**
 * Merges captionIndex with next caption (captionIndex + 1).
 */
function mergeCaptionWithNext(captions, captionIndex) {
  if (captionIndex < 0 || captionIndex >= captions.length - 1) return captions;
  const c1 = captions[captionIndex];
  const c2 = captions[captionIndex + 1];

  const merged = {
    id: c1.id || `cap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    wordIndexes: [...c1.wordIndexes, ...c2.wordIndexes],
    locked: true
  };

  const next = [...captions];
  next.splice(captionIndex, 2, merged);
  return next;
}

/**
 * Moves first word of captionIndex to previous caption (captionIndex - 1).
 */
function moveWordToPrev(captions, captionIndex) {
  if (captionIndex <= 0 || captionIndex >= captions.length) return captions;
  const prevCap = captions[captionIndex - 1];
  const currCap = captions[captionIndex];

  if (!currCap.wordIndexes || currCap.wordIndexes.length === 0) return captions;

  const wordToMove = currCap.wordIndexes[0];
  const nextCurrIndexes = currCap.wordIndexes.slice(1);
  const nextPrevIndexes = [...prevCap.wordIndexes, wordToMove];

  const next = [...captions];
  next[captionIndex - 1] = {
    ...prevCap,
    wordIndexes: nextPrevIndexes,
    locked: true
  };

  if (nextCurrIndexes.length === 0) {
    // Current caption became empty, remove it
    next.splice(captionIndex, 1);
  } else {
    next[captionIndex] = {
      ...currCap,
      wordIndexes: nextCurrIndexes,
      locked: true
    };
  }

  return next;
}

/**
 * Moves last word of captionIndex to next caption (captionIndex + 1).
 */
function moveWordToNext(captions, captionIndex) {
  if (captionIndex < 0 || captionIndex >= captions.length - 1) return captions;
  const currCap = captions[captionIndex];
  const nextCap = captions[captionIndex + 1];

  if (!currCap.wordIndexes || currCap.wordIndexes.length === 0) return captions;

  const wordToMove = currCap.wordIndexes[currCap.wordIndexes.length - 1];
  const nextCurrIndexes = currCap.wordIndexes.slice(0, -1);
  const nextNextIndexes = [wordToMove, ...nextCap.wordIndexes];

  const next = [...captions];
  next[captionIndex + 1] = {
    ...nextCap,
    wordIndexes: nextNextIndexes,
    locked: true
  };

  if (nextCurrIndexes.length === 0) {
    // Current caption became empty, remove it
    next.splice(captionIndex, 1);
  } else {
    next[captionIndex] = {
      ...currCap,
      wordIndexes: nextCurrIndexes,
      locked: true
    };
  }

  return next;
}

/**
 * Regroups only UNLOCKED caption segments while strictly preserving locked captions.
 */
function regroupPreservingLocks(words, grouping, existingCaptions) {
  if (!Array.isArray(words) || words.length === 0) return [];
  if (!Array.isArray(existingCaptions) || existingCaptions.length === 0) {
    return createAutoCaptions(words, grouping);
  }

  // Check if any caption is locked
  const hasLocks = existingCaptions.some((c) => c.locked);
  if (!hasLocks) {
    return createAutoCaptions(words, grouping);
  }

  // Identify locked word intervals: set of word indices locked
  const lockedIndices = new Set();
  const lockedCaptions = [];

  for (const c of existingCaptions) {
    if (c.locked && Array.isArray(c.wordIndexes) && c.wordIndexes.length > 0) {
      lockedCaptions.push(c);
      for (const idx of c.wordIndexes) {
        lockedIndices.add(idx);
      }
    }
  }

  // Group contiguous unlocked word ranges
  const resultCaptions = [];
  let currentUnlockedRange = [];

  const flushUnlocked = () => {
    if (currentUnlockedRange.length > 0) {
      const sliceWords = currentUnlockedRange.map((i) => words[i]);
      const autoCaps = createAutoCaptions(sliceWords, grouping);
      // Remap wordIndexes back to global indices
      for (const ac of autoCaps) {
        resultCaptions.push({
          id: ac.id,
          wordIndexes: ac.wordIndexes.map((localIdx) => currentUnlockedRange[localIdx]),
          locked: false
        });
      }
      currentUnlockedRange = [];
    }
  };

  for (let i = 0; i < words.length; i++) {
    if (lockedIndices.has(i)) {
      flushUnlocked();
      // Check if this is the start of a locked caption
      const lockedCap = lockedCaptions.find((lc) => lc.wordIndexes[0] === i);
      if (lockedCap) {
        resultCaptions.push(lockedCap);
      }
    } else {
      currentUnlockedRange.push(i);
    }
  }
  flushUnlocked();

  return resultCaptions;
}

module.exports = {
  createAutoCaptions,
  deriveCaptionObjects,
  splitCaptionAt,
  mergeCaptionWithNext,
  moveWordToPrev,
  moveWordToNext,
  regroupPreservingLocks
};
