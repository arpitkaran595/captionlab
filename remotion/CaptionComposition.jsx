import React from 'react';
import { useCurrentFrame, useVideoConfig, Video, spring, interpolate } from 'remotion';

// Import local bundled offline fonts
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/700.css';
import '@fontsource/hind/400.css';
import '@fontsource/hind/700.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/700.css';
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/700.css';
import '@fontsource/rozha-one/400.css';

function hexToRgba(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') return `rgba(0,0,0,${alpha})`;
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  const num = parseInt(c, 16);
  if (isNaN(num)) return `rgba(0,0,0,${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function CaptionComposition({
  captions = [],
  styleSettings = {},
  showBaseVideo = false,
  videoUrl = null,
  onWordClick = null
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const currentTime = frame / fps;

  // Find active caption cue
  const activeCaption = captions.find(
    (c) => currentTime >= c.start && currentTime <= c.end
  );

  // Style Settings & Defaults
  const fontFamily = styleSettings.fontFamily || 'Noto Sans Devanagari';
  const fontSizePercent = Number(styleSettings.fontSizePercent) || 4.5; // % of frame height
  const fontSizePx = Math.max(14, Math.round((height * fontSizePercent) / 100));

  const textAlign = styleSettings.textAlign || 'center';
  const position = styleSettings.position || 'bottom'; // 'bottom' | 'center' | 'top'
  const verticalOffset = Number(styleSettings.verticalOffset) || 0; // % offset (-20% to +20%)

  const textColor = styleSettings.textColor || '#ffffff';
  const highlightColor = styleSettings.highlightColor || '#38bdf8';

  const hasStroke = styleSettings.stroke !== undefined ? Boolean(styleSettings.stroke) : (styleSettings.hasStroke !== undefined ? Boolean(styleSettings.hasStroke) : false);
  const strokeColor = styleSettings.strokeColor || '#000000';
  const strokeWidth = styleSettings.strokeWidth !== undefined ? Number(styleSettings.strokeWidth) : 2;

  const hasBackgroundBox = Boolean(styleSettings.backgroundBox);
  const backgroundColor = styleSettings.backgroundColor || '#000000';
  const backgroundOpacity = styleSettings.backgroundOpacity !== undefined ? Number(styleSettings.backgroundOpacity) : 0.7;
  const backgroundPadding = styleSettings.backgroundPadding !== undefined ? Number(styleSettings.backgroundPadding) : 12;
  const borderRadius = styleSettings.borderRadius !== undefined ? Number(styleSettings.borderRadius) : 8;

  const lineSpacing = styleSettings.lineSpacing !== undefined ? Number(styleSettings.lineSpacing) : 1.35;
  const isUppercase = Boolean(styleSettings.uppercase);
  const isBold = styleSettings.bold !== undefined ? Boolean(styleSettings.bold) : true;
  const isItalic = Boolean(styleSettings.italic);
  const captionOpacity = styleSettings.opacity !== undefined ? Math.max(0.05, Math.min(1.0, Number(styleSettings.opacity))) : 1.0;

  // Animations: 'none' | 'fade' | 'pop' | 'slide-up' | 'karaoke' | 'typewriter'
  const animation = styleSettings.animation || (styleSettings.preset === 'active-highlight' ? 'karaoke' : 'none');
  const animationSpeed = styleSettings.animationSpeed || 'normal'; // 'slow' | 'normal' | 'fast'
  const speedMult = animationSpeed === 'slow' ? 0.7 : animationSpeed === 'fast' ? 1.4 : 1.0;

  // Remotion Animation Drivers
  let animOpacity = 1;
  let animScale = 1;
  let animTranslateY = 0;

  if (activeCaption) {
    const captionStartFrame = Math.round(activeCaption.start * fps);
    const captionEndFrame = Math.round(activeCaption.end * fps);
    const relFrame = Math.max(0, frame - captionStartFrame);
    const remainingFrames = Math.max(0, captionEndFrame - frame);

    if (animation === 'fade') {
      const fadeInDur = Math.max(2, Math.round(6 / speedMult));
      const fadeOutDur = Math.max(2, Math.round(5 / speedMult));
      const inOp = interpolate(relFrame, [0, fadeInDur], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp'
      });
      const outOp = interpolate(remainingFrames, [0, fadeOutDur], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp'
      });
      animOpacity = Math.min(inOp, outOp);
    } else if (animation === 'pop') {
      const spr = spring({
        frame: relFrame,
        fps,
        config: {
          damping: 12,
          mass: 0.5,
          stiffness: 160 * speedMult
        }
      });
      animScale = interpolate(spr, [0, 1], [0.85, 1.0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp'
      });
    } else if (animation === 'bounce') {
      const spr = spring({
        frame: relFrame,
        fps,
        config: {
          damping: 7,
          mass: 0.45,
          stiffness: 240 * speedMult
        }
      });
      animScale = interpolate(spr, [0, 1], [0.72, 1.0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp'
      });
    } else if (animation === 'slide-up') {
      const spr = spring({
        frame: relFrame,
        fps,
        config: {
          damping: 14,
          mass: 0.6,
          stiffness: 150 * speedMult
        }
      });
      animTranslateY = interpolate(spr, [0, 1], [22, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp'
      });
    }
  }

  // Text Shadow & Stroke
  const textShadowStyle = hasStroke
    ? `
      -${strokeWidth}px -${strokeWidth}px 0 ${strokeColor},
       ${strokeWidth}px -${strokeWidth}px 0 ${strokeColor},
      -${strokeWidth}px  ${strokeWidth}px 0 ${strokeColor},
       ${strokeWidth}px  ${strokeWidth}px 0 ${strokeColor},
       0 2px 8px rgba(0,0,0,0.85)
    `
    : '0 2px 8px rgba(0,0,0,0.9)';

  // Positioning Coordinates (Explicit posX / posY takes priority over position preset)
  const hasExplicitCoords = styleSettings.posX !== undefined && styleSettings.posY !== undefined;
  const posX = hasExplicitCoords ? Number(styleSettings.posX) : 50;
  const posY = hasExplicitCoords ? Number(styleSettings.posY) : (position === 'top' ? (8 + verticalOffset) : position === 'center' ? (50 + verticalOffset) : (88 - verticalOffset));

  const positionStyles = {
    position: 'absolute',
    display: 'flex',
    justifyContent:
      textAlign === 'left' ? 'flex-start' : textAlign === 'right' ? 'flex-end' : 'center',
    alignItems: 'center',
    boxSizing: 'border-box',
    pointerEvents: 'none',
    opacity: animOpacity * captionOpacity,
    transition: 'none'
  };

  if (hasExplicitCoords) {
    positionStyles.left = `${posX}%`;
    positionStyles.top = `${posY}%`;
    positionStyles.width = '90%';
    const xAnchor = textAlign === 'left' ? '0%' : textAlign === 'right' ? '-100%' : '-50%';
    positionStyles.transform = `translate(${xAnchor}, -50%) translateY(${animTranslateY}px) scale(${animScale})`;
  } else {
    positionStyles.left = '5%';
    positionStyles.width = '90%';
    if (position === 'top') {
      positionStyles.top = `${Math.max(2, 8 + verticalOffset)}%`;
      positionStyles.transform = `translateY(${animTranslateY}px) scale(${animScale})`;
    } else if (position === 'center') {
      positionStyles.top = `${50 + verticalOffset}%`;
      positionStyles.transform = `translateY(-50%) translateY(${animTranslateY}px) scale(${animScale})`;
    } else {
      // bottom
      positionStyles.bottom = `${Math.max(2, 8 - verticalOffset)}%`;
      positionStyles.transform = `translateY(${animTranslateY}px) scale(${animScale})`;
    }
  }

  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        pointerEvents: 'none',
        background: 'transparent'
      }}
    >
      {/* Base video in preview mode */}
      {showBaseVideo && videoUrl && (
        <Video
          src={videoUrl}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'contain'
          }}
        />
      )}

      {/* Caption Content Cue */}
      {activeCaption && (
        <div style={positionStyles}>
          <div
            style={{
              maxWidth: '92%',
              fontFamily: `'${fontFamily}', 'Noto Sans Devanagari', sans-serif`,
              fontSize: `${fontSizePx}px`,
              lineHeight: lineSpacing,
              textAlign,
              textTransform: isUppercase ? 'uppercase' : 'none',
              wordWrap: 'break-word',
              overflowWrap: 'break-word',
              whiteSpace: 'normal',
              color: textColor,
              fontWeight: isBold ? 800 : 500,
              fontStyle: isItalic ? 'italic' : 'normal',
              textShadow: textShadowStyle,
              WebkitTextStroke: hasStroke ? `${strokeWidth}px ${strokeColor}` : 'none',
              paintOrder: 'stroke fill',
              backgroundColor: hasBackgroundBox
                ? hexToRgba(backgroundColor, backgroundOpacity)
                : 'transparent',
              padding: hasBackgroundBox ? `${backgroundPadding}px ${backgroundPadding * 1.5}px` : '4px 10px',
              borderRadius: hasBackgroundBox ? `${borderRadius}px` : '4px',
              zIndex: 10,
              pointerEvents: onWordClick ? 'auto' : 'none',
              transformOrigin: 'center bottom'
            }}
          >
            {activeCaption.words && activeCaption.words.length > 0 ? (
              activeCaption.words.map((w, idx) => {
                const isCurrent = currentTime >= w.start && currentTime <= w.end;
                const isPast = currentTime > w.end;
                const isFuture = currentTime < w.start;

                // Karaoke & Typewriter Behavior
                const isKaraokeActive =
                  animation === 'karaoke' ||
                  styleSettings.preset === 'active-highlight' ||
                  styleSettings.useWordHighlight;

                let wordColor = textColor;
                let wordScale = 'scale(1)';

                if (isKaraokeActive) {
                  if (isCurrent) {
                    wordColor = highlightColor;
                    wordScale = 'scale(1.08)';
                  } else if (isPast) {
                    wordColor = textColor;
                  }
                }

                // Typewriter: future words are invisible
                let wordOpacity = 1;
                if (animation === 'typewriter') {
                  wordOpacity = isFuture ? 0 : 1;
                }

                const wordText =
                  styleSettings.scriptMode === 'roman'
                    ? (w.word_roman || w.word)
                    : w.word;

                const wordGapPx = Math.max(12, Math.round(fontSizePx * 0.30));

                return (
                  <span
                    key={w.id || `${w.start}-${w.end}-${idx}`}
                    onClick={(e) => {
                      if (onWordClick) {
                        e.stopPropagation();
                        onWordClick(w);
                      }
                    }}
                    style={{
                      display: 'inline-block',
                      marginRight: idx < activeCaption.words.length - 1 ? `${wordGapPx}px` : 0,
                      color: wordColor,
                      opacity: wordOpacity,
                      transform: wordScale,
                      transition:
                        animation === 'karaoke'
                          ? 'color 0.08s ease, transform 0.08s ease'
                          : 'none',
                      cursor: onWordClick ? 'pointer' : 'default',
                      textDecoration: isCurrent && onWordClick ? 'underline' : 'none'
                    }}
                    title={
                      onWordClick
                        ? `Click to edit: "${wordText}" (${w.start.toFixed(2)}s - ${w.end.toFixed(2)}s)`
                        : undefined
                    }
                  >
                    {wordText}
                  </span>
                );
              })
            ) : (
              <span>
                {styleSettings.scriptMode === 'roman'
                  ? (activeCaption.text_roman || activeCaption.text)
                  : activeCaption.text}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
