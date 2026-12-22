import React, { useState, useEffect, useRef } from 'react';

export default function ReviewUncertainModal({
  isOpen,
  onClose,
  words = [],
  onUpdateWord,
  onStartLoop,
  onStopLoop
}) {
  // Find all words with confidence < 0.60
  const uncertainWords = React.useMemo(() => {
    if (!Array.isArray(words)) return [];
    return words
      .map((w, originalIndex) => ({ ...w, originalIndex }))
      .filter((w) => (w.probability ?? 1) < 0.6);
  }, [words]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [ignoredIndices, setIgnoredIndices] = useState(new Set());

  const inputRef = useRef(null);

  // Reset or clamp index when uncertain words change
  useEffect(() => {
    if (currentIndex >= uncertainWords.length && uncertainWords.length > 0) {
      setCurrentIndex(uncertainWords.length - 1);
    }
  }, [uncertainWords.length, currentIndex]);

  const currentItem = uncertainWords[currentIndex];

  // Start looping audio around current word
  useEffect(() => {
    if (isOpen && currentItem && onStartLoop) {
      const loopStart = Math.max(0, currentItem.start - 1.0);
      const loopEnd = currentItem.end + 1.0;
      onStartLoop(loopStart, loopEnd);
    }
    return () => {
      if (onStopLoop) onStopLoop();
    };
  }, [isOpen, currentIndex, currentItem, onStartLoop, onStopLoop]);

  // Sync edit text with current item
  useEffect(() => {
    if (currentItem) {
      setEditText(currentItem.word || '');
      setIsEditing(false);
    }
  }, [currentIndex, currentItem]);

  // Focus input when editing starts
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  // Keyboard navigation & shortcuts
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      // If actively typing in the edit input
      if (isEditing) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleSaveEdit();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          setIsEditing(false);
        }
        return;
      }

      // Hotkeys when not editing text
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAccept();
      } else if (e.key.toLowerCase() === 'e') {
        e.preventDefault();
        setIsEditing(true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isEditing, currentIndex, uncertainWords.length, editText]);

  if (!isOpen) return null;

  if (uncertainWords.length === 0) {
    return (
      <div
        className="modal-backdrop review-modal"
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
          style={{ width: '100%', maxWidth: '440px', background: '#111726', padding: '24px', textAlign: 'center', borderRadius: '10px' }}
        >
          <div style={{ fontSize: '18px', fontWeight: 700, color: '#34d399', marginBottom: '8px' }}>
            ✓ All Words Above 60% Confidence!
          </div>
          <p style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '16px' }}>
            There are no uncertain words (confidence &lt; 60%) in this transcript.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="btn-control btn-primary"
            style={{ padding: '6px 16px', fontSize: '12px' }}
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  const handleNext = () => {
    if (currentIndex < uncertainWords.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleAccept = () => {
    // Word accepted without text modification (or with current edit text)
    if (isEditing) {
      handleSaveEdit();
    } else {
      if (currentIndex < uncertainWords.length - 1) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        onClose();
      }
    }
  };

  const handleSaveEdit = () => {
    const trimmed = editText.trim();
    if (trimmed && currentItem) {
      onUpdateWord(currentItem.originalIndex, {
        ...currentItem,
        word: trimmed,
        original_word: currentItem.original_word || currentItem.word,
        edited: true
      });
    }
    setIsEditing(false);
    if (currentIndex < uncertainWords.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      onClose();
    }
  };

  const handleIgnore = () => {
    if (currentItem) {
      setIgnoredIndices((prev) => new Set([...prev, currentItem.originalIndex]));
    }
    if (currentIndex < uncertainWords.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      onClose();
    }
  };

  const confPct = Math.round((currentItem.probability ?? 1) * 100);
  const isIgnored = ignoredIndices.has(currentItem.originalIndex);

  // Context: find 2 words before and 2 words after
  const prevContext = [];
  for (let i = Math.max(0, currentItem.originalIndex - 3); i < currentItem.originalIndex; i++) {
    prevContext.push(words[i].word);
  }
  const nextContext = [];
  for (let i = currentItem.originalIndex + 1; i < Math.min(words.length, currentItem.originalIndex + 4); i++) {
    nextContext.push(words[i].word);
  }

  return (
    <div
      className="modal-backdrop review-modal"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(3px)',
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
        style={{
          width: '100%',
          maxWidth: '520px',
          boxShadow: '0 25px 30px -5px rgba(0, 0, 0, 0.6)',
          border: '1px solid #f59e0b',
          borderRadius: '10px',
          background: '#111726',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Header */}
        <div className="card-header" style={{ padding: '12px 16px', background: '#1c1917' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="card-title" style={{ fontSize: '13px', color: '#f59e0b' }}>
              Low-Confidence Review Mode
            </span>
            <span
              className="upload-file-badge"
              style={{
                fontSize: '10px',
                fontWeight: 700,
                padding: '2px 8px',
                background: 'rgba(245, 158, 11, 0.2)',
                color: '#fbbf24',
                borderColor: 'rgba(245, 158, 11, 0.4)'
              }}
            >
              {currentIndex + 1} of {uncertainWords.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-control btn-secondary"
            style={{ padding: '2px 8px', fontSize: '12px' }}
          >
            ✕
          </button>
        </div>

        <div className="card-body" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Looping Status Badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '11px',
              padding: '6px 12px',
              background: '#0d1320',
              borderRadius: '6px',
              border: '1px solid #222d45',
              fontFamily: 'monospace'
            }}
          >
            <span style={{ color: '#38bdf8' }}>
              🔊 Looping audio ±1.0s [{Math.max(0, currentItem.start - 1.0).toFixed(2)}s – {(currentItem.end + 1.0).toFixed(2)}s]
            </span>
            <span style={{ color: '#fbbf24', fontWeight: 700 }}>
              {confPct}% confidence
            </span>
          </div>

          {/* Active Word Display / Inline Edit */}
          <div
            style={{
              padding: '20px',
              background: '#0a0e17',
              borderRadius: '8px',
              textAlign: 'center',
              border: isEditing ? '1px solid #3b82f6' : '1px solid #222d45'
            }}
          >
            {isEditing ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
                <input
                  ref={inputRef}
                  type="text"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  className="form-input"
                  style={{
                    fontSize: '22px',
                    fontWeight: 700,
                    textAlign: 'center',
                    padding: '8px 16px',
                    maxWidth: '300px',
                    background: '#111726',
                    border: '1px solid #3b82f6',
                    color: '#ffffff'
                  }}
                  autoFocus
                />
                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  Press <kbd style={{ background: '#222d45', padding: '1px 4px', borderRadius: '3px' }}>Enter</kbd> to save or <kbd style={{ background: '#222d45', padding: '1px 4px', borderRadius: '3px' }}>Esc</kbd> to cancel edit
                </span>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center' }}>
                <div
                  style={{
                    fontSize: '26px',
                    fontWeight: 800,
                    color: isIgnored ? '#94a3b8' : '#facc15',
                    textDecoration: isIgnored ? 'line-through' : 'none'
                  }}
                >
                  "{currentItem.word}"
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="btn-control btn-secondary"
                  style={{ fontSize: '11px', padding: '3px 10px' }}
                >
                  ✎ Edit word (Press E)
                </button>
              </div>
            )}
          </div>

          {/* Context Sentence Preview */}
          <div
            style={{
              fontSize: '13px',
              lineHeight: 1.6,
              color: '#94a3b8',
              background: '#0d1320',
              padding: '12px 14px',
              borderRadius: '6px',
              border: '1px solid #1a2333',
              textAlign: 'center'
            }}
          >
            {prevContext.length > 0 && <span>...{prevContext.join(' ')} </span>}
            <span
              style={{
                color: '#ffffff',
                fontWeight: 700,
                background: 'rgba(245, 158, 11, 0.25)',
                borderBottom: '2px solid #f59e0b',
                padding: '2px 6px',
                borderRadius: '4px'
              }}
            >
              {isEditing ? editText : currentItem.word}
            </span>
            {nextContext.length > 0 && <span> {nextContext.join(' ')}...</span>}
          </div>

          {/* Keyboard shortcuts helper bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              fontSize: '11px',
              color: '#64748b',
              flexWrap: 'wrap'
            }}
          >
            <span><kbd style={{ background: '#222d45', color: '#93c5fd', padding: '1px 5px', borderRadius: '3px' }}>Enter</kbd> Accept</span>
            <span><kbd style={{ background: '#222d45', color: '#93c5fd', padding: '1px 5px', borderRadius: '3px' }}>E</kbd> Edit</span>
            <span><kbd style={{ background: '#222d45', color: '#93c5fd', padding: '1px 5px', borderRadius: '3px' }}>← / →</kbd> Prev / Next</span>
            <span><kbd style={{ background: '#222d45', color: '#93c5fd', padding: '1px 5px', borderRadius: '3px' }}>Esc</kbd> Exit</span>
          </div>

          {/* Actions Button Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              paddingTop: '8px',
              borderTop: '1px solid #222d45'
            }}
          >
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={handlePrev}
                disabled={currentIndex === 0}
                className="btn-control btn-secondary"
                style={{ padding: '6px 12px', fontSize: '11px' }}
              >
                ← Prev
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={currentIndex >= uncertainWords.length - 1}
                className="btn-control btn-secondary"
                style={{ padding: '6px 12px', fontSize: '11px' }}
              >
                Next →
              </button>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                onClick={handleIgnore}
                className="btn-control btn-secondary"
                style={{ padding: '6px 12px', fontSize: '11px' }}
                title="Skip this word without editing"
              >
                Ignore
              </button>
              <button
                type="button"
                onClick={handleAccept}
                className="btn-control btn-primary"
                style={{ padding: '6px 16px', fontSize: '11px', fontWeight: 600 }}
              >
                Accept (Enter)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
