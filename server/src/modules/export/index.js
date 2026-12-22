const { secondsToSrtTime, groupWordsIntoCaptions, generateSegmentSrt, generateWordSrt } = require('./srt');
const { generateTxt } = require('./txt');
const { generateJson } = require('./json');

module.exports = {
  secondsToSrtTime,
  groupWordsIntoCaptions,
  generateSegmentSrt,
  generateWordSrt,
  generateTxt,
  generateJson
};
