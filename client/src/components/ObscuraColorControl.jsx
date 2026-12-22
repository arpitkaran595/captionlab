import React, { useState, useEffect, useRef } from 'react';
import { Pipette } from 'lucide-react';

const CURATED_SWATCHES = [
  '#ffffff',
  '#f6f2ea',
  '#facc15',
  '#ff5c35',
  '#2ce59b',
  '#f2b84b',
  '#38bdf8',
  '#09090b'
];

export default function ObscuraColorControl({
  label,
  value = '#ffffff',
  onChange,
  testId
}) {
  const normalizedValue = (value || '#ffffff').toUpperCase();
  const [hexDraft, setHexDraft] = useState(normalizedValue);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const wrapRef = useRef(null);
  const nativeColorRef = useRef(null);

  useEffect(() => {
    setHexDraft((value || '#ffffff').toUpperCase());
  }, [value]);

  useEffect(() => {
    if (!popoverOpen) return;
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setPopoverOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [popoverOpen]);

  const commitHex = (raw) => {
    let clean = raw.trim().replace(/[^0-9a-fA-F#]/g, '');
    if (!clean.startsWith('#')) clean = `#${clean}`;
    if (/^#[0-9a-fA-F]{6}$/.test(clean)) {
      onChange(clean.toLowerCase());
      setHexDraft(clean.toUpperCase());
    } else if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
      const expanded = `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
      onChange(expanded.toLowerCase());
      setHexDraft(expanded.toUpperCase());
    } else {
      setHexDraft(normalizedValue);
    }
  };

  const handleEyedropper = async () => {
    if (typeof window !== 'undefined' && 'EyeDropper' in window) {
      try {
        const dropper = new window.EyeDropper();
        const result = await dropper.open();
        if (result?.sRGBHex) {
          onChange(result.sRGBHex.toLowerCase());
          return;
        }
      } catch (e) {
        // User cancelled EyeDropper or unsupported context
        if (e?.name === 'AbortError') return;
      }
    }
    if (nativeColorRef.current) {
      nativeColorRef.current.click();
    }
  };

  return (
    <div ref={wrapRef} className="obscura-color-field" style={{ position: 'relative' }}>
      {label && (
        <label className="settings-field-label" style={{ marginBottom: '6px', display: 'block' }}>
          {label}
        </label>
      )}

      <div className="obscura-color-bar">
        <button
          type="button"
          className="obscura-color-swatch-btn"
          style={{ backgroundColor: value || '#ffffff' }}
          onClick={() => setPopoverOpen((v) => !v)}
          title="Open color swatches & spectrum"
        />

        <input
          type="text"
          value={hexDraft}
          maxLength={7}
          spellCheck={false}
          data-testid={testId ? `${testId}-hex` : undefined}
          onChange={(e) => {
            const v = e.target.value.toUpperCase();
            setHexDraft(v);
            if (/^#[0-9A-F]{6}$/.test(v)) {
              onChange(v.toLowerCase());
            }
          }}
          onBlur={() => commitHex(hexDraft)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitHex(hexDraft);
              e.currentTarget.blur();
            }
          }}
          className="obscura-color-hex-input mono"
          aria-label={`${label || 'Color'} hex code`}
        />

        <button
          type="button"
          className="ghost-ic obscura-pipette-btn"
          onClick={handleEyedropper}
          title="Color Pencil / Eyedropper — sample any color from screen"
          data-testid={testId ? `${testId}-pipette` : undefined}
        >
          <Pipette className="w-3.5 h-3.5" />
        </button>

        {/* Native color input fallback for fine tuning / automated tests */}
        <input
          ref={nativeColorRef}
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(value || '') ? value : '#ffffff'}
          onChange={(e) => onChange(e.target.value)}
          data-testid={testId}
          aria-hidden="true"
          tabIndex={-1}
          style={{
            position: 'absolute',
            opacity: 0,
            width: '1px',
            height: '1px',
            pointerEvents: 'none'
          }}
        />
      </div>

      {popoverOpen && (
        <div className="obscura-color-popover">
          <div className="obscura-swatch-grid">
            {CURATED_SWATCHES.map((sw) => {
              const isCur = (value || '').toLowerCase() === sw;
              return (
                <button
                  key={sw}
                  type="button"
                  className={`obscura-swatch-chip ${isCur ? 'is-active' : ''}`}
                  style={{ backgroundColor: sw }}
                  onClick={() => {
                    onChange(sw);
                    setPopoverOpen(false);
                  }}
                  title={sw.toUpperCase()}
                />
              );
            })}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '8px', borderTop: '1px solid var(--rim)', marginTop: '8px' }}>
            <span style={{ fontSize: '11px', color: 'var(--ink-2)' }}>Spectrum wheel</span>
            <button
              type="button"
              className="tactile-btn"
              style={{ height: '26px', fontSize: '11px', padding: '0 10px' }}
              onClick={() => {
                if (nativeColorRef.current) nativeColorRef.current.click();
              }}
            >
              Open Picker
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
