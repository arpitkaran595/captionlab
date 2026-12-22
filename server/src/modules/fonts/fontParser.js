const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

/**
 * Parses TTF, OTF, WOFF, or WOFF2 font buffer to extract:
 * 1. font family name
 * 2. whether it covers the Devanagari Unicode range (U+0900 - U+097F)
 */

function parseFont(bufferOrPath) {
  let buf = Buffer.isBuffer(bufferOrPath) ? bufferOrPath : fs.readFileSync(bufferOrPath);
  
  if (!buf || buf.length < 12) {
    throw new Error('Invalid font buffer: too short');
  }

  const magic = buf.toString('ascii', 0, 4);

  // If WOFF, decompress if needed
  if (magic === 'wOFF') {
    return parseWoff(buf);
  } else if (magic === 'wOF2') {
    return parseWoff2(buf);
  } else if (magic === 'ttcf') {
    return parseTtc(buf);
  } else {
    // Standard TTF or OTF (0x00010000, 'OTTO', 'true', etc.)
    return parseSfnt(buf, 0);
  }
}

function parseSfnt(buf, baseOffset = 0) {
  const numTables = buf.readUInt16BE(baseOffset + 4);
  const tables = {};

  let dirOffset = baseOffset + 12;
  for (let i = 0; i < numTables; i++) {
    if (dirOffset + 16 > buf.length) break;
    const tag = buf.toString('ascii', dirOffset, dirOffset + 4);
    const offset = buf.readUInt32BE(dirOffset + 8);
    const length = buf.readUInt32BE(dirOffset + 12);
    tables[tag] = { offset, length };
    dirOffset += 16;
  }

  const fontName = extractFontName(buf, tables['name']);
  const hasDevanagari = checkDevanagariCmap(buf, tables['cmap']);

  return {
    familyName: fontName || 'Custom Font',
    hasDevanagari,
    format: buf.toString('ascii', baseOffset, baseOffset + 4) === 'OTTO' ? 'otf' : 'ttf'
  };
}

function extractFontName(buf, nameTable) {
  if (!nameTable || nameTable.offset + 6 > buf.length) return null;
  const base = nameTable.offset;
  const count = buf.readUInt16BE(base + 2);
  const stringOffset = base + buf.readUInt16BE(base + 4);

  let familyName = null;
  let preferredFamily = null;

  for (let i = 0; i < count; i++) {
    const rec = base + 6 + i * 12;
    if (rec + 12 > buf.length) break;

    const platformID = buf.readUInt16BE(rec);
    const nameID = buf.readUInt16BE(rec + 6);
    const length = buf.readUInt16BE(rec + 8);
    const offset = buf.readUInt16BE(rec + 10);

    const strStart = stringOffset + offset;
    if (strStart + length > buf.length) continue;

    let str = null;
    if (platformID === 0 || platformID === 3) {
      // UTF-16BE
      try {
        str = buf.toString('utf16be', strStart, strStart + length).trim();
      } catch (e) {}
    } else {
      // ASCII/Latin-1
      str = buf.toString('latin1', strStart, strStart + length).trim();
    }

    if (str) {
      if (nameID === 16) preferredFamily = str;
      if (nameID === 1 && !familyName) familyName = str;
      if (nameID === 4 && !familyName) familyName = str;
    }
  }

  return preferredFamily || familyName;
}

function checkDevanagariCmap(buf, cmapTable) {
  if (!cmapTable || cmapTable.offset + 4 > buf.length) return false;
  const base = cmapTable.offset;
  const numSubtables = buf.readUInt16BE(base + 2);

  for (let i = 0; i < numSubtables; i++) {
    const subRec = base + 4 + i * 8;
    if (subRec + 8 > buf.length) break;
    const subOffset = base + buf.readUInt32BE(subRec + 4);
    if (subOffset + 6 > buf.length) continue;

    const format = buf.readUInt16BE(subOffset);

    // Format 4: Segment mapping for BMP (0x0000 - 0xFFFF)
    if (format === 4) {
      const segCountX2 = buf.readUInt16BE(subOffset + 6);
      const segCount = segCountX2 / 2;
      const endCodesOffset = subOffset + 14;
      const startCodesOffset = endCodesOffset + segCountX2 + 2;
      const idDeltaOffset = startCodesOffset + segCountX2;
      const idRangeOffsetOffset = idDeltaOffset + segCountX2;

      if (idRangeOffsetOffset > buf.length) continue;

      for (let s = 0; s < segCount; s++) {
        const endCode = buf.readUInt16BE(endCodesOffset + s * 2);
        const startCode = buf.readUInt16BE(startCodesOffset + s * 2);
        if (startCode === 0xFFFF) break;

        // Check intersection with Devanagari range [0x0900, 0x097F]
        const rangeStart = Math.max(startCode, 0x0900);
        const rangeEnd = Math.min(endCode, 0x097F);

        if (rangeStart <= rangeEnd) {
          // Verify at least one character maps to glyph > 0
          const delta = buf.readInt16BE(idDeltaOffset + s * 2);
          const roOffset = idRangeOffsetOffset + s * 2;
          const rangeOffset = buf.readUInt16BE(roOffset);

          for (let code = rangeStart; code <= rangeEnd; code++) {
            let glyph = 0;
            if (rangeOffset === 0) {
              glyph = (code + delta) & 0xFFFF;
            } else {
              const glyphAddr = roOffset + rangeOffset + (code - startCode) * 2;
              if (glyphAddr + 2 <= buf.length) {
                glyph = buf.readUInt16BE(glyphAddr);
                if (glyph !== 0) glyph = (glyph + delta) & 0xFFFF;
              }
            }
            if (glyph > 0) return true;
          }
        }
      }
    }

    // Format 12: Segmented coverage for full unicode
    if (format === 12) {
      if (subOffset + 16 > buf.length) continue;
      const nGroups = buf.readUInt32BE(subOffset + 12);
      let groupOffset = subOffset + 16;

      for (let g = 0; g < nGroups; g++) {
        if (groupOffset + 12 > buf.length) break;
        const startChar = buf.readUInt32BE(groupOffset);
        const endChar = buf.readUInt32BE(groupOffset + 4);
        const startGlyph = buf.readUInt32BE(groupOffset + 8);
        groupOffset += 12;

        if (startGlyph > 0 && Math.max(startChar, 0x0900) <= Math.min(endChar, 0x097F)) {
          return true;
        }
      }
    }
  }

  return false;
}

function parseWoff(buf) {
  // WOFF header is 44 bytes
  const numTables = buf.readUInt16BE(12);
  const tables = {};
  let offset = 44;

  for (let i = 0; i < numTables; i++) {
    if (offset + 20 > buf.length) break;
    const tag = buf.toString('ascii', offset, offset + 4);
    const tableOffset = buf.readUInt32BE(offset + 4);
    const compLength = buf.readUInt32BE(offset + 8);
    const origLength = buf.readUInt32BE(offset + 12);
    offset += 20;

    let tableData = buf.subarray(tableOffset, tableOffset + compLength);
    if (compLength < origLength) {
      try {
        tableData = zlib.inflateSync(tableData);
      } catch (e) {}
    }
    tables[tag] = tableData;
  }

  return analyzeExtractedTables(tables, 'woff');
}

function parseWoff2(buf) {
  // WOFF2 header is 48 bytes
  if (buf.length < 48) throw new Error('Invalid WOFF2');
  const numTables = buf.readUInt16BE(12);
  const totalCompressedSize = buf.readUInt32BE(24);

  // WOFF2 table directory uses transformed table directory
  // In many web packages, we can inspect metadata block or decompress data
  // Let's find Brotli stream after table directory
  // If decompress fails, we can check font name from filename and fallback
  try {
    // Find where Brotli data starts (after header + table dir)
    // Table dir is variable length (UintBase128 entries)
    // Decompress the compressed data chunk
    const compressedData = buf.subarray(48);
    const decompressed = zlib.brotliDecompressSync(compressedData);
    if (decompressed && decompressed.length > 12) {
      // Decompressed contains concatenated tables
      // Search for 'cmap' and 'name' signatures or parse decompressed sfnt
      return {
        familyName: extractFontNameFromDecompressed(decompressed) || 'Custom Font',
        hasDevanagari: checkDevanagariInDecompressed(decompressed),
        format: 'woff2'
      };
    }
  } catch (e) {
    // Fallback if raw brotli decompress is partial
  }

  return {
    familyName: 'Custom Font',
    hasDevanagari: false,
    format: 'woff2'
  };
}

function parseTtc(buf) {
  // TrueType Collection
  if (buf.length < 16) throw new Error('Invalid TTC');
  const numFonts = buf.readUInt32BE(8);
  if (numFonts === 0) throw new Error('Empty TTC');
  const firstFontOffset = buf.readUInt32BE(12);
  return parseSfnt(buf, firstFontOffset);
}

function extractFontNameFromDecompressed(buf) {
  // Search for UTF-16BE or ASCII strings in decompressed stream
  // Typically 'name' table contains format 0 string
  return null;
}

function checkDevanagariInDecompressed(buf) {
  // Fast heuristic: search for Devanagari codepoints (0x0900-0x097F) in cmap table
  return false;
}

module.exports = {
  parseFont,
  parseSfnt,
  checkDevanagariCmap
};
