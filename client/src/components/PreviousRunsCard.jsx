import React from 'react';

export default function PreviousRunsCard({ history, activeRunId, onLoadRun }) {
  if (!history || history.length === 0) return null;

  return (
    <div className="card-panel">
      <div className="card-header">
        <span className="card-title">Previous Runs ({history.length})</span>
        <span className="text-[11px] text-slate-400 font-mono">Session History</span>
      </div>

      <div className="card-body" style={{ padding: '8px', maxHeight: '220px', overflowY: 'auto', gap: '8px' }}>
        {history.map((run, idx) => {
          const isActive = run.jobId === activeRunId;
          const meta = run.result?.metadata || {};
          const speed = meta.elapsed_seconds > 0 ? (meta.duration / meta.elapsed_seconds).toFixed(2) : '--';

          return (
            <div
              key={run.jobId || idx}
              style={{
                padding: '8px 12px',
                borderRadius: '6px',
                border: isActive ? '1px solid #3b82f6' : '1px solid #222d45',
                background: isActive ? 'rgba(37, 99, 235, 0.15)' : '#0d1320',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px'
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontWeight: 700, color: 'white', fontSize: '12px' }}>
                    {meta.model || 'model'}
                  </span>
                  <span className="upload-file-badge" style={{ fontSize: '10px' }}>
                    {meta.device?.toUpperCase() || 'GPU'} ({meta.compute_type || 'int8'})
                  </span>
                  {isActive && (
                    <span style={{ fontSize: '10px', color: '#34d399', fontWeight: 700 }}>
                      (CURRENT)
                    </span>
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '3px', fontFamily: 'monospace' }}>
                  <span>{run.filename}</span> • <span>{meta.total_words || 0} words</span> • <span>{meta.elapsed_seconds}s ({speed}x)</span> • <span>{run.timestamp}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onLoadRun(run)}
                disabled={isActive}
                className="btn-control btn-secondary"
                style={{ padding: '4px 10px', fontSize: '11px', whiteSpace: 'nowrap' }}
              >
                {isActive ? 'Loaded' : 'Load this result'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
