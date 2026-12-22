import React, { useState } from 'react';
import ObscuraSelect from './ObscuraSelect';
import {
  Type,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Pin,
  PinOff,
  Minus,
  Plus,
  SunMedium,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Dot
} from 'lucide-react';

const QUICK_SWATCHES = [
  { name: 'White', value: '#ffffff' },
  { name: 'Yellow', value: '#facc15' },
  { name: 'Cyan', value: '#38bdf8' },
  { name: 'Lime', value: '#a3e635' },
  { name: 'Orange', value: '#fb923c' }
];

export default function FloatingGlassToolbar({
  captionStyle = {},
  onUpdateStyle,
  availableFonts = []
}) {
  const [isPinned, setIsPinned] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);

  // Defaults
  const fontFamily = captionStyle.fontFamily || 'Noto Sans Devanagari';
  const fontSizePercent = captionStyle.fontSizePercent !== undefined ? Number(captionStyle.fontSizePercent) : 5.5;
  const textColor = captionStyle.textColor || '#ffffff';
  const highlightColor = captionStyle.highlightColor || '#facc15';
  const opacity = captionStyle.opacity !== undefined ? Number(captionStyle.opacity) : 1.0;
  const textAlign = captionStyle.textAlign || 'center';
  const isBold = captionStyle.bold !== undefined ? Boolean(captionStyle.bold) : true;
  const isItalic = Boolean(captionStyle.italic);
  const isUppercase = Boolean(captionStyle.uppercase);
  const position = captionStyle.position || 'bottom';

  const updateProp = (key, val) => {
    if (!onUpdateStyle) return;
    onUpdateStyle({
      ...captionStyle,
      [key]: val
    });
  };

  const handleFontSizeStep = (delta) => {
    const nextVal = Math.max(3.0, Math.min(10.0, Math.round((fontSizePercent + delta) * 10) / 10));
    updateProp('fontSizePercent', nextVal);
  };

  const setPositionPreset = (pos) => {
    // Top: Y=12%, Center: Y=50%, Bottom: Y=82%
    const posY = pos === 'top' ? 12 : pos === 'center' ? 50 : 82;
    onUpdateStyle({
      ...captionStyle,
      position: pos,
      posX: 50,
      posY,
      verticalOffset: 0
    });
  };

  return (
    <div
      className={`floating-glass-toolbar glass-hud ${isPinned ? 'is-pinned' : 'is-floating'}`}
      data-testid="floating-glass-toolbar"
      style={{
        position: 'relative',
        zIndex: 20
      }}
    >
      {/* 1. Font Family Dropdown (Custom Obscura Pill) */}
      <div className="toolbar-group">
        <ObscuraSelect
          value={fontFamily}
          onChange={(val) => updateProp('fontFamily', val)}
          testId="toolbar-font-select"
          title="Select Font Family"
          pill={true}
          previewFont={true}
          options={[
            { value: 'Noto Sans Devanagari', label: 'Noto Sans Devanagari', badge: 'Hindi' },
            { value: 'Poppins', label: 'Poppins', badge: 'Hindi' },
            { value: 'Montserrat', label: 'Montserrat' },
            { value: 'Inter', label: 'Inter' },
            { value: 'Rozha One', label: 'Rozha One', badge: 'Hindi' },
            { value: 'Hind', label: 'Hind', badge: 'Hindi' },
            ...availableFonts.map((f) => ({ value: f.name || f, label: f.name || f }))
          ]}
        />
      </div>

      <div className="toolbar-divider" />

      {/* 2. Font Size Stepper (- / +) */}
      <div className="toolbar-group font-size-group">
        <button
          type="button"
          className="toolbar-step-btn"
          onClick={() => handleFontSizeStep(-0.5)}
          title="Decrease font size (-0.5%)"
          data-testid="toolbar-font-minus"
        >
          <Minus className="w-3 h-3" />
        </button>
        <span className="toolbar-val-display mono" title="Font size (% of video height)">
          {fontSizePercent.toFixed(1)}%
        </span>
        <button
          type="button"
          className="toolbar-step-btn"
          onClick={() => handleFontSizeStep(0.5)}
          title="Increase font size (+0.5%)"
          data-testid="toolbar-font-plus"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>

      <div className="toolbar-divider" />

      {/* 3. Compact Text & Highlight Color Swatches */}
      <div className="toolbar-group color-group" style={{ gap: '6px' }}>
        <input
          type="color"
          value={textColor}
          onChange={(e) => updateProp('textColor', e.target.value)}
          className="toolbar-color-dot"
          title={`Text Color (${textColor})`}
          data-testid="toolbar-text-color"
        />
        <input
          type="color"
          value={highlightColor}
          onChange={(e) => updateProp('highlightColor', e.target.value)}
          className="toolbar-color-dot"
          title={`Highlight Color (${highlightColor})`}
          data-testid="toolbar-highlight-color"
        />
      </div>

      <div className="toolbar-divider" />

      {/* 6. Alignment Segmented */}
      <div className="toolbar-btn-segmented">
        <button
          type="button"
          className={`toolbar-btn-icon ${textAlign === 'left' ? 'is-active' : ''}`}
          onClick={() => updateProp('textAlign', 'left')}
          title="Align Left"
          data-testid="toolbar-align-left"
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className={`toolbar-btn-icon ${textAlign === 'center' ? 'is-active' : ''}`}
          onClick={() => updateProp('textAlign', 'center')}
          title="Align Center"
          data-testid="toolbar-align-center"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className={`toolbar-btn-icon ${textAlign === 'right' ? 'is-active' : ''}`}
          onClick={() => updateProp('textAlign', 'right')}
          title="Align Right"
          data-testid="toolbar-align-right"
        >
          <AlignRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="toolbar-divider" />

      {/* 7. Text Formatting (Bold, Italic, Uppercase) */}
      <div className="toolbar-btn-segmented">
        <button
          type="button"
          className={`toolbar-btn-icon ${isBold ? 'is-active' : ''}`}
          onClick={() => updateProp('bold', !isBold)}
          title="Toggle Bold"
          data-testid="toolbar-bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className={`toolbar-btn-icon ${isItalic ? 'is-active' : ''}`}
          onClick={() => updateProp('italic', !isItalic)}
          title="Toggle Italic"
          data-testid="toolbar-italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          className={`toolbar-btn-icon ${isUppercase ? 'is-active' : ''}`}
          onClick={() => updateProp('uppercase', !isUppercase)}
          title="Toggle Uppercase"
          data-testid="toolbar-uppercase"
        >
          <span style={{ fontSize: '11px', fontWeight: 800 }}>TT</span>
        </button>
      </div>

      <div className="toolbar-divider" />

      {/* 8. Position Presets */}
      <div className="toolbar-btn-segmented">
        <button
          type="button"
          className={`toolbar-btn-icon ${position === 'top' ? 'is-active' : ''}`}
          onClick={() => setPositionPreset('top')}
          title="Position: Top"
          data-testid="toolbar-pos-top"
        >
          <ArrowUp className="w-3 h-3" />
        </button>
        <button
          type="button"
          className={`toolbar-btn-icon ${position === 'center' ? 'is-active' : ''}`}
          onClick={() => setPositionPreset('center')}
          title="Position: Center"
          data-testid="toolbar-pos-center"
        >
          <Dot className="w-4 h-4" />
        </button>
        <button
          type="button"
          className={`toolbar-btn-icon ${position === 'bottom' ? 'is-active' : ''}`}
          onClick={() => setPositionPreset('bottom')}
          title="Position: Bottom"
          data-testid="toolbar-pos-bottom"
        >
          <ArrowDown className="w-3 h-3" />
        </button>
      </div>

      <div className="toolbar-divider" />

      {/* 9. Pin / Unpin Toolbar */}
      <button
        type="button"
        className={`toolbar-btn-pin ${isPinned ? 'is-pinned' : ''}`}
        onClick={() => setIsPinned(!isPinned)}
        title={isPinned ? 'Unpin toolbar (float near caption)' : 'Pin toolbar to top of preview'}
        data-testid="toolbar-pin-btn"
      >
        {isPinned ? <PinOff className="w-3.5 h-3.5 text-amber-300" /> : <Pin className="w-3.5 h-3.5 text-slate-400" />}
      </button>
    </div>
  );
}
