import React, { useRef, useState, useEffect } from 'react';
import { Player } from '@remotion/player';
import { CaptionComposition } from '@remotion-shared/CaptionComposition';
import FloatingGlassToolbar from './FloatingGlassToolbar';
import CaptionCanvasOverlay from './CaptionCanvasOverlay';

export default function CompactVideoPlayer({
  jobId,
  transcript,
  captions = [],
  styleSettings = {},
  onUpdateStyle,
  videoInfo,
  seekRequest,
  onEditWord,
  onTimeUpdate,
  loopRange,
  isStudio = false
}) {
  const playerRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(0);
  const [activeWord, setActiveWord] = useState(null);

  const videoUrl = jobId ? `/api/media/${jobId}/video` : null;

  // Read video geometry & timing
  const width =
    videoInfo?.effectiveWidth ||
    transcript?.metadata?.width ||
    transcript?.metadata?.video?.effectiveWidth ||
    1920;
  const height =
    videoInfo?.effectiveHeight ||
    transcript?.metadata?.height ||
    transcript?.metadata?.video?.effectiveHeight ||
    1080;
  const fps = Math.round(
    videoInfo?.fps ||
    transcript?.metadata?.fps ||
    transcript?.metadata?.video?.fps ||
    30
  );
  const durationInSeconds =
    videoInfo?.duration ||
    transcript?.metadata?.audio_duration_seconds ||
    (transcript?.words?.length > 0 ? transcript.words[transcript.words.length - 1].end : 10);

  const durationInFrames = Math.max(1, Math.round(durationInSeconds * fps));
  const currentTime = currentFrame / fps;
  const isPortraitVideo = height > width;

  // Listen to Remotion Player frameupdate, play, pause events
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;

    const onFrameUpdate = (e) => {
      const f = e.detail.frame;
      setCurrentFrame(f);
      const t = f / fps;

      if (onTimeUpdate) {
        onTimeUpdate(t);
      }

      if (transcript?.words) {
        const w = transcript.words.find((item) => t >= item.start && t <= item.end);
        setActiveWord(w || null);
      }

      // Loop audio if loopRange is provided
      if (loopRange && typeof loopRange.start === 'number' && typeof loopRange.end === 'number') {
        if (t >= loopRange.end || t < loopRange.start - 0.2) {
          const startFrame = Math.max(0, Math.round(loopRange.start * fps));
          player.seekTo(startFrame);
          player.play();
        }
      }
    };

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    player.addEventListener('frameupdate', onFrameUpdate);
    player.addEventListener('play', onPlay);
    player.addEventListener('pause', onPause);

    return () => {
      player.removeEventListener('frameupdate', onFrameUpdate);
      player.removeEventListener('play', onPlay);
      player.removeEventListener('pause', onPause);
    };
  }, [fps, transcript, loopRange, onTimeUpdate]);

  // Handle seek-and-play from transcript word clicks or timeline scrubbing
  useEffect(() => {
    if (!seekRequest || !playerRef.current) return;
    const { time, playDuration = 1.5 } = seekRequest;
    const targetFrame = Math.max(0, Math.min(durationInFrames - 1, Math.round(time * fps)));

    playerRef.current.seekTo(targetFrame);
    if (playDuration > 0) {
      playerRef.current.play();
      const timer = setTimeout(() => {
        if (playerRef.current) {
          playerRef.current.pause();
        }
      }, playDuration * 1000);
      return () => clearTimeout(timer);
    }
  }, [seekRequest, fps, durationInFrames]);

  // Handle audio looping for Review Uncertain mode
  useEffect(() => {
    if (loopRange && playerRef.current) {
      const startFrame = Math.max(0, Math.round(loopRange.start * fps));
      playerRef.current.seekTo(startFrame);
      playerRef.current.play();
    }
  }, [loopRange, fps]);

  const togglePlay = () => {
    if (!playerRef.current) return;
    if (isPlaying) {
      playerRef.current.pause();
    } else {
      playerRef.current.play();
    }
  };

  // Find active caption text for overlay preview
  const activeCaption = captions.find((c) => currentTime >= c.start && currentTime <= c.end);
  const activeCaptionText = activeCaption ? (activeCaption.text || (activeCaption.words?.map(w => w.word).join(' '))) : 'Sample Subtitles';

  return (
    <div
      className={`studio-player-panel ${isStudio ? 'is-studio-mode' : ''}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        minHeight: 0,
        position: 'relative',
        zIndex: 3,
        gap: '10px'
      }}
    >
      {/* Top Frosted Liquid-Glass HUD Pill */}
      {videoUrl && onUpdateStyle && (
        <div style={{ display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
          <FloatingGlassToolbar
            captionStyle={styleSettings}
            onUpdateStyle={onUpdateStyle}
          />
        </div>
      )}

      {/* Center Cinema Monitor Frame */}
      <div style={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {videoUrl ? (
          <div
            className="video-player-container"
            style={{
              height: '100%',
              maxHeight: isStudio ? '540px' : '340px',
              aspectRatio: `${width} / ${height}`,
              maxWidth: '100%',
              position: 'relative',
              background: '#000',
              borderRadius: '16px',
              border: '1px solid rgba(255, 250, 240, 0.12)',
              boxShadow: '0 30px 90px rgba(0, 0, 0, 0.85)',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Player
              ref={playerRef}
              component={CaptionComposition}
              inputProps={{
                captions,
                styleSettings,
                showBaseVideo: true,
                videoUrl,
                onWordClick: (clickedWord) => {
                  if (playerRef.current) playerRef.current.pause();
                  if (onEditWord) {
                    onEditWord(clickedWord);
                  }
                }
              }}
              durationInFrames={durationInFrames}
              compositionWidth={width}
              compositionHeight={height}
              fps={fps}
              style={{
                width: '100%',
                height: '100%'
              }}
              controls={false}
              autoPlay={false}
              loop={false}
            />

            {/* Direct Caption Canvas Dragging Overlay */}
            {onUpdateStyle && (
              <CaptionCanvasOverlay
                captionStyle={styleSettings}
                onUpdateStyle={onUpdateStyle}
                activeCaptionText={activeCaptionText}
              />
            )}
          </div>
        ) : (
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              height: '220px',
              borderRadius: '16px',
              border: '1px solid var(--rim)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              color: 'var(--ink-3)',
              background: 'var(--island)'
            }}
          >
            Upload a video on the left to enable live preview
          </div>
        )}
      </div>

      {/* Bottom Sculpted Transport Capsule */}
      {videoUrl && (
        <div
          className="transport-cap"
          style={{
            position: 'relative',
            zIndex: 5,
            width: '100%',
            maxWidth: '580px',
            height: '38px',
            padding: '0 14px',
            borderRadius: '999px',
            background: 'rgba(24, 24, 30, 0.78)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255, 250, 240, 0.09)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            flexShrink: 0
          }}
        >
          <button
            type="button"
            onClick={togglePlay}
            className="ghost-ic"
            style={{ width: '28px', height: '28px', color: 'var(--ivory)' }}
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? '❚❚' : '▶'}
          </button>

          <div
            className="scrub-rail"
            style={{ flex: 1, height: '4px', borderRadius: '2px', background: 'rgba(255, 255, 255, 0.12)', position: 'relative', cursor: 'pointer' }}
            onClick={(e) => {
              if (!playerRef.current) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              playerRef.current.seekTo(Math.round(ratio * durationInFrames));
            }}
          >
            <div
              className="scrub-fill"
              style={{
                width: `${durationInSeconds > 0 ? Math.min(100, (currentTime / durationInSeconds) * 100) : 0}%`,
                height: '100%',
                borderRadius: '2px',
                background: 'var(--vermilion)'
              }}
            />
            <div
              className="scrub-pin"
              style={{
                position: 'absolute',
                left: `${durationInSeconds > 0 ? Math.min(100, (currentTime / durationInSeconds) * 100) : 0}%`,
                top: '50%',
                transform: 'translate(-50%, -50%)',
                width: '11px',
                height: '11px',
                borderRadius: '50%',
                background: 'var(--ivory)',
                boxShadow: '0 0 0 3px rgba(255, 92, 53, 0.25)'
              }}
            />
          </div>

          <span className="mono" style={{ fontSize: '11.5px', color: 'var(--ink-2)', whiteSpace: 'nowrap' }}>
            {currentTime.toFixed(2)}s / {durationInSeconds.toFixed(2)}s
          </span>
        </div>
      )}
    </div>
  );
}
