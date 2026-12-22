import React from 'react';

export default function ExportCard({ jobId, hasResult, grouping, englishInLatin = true, scriptMode = 'devanagari' }) {
  const download = (format) => {
    if (!jobId || !hasResult) return;
    let url = `/api/export/${jobId}/${format}`;
    const queryParams = {
      englishInLatin: englishInLatin !== false,
      script: scriptMode
    };
    if (format === 'srt-segment' && grouping) {
      queryParams.maxWords = grouping.maxWords ?? 3;
      queryParams.breakSentence = grouping.breakSentence !== false;
      queryParams.breakPause = grouping.breakPause !== null && grouping.breakPause !== undefined ? grouping.breakPause : 'off';
      queryParams.minDuration = grouping.minDuration !== null && grouping.minDuration !== undefined ? grouping.minDuration : 0.8;
    }
    const params = new URLSearchParams(queryParams);
    url += `?${params.toString()}`;

    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', '');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const buttons = [
    {
      format: 'srt-segment',
      title: 'SRT - Phrases (Premiere, CapCut, VLC)',
      description: 'Standard sentence/phrase subtitles with comma timestamps'
    },
    {
      format: 'srt-word',
      title: 'SRT - One word per line (kinetic captions)',
      description: 'Single-word cue blocks for Reels/TikTok dynamic animations'
    },
    {
      format: 'txt',
      title: 'TXT - Plain transcript',
      description: 'Clean readable text paragraphs without timecodes'
    },
    {
      format: 'json',
      title: 'JSON - Full data with word timings',
      description: 'Single source of truth with words, segments & hardware metadata'
    }
  ];

  return (
    <div className="obscura-section-divider" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <label className="settings-field-label" style={{ margin: 0 }}>
          Subtitles & Data
        </label>
        {!hasResult && (
          <span className="mono" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>
            Needs captions
          </span>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {buttons.map((btn) => (
          <button
            key={btn.format}
            type="button"
            onClick={() => download(btn.format)}
            disabled={!hasResult}
            title={!hasResult ? 'Generate subtitles first before exporting' : `Download ${btn.title}`}
            className="obscura-choice-card"
            style={{
              padding: '11px 14px',
              opacity: !hasResult ? 0.5 : 1,
              cursor: !hasResult ? 'not-allowed' : 'pointer'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '3px' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--ivory)' }}>{btn.title}</span>
              <span className="mono" style={{ fontSize: '10.5px', padding: '2px 7px', borderRadius: '6px', background: 'var(--void)', color: 'var(--ink-2)', border: '1px solid var(--rim)' }}>
                .{btn.format.startsWith('srt') ? 'srt' : btn.format}
              </span>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--ink-3)', lineHeight: 1.4 }}>
              {btn.description}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
