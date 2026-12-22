const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const { UPLOADS_DIR, TEMP_DIR, OUTPUTS_DIR, GLOSSARY_PATH } = require('../utils/paths');
const { normalizeWordText } = require('../utils/hinglishDict');
const { transliterateDevanagariToHinglish } = require('../utils/transliterate');
const { probeAudio, ALLOWED_EXTENSIONS } = require('../modules/audio/probe');
const { extractAudio } = require('../modules/audio/extract');
const { getGpuAndVramInfo, runTranscription } = require('../modules/transcribe/runner');
const {
  generateSegmentSrt,
  generateWordSrt,
  generateTxt,
  generateJson
} = require('../modules/export');
const { groupWordsIntoCaptions } = require('../modules/export/srt');
const { deriveCaptionObjects } = require('../modules/export/captionModel');
const {
  renderCaptionOverlay,
  compositeBurnedInVideo
} = require('../modules/render');
const {
  loadPresets,
  saveCustomPreset,
  deleteCustomPreset
} = require('../modules/export/presetsManager');
const {
  listAvailableFonts,
  listSystemFonts,
  getFontsDir
} = require('../modules/fonts/fontsManager');
const { parseFont } = require('../modules/fonts/fontParser');
const { getProject, getProjectFolder } = require('../modules/projects/projectManager');
const projectsRouter = require('./projects');

// In-memory jobs store
const jobs = new Map();
const videoExportJobs = new Map();

router.use('/projects', projectsRouter);

router.get('/health', (req, res) => res.json({ status: 'ok' }));

function readGlossary() {
  try {
    if (fs.existsSync(GLOSSARY_PATH)) {
      const data = JSON.parse(fs.readFileSync(GLOSSARY_PATH, 'utf-8'));
      if (Array.isArray(data)) return data;
    }
  } catch (e) {
    console.error('Failed to read glossary:', e.message);
  }
  return [
    { from: 'जादा', to: 'ज़्यादा' },
    { from: 'चुपछाप', to: 'चुपचाप' },
    { from: 'वज़े', to: 'वजह' }
  ];
}

function writeGlossary(glossaryArray) {
  const dir = path.dirname(GLOSSARY_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(GLOSSARY_PATH, JSON.stringify(glossaryArray, null, 2), 'utf-8');

  // Automatic timestamped backups to data/backups/ (keep last 20)
  try {
    const backupDir = path.join(dir, 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

    const now = new Date();
    const pad = (n, len = 2) => String(n).padStart(len, '0');
    const ts = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}_${pad(now.getMilliseconds(), 3)}`;
    const backupPath = path.join(backupDir, `glossary_${ts}.json`);
    fs.writeFileSync(backupPath, JSON.stringify(glossaryArray, null, 2), 'utf-8');

    // Retain only the last 20 backup files
    const files = fs.readdirSync(backupDir)
      .filter((f) => f.startsWith('glossary_') && f.endsWith('.json'))
      .map((f) => ({
        name: f,
        path: path.join(backupDir, f),
        mtime: fs.statSync(path.join(backupDir, f)).mtimeMs
      }))
      .sort((a, b) => b.mtime - a.mtime);

    if (files.length > 20) {
      for (const oldFile of files.slice(20)) {
        try { fs.unlinkSync(oldFile.path); } catch (_) {}
      }
    }
  } catch (backupErr) {
    console.error('Warning: Failed to create glossary backup:', backupErr.message);
  }
}

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 4 * 1024 * 1024 * 1024 // 4GB max video size
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      const err = new Error(
        `Unsupported file format (${ext || 'unknown'}). Supported formats: MP4, MOV, MKV, WebM.`
      );
      err.code = 'UNSUPPORTED_FORMAT';
      cb(err, false);
    }
  }
});

function broadcastJobUpdate(job) {
  if (!job.listeners) return;
  const payload = JSON.stringify({
    id: job.id,
    status: job.status,
    stage: job.stage,
    progress: job.progress,
    error: job.error,
    errorCode: job.errorCode,
    meta: job.result ? job.result.metadata : null
  });

  job.listeners.forEach((res) => {
    try {
      res.write(`data: ${payload}\n\n`);
    } catch (e) {
      // client disconnected
    }
  });
}

function broadcastExportUpdate(exportJob) {
  if (!exportJob.listeners) return;
  const payload = JSON.stringify({
    id: exportJob.id,
    jobId: exportJob.jobId,
    format: exportJob.format,
    status: exportJob.status,
    stage: exportJob.stage,
    progress: exportJob.progress,
    etaSeconds: exportJob.etaSeconds,
    fileSize: exportJob.fileSize,
    downloadFilename: exportJob.downloadFilename,
    error: exportJob.error
  });

  exportJob.listeners.forEach((res) => {
    try {
      res.write(`data: ${payload}\n\n`);
    } catch (e) {
      // client disconnected
    }
  });
}

/**
 * 1. GET /api/hardware - Hardware & VRAM detection
 */
router.get('/hardware', async (req, res) => {
  try {
    const hwInfo = await getGpuAndVramInfo();
    res.json({ success: true, hardware: hwInfo });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 1b. GET /api/glossary - Get user glossary
 */
router.get('/glossary', (req, res) => {
  try {
    const glossary = readGlossary();
    res.json({ success: true, glossary });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 1b-2. GET /api/glossary/export - Export glossary as downloadable JSON
 */
router.get('/glossary/export', (req, res) => {
  try {
    const glossary = readGlossary();
    res.setHeader('Content-Disposition', 'attachment; filename="captionlab_glossary.json"');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.send(JSON.stringify(glossary, null, 2));
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 1c. POST /api/glossary - Save / update user glossary
 */
router.post('/glossary', (req, res) => {
  try {
    const { glossary } = req.body || {};
    if (!Array.isArray(glossary)) {
      return res.status(400).json({ success: false, error: 'glossary must be an array of {from, to} objects.' });
    }
    const cleanGlossary = glossary
      .filter((item) => item && typeof item.from === 'string' && typeof item.to === 'string')
      .map((item) => ({
        from: item.from.trim(),
        to: item.to.trim()
      }))
      .filter((item) => item.from.length > 0 && item.to.length > 0 && item.from.toLowerCase() !== item.to.toLowerCase());

    writeGlossary(cleanGlossary);
    res.json({ success: true, glossary: cleanGlossary });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 2. POST /api/upload - Video Upload & Pre-flight Audio Probe
 */
router.post('/upload', (req, res) => {
  upload.single('video')(req, res, async (err) => {
    if (err) {
      if (err.code === 'UNSUPPORTED_FORMAT' || err.message.includes('Unsupported file format')) {
        return res.status(400).json({
          success: false,
          errorCode: 'UNSUPPORTED_FORMAT',
          error: err.message
        });
      }
      return res.status(400).json({
        success: false,
        errorCode: 'UPLOAD_ERROR',
        error: `Upload failed: ${err.message}`
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        errorCode: 'NO_FILE',
        error: 'No video file received. Please drag and drop or select a video.'
      });
    }

    const videoPath = req.file.path;
    const jobId = crypto.randomUUID();
    const audioWavPath = path.join(TEMP_DIR, `${jobId}.wav`);
    const outputJsonPath = path.join(OUTPUTS_DIR, jobId, `${jobId}.json`);

    const job = {
      id: jobId,
      filename: req.file.originalname,
      videoPath,
      audioPath: audioWavPath,
      outputJsonPath,
      fileSize: req.file.size,
      status: 'uploaded',
      stage: 'validating_audio',
      progress: 0,
      duration: 0,
      language: 'auto',
      model: 'auto',
      device: 'auto',
      computeType: 'auto',
      result: null,
      error: null,
      errorCode: null,
      createdAt: Date.now(),
      listeners: new Set()
    };
    jobs.set(jobId, job);

    // Validate audio track with ffprobe
    try {
      const probeResult = await probeAudio(videoPath);
      job.duration = probeResult.duration;
      job.video = probeResult.video;
      job.stage = 'ready_to_transcribe';
      job.status = 'ready';

      res.json({
        success: true,
        jobId,
        filename: req.file.originalname,
        duration: probeResult.duration,
        size: req.file.size,
        video: probeResult.video,
        message: 'Video uploaded and audio track validated successfully.'
      });
    } catch (probeErr) {
      // Clean up uploaded file if invalid
      try {
        if (fs.existsSync(videoPath)) fs.unlinkSync(videoPath);
      } catch (e) {}

      job.status = 'error';
      job.stage = 'validation_failed';
      job.error = probeErr.message;
      job.errorCode = probeErr.message.includes('No audio track')
        ? 'NO_AUDIO_TRACK'
        : 'PROBE_FAILED';

      return res.status(400).json({
        success: false,
        errorCode: job.errorCode,
        error: probeErr.message
      });
    }
  });
});

/**
 * 3. POST /api/transcribe/:jobId - Start transcription
 */
router.post('/transcribe/:jobId', async (req, res) => {
  const { jobId } = req.params;
  const job = jobs.get(jobId);

  if (!job) {
    return res.status(404).json({ success: false, error: 'Job not found' });
  }

  const {
    language = 'auto',
    model = 'auto',
    device = 'auto',
    computeType = 'auto',
    useGlossaryPrompt = true,
    initialPrompt = null
  } = req.body || {};

  job.language = language;
  job.model = model;
  job.device = device;
  job.computeType = computeType;
  job.useGlossaryPrompt = useGlossaryPrompt !== false;
  job.initialPrompt = initialPrompt;
  job.status = 'processing';
  job.stage = 'extracting_audio';
  job.progress = 5;
  job.error = null;
  job.errorCode = null;
  broadcastJobUpdate(job);

  // Return immediate acknowledgement so client starts monitoring SSE / polling
  res.json({
    success: true,
    jobId,
    status: job.status,
    stage: job.stage
  });

  // Execute extraction & transcription in background
  (async () => {
    try {
      // Step A: Extract 16kHz mono WAV audio
      job.stage = 'extracting_audio';
      job.progress = 10;
      broadcastJobUpdate(job);

      await extractAudio(job.videoPath, job.audioPath);

      // Step B: Transcribe with Python worker
      job.stage = 'transcribing';
      job.progress = 15;
      broadcastJobUpdate(job);

      const transcriptResult = await runTranscription(
        {
          audioPath: job.audioPath,
          outputPath: job.outputJsonPath,
          language: job.language,
          model: job.model,
          device: job.device === 'gpu' ? 'cuda' : job.device,
          computeType: job.computeType,
          useGlossaryPrompt: job.useGlossaryPrompt !== false,
          initialPrompt: job.initialPrompt
        },
        (progressEvt) => {
          if (progressEvt.type === 'progress') {
            // Map transcription progress into 15% - 95% overall range
            const scaled = Math.min(95, 15 + Math.round((progressEvt.percent / 100) * 80));
            job.progress = scaled;
            job.stage = `transcribing (${progressEvt.percent}%)`;
            broadcastJobUpdate(job);
          } else if (progressEvt.type === 'status') {
            if (progressEvt.stage === 'loading_model') {
              job.stage = `Loading model ${progressEvt.model} on ${progressEvt.device}...`;
              broadcastJobUpdate(job);
            }
          }
        }
      );

      // Step C: Complete
      if (job.video && transcriptResult && transcriptResult.metadata) {
        transcriptResult.metadata.width = job.video.effectiveWidth;
        transcriptResult.metadata.height = job.video.effectiveHeight;
        transcriptResult.metadata.fps = job.video.fps;
        transcriptResult.metadata.rotation = job.video.rotation;
        transcriptResult.metadata.video = job.video;

        // Persist enriched metadata to disk
        try {
          fs.writeFileSync(job.outputJsonPath, JSON.stringify(transcriptResult, null, 2), 'utf-8');
        } catch (e) {}
      }

      job.status = 'completed';
      job.stage = 'finished';
      job.progress = 100;
      job.result = transcriptResult;
      broadcastJobUpdate(job);

      // Clean up temporary audio WAV
      try {
        if (fs.existsSync(job.audioPath)) {
          fs.unlinkSync(job.audioPath);
        }
      } catch (e) {}
    } catch (err) {
      job.status = 'error';
      job.error = err.message;
      job.errorCode = err.code || (err.message.includes('out of memory') ? 'GPU_OOM' : 'ERROR');
      job.stage = 'failed';
      broadcastJobUpdate(job);
    }
  })();
});

/**
 * 4. GET /api/jobs/:jobId - Poll job status & result
 */
router.get('/jobs/:jobId', (req, res) => {
  const { jobId } = req.params;
  const job = jobs.get(jobId);

  if (job) {
    // If output JSON was updated on disk, reload it
    if (job.outputJsonPath && fs.existsSync(job.outputJsonPath)) {
      try {
        job.result = JSON.parse(fs.readFileSync(job.outputJsonPath, 'utf-8'));
      } catch (e) {}
    }

    return res.json({
      id: job.id,
      filename: job.filename,
      status: job.status,
      stage: job.stage,
      progress: job.progress,
      duration: job.duration,
      video: job.video,
      error: job.error,
      errorCode: job.errorCode,
      result: job.result
    });
  }

  // Fallback: check if job output exists on disk (enables restoration across reloads)
  const outputJsonPath = path.join(OUTPUTS_DIR, jobId, `${jobId}.json`);
  if (fs.existsSync(outputJsonPath)) {
    try {
      const result = JSON.parse(fs.readFileSync(outputJsonPath, 'utf-8'));
      return res.json({
        id: jobId,
        filename: result.metadata?.filename || 'video',
        status: 'completed',
        stage: 'finished',
        progress: 100,
        duration: result.metadata?.duration || 0,
        video: result.metadata?.video || null,
        error: null,
        errorCode: null,
        result
      });
    } catch (e) {}
  }

  // Fallback 2: check if it matches a project
  const proj = getProject(jobId);
  if (proj) {
    return res.json({
      id: proj.id,
      filename: proj.sourceVideo?.filename || proj.name,
      status: proj.transcription?.status || 'completed',
      stage: 'finished',
      progress: 100,
      duration: proj.sourceVideo?.duration || 0,
      video: proj.sourceVideo || null,
      error: null,
      errorCode: null,
      result: {
        words: proj.words,
        captions: proj.captions,
        metadata: {
          duration: proj.sourceVideo?.duration || 0,
          video: proj.sourceVideo,
          filename: proj.sourceVideo?.filename || proj.name,
          ...(proj.transcription?.metadata || {})
        }
      }
    });
  }

  return res.status(404).json({ success: false, error: 'Job not found' });
});

/**
 * 4b. PUT /api/jobs/:jobId/transcript - Update and autosave transcript words
 */
router.put('/jobs/:jobId/transcript', (req, res) => {
  const { jobId } = req.params;
  const job = jobs.get(jobId);
  const outputJsonPath = job ? job.outputJsonPath : path.join(OUTPUTS_DIR, jobId, `${jobId}.json`);

  const outputDir = path.dirname(outputJsonPath);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const { words, segments, captions } = req.body || {};
  if (!Array.isArray(words)) {
    return res.status(400).json({ success: false, error: 'words must be an array of word objects.' });
  }

  // Validate timing consistency: start and end must be numbers, start <= end.
  // Never change word timings on text edits.
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (typeof w.start !== 'number' || typeof w.end !== 'number' || isNaN(w.start) || isNaN(w.end)) {
      return res.status(400).json({ success: false, error: `Invalid timestamp on word at index ${i}` });
    }
    if (w.start > w.end) {
      w.end = w.start;
    }
  }

  let transcriptData = {};
  if (fs.existsSync(outputJsonPath)) {
    try {
      transcriptData = JSON.parse(fs.readFileSync(outputJsonPath, 'utf-8'));
    } catch (e) {}
  } else if (job && job.result) {
    transcriptData = job.result;
  } else {
    const proj = getProject(jobId);
    if (proj) {
      transcriptData = {
        words: proj.words || [],
        captions: proj.captions || [],
        metadata: {
          filename: proj.sourceVideo?.filename || proj.name,
          duration: proj.sourceVideo?.duration || 0,
          video: proj.sourceVideo
        }
      };
    }
  }

  transcriptData.words = words;
  if (Array.isArray(segments)) {
    transcriptData.segments = segments;
  }
  if (Array.isArray(captions)) {
    transcriptData.captions = captions;
  }
  if (!transcriptData.metadata) {
    transcriptData.metadata = {};
  }
  transcriptData.metadata.total_words = words.length;

  const outDir = path.dirname(outputJsonPath);
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  fs.writeFileSync(outputJsonPath, JSON.stringify(transcriptData, null, 2), 'utf-8');

  // Also synchronize with project if this job exists as a project
  try {
    const proj = getProject(jobId);
    if (proj) {
      proj.words = words;
      if (Array.isArray(captions)) {
        proj.captions = captions;
      }
      saveProject(jobId, proj);
    }
  } catch (_) {}

  if (job) {
    job.result = transcriptData;
    broadcastJobUpdate(job);
  }

  res.json({
    success: true,
    message: 'Transcript saved successfully.',
    totalWords: words.length
  });
});

/**
 * 5. GET /api/jobs/:jobId/events - SSE Stream for real-time progress
 */
router.get('/jobs/:jobId/events', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    return res.status(404).json({ success: false, error: 'Job not found' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  job.listeners.add(res);

  // Send initial state
  const payload = JSON.stringify({
    id: job.id,
    status: job.status,
    stage: job.stage,
    progress: job.progress,
    error: job.error,
    errorCode: job.errorCode,
    meta: job.result ? job.result.metadata : null
  });
  res.write(`data: ${payload}\n\n`);

  req.on('close', () => {
    job.listeners.delete(res);
  });
});

/**
 * 6. Video Stream Endpoint for Previewing in UI
 */
router.get('/media/:jobId/video', (req, res) => {
  const jobId = req.params.jobId;
  const job = jobs.get(jobId);
  let videoPath = (job && fs.existsSync(job.videoPath)) ? job.videoPath : null;

  if (!videoPath) {
    const proj = getProject(jobId);
    if (proj) {
      const folder = getProjectFolder(jobId);
      if (proj.sourceVideo?.path) {
        const candidate = path.isAbsolute(proj.sourceVideo.path)
          ? proj.sourceVideo.path
          : path.join(folder, proj.sourceVideo.path);
        if (fs.existsSync(candidate)) videoPath = candidate;
      }
      if (!videoPath && fs.existsSync(folder)) {
        const files = fs.readdirSync(folder);
        const matched = files.find((f) => f.startsWith('source.') && !f.endsWith('.tmp'));
        if (matched) videoPath = path.join(folder, matched);
      }
    }
  }

  if (!videoPath || !fs.existsSync(videoPath)) {
    return res.status(404).send('Video not found');
  }
  const stat = fs.statSync(videoPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  const ext = path.extname(videoPath).toLowerCase();
  const mimeTypes = {
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.mkv': 'video/x-matroska',
    '.webm': 'video/webm'
  };
  const contentType = mimeTypes[ext] || 'video/mp4';

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = end - start + 1;
    const file = fs.createReadStream(videoPath, { start, end });
    const head = {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType
    };
    res.writeHead(206, head);
    file.pipe(res);
  } else {
    const head = {
      'Content-Length': fileSize,
      'Content-Type': contentType
    };
    res.writeHead(200, head);
    fs.createReadStream(videoPath).pipe(res);
  }
});

/**
 * 7. Export Endpoints: SRT (segment), SRT (word), TXT, JSON
 */
router.get('/export/:jobId/:format', (req, res, next) => {
  const { jobId, format } = req.params;
  if (jobId === 'video') {
    return next();
  }
  const job = jobs.get(jobId);

  let transcriptData = job ? job.result : null;
  const outputJsonPath = job ? job.outputJsonPath : path.join(OUTPUTS_DIR, jobId, `${jobId}.json`);

  if (!transcriptData && fs.existsSync(outputJsonPath)) {
    try {
      transcriptData = JSON.parse(fs.readFileSync(outputJsonPath, 'utf-8'));
    } catch (e) {}
  }

  if (!transcriptData) {
    const proj = getProject(jobId);
    if (proj) {
      transcriptData = {
        words: proj.words || [],
        captions: proj.captions || [],
        metadata: {
          filename: proj.sourceVideo?.filename || proj.name,
          duration: proj.sourceVideo?.duration || 0,
          video: proj.sourceVideo
        }
      };
    }
  }

  if (!transcriptData) {
    return res.status(404).send('Transcript data not available yet for this job.');
  }

  const baseName = path.parse((job && job.filename) || transcriptData.metadata?.filename || 'transcript').name;

  const glossary = readGlossary();
  const enableEnglishInLatin = req.query.englishInLatin !== 'false';
  const isRoman = req.query.script === 'roman';

  // Apply user corrections, glossary replacements, English-in-Latin normalization, and Roman transliteration
  const exportWords = (transcriptData.words || []).map((w) => {
    const originalText = w.original_word || w.word;
    const normalized = normalizeWordText(w.word, glossary, enableEnglishInLatin);
    const romanText = w.word_roman || transliterateDevanagariToHinglish(normalized);
    const wasEdited = w.edited || (normalized !== originalText) || (w.word_roman && w.word_roman !== transliterateDevanagariToHinglish(w.word));

    return {
      ...w,
      word: isRoman ? romanText : normalized,
      word_roman: romanText,
      ...(wasEdited ? { edited: true, original_word: originalText } : {})
    };
  });

  const exportData = {
    ...transcriptData,
    words: exportWords,
    captions: transcriptData.captions || null
  };

  switch (format.toLowerCase()) {
    case 'srt':
    case 'srt-segment': {
      const options = {
        maxWords: req.query.maxWords ? parseInt(req.query.maxWords, 10) : 3,
        breakSentence: req.query.breakSentence !== 'false',
        breakPause: req.query.breakPause === 'off' ? null : (req.query.breakPause ? parseFloat(req.query.breakPause) : 0.5),
        minDuration: req.query.minDuration === 'off' ? 0 : (req.query.minDuration ? parseFloat(req.query.minDuration) : 0.8)
      };
      const srt = generateSegmentSrt(exportData, options);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}_phrases.srt"`);
      return res.send(srt);
    }
    case 'srt-word': {
      const srt = generateWordSrt(exportData);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}_words.srt"`);
      return res.send(srt);
    }
    case 'txt': {
      const txt = generateTxt(exportData);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}.txt"`);
      return res.send(txt);
    }
    case 'json': {
      const jsonStr = generateJson(exportData);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}.json"`);
      return res.send(jsonStr);
    }
    default:
      return res.status(400).send(`Unknown format '${format}'. Valid: srt-segment, srt-word, txt, json`);
  }
});

/**
 * 8. Video Export Endpoints: Burned-in MP4, ProRes 4444 MOV, WebM VP9
 */
router.post('/export/video/:jobId', async (req, res) => {
  const { jobId } = req.params;
  let job = jobs.get(jobId);

  // If not in memory, attempt rehydration from disk (handles server restart & fixtures)
  if (!job) {
    const jobOutputDir = path.join(OUTPUTS_DIR, jobId);
    const transcriptFile = path.join(jobOutputDir, 'transcript.json');
    if (fs.existsSync(transcriptFile)) {
      try {
        const trData = JSON.parse(fs.readFileSync(transcriptFile, 'utf-8'));
        let videoPath = null;
        if (fs.existsSync(UPLOADS_DIR)) {
          const uploads = fs.readdirSync(UPLOADS_DIR);
          const matchedUpload = uploads.find((u) => u.includes(jobId));
          if (matchedUpload) videoPath = path.join(UPLOADS_DIR, matchedUpload);
        }
        job = {
          id: jobId,
          status: 'completed',
          filename: `${jobId}.mp4`,
          filePath: videoPath,
          videoPath: videoPath,
          outputJsonPath: transcriptFile,
          result: trData
        };
        jobs.set(jobId, job);
      } catch (e) {}
    }
  }

  if (!job) {
    const proj = getProject(jobId);
    if (proj) {
      const projDir = getProjectFolder(jobId);
      let videoPath = null;
      if (proj.sourceVideo?.filename && fs.existsSync(path.join(projDir, proj.sourceVideo.filename))) {
        videoPath = path.join(projDir, proj.sourceVideo.filename);
      } else if (proj.sourceVideo?.relativePath && fs.existsSync(path.join(projDir, proj.sourceVideo.relativePath))) {
        videoPath = path.join(projDir, proj.sourceVideo.relativePath);
      } else if (fs.existsSync(projDir)) {
        const files = fs.readdirSync(projDir);
        const vidFile = files.find((f) => /\.(mp4|mov|mkv|webm)$/i.test(f));
        if (vidFile) videoPath = path.join(projDir, vidFile);
      }
      job = {
        id: jobId,
        status: 'completed',
        filename: proj.sourceVideo?.filename || `${proj.name || jobId}.mp4`,
        filePath: videoPath,
        videoPath: videoPath,
        video: proj.sourceVideo || null,
        duration: proj.sourceVideo?.duration || 0,
        result: {
          words: proj.words || [],
          captions: proj.captions || [],
          scriptMode: proj.scriptMode || 'devanagari',
          metadata: {
            filename: proj.sourceVideo?.filename || proj.name,
            duration: proj.sourceVideo?.duration || 0,
            video: proj.sourceVideo
          }
        }
      };
    }
  }

  if (!job) {
    return res.status(404).json({ success: false, error: 'Transcription job not found' });
  }

  let transcriptData = job.result;
  if (!transcriptData && fs.existsSync(job.outputJsonPath)) {
    try {
      transcriptData = JSON.parse(fs.readFileSync(job.outputJsonPath, 'utf-8'));
    } catch (e) {}
  }

  if (!transcriptData || !transcriptData.words) {
    return res.status(400).json({
      success: false,
      error: 'Transcription data is not ready yet. Please generate subtitles first.'
    });
  }

  const {
    format = 'burned-in', // 'burned-in' | 'overlay-prores' | 'overlay-webm'
    styleSettings = {},
    grouping = { maxWords: 3, breakSentence: true, breakPause: 0.5, minDuration: 0.8 }
  } = req.body || {};

  const baseName = path.parse(job.filename || 'video').name;
  const jobOutputDir = path.join(OUTPUTS_DIR, jobId);
  if (!fs.existsSync(jobOutputDir)) {
    fs.mkdirSync(jobOutputDir, { recursive: true });
  }

  const exportId = crypto.randomUUID();
  let finalOutputPath = '';
  let downloadFilename = '';

  if (format === 'overlay-prores') {
    downloadFilename = `${baseName}_captions_prores4444.mov`;
    finalOutputPath = path.join(jobOutputDir, downloadFilename);
  } else if (format === 'overlay-webm') {
    downloadFilename = `${baseName}_captions_vp9.webm`;
    finalOutputPath = path.join(jobOutputDir, downloadFilename);
  } else {
    // burned-in MP4
    downloadFilename = `${baseName}_captioned.mp4`;
    finalOutputPath = path.join(jobOutputDir, downloadFilename);
  }

  const sourceVideoPath = job.videoPath || job.filePath;
  if ((!job.video || !job.video.fps) && sourceVideoPath && fs.existsSync(sourceVideoPath)) {
    try {
      const probeRes = await probeAudio(sourceVideoPath);
      job.video = probeRes.video;
      if (!job.duration) job.duration = probeRes.duration;
    } catch (e) {}
  }

  const videoWidth =
    job.video?.effectiveWidth ||
    transcriptData.metadata?.width ||
    transcriptData.metadata?.video?.effectiveWidth ||
    1920;
  const videoHeight =
    job.video?.effectiveHeight ||
    transcriptData.metadata?.height ||
    transcriptData.metadata?.video?.effectiveHeight ||
    1080;
  const fps =
    req.body.fps ||
    job.video?.fps ||
    transcriptData.metadata?.fps ||
    transcriptData.metadata?.video?.fps ||
    24;
  const rationalFps =
    job.video?.r_frame_rate ||
    transcriptData.metadata?.video?.r_frame_rate ||
    null;
  const durationInSeconds =
    job.duration ||
    transcriptData.metadata?.audio_duration_seconds ||
    (transcriptData.words.length > 0 ? transcriptData.words[transcriptData.words.length - 1].end : 10);

  const glossary = readGlossary();
  const enableEnglishInLatin = req.body?.englishInLatin !== false;
  const scriptMode = req.body?.scriptMode || styleSettings.scriptMode || transcriptData.scriptMode || 'devanagari';
  const isRoman = scriptMode === 'roman';
  styleSettings.scriptMode = scriptMode;

  const exportWords = (transcriptData.words || []).map((w) => {
    const originalText = w.original_word || w.word;
    const normalized = normalizeWordText(w.word, glossary, enableEnglishInLatin);
    const romanText = w.word_roman || transliterateDevanagariToHinglish(normalized);
    const wasEdited = w.edited || (normalized !== originalText) || (w.word_roman && w.word_roman !== transliterateDevanagariToHinglish(w.word));
    return {
      ...w,
      word: isRoman ? romanText : normalized,
      word_roman: romanText,
      ...(wasEdited ? { edited: true, original_word: originalText } : {})
    };
  });

  const rawCaptions = Array.isArray(req.body?.captions) && req.body.captions.length > 0
    ? req.body.captions
    : (Array.isArray(transcriptData.captions) && transcriptData.captions.length > 0
      ? transcriptData.captions
      : null);

  let captions;
  if (rawCaptions) {
    captions = deriveCaptionObjects(rawCaptions, exportWords, scriptMode);
  } else {
    captions = groupWordsIntoCaptions(exportWords, grouping);
  }

  const exportJob = {
    id: exportId,
    jobId,
    format,
    status: 'rendering',
    stage: 'Starting render...',
    progress: 0,
    etaSeconds: null,
    startTime: Date.now(),
    endTime: null,
    outputPath: finalOutputPath,
    fileSize: 0,
    downloadFilename,
    error: null,
    listeners: new Set(),
    cancelToken: { isCancelled: false }
  };
  videoExportJobs.set(exportId, exportJob);

  res.json({
    success: true,
    exportId,
    jobId,
    format,
    filename: downloadFilename,
    status: exportJob.status
  });

  // Background video rendering pipeline
  (async () => {
    const startTime = Date.now();
    try {
      if (format === 'overlay-prores' || format === 'overlay-webm') {
        exportJob.stage = `Rendering transparent ${format === 'overlay-prores' ? 'ProRes 4444' : 'WebM VP9'} overlay...`;
        broadcastExportUpdate(exportJob);

        const overlayFormat = format === 'overlay-prores' ? 'prores' : 'webm';
        await renderCaptionOverlay({
          captions,
          styleSettings,
          videoWidth,
          videoHeight,
          durationInSeconds,
          fps,
          rationalFps,
          format: overlayFormat,
          outputPath: finalOutputPath,
          cancelSignalToken: exportJob.cancelToken,
          onProgress: ({ percent }) => {
            if (exportJob.cancelToken.isCancelled) return;
            exportJob.progress = percent;
            exportJob.stage = `Rendering overlay (${percent}%)...`;
            const elapsed = (Date.now() - startTime) / 1000;
            if (percent > 2 && percent < 100) {
              const totalEst = (elapsed / percent) * 100;
              exportJob.etaSeconds = Math.max(1, Math.round(totalEst - elapsed));
            }
            broadcastExportUpdate(exportJob);
          }
        });
      } else {
        // Burned-in MP4:
        // Step 1: Render ProRes 4444 overlay to temp
        exportJob.stage = 'Rendering caption overlay (Remotion)...';
        broadcastExportUpdate(exportJob);

        const tempOverlayPath = path.join(TEMP_DIR, `${exportId}_overlay.mov`);
        await renderCaptionOverlay({
          captions,
          styleSettings,
          videoWidth,
          videoHeight,
          durationInSeconds,
          fps,
          rationalFps,
          format: 'prores',
          outputPath: tempOverlayPath,
          cancelSignalToken: exportJob.cancelToken,
          onProgress: ({ percent }) => {
            if (exportJob.cancelToken.isCancelled) return;
            // Map 0-100% overlay to 0-80% overall
            const scaled = Math.round(percent * 0.8);
            exportJob.progress = scaled;
            exportJob.stage = `Rendering caption overlay (${percent}%)...`;
            const elapsed = (Date.now() - startTime) / 1000;
            if (scaled > 2 && scaled < 100) {
              const totalEst = (elapsed / (scaled / 100));
              exportJob.etaSeconds = Math.max(1, Math.round(totalEst - elapsed));
            }
            broadcastExportUpdate(exportJob);
          }
        });

        if (exportJob.cancelToken.isCancelled) {
          try {
            if (fs.existsSync(tempOverlayPath)) fs.unlinkSync(tempOverlayPath);
          } catch (e) {}
          return;
        }

        // Step 2: Composite burned-in video with FFmpeg
        exportJob.stage = 'Compositing captions onto original video (FFmpeg)...';
        exportJob.progress = 82;
        broadcastExportUpdate(exportJob);

        await compositeBurnedInVideo({
          sourceVideoPath: job.videoPath || job.filePath,
          overlayPath: tempOverlayPath,
          outputPath: finalOutputPath,
          durationInSeconds,
          cancelToken: exportJob.cancelToken,
          onProgress: ({ percent }) => {
            if (exportJob.cancelToken.isCancelled) return;
            // Map 0-100% composite to 82-98% overall
            const scaled = Math.min(98, 82 + Math.round(percent * 0.16));
            exportJob.progress = scaled;
            exportJob.stage = `Compositing video (${percent}%)...`;
            broadcastExportUpdate(exportJob);
          }
        });

        // Clean up temp overlay
        try {
          if (fs.existsSync(tempOverlayPath)) fs.unlinkSync(tempOverlayPath);
        } catch (e) {}
      }

      exportJob.status = 'completed';
      exportJob.progress = 100;
      exportJob.stage = 'Render completed successfully';
      exportJob.etaSeconds = 0;
      exportJob.fileSize = fs.existsSync(finalOutputPath) ? fs.statSync(finalOutputPath).size : 0;
      exportJob.endTime = Date.now();
      broadcastExportUpdate(exportJob);
    } catch (err) {
      if (exportJob.cancelToken.isCancelled) {
        exportJob.status = 'cancelled';
        exportJob.stage = 'Cancelled by user';
      } else {
        exportJob.status = 'error';
        exportJob.error = err.message || 'Render failed';
        exportJob.stage = 'Render failed';
      }
      broadcastExportUpdate(exportJob);
    }
  })();
});

/**
 * 9. GET /api/export/video/:exportId - Poll export job status
 */
router.get('/export/video/:exportId', (req, res) => {
  const exportJob = videoExportJobs.get(req.params.exportId);
  if (!exportJob) {
    return res.status(404).json({ success: false, error: 'Export job not found' });
  }

  res.json({
    id: exportJob.id,
    jobId: exportJob.jobId,
    format: exportJob.format,
    status: exportJob.status,
    stage: exportJob.stage,
    progress: exportJob.progress,
    etaSeconds: exportJob.etaSeconds,
    fileSize: exportJob.fileSize,
    downloadFilename: exportJob.downloadFilename,
    error: exportJob.error
  });
});

/**
 * 10. GET /api/export/video/:exportId/events - SSE stream for real-time export progress
 */
router.get('/export/video/:exportId/events', (req, res) => {
  const exportJob = videoExportJobs.get(req.params.exportId);
  if (!exportJob) {
    return res.status(404).json({ success: false, error: 'Export job not found' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  exportJob.listeners.add(res);

  // Send immediate state
  const payload = JSON.stringify({
    id: exportJob.id,
    jobId: exportJob.jobId,
    format: exportJob.format,
    status: exportJob.status,
    stage: exportJob.stage,
    progress: exportJob.progress,
    etaSeconds: exportJob.etaSeconds,
    fileSize: exportJob.fileSize,
    downloadFilename: exportJob.downloadFilename,
    error: exportJob.error
  });
  res.write(`data: ${payload}\n\n`);

  req.on('close', () => {
    exportJob.listeners.delete(res);
  });
});

/**
 * 11. GET /api/export/video/:exportId/download - Download exported video/overlay
 */
router.get('/export/video/:exportId/download', (req, res) => {
  const exportJob = videoExportJobs.get(req.params.exportId);
  if (!exportJob || !fs.existsSync(exportJob.outputPath)) {
    return res.status(404).send('Exported file not found or render in progress.');
  }

  const ext = path.extname(exportJob.outputPath).toLowerCase();
  const mimeTypes = {
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.webm': 'video/webm'
  };

  res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${encodeURIComponent(exportJob.downloadFilename)}"`
  );
  fs.createReadStream(exportJob.outputPath).pipe(res);
});

/**
 * 12. POST /api/export/video/:exportId/cancel - Cancel active export
 */
router.post('/export/video/:exportId/cancel', (req, res) => {
  const exportJob = videoExportJobs.get(req.params.exportId);
  if (!exportJob) {
    return res.status(404).json({ success: false, error: 'Export job not found' });
  }

  exportJob.status = 'cancelled';
  exportJob.stage = 'Cancelled by user';
  if (exportJob.cancelToken) {
    exportJob.cancelToken.isCancelled = true;
    if (typeof exportJob.cancelToken.onCancel === 'function') {
      exportJob.cancelToken.onCancel();
    }
  }
  broadcastExportUpdate(exportJob);
  res.json({ success: true, message: 'Export cancelled successfully.' });
});

/**
 * 13. POST /api/export/video/open-folder - Open containing folder in Windows Explorer
 */
router.post('/export/video/open-folder', (req, res) => {
  const { exportId, jobId } = req.body || {};
  let targetPath = null;

  if (exportId && videoExportJobs.has(exportId)) {
    targetPath = videoExportJobs.get(exportId).outputPath;
  } else if (jobId) {
    targetPath = path.join(OUTPUTS_DIR, jobId);
  } else {
    targetPath = OUTPUTS_DIR;
  }

  try {
    const { exec } = require('child_process');
    if (targetPath && fs.existsSync(targetPath)) {
      // If it's a file, highlight it in Explorer with /select
      if (fs.statSync(targetPath).isFile()) {
        exec(`explorer.exe /select,"${targetPath}"`);
      } else {
        exec(`explorer.exe "${targetPath}"`);
      }
    } else {
      exec(`explorer.exe "${OUTPUTS_DIR}"`);
    }
    res.json({ success: true, path: targetPath });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 14. PRESETS API
 */
router.get('/presets', (req, res) => {
  try {
    const presets = loadPresets();
    res.json({ success: true, presets });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/presets', (req, res) => {
  try {
    const preset = saveCustomPreset(req.body);
    res.json({ success: true, preset, message: `Preset "${preset.name}" saved successfully.` });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

router.delete('/presets/:id', (req, res) => {
  try {
    deleteCustomPreset(req.params.id);
    res.json({ success: true, message: `Preset deleted successfully.` });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * 15. FONTS API
 */
const fontStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = getFontsDir();
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, safeName);
  }
});

const fontUpload = multer({
  storage: fontStorage,
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.ttf', '.otf', '.woff', '.woff2'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only .ttf, .otf, .woff, or .woff2 font files are supported'));
    }
  }
});

router.get('/fonts', (req, res) => {
  try {
    const fonts = listAvailableFonts();
    res.json({ success: true, fonts });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/fonts/system', (req, res) => {
  try {
    const systemFonts = listSystemFonts();
    res.json({ success: true, systemFonts });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.post('/fonts/upload', fontUpload.single('fontFile'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No font file uploaded' });
    }

    const fullPath = req.file.path;
    let parsed = { familyName: path.basename(req.file.originalname, path.extname(req.file.originalname)), hasDevanagari: false };
    try {
      parsed = parseFont(fullPath);
    } catch (parseErr) {
      console.warn('Font parse fallback:', parseErr.message);
    }

    res.json({
      success: true,
      font: {
        id: parsed.familyName || req.file.filename,
        name: parsed.familyName || req.file.filename,
        file: req.file.filename,
        hasDevanagari: parsed.hasDevanagari,
        format: parsed.format || path.extname(req.file.filename).replace('.', '')
      },
      message: parsed.hasDevanagari
        ? `Font "${parsed.familyName}" uploaded. Devanagari Hindi supported.`
        : `Font "${parsed.familyName}" uploaded. Latin only - Hindi will use fallback font.`
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
