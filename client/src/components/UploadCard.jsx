import React, { useRef, useState } from 'react';

export default function UploadCard({ file, videoDuration, isUploading, isProcessing, onFileSelected, onChangeVideo }) {
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    if (isUploading || isProcessing) return;
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (isUploading || isProcessing) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileSelected(e.dataTransfer.files[0]);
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
    if (mb < 1) return `${(bytes / 1024).toFixed(1)} KB`;
    if (mb < 1000) return `${mb.toFixed(1)} MB`;
    return `${(mb / 1024).toFixed(2)} GB`;
  };

  const formatDuration = (seconds) => {
    if (!seconds) return '--';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m > 0 ? `${m}m ` : ''}${s}s (${seconds.toFixed(1)}s)`;
  };

  return (
    <div className="card-panel">
      <div className="card-header">
        <span className="card-title">1. Upload Video</span>
        {file && !isProcessing && (
          <button
            type="button"
            onClick={onChangeVideo}
            className="btn-control btn-secondary-action text-xs py-1 px-2.5"
            title="Upload a different video file"
          >
            Change Video
          </button>
        )}
      </div>

      <div className="card-body">
        <input
          ref={fileInputRef}
          type="file"
          accept=".mp4,.mov,.mkv,.webm,video/mp4,video/quicktime,video/x-matroska,video/webm"
          className="hidden"
          onChange={handleChange}
          disabled={isUploading || isProcessing}
        />

        {!file ? (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`dropzone-box ${isDragging ? 'dragging' : ''} ${isUploading ? 'disabled' : ''}`}
          >
            <div className="dropzone-title">
              {isUploading ? 'Uploading & verifying audio...' : 'Drop video here or browse'}
            </div>
            <div className="dropzone-sub">
              Supports <strong>MP4, MOV, MKV, WebM</strong>
            </div>
            <div style={{ paddingTop: '6px' }}>
              <button
                type="button"
                disabled={isUploading}
                className="btn-control btn-secondary"
                style={{ fontSize: '11px', padding: '5px 12px' }}
              >
                Select File From Disk
              </button>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div className="upload-file-details">
              <div className="upload-file-header">
                <div className="upload-file-name" title={file.name}>
                  {file.name}
                </div>
                <span className="upload-file-badge">
                  {file.name.split('.').pop() || 'VIDEO'}
                </span>
              </div>
              <div className="upload-file-meta">
                <span>{formatFileSize(file.size)}</span>
                <span>•</span>
                <span>{formatDuration(videoDuration)}</span>
              </div>
            </div>

            <div className="upload-verified-row">
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#34d399', display: 'inline-block' }} />
                Audio stream verified by FFprobe
              </span>
              <button
                type="button"
                onClick={onChangeVideo}
                disabled={isProcessing}
                style={{ background: 'none', border: 'none', color: '#94a3b8', textDecoration: 'underline', fontSize: '11px', cursor: 'pointer' }}
              >
                Choose another
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
