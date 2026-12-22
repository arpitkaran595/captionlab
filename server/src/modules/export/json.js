/**
 * Formats transcript JSON as a standardized indented string.
 */
function generateJson(transcriptData) {
  return JSON.stringify(transcriptData, null, 2);
}

module.exports = {
  generateJson
};
