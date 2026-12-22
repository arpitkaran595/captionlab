import React from 'react';
import { Download, FileText, Code2, Film, AlignLeft } from 'lucide-react';

export default function ExportButtons({ jobId, filename }) {
  const baseName = filename ? filename.replace(/\.[^/.]+$/, '') : 'transcript';

  const downloadFile = (format) => {
    const url = `/api/export/${jobId}/${format}`;
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', '');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="card p-5 border-[#222d45]">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-[#222d45]">
        <div>
          <h3 className="font-semibold text-slate-100 text-sm md:text-base flex items-center gap-2">
            <Download className="w-4 h-4 text-blue-400" />
            Export Subtitles & Transcripts
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Choose from standard segment subtitles, word-level reels cues, plain text, or full JSON.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. SRT (Segment-Level) */}
        <button
          type="button"
          onClick={() => downloadFile('srt-segment')}
          className="btn btn-secondary flex flex-col items-start p-3.5 h-auto text-left hover:border-blue-500 group transition-all"
        >
          <div className="flex items-center justify-between w-full mb-1">
            <span className="font-semibold text-slate-200 text-xs flex items-center gap-1.5 group-hover:text-blue-400">
              <Film className="w-3.5 h-3.5 text-blue-400" />
              SRT (Segment-level)
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">.srt</span>
          </div>
          <span className="text-[11px] text-slate-400 leading-tight">
            Standard sentence / phrase subtitles for Premiere, DaVinci, VLC & YouTube.
          </span>
        </button>

        {/* 2. SRT (Word-Level) */}
        <button
          type="button"
          onClick={() => downloadFile('srt-word')}
          className="btn btn-secondary flex flex-col items-start p-3.5 h-auto text-left hover:border-indigo-500 group transition-all"
        >
          <div className="flex items-center justify-between w-full mb-1">
            <span className="font-semibold text-slate-200 text-xs flex items-center gap-1.5 group-hover:text-indigo-400">
              <AlignLeft className="w-3.5 h-3.5 text-indigo-400" />
              SRT (Word-level)
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-950/60 text-indigo-300">.srt</span>
          </div>
          <span className="text-[11px] text-slate-400 leading-tight">
            One word per cue. Ideal for rapid viral captions and kinetic animations.
          </span>
        </button>

        {/* 3. TXT (Plain text) */}
        <button
          type="button"
          onClick={() => downloadFile('txt')}
          className="btn btn-secondary flex flex-col items-start p-3.5 h-auto text-left hover:border-emerald-500 group transition-all"
        >
          <div className="flex items-center justify-between w-full mb-1">
            <span className="font-semibold text-slate-200 text-xs flex items-center gap-1.5 group-hover:text-emerald-400">
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              TXT (Plain Text)
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">.txt</span>
          </div>
          <span className="text-[11px] text-slate-400 leading-tight">
            Clean, formatted transcript without timestamps for reading or copying.
          </span>
        </button>

        {/* 4. JSON (Single Source of Truth) */}
        <button
          type="button"
          onClick={() => downloadFile('json')}
          className="btn btn-secondary flex flex-col items-start p-3.5 h-auto text-left hover:border-amber-500 group transition-all"
        >
          <div className="flex items-center justify-between w-full mb-1">
            <span className="font-semibold text-slate-200 text-xs flex items-center gap-1.5 group-hover:text-amber-400">
              <Code2 className="w-3.5 h-3.5 text-amber-400" />
              JSON (Master Schema)
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/60 text-amber-300">.json</span>
          </div>
          <span className="text-[11px] text-slate-400 leading-tight">
            Single source of truth with word timestamps, segments, & metadata.
          </span>
        </button>
      </div>
    </div>
  );
}
