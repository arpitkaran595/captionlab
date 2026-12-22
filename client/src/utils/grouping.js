/**
 * Groups a word list [{word, start, end, probability}] into captions based on:
 * - maxWords: number of words per caption (1-8, default 3)
 * - breakSentence: boolean, never merge across . ? ! or Hindi danda (।)
 * - breakPause: float pause duration threshold (0.3, 0.5, 0.8, or null for off)
 *
 * A caption's start = first word's start, end = last word's end.
 * Never change word timings.
 */
export function groupWordsIntoCaptions(words, options = {}) {
  if (!Array.isArray(words) || words.length === 0) return [];

  const maxWords = Math.max(1, Math.min(8, Number(options.maxWords) || 3));
  const breakSentence = options.breakSentence !== false;
  let breakPause = null;
  if (options.breakPause !== 'off' && options.breakPause !== null && options.breakPause !== undefined) {
    const p = parseFloat(options.breakPause);
    if (!isNaN(p) && p > 0) breakPause = p;
  }

  // Matches English . ? ! or Hindi danda (। or \u0964)
  const isSentenceEnd = (w) => {
    if (!w) return false;
    const trimmed = String(w).trim();
    return /[.?!।]$/.test(trimmed) || trimmed.endsWith('\u0964');
  };

  const captions = [];
  let currentGroup = [];

  for (let i = 0; i < words.length; i++) {
    const wordObj = words[i];
    currentGroup.push(wordObj);

    const isLastWord = i === words.length - 1;
    if (isLastWord) {
      break;
    }

    const nextWord = words[i + 1];
    let shouldBreak = false;

    // 1. Max words limit reached
    if (currentGroup.length >= maxWords) {
      shouldBreak = true;
    }

    // 2. Break at sentence end punctuation (. ? ! or Hindi danda)
    if (!shouldBreak && breakSentence && isSentenceEnd(wordObj.word)) {
      shouldBreak = true;
    }

    // 3. Break at pause longer than threshold
    if (!shouldBreak && breakPause !== null) {
      const pauseDuration = (nextWord.start ?? 0) - (wordObj.end ?? 0);
      if (pauseDuration >= breakPause) {
        shouldBreak = true;
      }
    }

    if (shouldBreak) {
      const first = currentGroup[0];
      const last = currentGroup[currentGroup.length - 1];
      captions.push({
        id: captions.length + 1,
        start: first.start ?? 0,
        end: Math.max(last.end ?? ((first.start ?? 0) + 0.5), (first.start ?? 0) + 0.05),
        text: currentGroup.map((w) => (w.word || '').trim()).join(' ').trim(),
        words: [...currentGroup]
      });
      currentGroup = [];
    }
  }

  if (currentGroup.length > 0) {
    const first = currentGroup[0];
    const last = currentGroup[currentGroup.length - 1];
    captions.push({
      id: captions.length + 1,
      start: first.start ?? 0,
      end: Math.max(last.end ?? ((first.start ?? 0) + 0.5), (first.start ?? 0) + 0.05),
      text: currentGroup.map((w) => (w.word || '').trim()).join(' ').trim(),
      words: [...currentGroup]
    });
  }

  // Minimum Caption Time (extend end up to next cue's start, never overlap)
  let minDuration = 0.8;
  if (options.minDuration === 'off' || options.minDuration === null || options.minDuration === 0) {
    minDuration = 0;
  } else if (options.minDuration !== undefined) {
    const md = parseFloat(options.minDuration);
    if (!isNaN(md) && md >= 0) minDuration = md;
  }

  if (minDuration > 0) {
    for (let i = 0; i < captions.length; i++) {
      const c = captions[i];
      const dur = c.end - c.start;
      if (dur < minDuration) {
        const nextStart = i + 1 < captions.length ? captions[i + 1].start : Infinity;
        const maxEnd = Math.max(c.end, nextStart - 0.02);
        c.end = Math.round(Math.min(c.start + minDuration, maxEnd) * 100) / 100;
      }
    }
  }

  return captions;
}
