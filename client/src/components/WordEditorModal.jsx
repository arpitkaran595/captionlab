import React, { useState, useEffect, useRef } from 'react';
import { transliterateDevanagariToHinglish } from '../utils/transliterate';

export default function WordEditorModal({
  isOpen,
  word,
  wordIndex,
  totalWords,
  nextWord,
  onSave,
  onSplit,
  onMergeNext,
  onDelete,
  onAddAfter,
  onClose,
  scriptMode = 'devanagari'
}) {
  const [editText, setEditText] = useState('');
  const [rememberFix, setRememberFix] = useState(false);
  const [showSplit, setShowSplit] = useState(false);
  const [splitPart1, setSplitPart1] = useState('');
  const [splitPart2, setSplitPart2] = useState('');
  const [showAddAfter, setShowAddAfter] = useState(false);
  const [newAfterWord, setNewAfterWord] = useState('');

  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleGlobalKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (word) {
      const initialText = scriptMode === 'roman'
        ? (word.word_roman || transliterateDevanagariToHinglish(word.word))
        : (word.word || '');
      setEditText(initialText);
      setRememberFix(false);
      setShowSplit(false);
      setSplitPart1('');
      setSplitPart2('');
      setShowAddAfter(false);
      setNewAfterWord('');
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 50);
    }
  }, [word, isOpen, scriptMode]);

  if (!isOpen || !word) return null;

  const originalWord = word.original_word || word.word;
  const isEdited = word.edited || editText !== originalWord;
  const confPct = Math.round((word.probability ?? 1) * 100);

  const handleSave = (e) => {
    e && e.preventDefault();
    const trimmed = editText.trim();
    if (!trimmed) return;

    if (scriptMode === 'roman') {
      onSave({
        ...word,
        word_roman: trimmed,
        original_word: originalWord,
        edited: true
      }, rememberFix, originalWord, trimmed);
    } else {
      onSave({
        ...word,
        word: trimmed,
        original_word: originalWord,
        edited: trimmed !== originalWord || !!word.edited
      }, rememberFix, originalWord, trimmed);
    }
    onClose();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !showSplit && !showAddAfter) {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const handleExecuteSplit = (e) => {
    e && e.preventDefault();
    const p1 = splitPart1.trim();
    const p2 = splitPart2.trim();
    if (!p1 || !p2) return;
    onSplit(p1, p2, rememberFix);
    onClose();
  };

  const handleExecuteAddAfter = (e) => {
    e && e.preventDefault();
    const w = newAfterWord.trim();
    if (!w) return;
    onAddAfter(w);
    onClose();
  };

  return (
    <div
      className="modal-backdrop word-editor-modal"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(2px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '16px'
      }}
    >
      <div
        className="card-panel"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        style={{
          width: '100%',
          maxWidth: '460px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)',
          border: '1px solid #3b82f6',
          borderRadius: '10px',
          background: '#111726'
        }}
      >
        {/* Modal Header */}
        <div className="card-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="card-title" style={{ fontSize: '13px' }}>Edit Word</span>
            <span
              className="upload-file-badge"
              style={{ fontSize: '9px', padding: '1px 6px', color: '#60a5fa' }}
            >
              Word #{wordIndex + 1} of {totalWords}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-control btn-secondary"
            style={{ padding: '2px 8px', fontSize: '12px', lineHeight: 1 }}
          >
            ✕
          </button>
        </div>

        <div className="card-body" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Metadata Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '11px',
              color: '#94a3b8',
              padding: '6px 10px',
              background: '#0d1320',
              borderRadius: '6px',
              fontFamily: 'monospace'
            }}
          >
            <span>Time: <strong style={{ color: '#38bdf8' }}>{word.start.toFixed(2)}s</strong> – <strong style={{ color: '#38bdf8' }}>{word.end.toFixed(2)}s</strong> ({(word.end - word.start).toFixed(2)}s)</span>
            <span
              style={{
                padding: '2px 6px',
                borderRadius: '4px',
                fontWeight: 600,
                background: confPct >= 80 ? 'rgba(16, 185, 129, 0.2)' : confPct >= 60 ? 'rgba(59, 130, 246, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                color: confPct >= 80 ? '#34d399' : confPct >= 60 ? '#93c5fd' : '#fcd34d'
              }}
            >
              {confPct}% confidence
            </span>
          </div>

          {/* Original Word note if previously edited */}
          {word.edited && (
            <div style={{ fontSize: '11px', color: '#94a3b8' }}>
              Original transcribed text: <strong style={{ color: '#f8fafc' }}>{originalWord}</strong>
            </div>
          )}

          {/* Word Edit Input */}
          {!showSplit && !showAddAfter && (
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ fontSize: '11px', color: '#cbd5e1' }}>
                  Word Text (Timings will never change)
                </label>
                <input
                  ref={inputRef}
                  type="text"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="form-input word-editor-input"
                  style={{
                    fontSize: '16px',
                    fontWeight: 600,
                    padding: '8px 12px',
                    background: '#0d1320',
                    border: '1px solid #3b82f6',
                    color: '#ffffff',
                    borderRadius: '6px'
                  }}
                  placeholder="Enter word text..."
                />
              </div>

              {/* Remember this fix checkbox */}
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '11px',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                  userSelect: 'none',
                  padding: '2px 0'
                }}
              >
                <input
                  type="checkbox"
                  checked={rememberFix}
                  onChange={(e) => setRememberFix(e.target.checked)}
                  style={{ accentColor: '#3b82f6', width: '14px', height: '14px', cursor: 'pointer' }}
                />
                <span>
                  <strong>Remember this fix</strong> (save <code style={{ color: '#93c5fd' }}>"{originalWord}" → "{editText.trim() || '...'}"</code> to Personal Glossary)
                </span>
              </label>

              {/* Save & Cancel Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-control btn-secondary"
                  style={{ padding: '6px 14px', fontSize: '12px' }}
                >
                  Cancel (Esc)
                </button>
                <button
                  type="submit"
                  className="btn-control btn-primary"
                  style={{ padding: '6px 16px', fontSize: '12px', fontWeight: 600 }}
                >
                  Save (Enter)
                </button>
              </div>
            </form>
          )}

          {/* Sub-panel: Split Word */}
          {showSplit && (
            <form onSubmit={handleExecuteSplit} style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: '#0d1320', padding: '12px', borderRadius: '6px', border: '1px solid #222d45' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#93c5fd' }}>
                Split Word into Two (Timing divided by character count)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label className="form-label" style={{ fontSize: '10px' }}>Part 1</label>
                  <input
                    type="text"
                    value={splitPart1}
                    onChange={(e) => setSplitPart1(e.target.value)}
                    className="form-input"
                    style={{ fontSize: '13px', padding: '6px 8px' }}
                    placeholder="e.g. चुप"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: '10px' }}>Part 2</label>
                  <input
                    type="text"
                    value={splitPart2}
                    onChange={(e) => setSplitPart2(e.target.value)}
                    className="form-input"
                    style={{ fontSize: '13px', padding: '6px 8px' }}
                    placeholder="e.g. चाप"
                  />
                </div>
              </div>

              {splitPart1 && splitPart2 && (
                <div style={{ fontSize: '10px', color: '#94a3b8', fontFamily: 'monospace' }}>
                  Split point: {word.start.toFixed(2)}s + {((word.end - word.start) * (splitPart1.length / (splitPart1.length + splitPart2.length))).toFixed(2)}s = {(word.start + (word.end - word.start) * (splitPart1.length / (splitPart1.length + splitPart2.length))).toFixed(2)}s
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowSplit(false)}
                  className="btn-control btn-secondary"
                  style={{ padding: '4px 10px', fontSize: '11px' }}
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={!splitPart1.trim() || !splitPart2.trim()}
                  className="btn-control btn-primary"
                  style={{ padding: '4px 12px', fontSize: '11px' }}
                >
                  Confirm Split
                </button>
              </div>
            </form>
          )}

          {/* Sub-panel: Add Word After */}
          {showAddAfter && (
            <form onSubmit={handleExecuteAddAfter} style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: '#0d1320', padding: '12px', borderRadius: '6px', border: '1px solid #222d45' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#93c5fd' }}>
                Add Word After "{word.word}"
              </div>
              <input
                type="text"
                value={newAfterWord}
                onChange={(e) => setNewAfterWord(e.target.value)}
                className="form-input"
                style={{ fontSize: '13px', padding: '6px 8px' }}
                placeholder="Enter word to insert..."
                autoFocus
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowAddAfter(false)}
                  className="btn-control btn-secondary"
                  style={{ padding: '4px 10px', fontSize: '11px' }}
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={!newAfterWord.trim()}
                  className="btn-control btn-primary"
                  style={{ padding: '4px 12px', fontSize: '11px' }}
                >
                  Insert Word
                </button>
              </div>
            </form>
          )}

          {/* Extra Word Operations Bar */}
          {!showSplit && !showAddAfter && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '6px',
                paddingTop: '10px',
                borderTop: '1px solid #222d45'
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setShowSplit(true);
                  setSplitPart1(editText);
                }}
                className="btn-control btn-secondary"
                style={{ fontSize: '10px', padding: '6px 4px' }}
                title="Divide word into two parts with time divided by character length"
              >
                ✂ Split Word
              </button>

              <button
                type="button"
                onClick={() => {
                  onMergeNext();
                  onClose();
                }}
                disabled={wordIndex >= totalWords - 1}
                className="btn-control btn-secondary"
                style={{ fontSize: '10px', padding: '6px 4px' }}
                title={nextWord ? `Merge "${word.word}" with next word "${nextWord.word}"` : 'No next word to merge with'}
              >
                ⚯ Merge Next
              </button>

              <button
                type="button"
                onClick={() => setShowAddAfter(true)}
                className="btn-control btn-secondary"
                style={{ fontSize: '10px', padding: '6px 4px' }}
                title="Add a new word immediately after this one"
              >
                + Add After
              </button>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Delete word "${word.word}"?`)) {
                    onDelete();
                    onClose();
                  }
                }}
                className="btn-control btn-danger"
                style={{ fontSize: '10px', padding: '6px 4px' }}
                title="Delete this word from transcript"
              >
                🗑 Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
