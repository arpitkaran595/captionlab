const { deriveCaptionObjects } = require('./captionModel');

/**
 * Converts a float timestamp in seconds to standard SRT timestamp format: HH:MM:SS,mmm
 */
function secondsToSrtTime(seconds) {
  const sec = Math.max(0, Number(seconds) || 0);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const secs = Math.floor(sec % 60);
  const millis = Math.floor((sec - Math.floor(sec)) * 1000);

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  const mmm = String(millis).padStart(3, '0');

  return `${hh}:${mm}:${ss},${mmm}`;
}

/**
 * Groups word list [{word, start, end, probability}] into captions based on:
 * - maxWords: number of words per caption (1-8, default 3)
 * - breakSentence: boolean, never merge across . ? ! or Hindi danda (।)
 * - breakPause: float pause duration threshold (0.3, 0.5, 0.8, or null for off)
 *
 * A caption's start = first word's start, end = last word's end.
 * Never change word timings.
 */
function groupWordsIntoCaptions(words, options = {}) {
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

/**
 * Generates phrase-level SRT subtitle file using the caption groups.
 */
function generateSegmentSrt(transcriptData, options = {}) {
  let cueGroups = [];

  if (Array.isArray(transcriptData.captions) && transcriptData.captions.length > 0 && Array.isArray(transcriptData.words)) {
    cueGroups = deriveCaptionObjects(transcriptData.captions, transcriptData.words);
  } else if (Array.isArray(transcriptData.words) && transcriptData.words.length > 0) {
    cueGroups = groupWordsIntoCaptions(transcriptData.words, options);
  } else if (Array.isArray(transcriptData.segments)) {
    cueGroups = transcriptData.segments.map((seg, idx) => ({
      id: idx + 1,
      start: seg.start ?? 0,
      end: seg.end ?? ((seg.start ?? 0) + 1),
      text: (seg.text || '').trim()
    }));
  }

  const cues = [];
  let cueIndex = 1;
  for (const group of cueGroups) {
    const text = (group.text || '').trim();
    if (!text) continue;

    const start = group.start ?? 0;
    const end = Math.max(group.end ?? (start + 1), start + 0.1);

    const startTime = secondsToSrtTime(start);
    const endTime = secondsToSrtTime(end);

    cues.push(`${cueIndex}\n${startTime} --> ${endTime}\n${text}\n`);
    cueIndex++;
  }

  return cues.join('\n');
}

/**
 * Generates word-level SRT subtitle file (one word per cue).
 * Kept strictly as is.
 */
function generateWordSrt(transcriptData) {
  const words = transcriptData.words || [];
  const cues = [];

  let cueIndex = 1;
  for (const item of words) {
    const wordText = (item.word || '').trim();
    if (!wordText) continue;

    const start = item.start ?? 0;
    const end = Math.max(item.end ?? (start + 0.2), start + 0.05);

    const startTime = secondsToSrtTime(start);
    const endTime = secondsToSrtTime(end);

    cues.push(`${cueIndex}\n${startTime} --> ${endTime}\n${wordText}\n`);
    cueIndex++;
  }

  return cues.join('\n');
}

module.exports = {
  secondsToSrtTime,
  groupWordsIntoCaptions,
  generateSegmentSrt,
  generateWordSrt
};
