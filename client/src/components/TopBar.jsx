import React, { useState } from 'react';
import { ArrowLeft, Check, Cloud, RefreshCw, Edit2, Undo2, Redo2, Download } from 'lucide-react';

export default function TopBar({
  hardware,
  currentModel,
  currentDevice,
  currentCompute,
  deviceDisplay,
  deviceReason,
  onRefresh,
  isRefreshing,
  projectId,
  projectName,
  onRenameProject,
  onBackToProjects,
  autosaveStatus,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onOpenExport
}) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState(projectName || '');

  const gpuName = hardware?.has_gpu ? hardware.gpu_name : 'CPU';
  const vramText = hardware?.has_gpu ? `${hardware.free_vram_gb}GB free` : 'System RAM';

  // Format model & device display: e.g. "turbo on GPU" or "turbo on CPU: GPU memory too low"
  const modelDeviceDisplay = deviceDisplay || (
    currentDevice === 'cpu'
      ? `${currentModel?.includes('turbo') ? 'turbo' : (currentModel || 'turbo')} on CPU${deviceReason ? `: ${deviceReason}` : ''}`
      : `${currentModel?.includes('turbo') ? 'turbo' : (currentModel || 'turbo')} on GPU (${currentCompute || 'int8_float16'})`
  );

  const handleFinishRename = () => {
    setIsEditingName(false);
    if (tempName.trim() && tempName.trim() !== projectName && onRenameProject) {
      onRenameProject(tempName.trim());
    }
  };

  return (
    <header className="top-header cmd-island">
      <div className="cmd-group">
        {onBackToProjects && (
          <button
            type="button"
            className="btn-back-projects tactile-btn"
            onClick={onBackToProjects}
            title="Return to Projects list"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Projects</span>
          </button>
        )}

        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="6" fill="#1C1C22" stroke="rgba(255,250,240,0.14)" strokeWidth="1" />
          <circle cx="9" cy="9.5" r="2.2" fill="#FF5C35" />
          <rect x="13" y="8" width="5.5" height="2.6" rx="1.3" fill="#F6F2EA" />
          <rect x="6.5" y="14.2" width="11" height="2.2" rx="1.1" fill="#686570" />
        </svg>

        <div className="cmd-sep" />

        <div className="brand-text">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {isEditingName ? (
            <input
              type="text"
              autoFocus
              className="bg-[var(--void)] border border-[var(--vermilion)] rounded-lg px-2.5 py-1 text-sm font-medium text-[var(--ivory)] outline-none"
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              onBlur={handleFinishRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFinishRename();
                if (e.key === 'Escape') setIsEditingName(false);
              }}
            />
          ) : (
            <h1
              style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '15px', fontWeight: 500, letterSpacing: '-0.015em', color: 'var(--ivory)', margin: 0 }}
              onClick={() => {
                if (projectId) {
                  setTempName(projectName || '');
                  setIsEditingName(true);
                }
              }}
            >
              <span>{projectName || 'CaptionLab'}</span>
              {projectId && (
                <Edit2 className="w-3.5 h-3.5 text-[var(--ink-3)] opacity-0 group-hover:opacity-100 transition-opacity" />
              )}
            </h1>
          )}

          {/* Autosave Status Indicator */}
          {projectId && autosaveStatus && (
            <div
              className={`autosave-pill ${autosaveStatus}`}
              style={{ background: 'transparent', border: 'none', padding: '0 4px', fontSize: '12px' }}
            >
              {autosaveStatus === 'saving' && (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin" style={{ color: 'var(--ink-2)' }} />
                  <span style={{ color: 'var(--ink-2)' }}>Saving...</span>
                </>
              )}
              {autosaveStatus === 'saved' && (
                <>
                  <span className="jade-dot" />
                  <span style={{ color: 'var(--jade)' }}>Saved</span>
                </>
              )}
              {autosaveStatus === 'dirty' && (
                <>
                  <span className="w-2 h-2 rounded-full bg-[var(--saffron)]" />
                  <span style={{ color: 'var(--saffron)' }}>Unsaved</span>
                </>
              )}
            </div>
          )}
          </div>
        </div>
      </div>

      <div className="cmd-group">
        {/* Undo / Redo Actions in Editor */}
        {projectId && (
          <div className="topbar-history-actions" style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
            <button
              type="button"
              className="ghost-ic topbar-action-btn disabled:opacity-30 disabled:pointer-events-none"
              style={{ width: '28px', height: '28px' }}
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo change (Ctrl+Z)"
              data-testid="topbar-undo-btn"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              className="ghost-ic topbar-action-btn disabled:opacity-30 disabled:pointer-events-none"
              style={{ width: '28px', height: '28px' }}
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo change (Ctrl+Y)"
              data-testid="topbar-redo-btn"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="cmd-sep" />

        {/* Quiet Hardware Status */}
        <div className="status-pill-container" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <div className="mono" style={{ fontSize: '12px', color: 'var(--ink-2)', display: 'inline-flex', alignItems: 'center', gap: '6px' }} title={deviceReason ? `Why: ${deviceReason}` : (hardware?.message || '')}>
            <span className="jade-dot" />
            <span style={{ color: 'var(--ivory)', fontWeight: 500 }}>{gpuName}</span>
            <span style={{ color: 'var(--ink-3)' }}>·</span>
            <span>{currentModel?.includes('turbo') ? 'turbo' : (currentModel || 'turbo')}</span>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="ghost-ic"
            title="Query GPU VRAM details"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[var(--vermilion)]' : ''}`} />
          </button>
        </div>

        {/* Primary Export Button on far right */}
        {projectId && onOpenExport && (
          <button
            type="button"
            className="topbar-primary-export ivory-cta"
            style={{ height: '32px', padding: '0 14px', fontSize: '12.5px' }}
            onClick={onOpenExport}
            title="Export Burned-in Video or Subtitles"
            data-testid="topbar-export-btn"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        )}
      </div>
    </header>
  );
}
