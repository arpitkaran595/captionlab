import React, { useState, useEffect, useRef } from 'react';

const FORMATS = [
  {
    id: 'burned-in',
    title: 'Burned-in Video',
    ext: '.mp4',
    badge: 'MP4 / H.264',
    desc: 'Captions baked directly into original video. Ready for social media, YouTube, Instagram Reels.'
  },
  {
    id: 'overlay-prores',
    title: 'ProRes 4444 Overlay',
    ext: '.mov',
    badge: 'ProRes Alpha',
    desc: 'Transparent caption overlay with alpha channel. Best quality for Premiere, After Effects, DaVinci.'
  },
  {
    id: 'overlay-webm',
    title: 'WebM VP9 Overlay',
    ext: '.webm',
    badge: 'WebM Alpha',
    desc: 'Transparent caption overlay with VP9 alpha channel. Lightweight, web-ready.'
  }
];

export default function VideoExportCard({
  jobId,
  hasResult,
  styleSettings,
  grouping,
  englishInLatin = true,
  captions = null,
  scriptMode = 'devanagari'
}) {
  const [selectedFormat, setSelectedFormat] = useState('burned-in');
  const [isExporting, setIsExporting] = useState(false);
  const [exportId, setExportId] = useState(null);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('');
  const [etaSeconds, setEtaSeconds] = useState(null);
  const [error, setError] = useState(null);
  const [downloadFilename, setDownloadFilename] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);

  const eventSourceRef = useRef(null);
  const pollIntervalRef = useRef(null);

  const cleanupListeners = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => cleanupListeners();
  }, []);

  const startExport = async () => {
    if (!jobId || !hasResult || isExporting) return;

    cleanupListeners();
    setIsExporting(true);
    setIsCompleted(false);
    setProgress(2);
    setStage('Initializing render job...');
    setEtaSeconds(null);
    setError(null);

    try {
      const res = await fetch(`/api/export/video/${jobId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format: selectedFormat,
          styleSettings,
          grouping,
          englishInLatin,
          captions,
          scriptMode
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to start video export');
      }

      const activeExportId = data.exportId;
      setExportId(activeExportId);
      setDownloadFilename(data.filename);

      // Connect to SSE stream
      try {
        const sse = new EventSource(`/api/export/video/${activeExportId}/events`);
        eventSourceRef.current = sse;

        sse.onmessage = (e) => {
          try {
            const update = JSON.parse(e.data);
            if (update.progress !== undefined) setProgress(update.progress);
            if (update.stage) setStage(update.stage);
            if (update.etaSeconds !== undefined) setEtaSeconds(update.etaSeconds);
            if (update.fileSize) setFileSize(update.fileSize);
            if (update.downloadFilename) setDownloadFilename(update.downloadFilename);

            if (update.status === 'completed') {
              cleanupListeners();
              setIsExporting(false);
              setIsCompleted(true);
              setProgress(100);
              setStage('Render completed successfully');
            } else if (update.status === 'error') {
              cleanupListeners();
              setIsExporting(false);
              setError(update.error || 'Export failed');
              setStage('Export failed');
            } else if (update.status === 'cancelled') {
              cleanupListeners();
              setIsExporting(false);
              setStage('Cancelled by user');
            }
          } catch (err) {}
        };
      } catch (e) {}

      // Fallback polling loop (every 1s)
      pollIntervalRef.current = setInterval(async () => {
        try {
          const pollRes = await fetch(`/api/export/video/${activeExportId}`);
          const pollData = await pollRes.json();
          if (pollData.progress !== undefined) setProgress(pollData.progress);
          if (pollData.stage) setStage(pollData.stage);
          if (pollData.etaSeconds !== undefined) setEtaSeconds(pollData.etaSeconds);
          if (pollData.fileSize) setFileSize(pollData.fileSize);

          if (pollData.status === 'completed') {
            cleanupListeners();
            setIsExporting(false);
            setIsCompleted(true);
            setProgress(100);
            setStage('Render completed successfully');
          } else if (pollData.status === 'error') {
            cleanupListeners();
            setIsExporting(false);
            setError(pollData.error || 'Export failed');
          } else if (pollData.status === 'cancelled') {
            cleanupListeners();
            setIsExporting(false);
            setStage('Cancelled');
          }
        } catch (e) {}
      }, 1200);
    } catch (err) {
      cleanupListeners();
      setIsExporting(false);
      setError(err.message || 'Export error');
      setStage('Failed to start export');
    }
  };

  const cancelExport = async () => {
    if (!exportId) return;
    try {
      await fetch(`/api/export/video/${exportId}/cancel`, { method: 'POST' });
    } catch (e) {}
    cleanupListeners();
    setIsExporting(false);
    setStage('Cancelled by user');
  };

  const handleDownload = () => {
    if (!exportId) return;
    const a = document.createElement('a');
    a.href = `/api/export/video/${exportId}/download`;
    a.setAttribute('download', downloadFilename || 'exported_video');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleOpenFolder = async () => {
    try {
      await fetch('/api/export/video/open-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exportId, jobId })
      });
    } catch (e) {
      alert('Could not open folder: ' + e.message);
    }
  };

  const formatBytes = (bytes) => {
    if (!bytes || bytes <= 0) return '0 B';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <label className="settings-field-label" style={{ margin: 0 }}>
          Video Render (Remotion Engine)
        </label>
        {!hasResult && (
          <span className="mono" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>
            Needs captions
          </span>
        )}
      </div>

      {/* Spacious Vertical Format List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {FORMATS.map((fmt) => {
          const isSelected = selectedFormat === fmt.id;
          return (
            <button
              key={fmt.id}
              type="button"
              onClick={() => !isExporting && setSelectedFormat(fmt.id)}
              disabled={!hasResult || isExporting}
              className={`obscura-choice-card ${isSelected ? 'is-selected' : ''}`}
              style={{
                padding: '12px 14px',
                cursor: !hasResult || isExporting ? 'not-allowed' : 'pointer',
                opacity: !hasResult ? 0.5 : 1
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--ivory)' }}>
                  {fmt.title}
                </span>
                <span className="mono" style={{ fontSize: '10.5px', padding: '2px 7px', borderRadius: '6px', background: 'var(--void)', color: 'var(--ink-2)', border: '1px solid var(--rim)' }}>
                  {fmt.ext.toUpperCase()}
                </span>
              </div>
              <div style={{ fontSize: '11.5px', color: 'var(--ink-3)', lineHeight: 1.45 }}>
                {fmt.desc}
              </div>
            </button>
          );
        })}
      </div>

      {/* Action button & Progress */}
      {!isExporting && !isCompleted && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '4px' }}>
          <button
            type="button"
            onClick={startExport}
            disabled={!hasResult}
            title={!hasResult ? 'Generate subtitles first before exporting video' : 'Export video with current caption styles'}
            className="ivory-cta"
            style={{ width: '100%', height: '38px' }}
          >
            Export {selectedFormat === 'burned-in' ? 'Burned-in Video' : 'Transparent Overlay'}
          </button>
          <span className="mono" style={{ fontSize: '11px', color: 'var(--ink-3)', textAlign: 'center' }}>
            Native aspect ratio · Safe 4 GB VRAM memory
          </span>
        </div>
      )}

      {/* Exporting Progress State */}
      {isExporting && (
        <div className="obscura-surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderColor: 'rgba(255, 92, 53, 0.35)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
            <span style={{ color: 'var(--vermilion)', fontWeight: 500 }}>{stage}</span>
            <span className="mono" style={{ color: 'var(--ivory)' }}>
              {progress}% {etaSeconds !== null && etaSeconds > 0 ? `(~${etaSeconds}s)` : ''}
            </span>
          </div>

          <div className="progress-bar-track" style={{ height: '6px', background: 'var(--void)' }}>
            <div className="progress-bar-fill" style={{ width: `${Math.max(5, Math.min(100, progress))}%`, background: 'var(--vermilion)' }} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={cancelExport}
              className="tactile-btn"
              style={{ height: '28px', fontSize: '11px', color: '#f87171' }}
            >
              Cancel Render
            </button>
          </div>
        </div>
      )}

      {/* Completed State */}
      {isCompleted && (
        <div className="obscura-surface-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderColor: 'rgba(44, 229, 155, 0.35)', background: 'rgba(44, 229, 155, 0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--jade)', fontWeight: 600, fontSize: '12.5px' }}>
              Render complete
            </span>
            <span className="mono" style={{ fontSize: '11px', color: 'var(--ink-2)' }}>
              {formatBytes(fileSize)}
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            <button
              type="button"
              onClick={handleDownload}
              className="ivory-cta"
              style={{ flex: 1, height: '34px', fontSize: '12px' }}
            >
              Download ({formatBytes(fileSize)})
            </button>
            <button
              type="button"
              onClick={handleOpenFolder}
              className="tactile-btn"
              style={{ height: '34px', fontSize: '11.5px' }}
            >
              Open Folder
            </button>
            <button
              type="button"
              onClick={() => { setIsCompleted(false); setExportId(null); }}
              className="tactile-btn"
              style={{ height: '34px', fontSize: '11.5px' }}
            >
              Another
            </button>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div style={{ padding: '10px 12px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: '10px', fontSize: '12px', color: '#f87171' }}>
          <strong>Render Error:</strong> {error}
        </div>
      )}
    </div>
  );
}
