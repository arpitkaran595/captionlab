import React from 'react';
import { AlertTriangle, AlertOctagon, HelpCircle, RefreshCcw, VolumeX, FileWarning } from 'lucide-react';

export default function ErrorAlert({ error, errorCode, onRetryCpu, onDismiss }) {
  if (!error) return null;

  const isOom = errorCode === 'GPU_OOM' || error.toLowerCase().includes('out of memory');
  const isNoAudio = errorCode === 'NO_AUDIO_TRACK' || error.toLowerCase().includes('no audio track');
  const isUnsupported = errorCode === 'UNSUPPORTED_FORMAT' || error.toLowerCase().includes('unsupported file');

  return (
    <div className="card p-5 border-rose-500/30 bg-rose-950/20 shadow-xl relative overflow-hidden">
      <div className="flex items-start gap-3.5">
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 shrink-0">
          {isOom ? (
            <AlertOctagon className="w-6 h-6" />
          ) : isNoAudio ? (
            <VolumeX className="w-6 h-6" />
          ) : isUnsupported ? (
            <FileWarning className="w-6 h-6" />
          ) : (
            <AlertTriangle className="w-6 h-6" />
          )}
        </div>

        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h4 className="font-semibold text-rose-300 text-sm md:text-base">
              {isOom
                ? 'GPU Out of Memory (VRAM Exhausted)'
                : isNoAudio
                ? 'No Audio Track Found'
                : isUnsupported
                ? 'Unsupported Video File Format'
                : 'Transcription Error'}
            </h4>
            <span className="badge bg-rose-500/20 text-rose-300 border-rose-500/30 text-[10px] uppercase">
              {errorCode || 'ERROR'}
            </span>
          </div>

          <p className="text-xs md:text-sm text-slate-300 mt-1 leading-relaxed">
            {error}
          </p>

          {/* Actionable guidance tailored to the error */}
          {isOom && (
            <div className="mt-3.5 pt-3 border-t border-rose-500/20 flex flex-wrap items-center gap-3">
              <span className="text-xs text-rose-300/80">
                Your NVIDIA GPU ran out of available VRAM for this model.
              </span>
              {onRetryCpu && (
                <button
                  onClick={onRetryCpu}
                  className="btn btn-primary bg-rose-600 hover:bg-rose-500 text-white text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                  <span>Retry Immediately on CPU</span>
                </button>
              )}
            </div>
          )}

          {isNoAudio && (
            <div className="mt-2 text-xs text-slate-400">
              Tip: Ensure your video was rendered with an active audio track before uploading.
            </div>
          )}

          {isUnsupported && (
            <div className="mt-2 text-xs text-slate-400">
              Tip: CaptionLab accepts <strong>MP4 (.mp4)</strong>, <strong>QuickTime (.mov)</strong>, <strong>Matroska (.mkv)</strong>, and <strong>WebM (.webm)</strong>.
            </div>
          )}
        </div>

        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-slate-400 hover:text-slate-200 text-xs px-2 py-1 rounded hover:bg-slate-800"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
