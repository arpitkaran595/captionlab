import React, { useState } from 'react';
import { Search, BookOpen, AlertTriangle } from 'lucide-react';
import { normalizeWordText } from '../utils/hinglishDict';
import { transliterateDevanagariToHinglish } from '../utils/transliterate';
import CaptionListView from './CaptionListView';

function formatCueTimestamp(sec) {
  if (typeof sec !== 'number' || isNaN(sec)) return '00:00.0';
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(1);
  return `${m < 10 ? '0' : ''}${m}:${Number(s) < 10 ? '0' : ''}${s}`;
}

export default function TranscriptCard({
  transcript,
  captions,
  onWordClick,
  currentTime,
  onEditWord,
  onOpenFindReplace,
  onOpenGlossary,
  onOpenReviewUncertain,
  uncertainCount = 0,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  englishInLatin = true,
  glossary = [],
  scriptMode = 'devanagari',
  onScriptModeChange,
  onSplitCaption,
  onMergeCaptionWithNext,
  onMoveWordToPrev,
  onMoveWordToNext,
  onResetAutoGrouping
}) {
  const [activeTab, setActiveTab] = useState('text'); // 'text' | 'captions' | 'table'
  const [searchWord, setSearchWord] = useState('');

  if (!transcript) return null;

  const rawWords = transcript.words || [];
  const words = rawWords.map((w, globalIndex) => ({ ...w, globalIndex }));
  const displayGroups = captions && captions.length > 0 ? captions : transcript.segments || [];

  const filteredWords = searchWord
    ? words.filter((w) => {
        const text = normalizeWordText(w.word, glossary, englishInLatin);
        return (
          w.word?.toLowerCase().includes(searchWord.toLowerCase()) ||
          text?.toLowerCase().includes(searchWord.toLowerCase())
        );
      })
    : words;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1, minHeight: 0 }}>
      {/* Editorial Controls Header: Segmented Pills + Quiet Action Row */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          {/* Script Mode Toggle: Devanagari vs Roman */}
          <div className="seg-box script-mode-toggle">
            <button
              type="button"
              onClick={() => onScriptModeChange && onScriptModeChange('devanagari')}
              className={`seg-tab script-mode-btn ${scriptMode === 'devanagari' ? 'active' : ''}`}
              title="Show Hindi transcript in native Devanagari script"
            >
              Devanagari
            </button>
            <button
              type="button"
              onClick={() => onScriptModeChange && onScriptModeChange('roman')}
              className={`seg-tab script-mode-btn ${scriptMode === 'roman' ? 'active' : ''}`}
              title="Show transcript in casual Roman (Hinglish) script"
            >
              Roman
            </button>
          </div>

          {/* Tabs: Text vs Captions vs Table */}
          <div className="seg-box tabs-header-group">
            <button
              type="button"
              onClick={() => setActiveTab('text')}
              className={`seg-tab tab-btn ${activeTab === 'text' ? 'active' : ''}`}
            >
              Text
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('captions')}
              className={`seg-tab tab-btn ${activeTab === 'captions' ? 'active' : ''}`}
            >
              Captions
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('table')}
              className={`seg-tab tab-btn ${activeTab === 'table' ? 'active' : ''}`}
            >
              Table
            </button>
          </div>
        </div>

        {/* Quiet Action Buttons Row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={onOpenFindReplace}
            className="tactile-btn"
            style={{ flex: 1, justifyContent: 'center', height: '30px', fontSize: '11.5px', padding: '0 8px' }}
            title="Search and replace words across transcript"
          >
            <Search className="w-3 h-3" />
            <span>Find & Replace</span>
          </button>

          <button
            type="button"
            onClick={onOpenGlossary}
            className="tactile-btn"
            style={{ justifyContent: 'center', height: '30px', fontSize: '11.5px', padding: '0 10px' }}
            title="Manage shared personal glossary (data/glossary.json)"
          >
            <BookOpen className="w-3 h-3" />
            <span>Glossary</span>
          </button>

          <button
            type="button"
            onClick={onOpenReviewUncertain}
            className="tactile-btn"
            style={{
              justifyContent: 'center',
              height: '30px',
              fontSize: '11.5px',
              padding: '0 10px',
              color: uncertainCount > 0 ? 'var(--saffron)' : 'var(--ink-2)',
              borderColor: uncertainCount > 0 ? 'rgba(242, 184, 75, 0.35)' : undefined
            }}
            title="Review uncertain words (confidence < 60%) with audio loop"
          >
            <AlertTriangle className="w-3 h-3" />
            <span>Review ({uncertainCount})</span>
          </button>
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {activeTab === 'text' ? (
          /* Text Tab: Clean Editorial Flowing Transcript Rows */
          <div className="flow-list">
            {displayGroups.length > 0 ? (
              displayGroups.map((cap, cIdx) => {
                const isLineActive = currentTime !== null && currentTime >= cap.start && currentTime <= cap.end;
                return (
                  <div key={cap.id || cIdx} className={`cue-line ${isLineActive ? 'active' : ''}`}>
                    <span className="cue-time mono">{formatCueTimestamp(cap.start)}</span>
                    <div className="cue-text">
                      {cap.words && cap.words.length > 0 ? (
                        cap.words.map((w, wIdx) => {
                          const isActive = currentTime !== null && currentTime >= w.start && currentTime <= w.end;
                          const isLowConf = (w.probability ?? 1) < 0.6;
                          const confPct = Math.round((w.probability ?? 1) * 100);

                          const globalIndex = words.findIndex((item) => item.start === w.start && item.end === w.end);
                          const targetWord = globalIndex >= 0 ? words[globalIndex] : w;

                          const normText = normalizeWordText(targetWord.word, glossary, englishInLatin);
                          const displayWord = scriptMode === 'roman'
                            ? (targetWord.word_roman || transliterateDevanagariToHinglish(normText))
                            : normText;
                          const isEdited = targetWord.edited;

                          return (
                            <span
                              key={wIdx}
                              onClick={() => {
                                onWordClick(targetWord.start, 1.5);
                                if (onEditWord) {
                                  onEditWord(targetWord, globalIndex >= 0 ? globalIndex : wIdx);
                                }
                              }}
                              className={`w-tok ${isActive ? 'active' : ''} ${isLowConf ? 'warn' : ''} ${isEdited ? 'edited' : ''}`}
                              title={`${displayWord} (${targetWord.start.toFixed(2)}s - ${targetWord.end.toFixed(2)}s) • ${confPct}% confidence${isEdited ? ' • Edited' : ''}`}
                            >
                              {displayWord}
                            </span>
                          );
                        })
                      ) : (
                        <span style={{ fontSize: '14px', color: 'var(--ivory)' }}>{cap.text}</span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--ink-3)', fontSize: '12px' }}>
                No caption groups found.
              </div>
            )}
          </div>
        ) : activeTab === 'captions' ? (
          /* Captions Tab: Interactive phrase/sentence-level caption list */
          <CaptionListView
            captions={displayGroups}
            currentTime={currentTime}
            onSeek={onWordClick}
            onWordClick={onWordClick}
            onEditWord={onEditWord}
            onSplitCaption={onSplitCaption}
            onMergeWithNext={onMergeCaptionWithNext}
            onMoveWordToPrev={onMoveWordToPrev}
            onMoveWordToNext={onMoveWordToNext}
            onResetAutoGrouping={onResetAutoGrouping}
            scriptMode={scriptMode}
          />
        ) : (
          /* Table Tab: Fixed height ~420px, sticky header, Search word */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div className="table-filter-bar">
              <label htmlFor="search-word-input" className="form-label" style={{ margin: 0, whiteSpace: 'nowrap' }}>
                Search word:
              </label>
              <input
                id="search-word-input"
                type="text"
                value={searchWord}
                onChange={(e) => setSearchWord(e.target.value)}
                placeholder="Filter words..."
              />
              {searchWord && (
                <button
                  type="button"
                  onClick={() => setSearchWord('')}
                  className="btn-control btn-secondary"
                  style={{ padding: '3px 8px', fontSize: '11px' }}
                >
                  Clear
                </button>
              )}
            </div>

            <div className="table-container">
              <table className="console-table">
                <thead>
                  <tr>
                    <th style={{ width: '45px' }}>#</th>
                    <th>Word</th>
                    <th style={{ width: '85px' }}>Start</th>
                    <th style={{ width: '85px' }}>End</th>
                    <th style={{ width: '75px' }}>Duration</th>
                    <th style={{ width: '85px' }}>Confidence</th>
                    <th style={{ width: '75px', textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredWords.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500 text-xs">
                        {searchWord ? 'No matching words found.' : 'No words in transcript.'}
                      </td>
                    </tr>
                  ) : (
                    filteredWords.map((item, idx) => {
                      const dur = Math.max(0, (item.end || 0) - (item.start || 0));
                      const isActive = currentTime !== null && currentTime >= item.start && currentTime <= item.end;
                      const isLowConf = (item.probability ?? 1) < 0.6;
                      const confPct = Math.round((item.probability ?? 1) * 100);
                      const normText = normalizeWordText(item.word, glossary, englishInLatin);
                      const displayWord = scriptMode === 'roman'
                        ? (item.word_roman || transliterateDevanagariToHinglish(normText))
                        : normText;
                      const isEdited = item.edited;

                      return (
                        <tr
                          key={item.globalIndex !== undefined ? item.globalIndex : idx}
                          onClick={() => {
                            onWordClick(item.start, 1.5);
                          }}
                          className={isActive ? 'active' : ''}
                          title="Click to jump video to this word"
                        >
                          <td className="text-slate-500 font-mono text-xs">{(item.globalIndex !== undefined ? item.globalIndex : idx) + 1}</td>
                          <td className="font-semibold text-white">
                            <span className={isLowConf ? 'text-amber-400 border-b border-dashed border-amber-400' : ''}>
                              {displayWord}
                            </span>
                            {isEdited && (
                              <span
                                style={{
                                  marginLeft: '6px',
                                  fontSize: '9px',
                                  padding: '1px 4px',
                                  borderRadius: '3px',
                                  background: 'rgba(59, 130, 246, 0.2)',
                                  color: '#93c5fd'
                                }}
                                title={`Original: ${item.original_word || item.word}`}
                              >
                                edited
                              </span>
                            )}
                          </td>
                          <td className="font-mono text-xs text-blue-400">{item.start.toFixed(2)}s</td>
                          <td className="font-mono text-xs text-slate-400">{item.end.toFixed(2)}s</td>
                          <td className="font-mono text-xs text-slate-500">{dur.toFixed(2)}s</td>
                          <td>
                            <span
                              className={`text-xs font-mono font-semibold px-1.5 py-0.5 rounded ${
                                confPct >= 80
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : confPct >= 60
                                  ? 'bg-blue-500/20 text-blue-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {confPct}%
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onWordClick(item.start, 1.5);
                                if (onEditWord) {
                                  onEditWord(item, item.globalIndex !== undefined ? item.globalIndex : idx);
                                }
                              }}
                              className="btn-control btn-secondary"
                              style={{ padding: '2px 8px', fontSize: '10px' }}
                              title="Edit this word"
                            >
                              ✎ Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
