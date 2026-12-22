const path = require('path');
const fs = require('fs');

const ROOT_DIR = path.resolve(__dirname, '../../../');
const SERVER_DIR = path.resolve(__dirname, '../../');
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(ROOT_DIR, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const OUTPUTS_DIR = path.join(DATA_DIR, 'outputs');
const TEMP_DIR = path.join(DATA_DIR, 'temp');
const PROJECTS_DIR = path.join(DATA_DIR, 'projects');
const TRASH_DIR = path.join(PROJECTS_DIR, '.trash');
const GLOSSARY_PATH = path.join(DATA_DIR, 'glossary.json');
const PRESETS_PATH = path.join(DATA_DIR, 'presets.json');
const FONTS_DIR = path.join(ROOT_DIR, 'fonts');

// Ensure necessary directories exist
[DATA_DIR, UPLOADS_DIR, OUTPUTS_DIR, TEMP_DIR, PROJECTS_DIR, TRASH_DIR, FONTS_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Resolve Python executable in venv or fallback to system python
function getPythonPath() {
  const venvPythonWin = path.join(ROOT_DIR, 'venv', 'Scripts', 'python.exe');
  if (fs.existsSync(venvPythonWin)) {
    return venvPythonWin;
  }
  const venvPythonPosix = path.join(ROOT_DIR, 'venv', 'bin', 'python');
  if (fs.existsSync(venvPythonPosix)) {
    return venvPythonPosix;
  }
  return 'python';
}

const PYTHON_PATH = getPythonPath();
const PYTHON_DIR = path.join(ROOT_DIR, 'python');

module.exports = {
  ROOT_DIR,
  SERVER_DIR,
  DATA_DIR,
  UPLOADS_DIR,
  OUTPUTS_DIR,
  TEMP_DIR,
  PROJECTS_DIR,
  TRASH_DIR,
  GLOSSARY_PATH,
  PRESETS_PATH,
  FONTS_DIR,
  PYTHON_PATH,
  PYTHON_DIR
};
