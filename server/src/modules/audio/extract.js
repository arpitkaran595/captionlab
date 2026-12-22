const { execFile } = require('child_process');
const path = require('path');
const fs = require('fs');

/**
 * Extracts a 16kHz mono 16-bit PCM WAV audio file from a video using ffmpeg.
 * Whisper performs best with 16kHz mono audio.
 */
function extractAudio(videoPath, destinationWav) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(videoPath)) {
      return reject(new Error(`Source video not found: ${videoPath}`));
    }

    const dir = path.dirname(destinationWav);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const args = [
      '-y',
      '-i', videoPath,
      '-vn',
      '-acodec', 'pcm_s16le',
      '-ar', '16000',
      '-ac', '1',
      destinationWav
    ];

    execFile('ffmpeg', args, (error, stdout, stderr) => {
      if (error) {
        return reject(
          new Error(`FFmpeg audio extraction failed: ${stderr || error.message}`)
        );
      }

      if (!fs.existsSync(destinationWav)) {
        return reject(new Error('Audio extraction failed: Output WAV file was not generated.'));
      }

      resolve(destinationWav);
    });
  });
}

module.exports = {
  extractAudio
};
