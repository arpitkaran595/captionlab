import React, { useState, useMemo } from 'react';

export default function FindReplaceModal({
  isOpen,
  onClose,
  words = [],
  onReplaceAll,
  onJumpToTime
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [wholeWordOnly, setWholeWordOnly] = useState(true);

  // Compute matches
  const matches = useMemo(() => {
    const s = searchTerm.trim();
    if (!s || !words || words.length === 0) return [];

    const results = [];
    const lowerSearch = s.toLowerCase();

    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const wordText = (w.word || '').trim();
      const lowerWord = wordText.toLowerCase();

      let isMatch = false;
      if (wholeWordOnly) {
        // Strip attached punctuation to compare core word
        const cleanWord = lowerWord.replace(/[.,!?;:'"()\[\]{}।॥\-—]/g, '');
        const cleanSearch = lowerSearch.replace(/[.,!?;:'"()\[\]{}।॥\-—]/g, '');
        isMatch = cleanWord === cleanSearch || lowerWord === lowerSearch;
      } else {
        isMatch = lowerWord.includes(lowerSearch);
      }

      if (isMatch) {
        const prevWord = i > 0 ? words[i - 1].word : '';
        const nextWord = i < words.length - 1 ? words[i + 1].word : '';
        results.push({
          index: i,
          wordObj: w,
          prev: prevWord,
          match: w.word,
          next: nextWord,
          start: w.start,
          end: w.end
        });
      }
    }

    return results;
  }, [searchTerm, words, wholeWordOnly]);

  if (!isOpen) return null;

  const handleExecuteReplaceAll = (e) => {
    e && e.preventDefault();
    if (!searchTerm.trim() || matches.length === 0) return;
    onReplaceAll(searchTerm.trim(), replaceTerm.trim(), wholeWordOnly);
    onClose();
  };

  return (
    <div
      className="modal-backdrop find-replace-modal"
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
        style={{
          width: '100%',
          maxWidth: '520px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
          border: '1px solid #3b82f6',
          borderRadius: '10px',
          background: '#111726',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Header */}
        <div className="card-header" style={{ padding: '12px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="card-title" style={{ fontSize: '13px' }}>Find & Replace</span>
            <span
              className="upload-file-badge"
              style={{
                fontSize: '9px',
                padding: '1px 6px',
                color: matches.length > 0 ? '#38bdf8' : '#94a3b8',
                borderColor: matches.length > 0 ? 'rgba(56, 189, 248, 0.4)' : '#222d45'
              }}
            >
              {matches.length} {matches.length === 1 ? 'match' : 'matches'}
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

        <div className="card-body" style={{ padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Inputs Row */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div>
              <label className="form-label" style={{ fontSize: '11px', color: '#cbd5e1' }}>
                Find word or phrase:
              </label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="e.g. जादा"
                className="form-input"
                style={{
                  fontSize: '14px',
                  padding: '8px 10px',
                  background: '#0d1320',
                  color: '#ffffff',
                  border: '1px solid #222d45',
                  borderRadius: '6px'
                }}
                autoFocus
              />
            </div>

            <div>
              <label className="form-label" style={{ fontSize: '11px', color: '#cbd5e1' }}>
                Replace with:
              </label>
              <input
                type="text"
                value={replaceTerm}
                onChange={(e) => setReplaceTerm(e.target.value)}
                placeholder="e.g. ज़्यादा"
                className="form-input"
                style={{
                  fontSize: '14px',
                  padding: '8px 10px',
                  background: '#0d1320',
                  color: '#ffffff',
                  border: '1px solid #222d45',
                  borderRadius: '6px'
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '4px' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '11px',
                  color: '#cbd5e1',
                  cursor: 'pointer',
                  userSelect: 'none'
                }}
              >
                <input
                  type="checkbox"
                  checked={wholeWordOnly}
                  onChange={(e) => setWholeWordOnly(e.target.checked)}
                  style={{ accentColor: '#3b82f6', width: '14px', height: '14px', cursor: 'pointer' }}
                />
                <span>Whole word match only</span>
              </label>

              <button
                type="button"
                onClick={handleExecuteReplaceAll}
                disabled={matches.length === 0}
                className="btn-control btn-primary"
                style={{ padding: '6px 14px', fontSize: '11px', fontWeight: 600 }}
              >
                Replace All ({matches.length})
              </button>
            </div>
          </div>

          {/* Clickable matches list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ fontSize: '11px', color: '#94a3b8', display: 'flex', justifyContent: 'space-between' }}>
              <span>Click any match below to jump video to that occurrence:</span>
              <span style={{ fontFamily: 'monospace' }}>{matches.length} found</span>
            </div>

            <div
              style={{
                maxHeight: '220px',
                overflowY: 'auto',
                background: '#0d1320',
                border: '1px solid #222d45',
                borderRadius: '6px',
                display: 'flex',
                flexDirection: 'column'
              }}
            >
              {matches.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', fontSize: '11px', color: '#64748b' }}>
                  {searchTerm.trim() ? 'No matches found in transcript.' : 'Type a word to search...'}
                </div>
              ) : (
                matches.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => onJumpToTime(item.start, 1.5)}
                    style={{
                      padding: '8px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderBottom: idx < matches.length - 1 ? '1px solid #1a2333' : 'none',
                      cursor: 'pointer',
                      transition: 'background 0.1s ease',
                      fontSize: '12px'
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#182236')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    title="Click to jump video to this word"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace', width: '22px' }}>
                        #{item.index + 1}
                      </span>
                      <span style={{ color: '#94a3b8' }}>
                        {item.prev && <span>...{item.prev} </span>}
                        <strong style={{ color: '#facc15', background: 'rgba(250, 204, 21, 0.15)', padding: '2px 4px', borderRadius: '3px' }}>
                          {item.match}
                        </strong>
                        {item.next && <span> {item.next}...</span>}
                      </span>
                    </div>

                    <span style={{ fontSize: '10px', color: '#38bdf8', fontFamily: 'monospace' }}>
                      ▶ {item.start.toFixed(2)}s
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
