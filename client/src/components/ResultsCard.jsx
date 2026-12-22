import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export default function ResultsCard({ metadata, words }) {
  const [expanded, setExpanded] = useState(false);
  if (!metadata) return null;

  const audioLen = metadata.duration || 0;
  const procTime = metadata.elapsed_seconds || 0;
  const speed = procTime > 0 ? (audioLen / procTime).toFixed(2) : '--';
  const totalWords = metadata.total_words || words?.length || 0;
  const lowConfWords = words ? words.filter((w) => (w.probability ?? 1) < 0.6).length : 0;
  const timings = metadata.timing_breakdown || null;
  const modelLabel = metadata.model?.includes('turbo') ? 'turbo' : (metadata.model || 'turbo');

  return (
    <div style={{ borderBottom: '1px solid var(--rim)', paddingBottom: '10px', marginBottom: '2px' }}>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'transparent',
          border: 'none',
          padding: '4px 2px',
          cursor: 'pointer',
          color: 'var(--ink-2)'
        }}
        title="Toggle transcription metrics"
      >
        <span className="mono" style={{ fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ color: 'var(--ivory)' }}>{modelLabel}</span>
          <span style={{ color: 'var(--ink-3)' }}>·</span>
          <span>{audioLen.toFixed(1)}s</span>
          <span style={{ color: 'var(--ink-3)' }}>·</span>
          <span>{totalWords}w</span>
          <span style={{ color: 'var(--ink-3)' }}>·</span>
          <span style={{ color: lowConfWords > 0 ? 'var(--saffron)' : 'var(--ink-3)' }}>
            {lowConfWords} review
          </span>
        </span>
        {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {expanded && (
        <div className="metrics-grid" style={{ marginTop: '10px' }}>
          <div className="metric-tile">
            <div className="metric-tile-label">Model</div>
            <div className="metric-tile-value model">{metadata.model || 'large-v3-turbo'}</div>
          </div>
          <div className="metric-tile">
            <div className="metric-tile-label">Speed</div>
            <div className="metric-tile-value speed">{speed}x</div>
          </div>
          <div className="metric-tile">
            <div className="metric-tile-label">Language</div>
            <div className="metric-tile-value">{metadata.language?.toUpperCase() || 'AUTO'}</div>
          </div>
          {timings && (
            <div className="metric-tile">
              <div className="metric-tile-label">Total Time</div>
              <div className="metric-tile-value">{timings.total}s</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
