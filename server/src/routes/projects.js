const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const {
  TEMP_DIR,
  UPLOADS_DIR,
  GLOSSARY_PATH
} = require('../utils/paths');
const {
  getProject,
  saveProject,
  listProjects,
  createProject,
  duplicateProject,
  deleteProject,
  listTrash,
  restoreProject,
  emptyTrash,
  deleteTrashItem,
  importLegacyJobs,
  refreshAllThumbnails,
  getProjectWaveform,
  getProjectFolder,
  getProjectExportsDir,
  extractThumbnail
} = require('../modules/projects/projectManager');
const { probeAudio, ALLOWED_EXTENSIONS } = require('../modules/audio/probe');
const { extractAudio } = require('../modules/audio/extract');
const { runTranscription } = require('../modules/transcribe/runner');
const { normalizeWordText } = require('../utils/hinglishDict');
const { transliterateDevanagariToHinglish } = require('../utils/transliterate');
const { deriveCaptionObjects } = require('../modules/export/captionModel');
const { groupWordsIntoCaptions } = require('../modules/export/srt');
const {
  renderCaptionOverlay,
  compositeBurnedInVideo
} = require('../modules/render');

// Multer storage for project uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });
    cb(null, TEMP_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const unique = `proj_upload_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
    cb(null, unique);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXTENSIONS.has(ext)) {
      cb(null, true);
    } else {
      const err = new Error(`Unsupported format ${ext}. Allowed: MP4, MOV, MKV, WebM.`);
      err.code = 'UNSUPPORTED_FORMAT';
      cb(err, false);
    }
  }
});

// Helper for video streaming with Range requests
function streamVideoFile(videoPath, req, res) {
  if (!fs.existsSync(videoPath)) {
    return res.status(404).send('Video file not found');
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
}

function readGlossary() {
  try {
    if (fs.existsSync(GLOSSARY_PATH)) {
      const data = JSON.parse(fs.readFileSync(GLOSSARY_PATH, 'utf-8'));
      if (Array.isArray(data)) return data;
    }
  } catch (e) {}
  return [];
}

/**
 * 1. GET /api/projects - List all active projects
 */
router.get('/', (req, res) => {
  try {
    const projects = listProjects();
    res.json({ success: true, projects });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 2. POST /api/projects - Create project from video upload
 */
router.post('/', upload.single('video'), async (req, res) => {
  let uploadedFilePath = null;
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No video file provided' });
    }
    uploadedFilePath = req.file.path;

    const probeResult = await probeAudio(uploadedFilePath);
    const projectName = req.body.name || req.file.originalname.replace(/\.[^/.]+$/, '');
    const language = req.body.language || 'hi';

    const project = await createProject({
      name: projectName,
      videoFilePath: uploadedFilePath,
      language,
      transcription: {
        status: 'processing',
        stage: 'starting',
        progress: 5,
        metadata: {}
      }
    });

    // Clean up uploaded temp file since createProject copied it into project folder
    try {
      if (fs.existsSync(uploadedFilePath)) fs.unlinkSync(uploadedFilePath);
    } catch (_) {}

    res.json({ success: true, project });

    // Background transcription
    (async () => {
      const projFolder = getProjectFolder(project.id);
      const projectVideoPath = path.join(projFolder, project.sourceVideo?.path || 'source.mp4');
      const tempAudioWav = path.join(TEMP_DIR, `${project.id}.wav`);
      const tempOutputJson = path.join(TEMP_DIR, `${project.id}_transcript.json`);

      try {
        project.transcription.stage = 'extracting_audio';
        project.transcription.progress = 10;
        saveProject(project.id, project);

        await extractAudio(projectVideoPath, tempAudioWav);

        project.transcription.stage = 'transcribing';
        project.transcription.progress = 20;
        saveProject(project.id, project);

        const transcriptResult = await runTranscription(
          {
            audioPath: tempAudioWav,
            outputPath: tempOutputJson,
            language: project.language || 'auto',
            model: req.body.model || 'auto',
            device: req.body.device === 'gpu' ? 'cuda' : (req.body.device || 'auto'),
            computeType: req.body.computeType || 'auto',
            useGlossaryPrompt: req.body.useGlossaryPrompt !== false,
            initialPrompt: req.body.initialPrompt || null
          },
          (evt) => {
            if (evt.type === 'progress' && typeof evt.progress === 'number') {
              try {
                const currentProj = getProject(project.id);
                if (currentProj && currentProj.transcription?.status === 'processing') {
                  const subProgress = Math.min(95, Math.round(20 + evt.progress * 75));
                  currentProj.transcription.progress = subProgress;
                  currentProj.transcription.stage = 'transcribing';
                  if (evt.eta !== undefined) currentProj.transcription.eta = evt.eta;
                  saveProject(project.id, currentProj);
                }
              } catch (_) {}
            }
          }
        );

        project.transcription.stage = 'finalizing';
        project.transcription.progress = 96;
        saveProject(project.id, project);

        // Enriched words & transliteration
        const rawWords = transcriptResult.words || [];
        const glossary = readGlossary();
        const words = rawWords.map((w) => {
          const norm = normalizeWordText(w.word, glossary, true);
          const roman = transliterateDevanagariToHinglish(norm);
          return {
            ...w,
            original_word: w.word,
            word: norm,
            word_roman: roman
          };
        });

        const captions = deriveCaptionObjects(words, project.grouping);

        project.words = words;
        project.captions = captions;
        project.transcription.status = 'completed';
        project.transcription.stage = 'finished';
        project.transcription.progress = 100;
        project.transcription.metadata = transcriptResult.metadata || {};

        saveProject(project.id, project);

        try {
          if (fs.existsSync(tempAudioWav)) fs.unlinkSync(tempAudioWav);
          if (fs.existsSync(tempOutputJson)) fs.unlinkSync(tempOutputJson);
        } catch (_) {}
      } catch (transErr) {
        console.error(`Transcription failed for project ${project.id}:`, transErr);
        project.transcription.status = 'error';
        project.transcription.stage = 'failed';
        project.transcription.error = transErr.message;
        saveProject(project.id, project);
      }
    })();
  } catch (err) {
    if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
      try { fs.unlinkSync(uploadedFilePath); } catch (_) {}
    }
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/projects/import-legacy - Trigger bulk-import of old jobs from data/outputs/
 */
router.post('/import-legacy', (req, res) => {
  try {
    const imported = importLegacyJobs();
    res.json({
      success: true,
      count: imported.length,
      message: `Successfully imported ${imported.length} old job(s) as projects.`
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/projects/trash - List all trashed projects
 */
router.get('/trash', (req, res) => {
  try {
    const trash = listTrash();
    res.json({ success: true, trash });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/projects/trash/:trashId/restore - Restore a project from trash
 */
router.post('/trash/:trashId/restore', (req, res) => {
  try {
    const restored = restoreProject(req.params.trashId);
    res.json({ success: true, project: restored });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/projects/trash - Empty all items from trash permanently
 */
router.delete('/trash', (req, res) => {
  try {
    const count = emptyTrash();
    res.json({ success: true, count, message: `Permanently deleted ${count} item(s) from trash.` });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/projects/trash/:trashId - Delete a single item from trash permanently
 */
router.delete('/trash/:trashId', (req, res) => {
  try {
    const deleted = deleteTrashItem(req.params.trashId);
    if (!deleted) {
      return res.status(404).json({ success: false, error: 'Trash item not found' });
    }
    res.json({ success: true, message: 'Item permanently deleted from trash.' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 3. GET /api/projects/:id - Get project details
 */
router.get('/:id', (req, res) => {
  try {
    const project = getProject(req.params.id);
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }
    res.json({ success: true, project });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 4. PUT /api/projects/:id - Save project details (atomic save + backup)
 */
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const projectData = req.body;
    if (!projectData) {
      return res.status(400).json({ success: false, error: 'No project data provided' });
    }
    projectData.id = id;
    const saved = saveProject(id, projectData);
    res.json({ success: true, project: saved });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * 5. PATCH /api/projects/:id - Inline rename
 */
router.patch('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const project = getProject(id);
    if (!project) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }
    const { name } = req.body || {};
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, error: 'Valid name string required' });
    }
    project.name = name.trim();
    const saved = saveProject(id, project);
    res.json({ success: true, project: saved });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 6. POST /api/projects/:id/duplicate - Duplicate project
 */
router.post('/:id/duplicate', (req, res) => {
  try {
    const duplicated = duplicateProject(req.params.id);
    res.json({ success: true, project: duplicated });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * 7. DELETE /api/projects/:id - Soft-delete project to .trash
 */
router.delete('/:id', (req, res) => {
  try {
    const success = deleteProject(req.params.id);
    if (!success) {
      return res.status(404).json({ success: false, error: 'Project not found' });
    }
    res.json({ success: true, message: 'Project moved to trash successfully' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 8. GET /api/projects/:id/thumbnail - Serve thumbnail.jpg (or 404 if no video/thumb)
 */
router.get('/:id/thumbnail', (req, res) => {
  const { id } = req.params;
  const folder = getProjectFolder(id);
  const thumbPath = path.join(folder, 'thumbnail.jpg');

  if (fs.existsSync(thumbPath) && fs.statSync(thumbPath).size > 0) {
    res.setHeader('Content-Type', 'image/jpeg');
    return fs.createReadStream(thumbPath).pipe(res);
  }

  // Attempt on-the-fly extraction if video exists
  const project = getProject(id);
  if (project) {
    let videoFile = path.join(folder, 'source.mp4');
    if (!fs.existsSync(videoFile) && project.sourceVideo?.path) {
      const candidate = path.isAbsolute(project.sourceVideo.path)
        ? project.sourceVideo.path
        : path.resolve(folder, project.sourceVideo.path);
      if (fs.existsSync(candidate)) videoFile = candidate;
    }

    if (fs.existsSync(videoFile)) {
      const ok = extractThumbnail(videoFile, thumbPath, project.sourceVideo?.duration || 0);
      if (ok && fs.existsSync(thumbPath) && fs.statSync(thumbPath).size > 0) {
        res.setHeader('Content-Type', 'image/jpeg');
        return fs.createReadStream(thumbPath).pipe(res);
      }
    }
  }

  // If no source video exists or extraction fails, return 404 with JSON explanation
  res.status(404).json({ error: 'No video source or thumbnail available', hasSourceVideo: false });
});

/**
 * POST /api/projects/refresh-thumbnails - Regenerate missing thumbnails across all projects
 */
router.post('/refresh-thumbnails', (req, res) => {
  try {
    const stats = refreshAllThumbnails();
    res.json({ success: true, ...stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * 9. GET /api/projects/:id/video - Stream project source video with Range support
 */
router.get('/:id/video', (req, res) => {
  const { id } = req.params;
  const project = getProject(id);
  if (!project) return res.status(404).send('Project not found');

  const folder = getProjectFolder(id);
  let videoPath = null;

  if (project.sourceVideo?.path) {
    const candidate = path.isAbsolute(project.sourceVideo.path)
      ? project.sourceVideo.path
      : path.join(folder, project.sourceVideo.path);
    if (fs.existsSync(candidate)) videoPath = candidate;
  }

  if (!videoPath && fs.existsSync(folder)) {
    const files = fs.readdirSync(folder);
    const matched = files.find((f) => f.startsWith('source.') && !f.endsWith('.tmp'));
    if (matched) videoPath = path.join(folder, matched);
  }

  if (!videoPath || !fs.existsSync(videoPath)) {
    return res.status(404).send('Source video file not found');
  }

  streamVideoFile(videoPath, req, res);
});

/**
 * GET /api/projects/:id/waveform - Get or compute audio waveform peaks for the timeline
 */
router.get('/:id/waveform', (req, res) => {
  const { id } = req.params;
  const project = getProject(id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

  try {
    const waveform = getProjectWaveform(id);
    res.json({ success: true, waveform });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * 10. POST /api/projects/:id/export/video - Video export for project
 */
router.post('/:id/export/video', async (req, res) => {
  const { id } = req.params;
  const project = getProject(id);
  if (!project) return res.status(404).json({ success: false, error: 'Project not found' });

  const {
    format = 'mp4', // 'mp4' | 'prores' | 'webm' | 'burned-in' | 'overlay-prores' | 'overlay-webm'
    captionStyle = project.captionStyle,
    scriptMode = project.scriptMode || 'devanagari',
    englishInLatin = project.englishInLatin !== false
  } = req.body || {};

  // Normalize format
  let renderFormat = 'burned-in';
  let ext = 'mp4';
  let exportType = 'burned-in';
  if (format === 'prores' || format === 'overlay-prores') {
    renderFormat = 'overlay-prores';
    ext = 'mov';
    exportType = 'prores-overlay';
  } else if (format === 'webm' || format === 'overlay-webm') {
    renderFormat = 'overlay-webm';
    ext = 'webm';
    exportType = 'webm-overlay';
  }

  const exportId = `exp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const filename = `${project.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_${exportType}_${Date.now()}.${ext}`;
  const exportsDir = getProjectExportsDir(id);
  const finalOutputPath = path.join(exportsDir, filename);

  const folder = getProjectFolder(id);
  const sourceVideoPath = path.join(folder, project.sourceVideo?.path || 'source.mp4');

  const videoWidth = project.sourceVideo?.width || 1920;
  const videoHeight = project.sourceVideo?.height || 1080;
  const durationInSeconds = project.sourceVideo?.duration || 10;
  const fps = req.body.fps || project.sourceVideo?.fps || 24;

  const exportWords = (project.words || []).map((w) => {
    const isRoman = scriptMode === 'roman';
    const text = isRoman ? (w.word_roman || w.word) : w.word;
    return { ...w, word: text };
  });

  const captions = deriveCaptionObjects(exportWords, project.grouping);

  res.json({
    success: true,
    exportId,
    filename,
    type: exportType,
    downloadUrl: `/api/projects/${id}/exports/${filename}`,
    status: 'rendering'
  });

  // Background render
  (async () => {
    const startTime = Date.now();
    try {
      if (renderFormat === 'overlay-prores' || renderFormat === 'overlay-webm') {
        const overlayFormat = renderFormat === 'overlay-prores' ? 'prores' : 'webm';
        await renderCaptionOverlay({
          captions,
          styleSettings: captionStyle,
          videoWidth,
          videoHeight,
          durationInSeconds,
          fps,
          format: overlayFormat,
          outputPath: finalOutputPath
        });
      } else {
        // Burned-in MP4:
        const tempOverlayPath = path.join(TEMP_DIR, `${exportId}_overlay.mov`);
        await renderCaptionOverlay({
          captions,
          styleSettings: captionStyle,
          videoWidth,
          videoHeight,
          durationInSeconds,
          fps,
          format: 'prores',
          outputPath: tempOverlayPath
        });

        await compositeBurnedInVideo({
          sourceVideoPath,
          overlayPath: tempOverlayPath,
          outputPath: finalOutputPath,
          durationInSeconds
        });

        try {
          if (fs.existsSync(tempOverlayPath)) fs.unlinkSync(tempOverlayPath);
        } catch (_) {}
      }

      // Add to project exportHistory
      const refreshedProject = getProject(id);
      if (refreshedProject) {
        if (!Array.isArray(refreshedProject.exportHistory)) {
          refreshedProject.exportHistory = [];
        }
        refreshedProject.exportHistory.push({
          id: exportId,
          type: exportType,
          format: ext,
          filename,
          path: filename,
          seconds: Math.round((Date.now() - startTime) / 1000),
          bytes: fs.existsSync(finalOutputPath) ? fs.statSync(finalOutputPath).size : 0,
          createdAt: new Date().toISOString()
        });
        saveProject(id, refreshedProject);
      }
    } catch (renderErr) {
      console.error(`Export failed for project ${id}:`, renderErr);
    }
  })();
});

/**
 * 11. GET /api/projects/:id/exports/:filename - Download export file
 */
router.get('/:id/exports/:filename', (req, res) => {
  const { id, filename } = req.params;
  const exportPath = path.join(getProjectExportsDir(id), filename);
  if (!fs.existsSync(exportPath)) {
    return res.status(404).send('Export not found');
  }
  res.download(exportPath, filename);
});

module.exports = router;
