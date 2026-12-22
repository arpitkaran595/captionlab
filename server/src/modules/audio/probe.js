const { execFile } = require('child_process');
const path = require('path');

const ALLOWED_EXTENSIONS = new Set(['.mp4', '.mov', '.mkv', '.webm']);

function validateExtension(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    const err = new Error(
      `Unsupported file format (${ext || 'unknown'}). Supported formats: MP4, MOV, MKV, WebM.`
    );
    err.code = 'UNSUPPORTED_FORMAT';
    throw err;
  }
}

/**
 * Parses rotation angle from ffprobe stream side data or tags.
 * Normalizes to standard 0, 90, 180, 270.
 */
function extractRotation(videoStream) {
  let rotation = 0;
  if (Array.isArray(videoStream.side_data_list)) {
    const displayMatrix = videoStream.side_data_list.find(
      (sd) => sd.side_data_type === 'Display Matrix' || sd.rotation !== undefined
    );
    if (displayMatrix && typeof displayMatrix.rotation === 'number') {
      rotation = displayMatrix.rotation;
    }
  }

  if (rotation === 0 && videoStream.tags && videoStream.tags.rotate) {
    const parsed = parseFloat(videoStream.tags.rotate);
    if (!isNaN(parsed)) rotation = parsed;
  }

  // Normalize to 0, 90, 180, 270
  rotation = ((Math.round(rotation) % 360) + 360) % 360;
  return rotation;
}

/**
 * Parses Sample Aspect Ratio (SAR)
 */
function extractSar(videoStream) {
  const sarStr = videoStream.sample_aspect_ratio;
  if (!sarStr || sarStr === '0:1' || sarStr === '1:1') return 1.0;
  const parts = sarStr.split(':').map(Number);
  if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) {
    return parts[0] / parts[1];
  }
  return 1.0;
}

/**
 * Parses frame rate (fps) from ffprobe video stream.
 * For constant frame rate (CFR), uses r_frame_rate.
 * For variable frame rate (VFR) phone videos, detects discrepancy and uses avg_frame_rate.
 */
function extractFps(videoStream) {
  let rFps = 0;
  let avgFps = 0;

  if (videoStream.r_frame_rate && videoStream.r_frame_rate !== '0/0') {
    const parts = videoStream.r_frame_rate.split('/').map(Number);
    if (parts.length === 2 && parts[1] > 0) {
      rFps = parts[0] / parts[1];
    }
  }

  if (videoStream.avg_frame_rate && videoStream.avg_frame_rate !== '0/0') {
    const parts = videoStream.avg_frame_rate.split('/').map(Number);
    if (parts.length === 2 && parts[1] > 0) {
      avgFps = parts[0] / parts[1];
    }
  }

  // Detect variable frame rate (VFR) phone clips:
  // When avg_frame_rate differs from r_frame_rate by > 0.05, or r_frame_rate is nominal/arbitrary (e.g. 90000/1)
  const isVfr = avgFps > 0 && rFps > 0 && (Math.abs(rFps - avgFps) > 0.05 || rFps > 120);

  let chosenFps = 25;
  let fpsSource = 'default';

  if (isVfr) {
    chosenFps = avgFps;
    fpsSource = 'avg_frame_rate';
  } else if (rFps > 0 && rFps <= 120) {
    chosenFps = rFps;
    fpsSource = 'r_frame_rate';
  } else if (avgFps > 0 && avgFps <= 120) {
    chosenFps = avgFps;
    fpsSource = 'avg_frame_rate';
  }

  const rounded = Math.round(chosenFps * 100) / 100;
  return {
    fps: rounded,
    rawFps: chosenFps,
    fpsSource,
    isVfr,
    r_frame_rate: videoStream.r_frame_rate || '0/0',
    avg_frame_rate: videoStream.avg_frame_rate || '0/0'
  };
}

/**
 * Probes the uploaded video for audio presence, duration,
 * and effective video display metrics (width, height, rotation, SAR, fps).
 */
function probeAudio(filePath) {
  return new Promise((resolve, reject) => {
    try {
      validateExtension(filePath);
    } catch (e) {
      return reject(e);
    }

    const args = [
      '-v', 'error',
      '-show_streams',
      '-show_entries', 'format=duration',
      '-of', 'json',
      filePath
    ];

    execFile('ffprobe', args, (error, stdout, stderr) => {
      if (error) {
        return reject(
          new Error(
            `Failed to probe video file: ${stderr || error.message}. Ensure ffmpeg/ffprobe is installed.`
          )
        );
      }

      try {
        const data = JSON.parse(stdout);
        const streams = data.streams || [];
        const audioStreams = streams.filter((s) => s.codec_type === 'audio');
        const videoStream = streams.find((s) => s.codec_type === 'video');

        if (audioStreams.length === 0) {
          const noAudioErr = new Error(
            'No audio track found in the uploaded video. Please upload a video with an audio track.'
          );
          noAudioErr.code = 'NO_AUDIO_TRACK';
          return reject(noAudioErr);
        }

        const duration = parseFloat(
          data.format?.duration || videoStream?.duration || audioStreams[0]?.duration || 0
        );

        let videoInfo = null;
        if (videoStream) {
          const rawWidth = parseInt(videoStream.width, 10) || 0;
          const rawHeight = parseInt(videoStream.height, 10) || 0;
          const rotation = extractRotation(videoStream);
          const sar = extractSar(videoStream);
          const fpsInfo = extractFps(videoStream);

          // If rotated 90 or 270 deg (e.g. phone portrait stored as landscape), swap dimensions
          let effectiveWidth = rawWidth;
          let effectiveHeight = rawHeight;

          if (rotation === 90 || rotation === 270) {
            effectiveWidth = rawHeight;
            effectiveHeight = Math.round(rawWidth * sar);
          } else {
            effectiveWidth = Math.round(rawWidth * sar);
            effectiveHeight = rawHeight;
          }

          const isPortrait = effectiveHeight > effectiveWidth;
          const aspectRatio = effectiveHeight > 0 ? (effectiveWidth / effectiveHeight) : (16 / 9);

          videoInfo = {
            rawWidth,
            rawHeight,
            rotation,
            sar,
            sampleAspectRatio: videoStream.sample_aspect_ratio || '1:1',
            fps: fpsInfo.fps,
            rawFps: fpsInfo.rawFps,
            fpsSource: fpsInfo.fpsSource,
            isVfr: fpsInfo.isVfr,
            r_frame_rate: fpsInfo.r_frame_rate,
            avg_frame_rate: fpsInfo.avg_frame_rate,
            effectiveWidth,
            effectiveHeight,
            isPortrait,
            aspectRatio: Math.round(aspectRatio * 1000) / 1000
          };
        }

        resolve({
          hasAudio: true,
          duration,
          video: videoInfo,
          streams: audioStreams,
          format: data.format
        });
      } catch (parseErr) {
        reject(new Error(`Failed to parse ffprobe output: ${parseErr.message}`));
      }
    });
  });
}

module.exports = {
  ALLOWED_EXTENSIONS,
  validateExtension,
  probeAudio
};
