/**
 * CaptionLab Project Schema & Migrations
 * Schema Version: 1
 */

const CURRENT_SCHEMA_VERSION = 1;

const DEFAULT_CAPTION_STYLE = {
  preset: 'bold-yellow',
  fontFamily: 'Noto Sans Devanagari',
  fontSizePercent: 5.5,
  textAlign: 'center',
  position: 'bottom',
  verticalOffset: 0,
  textColor: '#facc15',
  highlightColor: '#ffffff',
  hasStroke: true,
  strokeColor: '#000000',
  strokeWidth: 3,
  backgroundBox: false,
  backgroundColor: '#000000',
  backgroundOpacity: 0.7,
  backgroundPadding: 12,
  borderRadius: 8,
  lineSpacing: 1.35,
  uppercase: false,
  animation: 'none',
  animationSpeed: 'normal',
  scriptMode: 'devanagari'
};

const DEFAULT_GROUPING = {
  maxWords: 3,
  breakSentence: true,
  breakPause: 0.5
};

/**
 * Creates a new blank or initialized project object conforming to Schema v1.
 */
function createProjectObject({
  id,
  name,
  sourceVideo = {},
  language = 'auto',
  transcription = {},
  words = [],
  captions = [],
  grouping = DEFAULT_GROUPING,
  scriptMode = 'devanagari',
  englishInLatin = true,
  captionStyle = DEFAULT_CAPTION_STYLE,
  exportHistory = []
}) {
  const now = new Date().toISOString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id,
    name: name || (sourceVideo.filename ? sourceVideo.filename.replace(/\.[^/.]+$/, '') : 'Untitled Project'),
    createdAt: now,
    updatedAt: now,
    sourceVideo: {
      filename: sourceVideo.filename || '',
      path: sourceVideo.path || '',
      size: sourceVideo.size || 0,
      duration: sourceVideo.duration || 0,
      width: sourceVideo.width || 1920,
      height: sourceVideo.height || 1080,
      rotation: sourceVideo.rotation || 0,
      fps: sourceVideo.fps || 24
    },
    language,
    transcription: {
      status: transcription.status || 'completed',
      metadata: transcription.metadata || {}
    },
    words: Array.isArray(words) ? words : [],
    captions: Array.isArray(captions) ? captions : [],
    grouping: { ...DEFAULT_GROUPING, ...(grouping || {}) },
    scriptMode: scriptMode || 'devanagari',
    englishInLatin: englishInLatin !== false,
    captionStyle: { ...DEFAULT_CAPTION_STYLE, ...(captionStyle || {}) },
    exportHistory: Array.isArray(exportHistory) ? exportHistory : []
  };
}

/**
 * Validates whether an object is a valid Project conforming to schema rules.
 */
function validateProject(project) {
  if (!project || typeof project !== 'object') {
    return { valid: false, error: 'Project must be a non-null object' };
  }
  if (!project.id || typeof project.id !== 'string') {
    return { valid: false, error: 'Project id is required and must be a string' };
  }
  if (!project.name || typeof project.name !== 'string') {
    return { valid: false, error: 'Project name is required and must be a string' };
  }
  if (typeof project.schemaVersion !== 'number') {
    return { valid: false, error: 'Project schemaVersion must be a number' };
  }
  if (!Array.isArray(project.words)) {
    return { valid: false, error: 'Project words must be an array' };
  }
  if (!Array.isArray(project.captions)) {
    return { valid: false, error: 'Project captions must be an array' };
  }
  if (!project.sourceVideo || typeof project.sourceVideo !== 'object') {
    return { valid: false, error: 'Project sourceVideo must be an object' };
  }
  return { valid: true };
}

/**
 * Migrates a project object from any earlier version to CURRENT_SCHEMA_VERSION.
 */
function migrateProject(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid project data to migrate');
  }

  const project = JSON.parse(JSON.stringify(data));
  const version = project.schemaVersion || 0;

  // Migration from v0 (legacy or unversioned raw job data) to v1
  if (version < 1) {
    project.schemaVersion = 1;
    if (!project.sourceVideo) {
      project.sourceVideo = {
        filename: project.filename || '',
        path: project.filePath || '',
        size: project.fileSize || 0,
        duration: project.duration || 0,
        width: project.video?.width || 1920,
        height: project.video?.height || 1080,
        rotation: project.video?.rotation || 0,
        fps: project.video?.fps || 24
      };
    }

    if (project.name === undefined) {
      const vName = project.sourceVideo?.filename || project.filename;
      project.name = vName
        ? vName.replace(/\.[^/.]+$/, '')
        : (project.id || 'Untitled Project');
    }
    if (!project.createdAt) project.createdAt = new Date().toISOString();
    if (!project.updatedAt) project.updatedAt = new Date().toISOString();

    if (!project.transcription) {
      project.transcription = {
        status: project.status || 'completed',
        metadata: project.result?.metadata || project.metadata || {}
      };
    }

    if (!Array.isArray(project.words)) {
      project.words = project.result?.words || project.words || [];
    }

    if (!Array.isArray(project.captions)) {
      project.captions = project.result?.captions || project.captions || [];
    }

    if (!project.grouping) {
      project.grouping = { ...DEFAULT_GROUPING };
    }

    if (!project.scriptMode) {
      project.scriptMode = 'devanagari';
    }

    if (project.englishInLatin === undefined) {
      project.englishInLatin = true;
    }

    if (!project.captionStyle) {
      project.captionStyle = { ...DEFAULT_CAPTION_STYLE };
    }

    if (!Array.isArray(project.exportHistory)) {
      project.exportHistory = [];
    }
  }

  // Ensure all defaults are present even if partial
  project.captionStyle = { ...DEFAULT_CAPTION_STYLE, ...(project.captionStyle || {}) };
  project.grouping = { ...DEFAULT_GROUPING, ...(project.grouping || {}) };
  if (!Array.isArray(project.exportHistory)) project.exportHistory = [];

  return project;
}

module.exports = {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CAPTION_STYLE,
  DEFAULT_GROUPING,
  createProjectObject,
  validateProject,
  migrateProject
};
