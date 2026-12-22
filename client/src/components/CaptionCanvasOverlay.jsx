import React, { useState, useRef, useEffect, useCallback } from 'react';

/**
 * CaptionCanvasOverlay
 * Direct drag-and-reposition overlay over the Remotion player.
 * Features:
 * - Draggable bounding box centered at (posX%, posY%)
 * - Snap guides at X=50% (center), Y=50% (center), X=10%/90% (safe margins), Y=10%/90% (safe margins)
 * - Persists coordinates as percentages (0-100%) so preview and export match resolution-independently
 */
export default function CaptionCanvasOverlay({
  captionStyle = {},
  onUpdateStyle,
  activeCaptionText = 'Sample Caption',
  isEditing = false
}) {
  const containerRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragPos, setDragPos] = useState(null); // { x: number, y: number } in %
  const [snapGuides, setSnapGuides] = useState({ x: null, y: null });
  const [isHovered, setIsHovered] = useState(false);

  // Compute effective coordinates from props or style defaults
  const propPosX = captionStyle.posX !== undefined ? Number(captionStyle.posX) : 50;
  const propPosY = captionStyle.posY !== undefined
    ? Number(captionStyle.posY)
    : (captionStyle.position === 'top' ? 12 : captionStyle.position === 'center' ? 50 : 82);

  const currentX = dragPos ? dragPos.x : propPosX;
  const currentY = dragPos ? dragPos.y : propPosY;

  const handlePointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
    setDragPos({ x: propPosX, y: propPosY });
  };

  const handlePointerMove = useCallback((e) => {
    if (!isDragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    let rawX = ((e.clientX - rect.left) / rect.width) * 100;
    let rawY = ((e.clientY - rect.top) / rect.height) * 100;

    // Clamp inside boundaries (safe limits 5% to 95%)
    rawX = Math.max(5, Math.min(95, rawX));
    rawY = Math.max(5, Math.min(95, rawY));

    let snapX = null;
    let snapY = null;

    // Snap to Center X (50%)
    if (Math.abs(rawX - 50) < 2.5) {
      rawX = 50;
      snapX = { pos: 50, label: 'Center (50%)' };
    } else if (Math.abs(rawX - 10) < 2.0) {
      // Left Safe Margin (10%)
      rawX = 10;
      snapX = { pos: 10, label: 'Safe Margin (10%)' };
    } else if (Math.abs(rawX - 90) < 2.0) {
      // Right Safe Margin (90%)
      rawX = 90;
      snapX = { pos: 90, label: 'Safe Margin (90%)' };
    }

    // Snap to Center Y (50%)
    if (Math.abs(rawY - 50) < 2.5) {
      rawY = 50;
      snapY = { pos: 50, label: 'Center (50%)' };
    } else if (Math.abs(rawY - 10) < 2.0) {
      // Top Safe Margin (10%)
      rawY = 10;
      snapY = { pos: 10, label: 'Top Safe Margin (10%)' };
    } else if (Math.abs(rawY - 82) < 2.0) {
      // Default Bottom Preset (82%)
      rawY = 82;
      snapY = { pos: 82, label: 'Bottom Preset (82%)' };
    } else if (Math.abs(rawY - 90) < 2.0) {
      // Bottom Margin (90%)
      rawY = 90;
      snapY = { pos: 90, label: 'Safe Margin (90%)' };
    }

    setSnapGuides({ x: snapX, y: snapY });
    setDragPos({
      x: Math.round(rawX * 10) / 10,
      y: Math.round(rawY * 10) / 10
    });
  }, [isDragging]);

  const handlePointerUp = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);
    setSnapGuides({ x: null, y: null });

    if (dragPos && onUpdateStyle) {
      onUpdateStyle({
        ...captionStyle,
        posX: dragPos.x,
        posY: dragPos.y,
        // When dragged to custom location, keep track of preset or custom
        position: dragPos.y < 25 ? 'top' : dragPos.y > 75 ? 'bottom' : 'center'
      });
    }
    setDragPos(null);
  }, [isDragging, dragPos, captionStyle, onUpdateStyle]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      return () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
      };
    }
  }, [isDragging, handlePointerMove, handlePointerUp]);

  return (
    <div
      ref={containerRef}
      className="caption-canvas-overlay"
      data-testid="caption-canvas-overlay"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        pointerEvents: 'none',
        zIndex: 25,
        overflow: 'hidden'
      }}
    >
      {/* Snap Guides: Vertical */}
      {snapGuides.x && (
        <div
          className="snap-guide-line vertical"
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${snapGuides.x.pos}%`,
            width: '1px',
            backgroundColor: '#38bdf8',
            boxShadow: '0 0 8px rgba(56, 189, 248, 0.8)',
            zIndex: 30,
            pointerEvents: 'none'
          }}
        >
          <span
            style={{
              position: 'absolute',
              top: '8px',
              left: '4px',
              fontSize: '10px',
              fontFamily: 'monospace',
              color: '#38bdf8',
              backgroundColor: 'rgba(15, 23, 42, 0.85)',
              padding: '1px 4px',
              borderRadius: '2px',
              whiteSpace: 'nowrap'
            }}
          >
            {snapGuides.x.label}
          </span>
        </div>
      )}

      {/* Snap Guides: Horizontal */}
      {snapGuides.y && (
        <div
          className="snap-guide-line horizontal"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: `${snapGuides.y.pos}%`,
            height: '1px',
            backgroundColor: '#e5b869',
            boxShadow: '0 0 8px rgba(229, 184, 105, 0.8)',
            zIndex: 30,
            pointerEvents: 'none'
          }}
        >
          <span
            style={{
              position: 'absolute',
              left: '8px',
              top: '4px',
              fontSize: '10px',
              fontFamily: 'monospace',
              color: '#e5b869',
              backgroundColor: 'rgba(15, 23, 42, 0.85)',
              padding: '1px 4px',
              borderRadius: '2px',
              whiteSpace: 'nowrap'
            }}
          >
            {snapGuides.y.label}
          </span>
        </div>
      )}

      {/* Draggable Caption Box Handle */}
      <div
        className={`caption-drag-box ${isDragging ? 'is-dragging' : ''} ${isHovered ? 'is-hovered' : ''}`}
        onPointerDown={handlePointerDown}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        title="Click and drag to reposition subtitles on canvas"
        data-testid="caption-drag-handle"
        style={{
          position: 'absolute',
          left: `${currentX}%`,
          top: `${currentY}%`,
          transform: 'translate(-50%, -50%)',
          minWidth: '160px',
          maxWidth: '85%',
          minHeight: '36px',
          padding: '6px 12px',
          border: isDragging
            ? '1.5px dashed #e5b869'
            : isHovered
            ? '1.5px dashed #38bdf8'
            : '1px dashed rgba(255, 255, 255, 0.25)',
          backgroundColor: isDragging
            ? 'rgba(229, 184, 105, 0.12)'
            : isHovered
            ? 'rgba(56, 189, 248, 0.08)'
            : 'transparent',
          borderRadius: '6px',
          cursor: isDragging ? 'grabbing' : 'grab',
          pointerEvents: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          userSelect: 'none',
          transition: isDragging ? 'none' : 'border-color 0.15s, background-color 0.15s'
        }}
      >
        <div
          style={{
            fontSize: '10px',
            fontFamily: 'system-ui, sans-serif',
            color: isDragging ? '#e5b869' : '#94a3b8',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            opacity: isHovered || isDragging ? 1 : 0.6
          }}
        >
          <span style={{ fontWeight: 600 }}>Drag position</span>
          <span style={{ fontFamily: 'monospace' }}>
            X:{currentX.toFixed(0)}% Y:{currentY.toFixed(0)}%
          </span>
        </div>
      </div>
    </div>
  );
}
