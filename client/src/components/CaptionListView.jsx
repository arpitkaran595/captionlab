import React, { useState, useEffect, useRef } from 'react';

export default function CaptionListView({
  captions = [],
  currentTime = null,
  onSeek = null,
  onWordClick = null,
  onEditWord = null,
  onSplitCaption = null,
  onMergeWithNext = null,
  onMoveWordToPrev = null,
  onMoveWordToNext = null,
  onResetAutoGrouping = null,
  scriptMode = 'devanagari'
}) {
  const activeCardRef = useRef(null);
  const containerRef = useRef(null);
  const [focusedCaret, setFocusedCaret] = useState(null); // { captionIndex: number, wordIndex: number }
  const [hintMessage, setHintMessage] = useState(null);

  // Find active caption index based on video playback currentTime
  const activeIndex = captions.findIndex(
    (c) => currentTime !== null && currentTime >= c.start && currentTime <= c.end
  );

  // Auto-scroll active caption into view smoothly as video plays
  useEffect(() => {
    if (activeCardRef.current && containerRef.current) {
      activeCardRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [activeIndex]);

  // Keyboard navigation & editing listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignore if user is inside an input, textarea, or contentEditable, or if modal is open
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      if (document.querySelector('.modal-backdrop')) return;

      if (!focusedCaret) return;
      const { captionIndex: cIdx, wordIndex: wIdx } = focusedCaret;
      const currentCap = captions[cIdx];
      if (!currentCap || !currentCap.words) return;
      const wordList = currentCap.words;

      // 1. Edit word with 'e' or 'E'
      if ((e.key === 'e' || e.key === 'E') && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        const w = wordList[wIdx];
        if (w && onEditWord) {
          onEditWord(w, w.globalIndex !== undefined ? w.globalIndex : wIdx);
        }
        return;
      }

      // 2. Alt+ArrowLeft: move first word to end of previous caption
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        if (wIdx === 0 && cIdx > 0) {
          const prevCap = captions[cIdx - 1];
          const prevLen = prevCap?.words?.length || 0;
          if (onMoveWordToPrev) {
            onMoveWordToPrev(cIdx);
            setFocusedCaret({ captionIndex: cIdx - 1, wordIndex: prevLen });
          }
        } else if (wIdx !== 0) {
          setHintMessage('Hint: Alt+Left moves the first word of a caption to the previous caption.');
          setTimeout(() => setHintMessage(null), 3000);
        }
        return;
      }

      // 3. Alt+ArrowRight: move last word to start of next caption
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        if (wIdx === wordList.length - 1 && cIdx < captions.length - 1) {
          if (onMoveWordToNext) {
            onMoveWordToNext(cIdx);
            setFocusedCaret({ captionIndex: cIdx + 1, wordIndex: 0 });
          }
        } else if (wIdx !== wordList.length - 1) {
          setHintMessage('Hint: Alt+Right moves the last word of a caption to the next caption.');
          setTimeout(() => setHintMessage(null), 3000);
        }
        return;
      }

      // 4. Arrow navigation
      if (e.key === 'ArrowLeft' && !e.altKey) {
        e.preventDefault();
        if (wIdx > 0) {
          setFocusedCaret({ captionIndex: cIdx, wordIndex: wIdx - 1 });
        } else if (cIdx > 0) {
          const prevLen = captions[cIdx - 1]?.words?.length || 1;
          setFocusedCaret({ captionIndex: cIdx - 1, wordIndex: prevLen - 1 });
        }
        return;
      }

      if (e.key === 'ArrowRight' && !e.altKey) {
        e.preventDefault();
        if (wIdx < wordList.length - 1) {
          setFocusedCaret({ captionIndex: cIdx, wordIndex: wIdx + 1 });
        } else if (cIdx < captions.length - 1) {
          setFocusedCaret({ captionIndex: cIdx + 1, wordIndex: 0 });
        }
        return;
      }

      if (e.key === 'ArrowUp' && !e.altKey) {
        e.preventDefault();
        if (cIdx > 0) {
          const prevLen = captions[cIdx - 1]?.words?.length || 1;
          setFocusedCaret({ captionIndex: cIdx - 1, wordIndex: Math.min(wIdx, prevLen - 1) });
        }
        return;
      }

      if (e.key === 'ArrowDown' && !e.altKey) {
        e.preventDefault();
        if (cIdx < captions.length - 1) {
          const nextLen = captions[cIdx + 1]?.words?.length || 1;
          setFocusedCaret({ captionIndex: cIdx + 1, wordIndex: Math.min(wIdx, nextLen - 1) });
        }
        return;
      }

      // 5. Enter: split caption before the focused word
      if (e.key === 'Enter') {
        e.preventDefault();
        if (wIdx === 0) {
          setHintMessage('Hint: Cannot split before the first word of a caption. Position caret on word 2 or later.');
          setTimeout(() => setHintMessage(null), 3000);
        } else {
          if (onSplitCaption) {
            onSplitCaption(cIdx, wIdx);
            setFocusedCaret({ captionIndex: cIdx + 1, wordIndex: 0 });
          }
        }
        return;
      }

      // 6. Backspace: on first word, merge into previous caption
      if (e.key === 'Backspace') {
        if (wIdx === 0 && cIdx > 0) {
          e.preventDefault();
          const prevLen = captions[cIdx - 1]?.words?.length || 0;
          if (onMergeWithNext) {
            onMergeWithNext(cIdx - 1);
            setFocusedCaret({ captionIndex: cIdx - 1, wordIndex: prevLen });
          }
        }
        return;
      }

      // 7. Delete: on last word, merge with next caption
      if (e.key === 'Delete') {
        if (wIdx === wordList.length - 1 && cIdx < captions.length - 1) {
          e.preventDefault();
          if (onMergeWithNext) {
            onMergeWithNext(cIdx);
            setFocusedCaret({ captionIndex: cIdx, wordIndex: wIdx });
          }
        }
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [captions, focusedCaret, onEditWord, onSplitCaption, onMergeWithNext, onMoveWordToPrev, onMoveWordToNext]);

  const lockedCount = captions.filter((c) => c.locked).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {/* Top Controls Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          background: '#0d1320',
          padding: '8px 12px',
          borderRadius: '6px',
          border: '1px solid #222d45'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: '#94a3b8' }}>
          <span><strong>{captions.length}</strong> Captions</span>
          <span>•</span>
          <span style={{ color: lockedCount > 0 ? '#38bdf8' : '#94a3b8' }}>
            {lockedCount > 0 ? `🔒 ${lockedCount} locked` : 'All auto-grouped'}
          </span>
        </div>

        <button
          type="button"
          onClick={onResetAutoGrouping}
          className="btn-control btn-secondary reset-auto-grouping-btn"
          style={{ padding: '4px 10px', fontSize: '11px', color: '#93c5fd' }}
          title="Clear manual locks and re-run auto grouping rules across all words"
        >
          ↺ Reset to auto grouping
        </button>
      </div>

      {/* Hint Alert Banner */}
      {hintMessage && (
        <div
          className="caption-hint-alert"
          style={{
            padding: '6px 12px',
            borderRadius: '6px',
            fontSize: '11px',
            background: 'rgba(245, 158, 11, 0.15)',
            border: '1px solid rgba(245, 158, 11, 0.4)',
            color: '#fde68a'
          }}
        >
          {hintMessage}
        </div>
      )}

      {/* Caption Cards Vertical List */}
      <div
        ref={containerRef}
        className="caption-cards-scroll-container"
        style={{
          maxHeight: '440px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          paddingRight: '4px'
        }}
      >
        {captions.length === 0 ? (
          <div style={{ padding: '32px', textAlign: 'center', color: '#64748b', fontSize: '12px' }}>
            No captions available.
          </div>
        ) : (
          captions.map((cap, cIdx) => {
            const isActive = cIdx === activeIndex;
            const dur = Math.max(0, cap.end - cap.start);
            const wordList = cap.words || [];

            return (
              <div
                key={cap.id || cIdx}
                ref={isActive ? activeCardRef : null}
                className={`caption-item-card ${isActive ? 'active' : ''}`}
                style={{
                  background: isActive ? 'rgba(37, 99, 235, 0.12)' : '#0d1320',
                  border: isActive ? '1px solid #3b82f6' : '1px solid #1a2333',
                  borderRadius: '6px',
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  transition: 'border-color 0.15s ease, background 0.15s ease'
                }}
              >
                {/* Header: Timecodes, Badges & Actions */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                  <div
                    onClick={() => onSeek && onSeek(cap.start)}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}
                    title="Click to jump video to caption start"
                  >
                    <span style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace' }}>#{cIdx + 1}</span>
                    <span style={{ fontSize: '11px', color: '#38bdf8', fontFamily: 'monospace', fontWeight: 600 }}>
                      [{cap.start.toFixed(2)}s - {cap.end.toFixed(2)}s]
                    </span>
                    <span style={{ fontSize: '10px', color: '#94a3b8' }}>
                      ({dur.toFixed(2)}s)
                    </span>
                    {cap.locked && (
                      <span
                        className="caption-locked-badge"
                        style={{
                          fontSize: '9px',
                          padding: '1px 5px',
                          borderRadius: '3px',
                          background: 'rgba(56, 189, 248, 0.15)',
                          color: '#38bdf8',
                          border: '1px solid rgba(56, 189, 248, 0.3)'
                        }}
                      >
                        🔒 Locked
                      </span>
                    )}
                  </div>

                  {/* Operation Buttons */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <button
                      type="button"
                      onClick={() => onMoveWordToPrev && onMoveWordToPrev(cIdx)}
                      disabled={cIdx === 0 || wordList.length === 0}
                      className="btn-control btn-secondary btn-move-prev"
                      style={{ padding: '2px 6px', fontSize: '10px' }}
                      title="Move first word to previous caption"
                    >
                      ← Word
                    </button>

                    <button
                      type="button"
                      onClick={() => onMoveWordToNext && onMoveWordToNext(cIdx)}
                      disabled={cIdx === captions.length - 1 || wordList.length === 0}
                      className="btn-control btn-secondary btn-move-next"
                      style={{ padding: '2px 6px', fontSize: '10px' }}
                      title="Move last word to next caption"
                    >
                      Word →
                    </button>

                    <button
                      type="button"
                      onClick={() => onMergeWithNext && onMergeWithNext(cIdx)}
                      disabled={cIdx === captions.length - 1}
                      className="btn-control btn-secondary btn-merge-next"
                      style={{ padding: '2px 6px', fontSize: '10px' }}
                      title="Merge this caption with the next caption"
                    >
                      Merge ↷
                    </button>
                  </div>
                </div>

                {/* Body: Word Chips with Interleaved Scissors Split Buttons */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '4px',
                    padding: '4px 0'
                  }}
                >
                  {wordList.map((w, wIdx) => {
                    const isWordActive = currentTime !== null && currentTime >= w.start && currentTime <= w.end;
                    const isCaretFocused = focusedCaret?.captionIndex === cIdx && focusedCaret?.wordIndex === wIdx;
                    const wordText = scriptMode === 'roman' ? (w.word_roman || w.word) : w.word;

                    return (
                      <React.Fragment key={wIdx}>
                        {/* Word Chip */}
                        <span
                          onClick={() => {
                            setFocusedCaret({ captionIndex: cIdx, wordIndex: wIdx });
                            if (onSeek) onSeek(w.start, 1.5);
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            if (onEditWord) onEditWord(w, w.globalIndex !== undefined ? w.globalIndex : wIdx);
                          }}
                          className={`word-chip ${isWordActive ? 'active' : ''} ${isCaretFocused ? 'caret-focused' : ''}`}
                          data-caption-idx={cIdx}
                          data-word-idx={wIdx}
                          style={{
                            padding: '3px 7px',
                            fontSize: '13px',
                            cursor: 'pointer',
                            position: 'relative',
                            outline: isCaretFocused ? '2px solid #38bdf8' : 'none',
                            boxShadow: isCaretFocused ? '0 0 8px rgba(56, 189, 248, 0.5)' : 'none',
                            display: 'inline-flex',
                            alignItems: 'center'
                          }}
                          title={`Click to focus caret (Arrow keys navigate, Enter splits, Backspace/Delete merges, Alt+Arrows moves, E edits)`}
                        >
                          {isCaretFocused && (
                            <span
                              className="caption-word-caret"
                              style={{
                                display: 'inline-block',
                                width: '2px',
                                height: '13px',
                                backgroundColor: '#38bdf8',
                                marginRight: '3px',
                                borderRadius: '1px'
                              }}
                            />
                          )}
                          {wordText}
                        </span>

                        {/* Split Button between adjacent words */}
                        {wIdx < wordList.length - 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onSplitCaption) onSplitCaption(cIdx, wIdx + 1);
                            }}
                            className="btn-split-cue"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#64748b',
                              fontSize: '11px',
                              cursor: 'pointer',
                              padding: '2px 3px',
                              borderRadius: '3px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'color 0.1s, transform 0.1s'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.color = '#38bdf8';
                              e.currentTarget.style.transform = 'scale(1.2)';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.color = '#64748b';
                              e.currentTarget.style.transform = 'scale(1)';
                            }}
                            title={`Split caption after "${wordText}"`}
                          >
                            ✂
                          </button>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
