const fs = require('fs');
const path = require('path');

const BUILT_IN_PRESETS = [
  {
    id: 'clean-white',
    name: 'Clean White',
    isBuiltIn: true,
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 4.5,
    textAlign: 'center',
    position: 'bottom',
    verticalOffset: 0,
    textColor: '#ffffff',
    highlightColor: '#ffffff',
    stroke: false,
    strokeColor: '#000000',
    strokeWidth: 2,
    backgroundBox: false,
    backgroundColor: '#000000',
    backgroundOpacity: 0.7,
    backgroundPadding: 12,
    borderRadius: 8,
    lineSpacing: 1.35,
    uppercase: false,
    animation: 'none',
    animationSpeed: 'normal'
  },
  {
    id: 'bold-yellow',
    name: 'Bold Yellow',
    isBuiltIn: true,
    fontFamily: 'Poppins',
    fontSizePercent: 5.0,
    textAlign: 'center',
    position: 'bottom',
    verticalOffset: 2,
    textColor: '#facc15',
    highlightColor: '#ffffff',
    stroke: true,
    strokeColor: '#000000',
    strokeWidth: 3,
    backgroundBox: false,
    backgroundColor: '#000000',
    backgroundOpacity: 0.7,
    backgroundPadding: 12,
    borderRadius: 8,
    lineSpacing: 1.35,
    uppercase: true,
    animation: 'pop',
    animationSpeed: 'normal'
  },
  {
    id: 'active-highlight',
    name: 'Active Highlight',
    isBuiltIn: true,
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 4.5,
    textAlign: 'center',
    position: 'bottom',
    verticalOffset: 0,
    textColor: '#ffffff',
    highlightColor: '#38bdf8',
    stroke: true,
    strokeColor: '#000000',
    strokeWidth: 2,
    backgroundBox: false,
    backgroundColor: '#000000',
    backgroundOpacity: 0.7,
    backgroundPadding: 12,
    borderRadius: 8,
    lineSpacing: 1.35,
    uppercase: false,
    animation: 'karaoke',
    animationSpeed: 'normal'
  }
];

function getDataDir() {
  return process.env.DATA_DIR || path.resolve(__dirname, '../../../../data');
}

function getPresetsFilePath() {
  return path.join(getDataDir(), 'presets.json');
}

function getBackupsDir() {
  const dir = path.join(getDataDir(), 'backups');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function rotateBackups(prefix = 'presets_') {
  try {
    const backupDir = getBackupsDir();
    const files = fs.readdirSync(backupDir)
      .filter(f => f.startsWith(prefix) && f.endsWith('.json'))
      .map(f => ({
        name: f,
        time: fs.statSync(path.join(backupDir, f)).mtimeMs
      }))
      .sort((a, b) => b.time - a.time);

    // Keep up to 20 backups
    if (files.length > 20) {
      for (let i = 20; i < files.length; i++) {
        fs.unlinkSync(path.join(backupDir, files[i].name));
      }
    }
  } catch (err) {
    console.error('Error rotating preset backups:', err);
  }
}

function backupPresets(currentData) {
  try {
    const backupDir = getBackupsDir();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupFile = path.join(backupDir, `presets_${timestamp}.json`);
    fs.writeFileSync(backupFile, JSON.stringify(currentData, null, 2), 'utf-8');
    rotateBackups('presets_');
  } catch (err) {
    console.error('Failed to create presets backup:', err);
  }
}

function loadPresets() {
  const filePath = getPresetsFilePath();
  let customPresets = [];
  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        customPresets = parsed;
      }
    } catch (e) {
      console.error('Failed to read presets.json:', e);
    }
  }

  // Combine built-in presets with custom saved presets (custom presets cannot override built-in IDs)
  return [...BUILT_IN_PRESETS, ...customPresets.filter(c => !BUILT_IN_PRESETS.some(b => b.id === c.id))];
}

function saveCustomPreset(presetInput) {
  if (!presetInput || typeof presetInput !== 'object') {
    throw new Error('Preset must be an object');
  }
  const name = String(presetInput.name || '').trim();
  if (!name) {
    throw new Error('Preset name is required');
  }

  const id = 'custom-' + name.toLowerCase().replace(/[^a-z0-9_-]/g, '-').replace(/-+/g, '-');
  if (BUILT_IN_PRESETS.some(b => b.id === id || b.name.toLowerCase() === name.toLowerCase())) {
    throw new Error(`Cannot overwrite built-in preset "${name}"`);
  }

  const filePath = getPresetsFilePath();
  let existingCustom = [];
  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        existingCustom = parsed;
      }
    } catch (e) {}
  }
  // Create backup on every preset modification
  backupPresets(existingCustom);

  const newPreset = {
    id,
    name,
    isBuiltIn: false,
    fontFamily: presetInput.fontFamily || 'Noto Sans Devanagari',
    fontSizePercent: Number(presetInput.fontSizePercent) || 4.5,
    textAlign: presetInput.textAlign || 'center',
    position: presetInput.position || 'bottom',
    verticalOffset: Number(presetInput.verticalOffset) || 0,
    textColor: presetInput.textColor || '#ffffff',
    highlightColor: presetInput.highlightColor || '#38bdf8',
    stroke: Boolean(presetInput.stroke),
    strokeColor: presetInput.strokeColor || '#000000',
    strokeWidth: Number(presetInput.strokeWidth) || 2,
    backgroundBox: Boolean(presetInput.backgroundBox),
    backgroundColor: presetInput.backgroundColor || '#000000',
    backgroundOpacity: Number(presetInput.backgroundOpacity !== undefined ? presetInput.backgroundOpacity : 0.7),
    backgroundPadding: Number(presetInput.backgroundPadding !== undefined ? presetInput.backgroundPadding : 12),
    borderRadius: Number(presetInput.borderRadius !== undefined ? presetInput.borderRadius : 8),
    lineSpacing: Number(presetInput.lineSpacing !== undefined ? presetInput.lineSpacing : 1.35),
    uppercase: Boolean(presetInput.uppercase),
    animation: presetInput.animation || 'none',
    animationSpeed: presetInput.animationSpeed || 'normal'
  };

  // Replace if exists, or append
  const idx = existingCustom.findIndex(p => p.id === id);
  if (idx >= 0) {
    existingCustom[idx] = newPreset;
  } else {
    existingCustom.push(newPreset);
  }

  fs.writeFileSync(filePath, JSON.stringify(existingCustom, null, 2), 'utf-8');
  return newPreset;
}

function deleteCustomPreset(idOrName) {
  const filePath = getPresetsFilePath();
  if (!fs.existsSync(filePath)) {
    throw new Error('No custom presets found');
  }

  if (BUILT_IN_PRESETS.some(b => b.id === idOrName || b.name === idOrName)) {
    throw new Error('Cannot delete built-in presets');
  }

  let existingCustom = [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) existingCustom = parsed;
  } catch (e) {}

  backupPresets(existingCustom);

  const filtered = existingCustom.filter(p => p.id !== idOrName && p.name !== idOrName);
  if (filtered.length === existingCustom.length) {
    throw new Error(`Preset "${idOrName}" not found`);
  }

  fs.writeFileSync(filePath, JSON.stringify(filtered, null, 2), 'utf-8');
  return { success: true };
}

module.exports = {
  BUILT_IN_PRESETS,
  loadPresets,
  saveCustomPreset,
  deleteCustomPreset,
  rotateBackups,
  getPresetsFilePath,
  getBackupsDir
};
