import React from 'react';

export default function SettingsCard({
  language,
  setLanguage,
  model,
  setModel,
  device,
  setDevice,
  computeType,
  setComputeType,
  grouping,
  setGrouping,
  englishInLatin = true,
  setEnglishInLatin,
  useGlossaryPrompt = true,
  setUseGlossaryPrompt,
  hardware,
  canGenerate,
  isProcessing,
  progress,
  stage,
  onGenerate,
  onCancel
}) {
  return (
    <div className="card-panel">
      <div className="card-header">
        <span className="card-title">2. Settings</span>
        <span className="text-[11px] text-slate-400 font-mono">faster-whisper</span>
      </div>

      <div className="card-body">
        {/* Language Selection */}
        <div className="form-group">
          <label className="form-label">
            Language
          </label>
          <div className="lang-grid">
            {[
              { id: 'hi', label: 'Hindi', note: 'Devanagari' },
              { id: 'en', label: 'English', note: 'Latin' },
              { id: 'auto', label: 'Auto', note: 'Detect' }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLanguage(opt.id)}
                disabled={isProcessing}
                className={`lang-card-btn ${language === opt.id ? 'selected' : ''}`}
              >
                <div className="lang-title">{opt.label}</div>
                <div className="lang-sub">{opt.note}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Model Selection */}
        <div className="form-group">
          <label className="form-label">
            Model
          </label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            disabled={isProcessing}
            className="form-select"
          >
            <option value="auto">Auto (large-v3-turbo / fallback)</option>
            <option value="large-v3-turbo">large-v3-turbo (Highest Accuracy)</option>
            <option value="small">small (~2 GB VRAM / Faster)</option>
          </select>
        </div>

        {/* Hardware Device & Precision Row */}
        <div className="form-row-2">
          <div className="form-group">
            <label className="form-label">
              Device
            </label>
            <select
              value={device}
              onChange={(e) => setDevice(e.target.value)}
              disabled={isProcessing}
              className="form-select"
            >
              <option value="auto">Auto (Prefer GPU)</option>
              <option value="cuda">GPU (NVIDIA CUDA)</option>
              <option value="cpu">CPU Only</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">
              Compute Precision
            </label>
            <select
              value={computeType}
              onChange={(e) => setComputeType(e.target.value)}
              disabled={isProcessing}
              className="form-select"
            >
              <option value="auto">Auto (Optimized)</option>
              <option value="float16">float16 (High VRAM)</option>
              <option value="int8_float16">int8_float16 (Tight VRAM)</option>
              <option value="int8">int8 (Standard / CPU)</option>
            </select>
          </div>
        </div>

        {/* Caption Grouping Control (Applies Instantly, No Re-transcription) */}
        <div style={{ paddingTop: '6px', borderTop: '1px solid #222d45', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="form-label" style={{ color: '#93c5fd' }}>Caption Grouping</span>
            <span style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace' }}>Live Pacing</span>
          </div>

          <div className="form-row-2">
            {/* Max words per caption */}
            <div className="form-group">
              <label className="form-label" title="Max words per caption (1 to 8)">
                Max Words / Cue
              </label>
              <select
                value={grouping.maxWords}
                onChange={(e) =>
                  setGrouping((prev) => ({ ...prev, maxWords: parseInt(e.target.value, 10) }))
                }
                className="form-select"
                title="Max words per caption (1 to 8)"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'word' : 'words'} {n === 3 ? '(Default)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Break at pause longer than */}
            <div className="form-group">
              <label className="form-label" title="Break caption when pause exceeds threshold">
                Pause Break
              </label>
              <select
                value={
                  grouping.breakPause !== null && grouping.breakPause !== undefined
                    ? String(grouping.breakPause)
                    : 'off'
                }
                onChange={(e) =>
                  setGrouping((prev) => ({
                    ...prev,
                    breakPause: e.target.value === 'off' ? null : parseFloat(e.target.value)
                  }))
                }
                className="form-select"
                title="Break at pause longer than threshold"
              >
                <option value="0.3">0.3s (Short pause)</option>
                <option value="0.5">0.5s (Standard, default)</option>
                <option value="0.8">0.8s (Long pause)</option>
                <option value="off">Off (Ignore pauses)</option>
              </select>
            </div>
          </div>

          {/* Checkbox: Break at sentence end */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '11px',
              color: '#cbd5e1',
              cursor: 'pointer',
              userSelect: 'none'
            }}
            title="Never merge words across . ? ! or Hindi danda (।)"
          >
            <input
              type="checkbox"
              checked={grouping.breakSentence}
              onChange={(e) =>
                setGrouping((prev) => ({ ...prev, breakSentence: e.target.checked }))
              }
              style={{ accentColor: '#3b82f6', width: '14px', height: '14px', cursor: 'pointer' }}
            />
            <span>
              Break at sentence end (<strong style={{ color: '#93c5fd' }}>. ? ! ।</strong>)
            </span>
          </label>

          {/* Minimum caption time setting */}
          <div className="form-group" style={{ marginTop: '2px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="form-label" title="Keep caption cue on screen for at least this duration without overlapping">
                Minimum Caption Time
              </label>
              <span style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace' }}>no overlap</span>
            </div>
            <select
              value={
                grouping.minDuration !== null && grouping.minDuration !== undefined
                  ? String(grouping.minDuration)
                  : '0.8'
              }
              onChange={(e) =>
                setGrouping((prev) => ({
                  ...prev,
                  minDuration: e.target.value === 'off' ? null : parseFloat(e.target.value)
                }))
              }
              className="form-select"
              title="Minimum time each cue stays visible"
            >
              <option value="0.5">0.5s (Fast)</option>
              <option value="0.8">0.8s (Standard, default)</option>
              <option value="1.0">1.0s (Longer)</option>
              <option value="off">Off (Exact word timing)</option>
            </select>
          </div>
        </div>

        {/* English in Latin script */}
        <div style={{ paddingTop: '6px', borderTop: '1px solid #222d45', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="form-label" style={{ color: '#93c5fd' }}>English in Latin Script</span>
            <span style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace' }}>Hinglish</span>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '11px',
              color: '#cbd5e1',
              cursor: 'pointer',
              userSelect: 'none'
            }}
            title="Display and export English loanwords in Latin script (e.g. business, profit, revenue, branch, wife) while keeping Hindi words untouched"
          >
            <input
              type="checkbox"
              checked={englishInLatin}
              onChange={(e) => setEnglishInLatin && setEnglishInLatin(e.target.checked)}
              style={{ accentColor: '#3b82f6', width: '14px', height: '14px', cursor: 'pointer' }}
            />
            <span>
              English words in Latin script (<strong style={{ color: '#93c5fd' }}>बिजनेस → business, वाइफ → wife</strong>)
            </span>
          </label>
        </div>

        {/* Glossary prompt guidance setting */}
        <div style={{ paddingTop: '6px', borderTop: '1px solid #222d45', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="form-label" style={{ color: '#93c5fd' }}>Prompt Guidance</span>
            <span style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace' }}>initial_prompt</span>
          </div>

          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '11px',
              color: '#cbd5e1',
              cursor: 'pointer',
              userSelect: 'none'
            }}
            title="Inject up to 30 glossary target words into Whisper's initial_prompt to bias recognition toward your correct spellings"
          >
            <input
              type="checkbox"
              checked={useGlossaryPrompt}
              onChange={(e) => setUseGlossaryPrompt && setUseGlossaryPrompt(e.target.checked)}
              disabled={isProcessing}
              style={{ accentColor: '#3b82f6', width: '14px', height: '14px', cursor: 'pointer' }}
            />
            <span>
              Use glossary words to guide transcription
            </span>
          </label>
        </div>

        {/* Action Button & Running States */}
        <div>
          {!isProcessing ? (
            <button
              type="button"
              onClick={onGenerate}
              disabled={!canGenerate}
              title={!canGenerate ? 'Upload a video first before generating subtitles' : 'Start word-level transcription'}
              className="btn-control btn-primary btn-primary-action btn-large"
            >
              Generate Subtitles
            </button>
          ) : (
            <div className="progress-box">
              <div className="progress-meta">
                <span className="progress-phase-text">
                  {stage || 'Transcribing...'}
                </span>
                <span className="progress-pct-badge">
                  {Math.round(progress)}%
                </span>
              </div>

              {/* Progress bar */}
              <div className="progress-bar-track">
                <div
                  className="progress-bar-fill"
                  style={{ width: `${Math.max(5, Math.min(100, progress))}%` }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '4px' }}>
                <button
                  type="button"
                  onClick={onCancel}
                  className="btn-control btn-danger btn-danger-action"
                  style={{ padding: '4px 12px', fontSize: '11px' }}
                  title="Cancel the active transcription job"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
