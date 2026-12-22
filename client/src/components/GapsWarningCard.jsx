import React from 'react';

export default function GapsWarningCard({ metadata, onPlayGap }) {
  if (!metadata) return null;

  const gaps = metadata.potential_gaps || [];
  const recoveredCount = metadata.recovered_gaps_count || 0;

  if (gaps.length === 0 && recoveredCount === 0) {
    return null;
  }

  return (
    <div
      style={{
        background: gaps.length > 0 ? 'rgba(245, 158, 11, 0.08)' : 'rgba(16, 185, 129, 0.08)',
        border: `1px solid ${gaps.length > 0 ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
        borderRadius: '8px',
        padding: '12px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '14px' }}>{gaps.length > 0 ? '⚠️' : '✓'}</span>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 700,
              color: gaps.length > 0 ? '#fbbf24' : '#34d399',
              letterSpacing: '0.02em'
            }}
          >
            {gaps.length > 0 ? 'Possible missing speech' : 'Gaps Analysis'}
          </span>
          {gaps.length > 0 && (
            <span
              style={{
                fontSize: '10px',
                padding: '2px 6px',
                borderRadius: '4px',
                background: 'rgba(245, 158, 11, 0.2)',
                color: '#fef08a',
                fontFamily: 'monospace'
              }}
            >
              {gaps.length} detected (&gt;2.0s)
            </span>
          )}
        </div>

        {recoveredCount > 0 && (
          <span
            style={{
              fontSize: '11px',
              padding: '2px 8px',
              borderRadius: '999px',
              background: 'rgba(16, 185, 129, 0.15)',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              color: '#6ee7b7',
              fontWeight: 600
            }}
          >
            ✓ {recoveredCount} gap{recoveredCount > 1 ? 's' : ''} auto-recovered
          </span>
        )}
      </div>

      {gaps.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <p style={{ fontSize: '11px', color: '#94a3b8', margin: 0 }}>
            The following time windows have gaps longer than 2 seconds between spoken words. Click to listen and verify:
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '180px', overflowY: 'auto' }}>
            {gaps.map((gap, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: 'rgba(0, 0, 0, 0.35)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: '6px',
                  padding: '6px 10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#f8fafc', fontWeight: 600 }}>
                    {gap.start.toFixed(2)}s — {gap.end.toFixed(2)}s
                  </span>
                  <span style={{ fontSize: '10px', color: '#fbbf24', background: 'rgba(245, 158, 11, 0.15)', padding: '1px 5px', borderRadius: '3px' }}>
                    {gap.duration.toFixed(1)}s gap
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onPlayGap(gap.start, Math.max(1.5, gap.duration))}
                  className="btn-control"
                  style={{
                    padding: '4px 10px',
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#93c5fd',
                    border: '1px solid #3b82f6',
                    background: 'rgba(59, 130, 246, 0.15)'
                  }}
                  title={`Jump to ${gap.start.toFixed(2)}s and play`}
                >
                  ▶ Play this part
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p style={{ fontSize: '11px', color: '#a7f3d0', margin: 0 }}>
          {recoveredCount} speech gap was re-analyzed with permissive acoustic decoding and merged into the word timings.
        </p>
      )}
    </div>
  );
}
