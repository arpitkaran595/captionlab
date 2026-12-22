import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Scissors,
  Lock,
  ChevronDown,
  ChevronUp,
  Volume2
} from 'lucide-react';

/**
 * CaptionTimeline
 * Read-only caption timing & audio waveform visualizer.
 * Provides:
 * - Zoomable time ruler (seconds / frames)
 * - Cached FFmpeg audio waveform rendered to high-DPI canvas
 * - Caption block track with lock indicators and active highlight
 * - Interactive playhead scrubber that seeks the Remotion player
 * - "Split at playhead" action
 */
export default function CaptionTimeline({
  projectId,
  jobId,
  currentTime = 0,
  duration = 10,
  captions = [],
  height = 205,
  onSeek,
  onSelectCaption,
  onSplitAtPlayhead,
  isPlaying = false
}) {
  const [waveformPeaks, setWaveformPeaks] = useState([]);
  const [zoomLevel, setZoomLevel] = useState(1.0); // 1.0 = normal fit-friendly, up to 4.0x
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [selectedCaptionId, setSelectedCaptionId] = useState(null);

  const containerRef = useRef(null);
  const trackRef = useRef(null);
  const canvasRef = useRef(null);

  const effectiveId = projectId || jobId;

  // 1. Fetch Waveform Peaks
  useEffect(() => {
    if (!effectiveId) return;
    let isMounted = true;
    const fetchWaveform = async () => {
      try {
        const res = await fetch(`/api/projects/${effectiveId}/waveform`);
        if (res.ok) {
          const json = await res.json();
          if (isMounted && json.peaks && Array.isArray(json.peaks)) {
            setWaveformPeaks(json.peaks);
          }
        }
      } catch (e) {
        console.warn('Waveform fetch failed:', e);
      }
    };
    fetchWaveform();
    return () => {
      isMounted = false;
    };
  }, [effectiveId]);

  // Compute time ruler marks (seconds intervals based on zoom)
  const effectiveDuration = Math.max(1, duration);
  const secondWidth = 48 * zoomLevel; // pixels per second
  const totalTrackWidth = Math.max(800, effectiveDuration * secondWidth);

  // 2. Draw Waveform on Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = totalTrackWidth;
    const height = 44;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    if (!waveformPeaks || waveformPeaks.length === 0) {
      // Draw subtle placeholder waveform line
      ctx.strokeStyle = '#27303f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      return;
    }

    const midY = height / 2;
    const numPeaks = waveformPeaks.length;
    const playheadPx = (currentTime / effectiveDuration) * width;

    // Draw audio bars
    for (let i = 0; i < numPeaks; i++) {
      const peak = waveformPeaks[i]; // value 0.0 to 1.0
      const barX = (i / numPeaks) * width;
      const barH = Math.max(2, peak * (height - 8));

      // Gold highlight before playhead, muted slate after
      if (barX <= playheadPx) {
        ctx.fillStyle = '#e5b869'; // warm gold
      } else {
        ctx.fillStyle = '#475569'; // muted slate
      }

      ctx.fillRect(barX, midY - barH / 2, Math.max(1.2, width / numPeaks - 0.5), barH);
    }
  }, [waveformPeaks, totalTrackWidth, currentTime, effectiveDuration]);

  // 3. Playhead Scrubbing Handlers
  const handleScrub = useCallback((clientX) => {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const scrollLeft = containerRef.current ? containerRef.current.scrollLeft : 0;
    const clickX = clientX - rect.left + scrollLeft;
    const targetTime = Math.max(0, Math.min(effectiveDuration, (clickX / totalTrackWidth) * effectiveDuration));
    if (onSeek) {
      onSeek(targetTime);
    }
  }, [effectiveDuration, totalTrackWidth, onSeek]);

  const handlePointerDown = (e) => {
    if (e.button !== 0) return;
    setIsScrubbing(true);
    handleScrub(e.clientX);
  };

  useEffect(() => {
    if (!isScrubbing) return;
    const onMove = (e) => handleScrub(e.clientX);
    const onUp = () => setIsScrubbing(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [isScrubbing, handleScrub]);

  // Zoom controls
  const handleZoomIn = () => setZoomLevel((z) => Math.min(4.0, z * 1.3));
  const handleZoomOut = () => setZoomLevel((z) => Math.max(0.6, z / 1.3));
  const handleZoomFit = () => setZoomLevel(1.0);

  // Time ruler ticks
  const tickStep = zoomLevel > 2.0 ? 1 : zoomLevel < 0.8 ? 5 : 2;
  const rulerTicks = [];
  for (let t = 0; t <= effectiveDuration; t += tickStep) {
    rulerTicks.push(t);
  }

  const playheadLeftPx = (currentTime / effectiveDuration) * totalTrackWidth;

  return (
    <div
      className={`caption-timeline-container ${isCollapsed ? 'is-collapsed' : ''}`}
      style={!isCollapsed ? { height: `${height}px`, minHeight: `${height}px` } : undefined}
      data-testid="caption-timeline"
    >
      {/* Timeline Header Bar */}
      <div className="timeline-header">
        <div className="timeline-title-group">
          <span className="timeline-title" style={{ textTransform: 'none', letterSpacing: '0', fontSize: '12px', fontWeight: 500, color: 'var(--ink-2)' }}>Timeline</span>
          <span className="timeline-timecode mono" style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>
            <span style={{ color: 'var(--vermilion)' }}>{currentTime.toFixed(2)}s</span> / {effectiveDuration.toFixed(2)}s
          </span>
        </div>

        <div className="timeline-actions">
          {/* Split at Playhead Button */}
          <button
            type="button"
            className="timeline-btn timeline-btn-split obscura-tip"
            onClick={onSplitAtPlayhead}
            title="Split caption at current playhead position"
            data-tooltip="Split Cue at Playhead"
            data-testid="timeline-split-btn"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Split at Playhead</span>
          </button>

          <div className="timeline-divider" />

          {/* Zoom Buttons */}
          <button
            type="button"
            className="timeline-btn-icon obscura-tip"
            onClick={handleZoomOut}
            title="Zoom Out"
            data-tooltip="Zoom Out"
            data-testid="timeline-zoom-out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="timeline-btn-icon obscura-tip"
            onClick={handleZoomFit}
            title="Fit to Width"
            data-tooltip="Fit to Width"
            data-testid="timeline-zoom-fit"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            className="timeline-btn-icon obscura-tip"
            onClick={handleZoomIn}
            title="Zoom In"
            data-tooltip="Zoom In"
            data-testid="timeline-zoom-in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <div className="timeline-divider" />

          {/* Collapse Toggle */}
          <button
            type="button"
            className="timeline-btn-icon obscura-tip"
            onClick={() => setIsCollapsed(!isCollapsed)}
            title={isCollapsed ? 'Expand Timeline' : 'Collapse Timeline'}
            data-tooltip={isCollapsed ? 'Expand Timeline' : 'Collapse Timeline'}
            data-testid="timeline-toggle-collapse"
          >
            {isCollapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div className="timeline-scroll-area" ref={containerRef}>
          <div
            className="timeline-track-wrapper"
            ref={trackRef}
            onPointerDown={handlePointerDown}
            style={{ width: `${totalTrackWidth}px`, position: 'relative' }}
          >
            {/* 1. Time Ruler */}
            <div className="timeline-ruler">
              {rulerTicks.map((t) => {
                const tickX = (t / effectiveDuration) * totalTrackWidth;
                return (
                  <div
                    key={t}
                    className="timeline-ruler-tick"
                    style={{ left: `${tickX}px` }}
                  >
                    <span className="tick-label">{t}s</span>
                    <span className="tick-line" />
                  </div>
                );
              })}
            </div>

            {/* 2. Waveform Canvas */}
            <div className="timeline-waveform-row">
              <canvas ref={canvasRef} className="timeline-waveform-canvas" />
            </div>

            {/* 3. Caption Blocks Track */}
            <div className="timeline-captions-track" data-testid="timeline-captions-track">
              {captions.map((cap, idx) => {
                const capStart = cap.start || 0;
                const capEnd = cap.end || (capStart + 1.0);
                const capDur = Math.max(0.2, capEnd - capStart);
                const leftPx = (capStart / effectiveDuration) * totalTrackWidth;
                const widthPx = Math.max(24, (capDur / effectiveDuration) * totalTrackWidth);
                const isCurrent = currentTime >= capStart && currentTime <= capEnd;
                const isSelected = selectedCaptionId === cap.id;

                const textPreview = cap.text || (cap.words ? cap.words.map((w) => w.word).join(' ') : `Caption #${idx + 1}`);

                return (
                  <div
                    key={cap.id || idx}
                    className={`timeline-caption-block ${isCurrent ? 'is-active' : ''} ${isSelected ? 'is-selected' : ''}`}
                    style={{
                      left: `${leftPx}px`,
                      width: `${widthPx}px`
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedCaptionId(cap.id);
                      if (onSeek) onSeek(capStart);
                      if (onSelectCaption) onSelectCaption(cap.id);
                    }}
                    title={`${textPreview} (${capStart.toFixed(2)}s - ${capEnd.toFixed(2)}s)`}
                    data-testid="timeline-caption-block"
                  >
                    {cap.locked && (
                      <Lock className="w-2.5 h-2.5 text-amber-400 shrink-0" title="Locked" />
                    )}
                    <span className="caption-block-text truncate">
                      {textPreview}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* 4. Playhead Scrubber Line */}
            <div
              className="timeline-playhead-line"
              style={{ left: `${playheadLeftPx}px` }}
              data-testid="timeline-playhead"
            >
              <div className="timeline-playhead-knob" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
