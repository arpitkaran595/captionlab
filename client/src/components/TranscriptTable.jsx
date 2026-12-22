import React, { useState } from 'react';
import { Search, List, AlignJustify, Clock, CheckCheck, FileSpreadsheet } from 'lucide-react';

function formatSeconds(sec) {
  if (typeof sec !== 'number') return '0.00s';
  return `${sec.toFixed(2)}s`;
}

export default function TranscriptTable({ transcript, onSeekVideo }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('words'); // 'words' | 'segments'

  if (!transcript) return null;

  const words = transcript.words || [];
  const segments = transcript.segments || [];
  const metadata = transcript.metadata || {};

  const filteredWords = searchTerm
    ? words.filter((w) => w.word?.toLowerCase().includes(searchTerm.toLowerCase()))
    : words;

  const filteredSegments = searchTerm
    ? segments.filter((s) => s.text?.toLowerCase().includes(searchTerm.toLowerCase()))
    : segments;

  return (
    <div className="card overflow-hidden border-[#222d45]">
      {/* Header bar with summary & view switcher */}
      <div className="p-4 border-b border-[#222d45] flex flex-col md:flex-row items-start md:items-center justify-between gap-3 bg-[#111726]">
        <div>
          <h3 className="font-semibold text-slate-100 text-sm md:text-base flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-400" />
            Transcript & Word Timestamps
          </h3>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
            <span><strong>{metadata.total_words || words.length}</strong> words</span>
            <span className="text-slate-600">•</span>
            <span><strong>{metadata.total_segments || segments.length}</strong> segments</span>
            <span className="text-slate-600">•</span>
            <span>Duration: <strong>{metadata.duration}s</strong></span>
            {metadata.language && (
              <>
                <span className="text-slate-600">•</span>
                <span className="text-emerald-400">Language: {metadata.language.toUpperCase()}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Search Bar */}
          <div className="relative flex-1 md:w-48">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search words..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#182032] border border-[#222d45] rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* View Mode Toggle */}
          <div className="flex bg-[#182032] p-0.5 rounded-lg border border-[#222d45] text-xs">
            <button
              onClick={() => setViewMode('words')}
              className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 transition-colors ${
                viewMode === 'words' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Words</span>
            </button>
            <button
              onClick={() => setViewMode('segments')}
              className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 transition-colors ${
                viewMode === 'segments' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <AlignJustify className="w-3.5 h-3.5" />
              <span>Segments</span>
            </button>
          </div>
        </div>
      </div>

      {/* Content Area */}
      {viewMode === 'words' ? (
        <div className="max-h-[460px] overflow-y-auto">
          <table className="transcript-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>#</th>
                <th>Word</th>
                <th style={{ width: '120px' }}>Start</th>
                <th style={{ width: '120px' }}>End</th>
                <th style={{ width: '100px' }}>Duration</th>
                <th style={{ width: '110px' }}>Confidence</th>
              </tr>
            </thead>
            <tbody>
              {filteredWords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400 text-xs">
                    {searchTerm ? 'No words matched your search.' : 'No words available.'}
                  </td>
                </tr>
              ) : (
                filteredWords.map((item, idx) => {
                  const dur = Math.max(0, (item.end || 0) - (item.start || 0));
                  return (
                    <tr
                      key={idx}
                      onClick={() => onSeekVideo && onSeekVideo(item.start)}
                      className="cursor-pointer hover:bg-slate-800/50 transition-colors"
                      title="Click to jump video to this word"
                    >
                      <td className="font-mono text-xs text-slate-500">{idx + 1}</td>
                      <td className="font-medium text-slate-100">{item.word}</td>
                      <td className="font-mono text-xs text-blue-400">
                        {formatSeconds(item.start)}
                      </td>
                      <td className="font-mono text-xs text-slate-400">
                        {formatSeconds(item.end)}
                      </td>
                      <td className="font-mono text-xs text-slate-500">
                        {dur.toFixed(2)}s
                      </td>
                      <td>
                        {item.probability !== undefined && (
                          <span
                            className={`badge text-[11px] font-mono ${
                              item.probability > 0.8
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                                : item.probability > 0.5
                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                            }`}
                          >
                            {(item.probability * 100).toFixed(0)}%
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Segment-Level View */
        <div className="max-h-[460px] overflow-y-auto divide-y divide-[#222d45] p-3 space-y-2">
          {filteredSegments.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              {searchTerm ? 'No segments matched your search.' : 'No segments available.'}
            </div>
          ) : (
            filteredSegments.map((seg, idx) => (
              <div
                key={seg.id || idx}
                onClick={() => onSeekVideo && onSeekVideo(seg.start)}
                className="p-3 rounded-lg hover:bg-[#182032] cursor-pointer transition-colors"
                title="Click to jump video to this segment"
              >
                <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5 font-mono">
                  <span className="text-blue-400 font-semibold">
                    [{formatSeconds(seg.start)} &rarr; {formatSeconds(seg.end)}]
                  </span>
                  <span className="text-slate-500">Segment #{seg.id ?? (idx + 1)}</span>
                </div>
                <p className="text-sm text-slate-100 leading-relaxed">
                  {seg.text}
                </p>
                {seg.words && seg.words.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {seg.words.map((w, wIdx) => (
                      <span
                        key={wIdx}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onSeekVideo) onSeekVideo(w.start);
                        }}
                        className="text-[11px] px-1.5 py-0.5 rounded bg-[#111726] border border-[#222d45] text-slate-300 hover:border-blue-500 hover:text-blue-300 font-mono"
                        title={`${w.word} (${w.start}s - ${w.end}s)`}
                      >
                        {w.word}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
