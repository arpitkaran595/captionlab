/**
 * Generates a clean plain text transcription from segments or words.
 */
function generateTxt(transcriptData) {
  // Words are the source of truth for all edits and vocabulary normalization
  if (transcriptData.words && transcriptData.words.length > 0) {
    return transcriptData.words
      .map((w) => (w.word || '').trim())
      .filter(Boolean)
      .join(' ');
  }

  if (transcriptData.segments && transcriptData.segments.length > 0) {
    return transcriptData.segments
      .map((s) => (s.text || '').trim())
      .filter(Boolean)
      .join('\n\n');
  }

  return '';
}

module.exports = {
  generateTxt
};
