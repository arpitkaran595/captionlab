const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { parseFont } = require('./fontParser');

const BUNDLED_FONTS = [
  {
    id: 'Noto Sans Devanagari',
    name: 'Noto Sans Devanagari',
    type: 'bundled',
    hasDevanagari: true,
    file: 'NotoSansDevanagari-Regular.woff2',
    boldFile: 'NotoSansDevanagari-Bold.woff2'
  },
  {
    id: 'Hind',
    name: 'Hind',
    type: 'bundled',
    hasDevanagari: true,
    file: 'Hind-Regular.woff2',
    boldFile: 'Hind-Bold.woff2'
  },
  {
    id: 'Poppins',
    name: 'Poppins',
    type: 'bundled',
    hasDevanagari: true,
    file: 'Poppins-Regular.woff2',
    boldFile: 'Poppins-Bold.woff2'
  },
  {
    id: 'Montserrat',
    name: 'Montserrat',
    type: 'bundled',
    hasDevanagari: false,
    file: 'Montserrat-Regular.woff2',
    boldFile: 'Montserrat-Bold.woff2'
  },
  {
    id: 'Rozha One',
    name: 'Rozha One',
    type: 'bundled',
    hasDevanagari: true,
    file: 'RozhaOne-Regular.woff2'
  },
  {
    id: 'Inter',
    name: 'Inter',
    type: 'bundled',
    hasDevanagari: false,
    file: 'Inter-Regular.woff2',
    boldFile: 'Inter-Bold.woff2'
  }
];

let cachedSystemFonts = null;

function getFontsDir() {
  return path.resolve(__dirname, '../../../../fonts');
}

function listAvailableFonts() {
  const fontsDir = getFontsDir();
  const bundled = [...BUNDLED_FONTS];

  const uploaded = [];
  if (fs.existsSync(fontsDir)) {
    const files = fs.readdirSync(fontsDir);
    const bundledFilenames = new Set(
      BUNDLED_FONTS.flatMap(b => [b.file, b.boldFile].filter(Boolean))
    );

    for (const f of files) {
      if (bundledFilenames.has(f)) continue;
      const ext = path.extname(f).toLowerCase();
      if (!['.ttf', '.otf', '.woff', '.woff2'].includes(ext)) continue;

      const fullPath = path.join(fontsDir, f);
      try {
        const parsed = parseFont(fullPath);
        uploaded.push({
          id: parsed.familyName || path.basename(f, ext),
          name: parsed.familyName || path.basename(f, ext),
          type: 'uploaded',
          hasDevanagari: parsed.hasDevanagari,
          file: f,
          format: parsed.format || ext.replace('.', '')
        });
      } catch (e) {
        uploaded.push({
          id: path.basename(f, ext),
          name: path.basename(f, ext),
          type: 'uploaded',
          hasDevanagari: false,
          file: f,
          format: ext.replace('.', '')
        });
      }
    }
  }

  return {
    bundled,
    uploaded
  };
}

function listSystemFonts() {
  if (cachedSystemFonts) {
    return cachedSystemFonts;
  }

  // Windows system fonts via PowerShell registry query
  try {
    const cmd = `powershell -NoProfile -Command "(Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Fonts' | Get-Member -MemberType NoteProperty | Select-Object -ExpandProperty Name)"`;
    const out = execSync(cmd, { encoding: 'utf-8', timeout: 5000 });
    const rawNames = out.split(/\r?\n/).map(s => s.trim()).filter(Boolean);

    const familySet = new Set();
    for (const raw of rawNames) {
      let cleaned = raw
        .replace(/\s*\((TrueType|OpenType|PostScript)\)\s*$/i, '')
        .replace(/\s*(Regular|Bold|Italic|Light|Semibold|Black|Medium)\s*$/i, '')
        .trim();
      if (cleaned && !familySet.has(cleaned)) {
        familySet.add(cleaned);
      }
    }

    cachedSystemFonts = Array.from(familySet).sort();
  } catch (err) {
    console.error('Failed to query system fonts from registry:', err.message);
    cachedSystemFonts = [
      'Arial', 'Calibri', 'Consolas', 'Courier New', 'Georgia', 'Impact',
      'Nirmala UI', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'
    ];
  }

  return cachedSystemFonts;
}

module.exports = {
  BUNDLED_FONTS,
  listAvailableFonts,
  listSystemFonts,
  getFontsDir
};
