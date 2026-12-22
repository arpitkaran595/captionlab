import React from 'react';
import { Loader2, AudioWaveform, Cpu, CheckCircle } from 'lucide-react';

export default function ProgressBar({ status, stage, progress }) {
  const getStageIcon = () => {
    if (stage?.includes('extracting')) {
      return <AudioWaveform className="w-4 h-4 text-blue-400 animate-pulse" />;
    }
    if (stage?.includes('Loading') || stage?.includes('GPU')) {
      return <Cpu className="w-4 h-4 text-amber-400 animate-pulse" />;
    }
    if (status === 'completed') {
      return <CheckCircle className="w-4 h-4 text-emerald-400" />;
    }
    return <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />;
  };

  const cleanStageText = () => {
    if (!stage) return 'Processing...';
    if (stage === 'validating_audio') return 'Inspecting video format and audio tracks with FFprobe...';
    if (stage === 'extracting_audio') return 'Extracting 16kHz audio track with FFmpeg...';
    if (stage.startsWith('Loading model')) return stage;
    if (stage.startsWith('transcribing')) return `Transcribing audio with faster-whisper (${progress}%)...`;
    if (stage === 'finished') return 'Transcription complete!';
    return stage;
  };

  return (
    <div className="card p-5 border-blue-500/20 bg-[#111726]/90 shadow-lg">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-200">
          {getStageIcon()}
          <span>{cleanStageText()}</span>
        </div>
        <span className="font-mono text-xs font-semibold text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-md border border-blue-500/20">
          {Math.round(progress)}%
        </span>
      </div>

      {/* Progress Track */}
      <div className="w-full bg-[#182032] rounded-full h-3 overflow-hidden border border-[#222d45] relative">
        <div
          className="bg-gradient-to-r from-blue-600 to-indigo-500 h-full rounded-full transition-all duration-300 relative shimmer-bg"
          style={{ width: `${Math.max(4, Math.min(100, progress))}%` }}
        />
      </div>

      <div className="flex justify-between items-center mt-2.5 text-[11px] text-slate-400">
        <span>FFmpeg Audio Extraction</span>
        <span>Word Timestamps Alignment</span>
        <span>SRT / JSON Exporter</span>
      </div>
    </div>
  );
}
