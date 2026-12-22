const fs = require('fs');
const path = require('path');
const puppeteer = require('../server/node_modules/puppeteer-core');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUTPUT_IMAGE = path.join(__dirname, '../docs/screenshots/phase3/hindi_glyphs_contact_sheet.png');

// Test words specified in roadmap
const TEST_WORDS = [
  { word: 'क्ष', label: 'ksha (conjunct k+sh)' },
  { word: 'त्र', label: 'tra (conjunct t+r)' },
  { word: 'ज्ञ', label: 'gya (conjunct j+ny)' },
  { word: 'श्र', label: 'shra (conjunct sh+r)' },
  { word: 'स्वागत', label: 'swagat (s+w ligature)' },
  { word: 'उन्होंने', label: 'unhone (nh conjunct)' },
  { word: 'बढ़ने', label: 'badhne (nukta flapped consonant)' }
];

const FONTS = [
  { id: 'Noto Sans Devanagari', name: 'Noto Sans Devanagari', stack: "'Noto Sans Devanagari', sans-serif", note: 'Native Hindi + Conjuncts support' },
  { id: 'Hind', name: 'Hind', stack: "'Hind', sans-serif", note: 'Open Source Devanagari typeface' },
  { id: 'Poppins', name: 'Poppins', stack: "'Poppins', sans-serif", note: 'Geometric font with Devanagari support' },
  { id: 'Montserrat', name: 'Montserrat (Fallback)', stack: "'Montserrat', 'Noto Sans Devanagari', sans-serif", note: 'Latin display with automatic fallback to Noto' }
];

async function generateContactSheet() {
  console.log('[*] Generating Hindi conjunct glyph contact sheet...');

  // Read woff2 font files and base64 embed for hermetic browser rendering
  const fontDirNoto = path.join(__dirname, '../client/node_modules/@fontsource/noto-sans-devanagari/files');
  const fontDirHind = path.join(__dirname, '../client/node_modules/@fontsource/hind/files');
  const fontDirPoppins = path.join(__dirname, '../client/node_modules/@fontsource/poppins/files');
  const fontDirMontserrat = path.join(__dirname, '../client/node_modules/@fontsource/montserrat/files');

  function getBase64Woff2(dir, pattern) {
    if (!fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir);
    const found = files.find(f => f.includes(pattern) && (f.endsWith('.woff2') || f.endsWith('.woff')));
    if (!found) return null;
    const b64 = fs.readFileSync(path.join(dir, found)).toString('base64');
    return `data:font/woff2;base64,${b64}`;
  }

  const notoDevanagariB64 = getBase64Woff2(fontDirNoto, 'devanagari-400') || getBase64Woff2(fontDirNoto, 'devanagari');
  const hindDevanagariB64 = getBase64Woff2(fontDirHind, 'devanagari-400') || getBase64Woff2(fontDirHind, 'devanagari');
  const poppinsDevanagariB64 = getBase64Woff2(fontDirPoppins, 'devanagari-400') || getBase64Woff2(fontDirPoppins, 'devanagari');
  const montserratLatinB64 = getBase64Woff2(fontDirMontserrat, 'latin-400') || getBase64Woff2(fontDirMontserrat, 'latin');

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    @font-face {
      font-family: 'Noto Sans Devanagari';
      src: url('${notoDevanagariB64}') format('woff2');
      font-weight: 400 700;
      font-display: block;
    }
    @font-face {
      font-family: 'Hind';
      src: url('${hindDevanagariB64}') format('woff2');
      font-weight: 400 700;
      font-display: block;
    }
    @font-face {
      font-family: 'Poppins';
      src: url('${poppinsDevanagariB64}') format('woff2');
      font-weight: 400 700;
      font-display: block;
    }
    @font-face {
      font-family: 'Montserrat';
      src: url('${montserratLatinB64}') format('woff2');
      font-weight: 400 700;
      font-display: block;
    }

    body {
      margin: 0;
      padding: 30px;
      background: #0f172a;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .header {
      margin-bottom: 24px;
      border-bottom: 1px solid #334155;
      padding-bottom: 16px;
    }
    h1 {
      margin: 0 0 6px 0;
      font-size: 24px;
      color: #38bdf8;
    }
    p.sub {
      margin: 0;
      color: #94a3b8;
      font-size: 13px;
    }
    .contact-table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      border: 1px solid #334155;
      border-radius: 8px;
      overflow: hidden;
    }
    th, td {
      padding: 14px 16px;
      text-align: left;
      border-bottom: 1px solid #1e293b;
    }
    th {
      background: #1e293b;
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #cbd5e1;
    }
    tr:last-child td {
      border-bottom: none;
    }
    .font-header {
      font-size: 14px;
      font-weight: 700;
      color: #e2e8f0;
      margin-bottom: 4px;
    }
    .font-note {
      font-size: 11px;
      color: #64748b;
    }
    .glyph-display {
      font-size: 32px;
      line-height: 1.2;
      color: #ffffff;
      text-shadow: 0 2px 10px rgba(0,0,0,0.5);
    }
    .word-label {
      font-size: 11px;
      color: #38bdf8;
      margin-top: 4px;
    }
    .badge-ok {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 10px;
      background: #14532d;
      color: #4ade80;
      margin-top: 4px;
    }
    .badge-fallback {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 10px;
      background: #713f12;
      color: #facc15;
      margin-top: 4px;
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>CaptionLab Phase 3: Hindi Conjunct Glyph Contact Sheet</h1>
    <p class="sub">Verification of complex Hindi conjuncts and ligatures across available fonts with automatic fallback handling</p>
  </div>

  <table class="contact-table">
    <thead>
      <tr>
        <th style="width: 200px;">Font Name & Setup</th>
        ${TEST_WORDS.map(t => `<th style="text-align: center;">${t.label}</th>`).join('')}
      </tr>
    </thead>
    <tbody>
      ${FONTS.map(f => `
        <tr>
          <td>
            <div class="font-header">${f.name}</div>
            <div class="font-note">${f.note}</div>
            <div>${f.id === 'Montserrat' ? '<span class="badge-fallback">Fallback Active</span>' : '<span class="badge-ok">Direct Support</span>'}</div>
          </td>
          ${TEST_WORDS.map(t => `
            <td style="text-align: center; vertical-align: middle;">
              <div class="glyph-display" style="font-family: ${f.stack};">${t.word}</div>
              <div class="word-label">${t.word}</div>
            </td>
          `).join('')}
        </tr>
      `).join('')}
    </tbody>
  </table>
</body>
</html>
  `;

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1200,800']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 700 });
  await page.setContent(html, { waitUntil: 'networkidle0' });

  // Ensure screenshots dir exists
  fs.mkdirSync(path.dirname(OUTPUT_IMAGE), { recursive: true });
  await page.screenshot({ path: OUTPUT_IMAGE, fullPage: true });
  await browser.close();

  console.log('[PASS] Contact sheet generated at:', OUTPUT_IMAGE);
}

if (require.main === module) {
  generateContactSheet().catch(err => {
    console.error('Fatal error generating contact sheet:', err);
    process.exit(1);
  });
}

module.exports = { generateContactSheet };
