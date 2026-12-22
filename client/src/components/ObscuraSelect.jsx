import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export default function ObscuraSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  testId,
  title,
  pill = false,
  previewFont = false
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value) || { value, label: value || placeholder };

  return (
    <div ref={wrapRef} className="obscura-select-wrap" style={{ position: 'relative', display: 'inline-block', width: pill ? 'auto' : '100%' }}>
      <button
        type="button"
        value={value}
        data-testid={testId}
        title={title}
        onClick={() => setOpen((v) => !v)}
        className={`obscura-select-trigger ${pill ? 'is-pill' : ''}`}
      >
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontFamily: previewFont ? `'${selected.value}', sans-serif` : undefined
          }}
        >
          {selected.label}
        </span>
        <ChevronDown className="w-3.5 h-3.5" style={{ color: 'var(--ink-3)', flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 140ms ease' }} />
      </button>

      {open && (
        <div className="obscura-select-menu" role="listbox">
          {options.map((opt) => {
            const isSel = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSel}
                className={`obscura-select-item ${isSel ? 'is-selected' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span
                  style={{
                    fontFamily: previewFont ? `'${opt.value}', sans-serif` : undefined,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {opt.label}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  {opt.badge && <span className="obscura-select-badge">{opt.badge}</span>}
                  {isSel && <Check className="w-3.5 h-3.5" style={{ color: 'var(--vermilion)' }} />}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
