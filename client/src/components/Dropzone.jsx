import React, { useRef, useState } from 'react';
import { UploadCloud, Film, X, CheckCircle, FileText } from 'lucide-react';

export default function Dropzone({
  file,
  onFileSelected,
  onFileRemoved,
  isUploading,
  disabled
}) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    if (disabled || isUploading) return;
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled || isUploading) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFile = e.dataTransfer.files[0];
      onFileSelected(droppedFile);
    }
  };

  const handleChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileSelected(e.target.files[0]);
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const mb = bytes / (1024 * 1024);
    if (mb < 1000) return `${mb.toFixed(1)} MB`;
    return `${(mb / 1024).toFixed(2)} GB`;
  };

  if (file) {
    return (
      <div className="card p-5 relative border-blue-500/30 bg-[#111726]/80">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Film className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-100 text-sm md:text-base break-all">
                  {file.name}
                </h3>
                <span className="badge badge-cuda uppercase text-[10px]">
                  {file.name.split('.').pop()}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 flex items-center gap-3">
                <span>{formatFileSize(file.size)}</span>
                <span className="text-slate-600">•</span>
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" /> Ready for transcription
                </span>
              </p>
            </div>
          </div>

          {!isUploading && !disabled && (
            <button
              onClick={onFileRemoved}
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-rose-400 transition-colors"
              title="Remove video"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => fileInputRef.current?.click()}
      className={`dropzone ${isDragging ? 'dragging' : ''} ${disabled ? 'disabled opacity-50 cursor-not-allowed' : ''}`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".mp4,.mov,.mkv,.webm,video/mp4,video/quicktime,video/x-matroska,video/webm"
        className="hidden"
        onChange={handleChange}
        disabled={disabled || isUploading}
      />
      <div className="flex flex-col items-center justify-center gap-3">
        <div className="w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shadow-inner">
          <UploadCloud className="w-7 h-7" />
        </div>
        <div>
          <p className="font-medium text-slate-200 text-base">
            Drag and drop your video file here, or <span className="text-blue-400 underline underline-offset-2">browse</span>
          </p>
          <p className="text-xs text-slate-400 mt-1.5">
            Supported formats: <strong className="text-slate-300">MP4, MOV, MKV, WebM</strong>
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-[11px] text-slate-400">
          <span>Processed 100% locally on your machine with faster-whisper</span>
        </div>
      </div>
    </div>
  );
}
