import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Upload,
  FileVideo,
  CheckCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Cpu,
  Sparkles,
  RefreshCw,
  Clock,
  Film,
  Volume2,
  VolumeX,
  ArrowRight,
  Sliders
} from 'lucide-react';

const ALLOWED_EXTENSIONS = ['.mp4', '.mov', '.mkv', '.webm'];

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDuration(sec) {
  if (!sec || isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function NewProjectModal({
  isOpen,
  initialFile = null,
  onClose,
  onContinueInBackground,
  onProjectCreated,
  hardware
}) {
  const [file, setFile] = useState(initialFile);
  const [projectName, setProjectName] = useState('');
  const [language, setLanguage] = useState('hi'); // 'hi' | 'en' | 'auto'
  const [model, setModel] = useState('auto');
  const [device, setDevice] = useState('auto');
  const [computeType, setComputeType] = useState('auto');
  const [useGlossaryPrompt, setUseGlossaryPrompt] = useState(true);

  const [posterUrl, setPosterUrl] = useState(null);
  const [videoMeta, setVideoMeta] = useState(null);
  const [hasAudioTrack, setHasAudioTrack] = useState(true);
  const [isProbing, setIsProbing] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [clipboardNotice, setClipboardNotice] = useState('');

  // Processing & Upload Lifecycle: 'idle' | 'uploading' | 'processing' | 'completed' | 'error'
  const [modalStage, setModalStage] = useState('idle');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [transcribeProgress, setTranscribeProgress] = useState(0);
  const [currentProcessStage, setCurrentProcessStage] = useState(''); // 'extracting_audio' | 'transcribing' | 'finalizing'
  const [processEta, setProcessEta] = useState(null);
  const [processElapsed, setProcessElapsed] = useState(0);
  const [createdProjectId, setCreatedProjectId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const fileInputRef = useRef(null);
  const modalRef = useRef(null);
  const xhrRef = useRef(null);
  const pollTimerRef = useRef(null);
  const elapsedTimerRef = useRef(null);

  // Sync initialFile if passed
  useEffect(() => {
    if (initialFile) {
      handleFileSelected(initialFile);
    }
  }, [initialFile]);

  // Handle Clipboard Paste (Ctrl+V)
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = (e) => {
      // Don't intercept if user is typing in an input
      if (['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

      const items = e.clipboardData?.items;
      if (!items) return;

      let foundVideo = false;
      for (let i = 0; i < items.length; i++) {
        if (items[i].kind === 'file') {
          const pastedFile = items[i].getAsFile();
          if (pastedFile && (pastedFile.type.startsWith('video/') || ALLOWED_EXTENSIONS.some(ext => pastedFile.name.toLowerCase().endsWith(ext)))) {
            handleFileSelected(pastedFile);
            foundVideo = true;
            break;
          }
        }
      }

      if (!foundVideo && items.length > 0) {
        setClipboardNotice('Clipboard did not contain a supported video file.');
        setTimeout(() => setClipboardNotice(''), 3500);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen]);

  // Focus trap and Escape listener
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (modalStage === 'uploading' || modalStage === 'processing') {
          if (window.confirm('A project is currently being processed. Do you want to cancel and close?')) {
            handleCancel();
          }
        } else {
          onClose();
        }
      }

      // Simple focus trap
      if (e.key === 'Tab' && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            last.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === last) {
            first.focus();
            e.preventDefault();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, modalStage]);

  // Clean up object URLs on unmount or file change
  useEffect(() => {
    return () => {
      if (posterUrl && posterUrl.startsWith('blob:')) {
        URL.revokeObjectURL(posterUrl);
      }
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
    };
  }, [posterUrl]);

  const handleFileSelected = (selectedFile) => {
    setValidationError('');
    setClipboardNotice('');

    if (!selectedFile) return;

    const ext = '.' + (selectedFile.name.split('.').pop() || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext) && !selectedFile.type.startsWith('video/')) {
      setValidationError(`Unsupported file format (${ext}). Please choose an MP4, MOV, MKV, or WebM file.`);
      setFile(null);
      return;
    }

    setFile(selectedFile);
    const cleanName = selectedFile.name.replace(/\.[^/.]+$/, '').trim();
    setProjectName(cleanName || 'Untitled Project');

    // Extract client-side metadata and poster frame
    setIsProbing(true);
    const url = URL.createObjectURL(selectedFile);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    let probeDone = false;

    video.onloadedmetadata = () => {
      if (probeDone) return;
      const duration = video.duration || 0;
      const width = video.videoWidth || 1920;
      const height = video.videoHeight || 1080;
      const isPortrait = height > width;
      const isSquare = height === width;
      const aspect = isPortrait ? '9:16' : (isSquare ? '1:1' : '16:9');
      const orientationLabel = isPortrait ? 'Portrait' : (isSquare ? 'Square' : 'Landscape');

      // Check audio track existence (via mozHasAudio, webkitAudioDecodedByteCount or audioTracks)
      let audioDetected = true;
      if (video.audioTracks !== undefined && video.audioTracks.length === 0) {
        audioDetected = false;
      } else if (video.mozHasAudio !== undefined && !video.mozHasAudio) {
        audioDetected = false;
      }
      setHasAudioTrack(audioDetected);

      setVideoMeta({
        width,
        height,
        duration,
        aspect,
        orientationLabel,
        size: selectedFile.size
      });

      // Seek to 1s (or 0.2s) for crisp poster frame
      video.currentTime = duration > 1.2 ? 1.0 : 0.1;
    };

    video.onseeked = () => {
      if (probeDone) return;
      probeDone = true;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(640, video.videoWidth || 640);
        canvas.height = Math.round(canvas.width * ((video.videoHeight || 360) / (video.videoWidth || 640)));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setPosterUrl(dataUrl);
      } catch (err) {
        setPosterUrl(null);
      } finally {
        setIsProbing(false);
        URL.revokeObjectURL(url);
      }
    };

    video.onerror = () => {
      setIsProbing(false);
      URL.revokeObjectURL(url);
      // Fallback metadata
      setVideoMeta({
        width: 1920,
        height: 1080,
        duration: 0,
        aspect: '16:9',
        orientationLabel: 'Landscape',
        size: selectedFile.size
      });
    };
  };

  const handleStartCreation = async () => {
    if (!file) return;

    setValidationError('');
    setModalStage('uploading');
    setUploadPercent(0);
    setTranscribeProgress(0);
    setCurrentProcessStage('uploading');
    setProcessElapsed(0);

    // Elapsed timer
    const startTime = Date.now();
    elapsedTimerRef.current = setInterval(() => {
      setProcessElapsed(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    const formData = new FormData();
    formData.append('video', file);
    formData.append('name', projectName.trim() || 'Untitled Project');
    formData.append('language', language);
    formData.append('model', model);
    formData.append('device', device);
    formData.append('computeType', computeType);
    formData.append('useGlossaryPrompt', String(useGlossaryPrompt));

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 100);
        setUploadPercent(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          if (data.success && data.project) {
            setCreatedProjectId(data.project.id);
            setModalStage('processing');
            setCurrentProcessStage('extracting_audio');
            startPollingProject(data.project.id);
          } else {
            handleFailure(data.error || 'Failed to start project creation.');
          }
        } catch (e) {
          handleFailure('Invalid response from server.');
        }
      } else {
        try {
          const data = JSON.parse(xhr.responseText);
          handleFailure(data.error || `Server responded with status ${xhr.status}`);
        } catch (_) {
          handleFailure(`Server error (${xhr.status})`);
        }
      }
    };

    xhr.onerror = () => {
      handleFailure('Network error occurred during upload. Please try again.');
    };

    xhr.open('POST', '/api/projects');
    xhr.send(formData);
  };

  const startPollingProject = (projId) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);

    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/projects/${projId}`);
        if (!res.ok) return;

        const data = await res.json();
        const proj = data.project;
        if (!proj) return;

        const trans = proj.transcription || {};
        const status = trans.status;
        const stage = trans.stage || 'transcribing';
        const prog = trans.progress !== undefined ? trans.progress : 25;

        setCurrentProcessStage(stage);
        setTranscribeProgress(prog);
        if (trans.eta !== undefined) setProcessEta(trans.eta);

        if (status === 'completed') {
          clearInterval(pollTimerRef.current);
          clearInterval(elapsedTimerRef.current);
          setModalStage('completed');
          setTranscribeProgress(100);

          // Success transition to editor
          setTimeout(() => {
            if (onProjectCreated) {
              onProjectCreated(projId);
            }
          }, 850);
        } else if (status === 'error') {
          clearInterval(pollTimerRef.current);
          clearInterval(elapsedTimerRef.current);
          setModalStage('error');
          setErrorMessage(trans.error || 'Transcription failed.');
        }
      } catch (err) {
        console.warn('Polling error:', err);
      }
    }, 1200);
  };

  const handleFailure = (msg) => {
    if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    setModalStage('error');
    setErrorMessage(msg);
  };

  const handleCancel = () => {
    if (xhrRef.current) {
      try { xhrRef.current.abort(); } catch (_) {}
    }
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);

    // If project was created on backend, soft-delete it
    if (createdProjectId) {
      fetch(`/api/projects/${createdProjectId}`, { method: 'DELETE' }).catch(() => {});
    }

    setModalStage('idle');
    setFile(null);
    onClose();
  };

  const handleContinueInBackground = () => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
    if (onContinueInBackground) {
      onContinueInBackground(createdProjectId);
    }
    onClose();
  };

  const handleRetryOnCpu = () => {
    setDevice('cpu');
    setModalStage('idle');
    setErrorMessage('');
    setTimeout(() => {
      handleStartCreation();
    }, 50);
  };

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop-smooth"
      data-testid="modal-backdrop-smooth"
      onClick={() => {
        if (modalStage === 'idle' || modalStage === 'error') onClose();
      }}
    >
      <div
        ref={modalRef}
        className="new-project-modal-card"
        data-testid="new-project-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="new-project-header">
          <div className="header-title-box">
            <span className="gold-sparkle-pill">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Studio</span>
            </span>
            <h2 id="new-project-title" className="new-project-title">
              {modalStage === 'idle'
                ? 'Create New Project'
                : modalStage === 'uploading'
                ? 'Uploading Media'
                : modalStage === 'processing'
                ? 'Transcribing & Timing'
                : modalStage === 'completed'
                ? 'Project Ready'
                : 'Creation Error'}
            </h2>
          </div>
          {modalStage !== 'processing' && modalStage !== 'uploading' && (
            <button
              type="button"
              className="modal-close-btn"
              data-testid="btn-close-new-project-modal"
              onClick={onClose}
              title="Close modal (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Modal Body */}
        <div className="new-project-body">
          {/* Validation or Clipboard notice */}
          {validationError && (
            <div className="modal-inline-error" data-testid="modal-inline-error">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
              <span>{validationError}</span>
            </div>
          )}

          {clipboardNotice && (
            <div className="modal-inline-notice">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-400" />
              <span>{clipboardNotice}</span>
            </div>
          )}

          {/* ============================================================= */}
          {/* STAGE 1: IDLE / FILE SELECTION                                */}
          {/* ============================================================= */}
          {modalStage === 'idle' && (
            <>
              {!file ? (
                /* Dropzone Area */
                <div
                  className="modal-dropzone"
                  data-testid="modal-dropzone"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                      handleFileSelected(e.dataTransfer.files[0]);
                    }
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept="video/mp4,video/quicktime,video/x-matroska,video/webm"
                    data-testid="new-project-file-input"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleFileSelected(e.target.files[0]);
                      }
                    }}
                  />
                  <div className="dropzone-icon-ring">
                    <Upload className="w-6 h-6 text-amber-300" />
                  </div>
                  <div className="dropzone-main-text">
                    <span className="font-semibold text-slate-200">Drag & drop video here</span>, or{' '}
                    <span className="text-amber-300 underline font-semibold">browse files</span>
                  </div>
                  <div className="dropzone-sub-text">
                    Supports MP4, MOV, MKV, WebM up to 4GB • Or press <kbd className="kbd-pill">Ctrl+V</kbd> to paste
                  </div>
                </div>
              ) : (
                /* File Chosen Card */
                <div className="chosen-file-card" data-testid="chosen-file-card">
                  <div className="chosen-file-top">
                    {/* Poster Thumbnail */}
                    <div className="chosen-poster-box">
                      {isProbing ? (
                        <div className="poster-loading">
                          <RefreshCw className="w-5 h-5 animate-spin text-amber-400" />
                        </div>
                      ) : posterUrl ? (
                        <img src={posterUrl} alt="Video preview" className="chosen-poster-img" />
                      ) : (
                        <div className="poster-placeholder">
                          <Film className="w-6 h-6 text-slate-500" />
                        </div>
                      )}
                    </div>

                    {/* Media Specs */}
                    <div className="chosen-meta-details">
                      <div className="chosen-filename" title={file.name}>
                        {file.name}
                      </div>
                      <div className="chosen-badges-row">
                        {videoMeta && (
                          <>
                            <span className="badge-meta">
                              {videoMeta.width}x{videoMeta.height} ({videoMeta.aspect} {videoMeta.orientationLabel})
                            </span>
                            <span className="badge-meta">
                              {formatDuration(videoMeta.duration)}
                            </span>
                          </>
                        )}
                        <span className="badge-meta">{formatBytes(file.size)}</span>
                      </div>
                      <div className="chosen-audio-status">
                        {hasAudioTrack ? (
                          <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-medium">
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>Audio track detected</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-amber-400 text-xs font-medium">
                            <VolumeX className="w-3.5 h-3.5" />
                            <span>No audio stream detected</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Change file button */}
                    <button
                      type="button"
                      className="btn-change-file"
                      onClick={() => {
                        setFile(null);
                        setPosterUrl(null);
                        setVideoMeta(null);
                      }}
                      title="Choose a different video file"
                      data-testid="btn-change-file"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Project Name Input */}
                  <div className="form-group mt-3">
                    <label className="form-label" htmlFor="project-name-input">
                      Project Name
                    </label>
                    <input
                      id="project-name-input"
                      type="text"
                      className="form-input-text"
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="e.g. Citrine Instagram Reel"
                      data-testid="input-project-name"
                    />
                  </div>

                  {/* Language Segmented Control */}
                  <div className="form-group mt-3">
                    <label className="form-label">Spoken Language</label>
                    <div className="segmented-control" data-testid="language-segmented-control">
                      <button
                        type="button"
                        className={`segmented-btn ${language === 'hi' ? 'active' : ''}`}
                        onClick={() => setLanguage('hi')}
                        data-testid="lang-btn-hi"
                      >
                        Hindi (Devanagari)
                      </button>
                      <button
                        type="button"
                        className={`segmented-btn ${language === 'en' ? 'active' : ''}`}
                        onClick={() => setLanguage('en')}
                        data-testid="lang-btn-en"
                      >
                        English
                      </button>
                      <button
                        type="button"
                        className={`segmented-btn ${language === 'auto' ? 'active' : ''}`}
                        onClick={() => setLanguage('auto')}
                        data-testid="lang-btn-auto"
                      >
                        Auto-detect
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Advanced Settings */}
                  <div className="advanced-accordion mt-3">
                    <button
                      type="button"
                      className="advanced-toggle-btn"
                      onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
                      data-testid="btn-toggle-advanced"
                    >
                      <div className="flex items-center gap-2">
                        <Sliders className="w-3.5 h-3.5 text-amber-300" />
                        <span>Advanced Whisper Settings</span>
                      </div>
                      {isAdvancedOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </button>

                    {isAdvancedOpen && (
                      <div className="advanced-panel-body" data-testid="advanced-panel-body">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="form-label text-xs">Whisper Model</label>
                            <select
                              className="form-select-sm"
                              value={model}
                              onChange={(e) => setModel(e.target.value)}
                              data-testid="select-model"
                            >
                              <option value="auto">Auto (Large-v3-turbo / Tier)</option>
                              <option value="large-v3-turbo">large-v3-turbo (Best Hindi)</option>
                              <option value="medium">medium</option>
                              <option value="small">small (Fastest)</option>
                            </select>
                          </div>
                          <div>
                            <label className="form-label text-xs">Device & Compute</label>
                            <select
                              className="form-select-sm"
                              value={device}
                              onChange={(e) => setDevice(e.target.value)}
                              data-testid="select-device"
                            >
                              <option value="auto">Auto (GPU if available)</option>
                              <option value="gpu">GPU (CUDA)</option>
                              <option value="cpu">CPU (Int8 quantized)</option>
                            </select>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between">
                          <span className="text-xs text-slate-300 font-medium">Use Personal Glossary Prompt</span>
                          <input
                            type="checkbox"
                            checked={useGlossaryPrompt}
                            onChange={(e) => setUseGlossaryPrompt(e.target.checked)}
                            className="toggle-checkbox"
                            data-testid="toggle-glossary-prompt"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ============================================================= */}
          {/* STAGE 2: UPLOADING & PROCESSING PROGRESS VIEW                  */}
          {/* ============================================================= */}
          {(modalStage === 'uploading' || modalStage === 'processing') && (
            <div className="modal-progress-view" data-testid="modal-progress-view">
              {/* Animated Central Graphic */}
              <div className="progress-center-graphic">
                <div className="pulsing-orbit-ring">
                  <div className="spinning-glow-ball" />
                </div>
                <div className="progress-icon-core">
                  <Sparkles className="w-7 h-7 text-amber-300 animate-pulse" />
                </div>
              </div>

              {/* Status Header */}
              <div className="progress-stage-title">
                {modalStage === 'uploading'
                  ? `Uploading media... ${uploadPercent}%`
                  : currentProcessStage === 'extracting_audio'
                  ? 'Extracting 16kHz audio stream...'
                  : currentProcessStage === 'transcribing'
                  ? `Transcribing speech with Faster-Whisper (${transcribeProgress}%)`
                  : 'Finalizing bilingual words & timing...'}
              </div>

              {/* Smooth Progress Bar */}
              <div className="progress-bar-track">
                <div
                  className="progress-bar-fill"
                  style={{
                    width: `${modalStage === 'uploading' ? uploadPercent * 0.2 : transcribeProgress}%`
                  }}
                />
              </div>

              {/* Progress Steps Checklist */}
              <div className="progress-steps-list">
                <div className={`step-item ${modalStage === 'uploading' ? 'in-progress' : 'done'}`}>
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                  <span>1. Upload video media</span>
                </div>
                <div
                  className={`step-item ${
                    modalStage === 'uploading'
                      ? 'pending'
                      : currentProcessStage === 'extracting_audio'
                      ? 'in-progress'
                      : 'done'
                  }`}
                >
                  <CheckCircle
                    className={`w-3.5 h-3.5 ${
                      modalStage === 'processing' && currentProcessStage !== 'extracting_audio'
                        ? 'text-emerald-400'
                        : 'text-slate-600'
                    } flex-shrink-0`}
                  />
                  <span>2. Probe format & extract audio</span>
                </div>
                <div
                  className={`step-item ${
                    modalStage === 'uploading' || currentProcessStage === 'extracting_audio'
                      ? 'pending'
                      : currentProcessStage === 'transcribing'
                      ? 'in-progress'
                      : 'done'
                  }`}
                >
                  <CheckCircle
                    className={`w-3.5 h-3.5 ${
                      currentProcessStage === 'finalizing' ? 'text-emerald-400' : 'text-slate-600'
                    } flex-shrink-0`}
                  />
                  <span>3. Transcribe & align word timings</span>
                </div>
                <div
                  className={`step-item ${
                    currentProcessStage === 'finalizing' ? 'in-progress' : 'pending'
                  }`}
                >
                  <CheckCircle className="w-3.5 h-3.5 text-slate-600 flex-shrink-0" />
                  <span>4. Generate initial captions & waveforms</span>
                </div>
              </div>

              {/* Timers row */}
              <div className="progress-timer-row">
                <div className="flex items-center gap-1.5 text-slate-400 text-xs">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Elapsed: {formatDuration(processElapsed)}</span>
                </div>
                {processEta !== null && (
                  <div className="text-amber-300 text-xs font-mono">
                    ~{Math.round(processEta)}s remaining
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================= */}
          {/* STAGE 3: COMPLETED SUCCESS VIEW                               */}
          {/* ============================================================= */}
          {modalStage === 'completed' && (
            <div className="modal-success-view" data-testid="modal-success-view">
              <div className="success-icon-ring">
                <CheckCircle className="w-12 h-12 text-emerald-400" />
              </div>
              <h3 className="success-title">Project Created Successfully!</h3>
              <p className="success-subtitle">Opening CaptionLab Studio with loaded captions...</p>
            </div>
          )}

          {/* ============================================================= */}
          {/* STAGE 4: ERROR VIEW                                           */}
          {/* ============================================================= */}
          {modalStage === 'error' && (
            <div className="modal-error-view" data-testid="modal-error-view">
              <div className="error-icon-ring">
                <AlertCircle className="w-10 h-10 text-rose-400" />
              </div>
              <h3 className="error-title">Creation Failed</h3>
              <p className="error-subtitle">{errorMessage}</p>
              <div className="error-actions-row">
                <button
                  type="button"
                  className="btn-control btn-secondary"
                  onClick={() => setModalStage('idle')}
                >
                  Change Settings
                </button>
                <button
                  type="button"
                  className="btn-control btn-warning"
                  onClick={handleRetryOnCpu}
                  data-testid="btn-retry-cpu"
                >
                  Retry on CPU
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className="new-project-footer">
          {modalStage === 'idle' && (
            <>
              <button
                type="button"
                className="btn-control btn-secondary"
                data-testid="btn-cancel-new-project"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-control btn-gold-primary"
                disabled={!file || !projectName.trim()}
                onClick={handleStartCreation}
                data-testid="btn-submit-new-project"
              >
                <Sparkles className="w-4 h-4" />
                <span>Create Project</span>
              </button>
            </>
          )}

          {modalStage === 'uploading' && (
            <button
              type="button"
              className="btn-control btn-secondary ml-auto"
              onClick={handleCancel}
            >
              Cancel Upload
            </button>
          )}

          {modalStage === 'processing' && (
            <>
              <button
                type="button"
                className="btn-control btn-secondary"
                onClick={handleCancel}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-control btn-primary ml-auto"
                onClick={handleContinueInBackground}
                data-testid="btn-continue-in-background"
                title="Close modal and continue transcribing in the background"
              >
                <span>Continue in background</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          {modalStage === 'error' && (
            <button
              type="button"
              className="btn-control btn-secondary ml-auto"
              onClick={onClose}
            >
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
