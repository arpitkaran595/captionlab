import React, { useState, useEffect } from 'react';
import {
  Folder,
  Plus,
  Play,
  Copy,
  Trash2,
  Clock,
  Calendar,
  Globe,
  Upload,
  Search,
  Edit2,
  Check,
  X,
  FileVideo,
  AlertTriangle,
  RotateCcw,
  Settings,
  Sparkles,
  DownloadCloud,
  Layers,
  Cpu,
  RefreshCw,
  HardDrive,
  VideoOff,
  SlidersHorizontal,
  Filter,
  Loader2,
  ArrowUpRight
} from 'lucide-react';
import NewProjectModal from './NewProjectModal';

export default function ProjectsHome({ onSelectProject, hardware }) {
  // Navigation: 'projects' | 'trash' | 'settings'
  const [activeTab, setActiveTab] = useState('projects');

  const [projects, setProjects] = useState([]);
  const [trashItems, setTrashItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [trashLoading, setTrashLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  // New Project Modal & Drag-over State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [droppedFile, setDroppedFile] = useState(null);
  const [isGlobalDragging, setIsGlobalDragging] = useState(false);

  // Delete / Trash Action State
  const [deleteCandidate, setDeleteCandidate] = useState(null);
  const [permanentDeleteCandidate, setPermanentDeleteCandidate] = useState(null);
  const [showEmptyTrashConfirm, setShowEmptyTrashConfirm] = useState(false);
  const [selectedForTrash, setSelectedForTrash] = useState([]);
  const [showBatchTrashConfirm, setShowBatchTrashConfirm] = useState(false);
  const [cleanUpExpanded, setCleanUpExpanded] = useState(false);
  const [showCleanUpBanner, setShowCleanUpBanner] = useState(true);
  const [showIncomplete, setShowIncomplete] = useState(false);
  const [sortMode, setSortMode] = useState('updated_desc');
  const [thumbLoadedMap, setThumbLoadedMap] = useState({});
  const [thumbErrorMap, setThumbErrorMap] = useState({});
  const [isRefreshingThumbnails, setIsRefreshingThumbnails] = useState(false);

  // Settings status
  const [importStatus, setImportStatus] = useState(null);
  const [isImporting, setIsImporting] = useState(false);

  const fetchProjects = async () => {
    try {
      const res = await fetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || []);
      }
    } catch (e) {
      console.error('Failed to load projects:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchTrash = async () => {
    try {
      setTrashLoading(true);
      const res = await fetch('/api/projects/trash');
      if (res.ok) {
        const data = await res.json();
        setTrashItems(data.trash || []);
      }
    } catch (e) {
      console.error('Failed to load trash:', e);
    } finally {
      setTrashLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
    fetchTrash();
  }, []);

  // Polling for any projects in processing state
  useEffect(() => {
    const hasProcessing = projects.some(
      (p) => p.status === 'processing' || p.transcription?.status === 'processing'
    );
    if (!hasProcessing) return;

    const interval = setInterval(() => {
      fetchProjects();
    }, 2000);
    return () => clearInterval(interval);
  }, [projects]);

  // Global 'N' keyboard shortcut & global window drag-and-drop
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'n' || e.key === 'N') {
        if (
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) ||
          document.activeElement?.isContentEditable
        ) {
          return;
        }
        if (!isModalOpen) {
          e.preventDefault();
          setDroppedFile(null);
          setIsModalOpen(true);
        }
      }
    };

    const handleDragEnter = (e) => {
      e.preventDefault();
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        setIsGlobalDragging(true);
      }
    };

    const handleDragOver = (e) => {
      e.preventDefault();
      if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
        setIsGlobalDragging(true);
      }
    };

    const handleDragLeave = (e) => {
      e.preventDefault();
      if (
        e.clientX <= 0 ||
        e.clientY <= 0 ||
        e.clientX >= window.innerWidth ||
        e.clientY >= window.innerHeight
      ) {
        setIsGlobalDragging(false);
      }
    };

    const handleDrop = (e) => {
      e.preventDefault();
      setIsGlobalDragging(false);
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0];
        setDroppedFile(file);
        setIsModalOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('dragenter', handleDragEnter);
    window.addEventListener('dragover', handleDragOver);
    window.addEventListener('dragleave', handleDragLeave);
    window.addEventListener('drop', handleDrop);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('dragenter', handleDragEnter);
      window.removeEventListener('dragover', handleDragOver);
      window.removeEventListener('dragleave', handleDragLeave);
      window.removeEventListener('drop', handleDrop);
    };
  }, [isModalOpen]);

  const handleStartRename = (e, proj) => {
    e.stopPropagation();
    setEditingId(proj.id);
    setEditName(proj.name);
  };

  const handleSaveRename = async (e, id) => {
    e.stopPropagation();
    if (!editName.trim()) {
      setEditingId(null);
      return;
    }
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editName.trim() })
      });
      if (res.ok) {
        setProjects((prev) =>
          prev.map((p) => (p.id === id ? { ...p, name: editName.trim() } : p))
        );
      }
    } catch (err) {
      console.error('Rename failed:', err);
    } finally {
      setEditingId(null);
    }
  };

  const handleDuplicate = async (e, id) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/projects/${id}/duplicate`, { method: 'POST' });
      if (res.ok) {
        await fetchProjects();
      }
    } catch (err) {
      console.error('Duplicate failed:', err);
    }
  };

  const confirmDelete = async () => {
    if (!deleteCandidate) return;
    try {
      const res = await fetch(`/api/projects/${deleteCandidate.id}`, { method: 'DELETE' });
      if (res.ok) {
        await fetchProjects();
        await fetchTrash();
      }
    } catch (err) {
      console.error('Delete failed:', err);
    } finally {
      setDeleteCandidate(null);
    }
  };

  const handleRestore = async (trashId) => {
    try {
      const res = await fetch(`/api/projects/trash/${trashId}/restore`, { method: 'POST' });
      if (res.ok) {
        await fetchProjects();
        await fetchTrash();
      }
    } catch (err) {
      console.error('Restore failed:', err);
    }
  };

  const handlePermanentDelete = async (trashId) => {
    try {
      const res = await fetch(`/api/projects/trash/${trashId}`, { method: 'DELETE' });
      if (res.ok) {
        await fetchTrash();
      }
    } catch (err) {
      console.error('Permanent delete failed:', err);
    } finally {
      setPermanentDeleteCandidate(null);
    }
  };

  const handleEmptyTrash = async () => {
    try {
      const res = await fetch('/api/projects/trash', { method: 'DELETE' });
      if (res.ok) {
        await fetchTrash();
      }
    } catch (err) {
      console.error('Empty trash failed:', err);
    } finally {
      setShowEmptyTrashConfirm(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setIsRefreshingThumbnails(true);
      await fetch('/api/projects/refresh-thumbnails', { method: 'POST' });
    } catch (e) {
      console.warn('Refresh thumbnails warning:', e);
    } finally {
      await fetchProjects();
      setIsRefreshingThumbnails(false);
    }
  };

  const handleToggleSelectProject = (id) => {
    setSelectedForTrash((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSelectAllIncomplete = () => {
    const incompleteIds = projects.filter((p) => p.isIncomplete).map((p) => p.id);
    if (selectedForTrash.length === incompleteIds.length) {
      setSelectedForTrash([]);
    } else {
      setSelectedForTrash(incompleteIds);
    }
  };

  const handleBatchTrash = async () => {
    if (selectedForTrash.length === 0) return;
    try {
      for (const id of selectedForTrash) {
        await fetch(`/api/projects/${id}`, { method: 'DELETE' });
      }
      setSelectedForTrash([]);
      setShowBatchTrashConfirm(false);
      setCleanUpExpanded(false);
      await fetchProjects();
      await fetchTrash();
    } catch (e) {
      console.error('Batch trash error:', e);
    }
  };

  const handleImportOldJobs = async () => {
    try {
      setIsImporting(true);
      setImportStatus('Scanning data/outputs/ for legacy jobs...');
      const res = await fetch('/api/projects/import-legacy', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setImportStatus(data.message || `Imported ${data.count} jobs.`);
        await fetchProjects();
        await fetchTrash();
      } else {
        setImportStatus('Failed to import old jobs.');
      }
    } catch (err) {
      setImportStatus(`Import error: ${err.message}`);
    } finally {
      setIsImporting(false);
    }
  };

  const formatDuration = (seconds) => {
    if (!seconds || isNaN(seconds)) return '00:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch (e) {
      return '';
    }
  };

  const incompleteProjects = projects.filter((p) => p.isIncomplete);
  const visibleProjects = projects.filter((p) => (showIncomplete ? true : !p.isIncomplete));

  const filteredProjects = visibleProjects.filter((p) =>
    (p.name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  filteredProjects.sort((a, b) => {
    if (sortMode === 'name_asc') {
      return (a.name || '').localeCompare(b.name || '');
    } else if (sortMode === 'duration_desc') {
      return (b.duration || 0) - (a.duration || 0);
    } else if (sortMode === 'duration_asc') {
      return (a.duration || 0) - (b.duration || 0);
    } else {
      return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
    }
  });

  const recents = projects.filter((p) => !p.isIncomplete).slice(0, 4);

  return (
    <div className="projects-page-shell projects-layout spatial-shell" data-testid="projects-page-shell">
      {/* Global Drag Overlay */}
      {isGlobalDragging && (
        <div className="global-drag-overlay" data-testid="global-drag-overlay">
          <div className="global-drag-content">
            <Upload className="w-12 h-12 text-amber-300 animate-bounce mb-3" />
            <h2 className="text-xl font-bold text-white">Drop video to create project</h2>
            <p className="text-sm text-slate-300 mt-1">Supports MP4, MOV, MKV, or WebM</p>
          </div>
        </div>
      )}

      {/* Floating Hardware Dock Sidebar */}
      <aside className="projects-sidebar sidebar-island" data-testid="projects-sidebar">
        {/* Brand */}
        <div className="brand-row">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="20" height="20" rx="6" fill="#1C1C22" stroke="rgba(255,250,240,0.14)" strokeWidth="1" />
            <circle cx="9" cy="9.5" r="2.2" fill="#FF5C35" />
            <rect x="13" y="8" width="5.5" height="2.6" rx="1.3" fill="#F6F2EA" />
            <rect x="6.5" y="14.2" width="11" height="2.2" rx="1.1" fill="#686570" />
          </svg>
          <span className="brand-title">CaptionLab</span>
        </div>

        {/* Primary Action Button */}
        <button
          type="button"
          className="btn-new-project-primary ivory-cta"
          style={{ width: '100%', height: '40px', justifyContent: 'center' }}
          data-testid="btn-new-project-primary"
          title="Create a new caption project from video (N)"
          onClick={() => {
            setDroppedFile(null);
            setIsModalOpen(true);
          }}
        >
          <Plus className="w-4 h-4" />
          <span>New project</span>
          <kbd className="kbd-n mono">N</kbd>
        </button>

        {/* Navigation Rail */}
        <nav className="nav-stack">
          <button
            type="button"
            className={`nav-link ${activeTab === 'projects' ? 'active' : ''}`}
            data-testid="nav-projects"
            onClick={() => setActiveTab('projects')}
          >
            <span className="nav-left">
              <Folder className="w-4 h-4" />
              <span>Projects</span>
            </span>
            <span className="nav-num mono">{projects.length}</span>
          </button>

          <button
            type="button"
            className={`nav-link ${activeTab === 'trash' ? 'active' : ''}`}
            data-testid="nav-trash"
            onClick={() => {
              setActiveTab('trash');
              fetchTrash();
            }}
          >
            <span className="nav-left">
              <Trash2 className="w-4 h-4" />
              <span>Trash</span>
            </span>
            <span className="nav-num mono" style={trashItems.length > 0 ? { color: 'var(--vermilion)' } : undefined}>
              {trashItems.length}
            </span>
          </button>

          <button
            type="button"
            className={`nav-link ${activeTab === 'settings' ? 'active' : ''}`}
            data-testid="nav-settings"
            onClick={() => setActiveTab('settings')}
          >
            <span className="nav-left">
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </span>
          </button>
        </nav>

        {/* Hardware Status Card */}
        <div className="hw-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '12px', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: '6px', color: 'var(--ivory)' }}>
              <span className="jade-dot" />
              {hardware?.gpuName ? hardware.gpuName : 'Faster-Whisper'}
            </span>
            <div className="vu-bars" aria-hidden="true">
              <div className="vu" style={{ height: '6px' }} />
              <div className="vu" style={{ height: '12px' }} />
              <div className="vu" style={{ height: '9px' }} />
              <div className="vu" style={{ height: '14px' }} />
            </div>
          </div>
          <span className="mono" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>
            {hardware?.device === 'cpu' ? 'CPU · int8 quantized' : 'CUDA · GPU accelerated'}
          </span>
        </div>
      </aside>

      {/* Main Screening Room Island */}
      <main className="projects-main-content main-island">
        {/* ================================================================= */}
        {/* 1. PROJECTS TAB                                                   */}
        {/* ================================================================= */}
        {activeTab === 'projects' && (
          <div className="projects-tab-view" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Top Toolbar */}
            <header className="hdr-bar">
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
                <h1 style={{ fontSize: '23px', fontWeight: 500, letterSpacing: '-0.025em', color: 'var(--ivory)' }}>Projects</h1>
                <span className="mono" style={{ fontSize: '12.5px', color: 'var(--ink-3)' }}>{filteredProjects.length} active</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div className="search-box-container search-pill">
                  <Search className="search-icon w-3.5 h-3.5" />
                  <input
                    type="text"
                    className="projects-search-input"
                    placeholder="Search reels & drafts"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    data-testid="projects-search-input"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      onClick={() => setSearchQuery('')}
                      title="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="tactile-btn" style={{ padding: '0 8px' }}>
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <select
                    className="projects-sort-select"
                    style={{ background: 'transparent', border: 'none', color: 'inherit', fontSize: '12.5px', outline: 'none', cursor: 'pointer' }}
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value)}
                    data-testid="projects-sort-select"
                    title="Sort projects"
                  >
                    <option value="updated_desc" style={{ background: '#17171c' }}>Last edited</option>
                    <option value="name_asc" style={{ background: '#17171c' }}>Name (A-Z)</option>
                    <option value="duration_desc" style={{ background: '#17171c' }}>Duration (Longest)</option>
                    <option value="duration_asc" style={{ background: '#17171c' }}>Duration (Shortest)</option>
                  </select>
                </div>

                {incompleteProjects.length > 0 && (
                  <button
                    type="button"
                    className={`tactile-btn ${showIncomplete ? 'active' : ''}`}
                    onClick={() => setShowIncomplete(!showIncomplete)}
                    title={showIncomplete ? 'Hide incomplete draft and test projects' : 'Show incomplete draft and test projects'}
                    data-testid="toggle-incomplete-projects"
                  >
                    <span>{showIncomplete ? 'Hide incomplete' : 'Show incomplete'}</span>
                    <span className="mono" style={{ color: 'var(--saffron)' }}>{incompleteProjects.length}</span>
                  </button>
                )}

                <button
                  type="button"
                  className="tactile-btn"
                  onClick={handleRefresh}
                  disabled={isRefreshingThumbnails}
                  title="Refresh projects list and thumbnails"
                  data-testid="btn-refresh-projects"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingThumbnails ? 'animate-spin text-amber-400' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </header>

            {/* Clean up suggestions banner */}
            {showCleanUpBanner && incompleteProjects.length > 0 && (
              <div className="cleanup-suggestions-banner" data-testid="cleanup-suggestions-banner">
                <div className="cleanup-banner-header">
                  <div className="cleanup-banner-info">
                    <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                    <span className="cleanup-banner-title">
                      Clean up suggestions: {incompleteProjects.length} test artifact{incompleteProjects.length > 1 ? 's' : ''} or incomplete draft{incompleteProjects.length > 1 ? 's' : ''} detected.
                    </span>
                  </div>
                  <div className="cleanup-banner-actions">
                    <button
                      type="button"
                      className="btn-text-gold"
                      onClick={() => setCleanUpExpanded(!cleanUpExpanded)}
                      data-testid="btn-toggle-cleanup-list"
                    >
                      {cleanUpExpanded ? 'Hide suggestions' : 'Review & Clean Up'}
                    </button>
                    <button
                      type="button"
                      className="btn-text-muted"
                      onClick={() => setShowCleanUpBanner(false)}
                      title="Dismiss banner"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {cleanUpExpanded && (
                  <div className="cleanup-expanded-list">
                    <div className="cleanup-list-toolbar">
                      <label className="cleanup-select-all-label">
                        <input
                          type="checkbox"
                          checked={selectedForTrash.length === incompleteProjects.length && incompleteProjects.length > 0}
                          onChange={handleSelectAllIncomplete}
                          data-testid="cleanup-select-all"
                        />
                        <span>Select all ({incompleteProjects.length})</span>
                      </label>

                      <button
                        type="button"
                        className="btn-control btn-danger"
                        disabled={selectedForTrash.length === 0}
                        onClick={() => setShowBatchTrashConfirm(true)}
                        data-testid="btn-move-selected-to-trash"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Move selected to Trash ({selectedForTrash.length})</span>
                      </button>
                    </div>

                    <div className="cleanup-items-grid">
                      {incompleteProjects.map((proj) => {
                        const isSelected = selectedForTrash.includes(proj.id);
                        const reason = !proj.hasSourceVideo
                          ? 'Missing video'
                          : proj.wordCount < 10
                          ? '<10 words'
                          : (proj.name || '').startsWith('Copy of') || (proj.name || '').endsWith('copy')
                          ? 'Test copy'
                          : 'Test draft';

                        return (
                          <div
                            key={`cleanup-${proj.id}`}
                            className={`cleanup-item-row ${isSelected ? 'selected' : ''}`}
                            onClick={() => handleToggleSelectProject(proj.id)}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectProject(proj.id)}
                              onClick={(e) => e.stopPropagation()}
                              data-testid={`cleanup-check-${proj.id}`}
                            />
                            <span className="cleanup-item-name truncate">{proj.name}</span>
                            <span className="badge-pill badge-reason">{reason}</span>
                            <span className="cleanup-item-meta">{proj.wordCount} words • {formatDuration(proj.duration)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Featured Continue Reel + Recent Sessions */}
            {!searchQuery && recents.length > 0 && (() => {
              const heroProj = recents[0];
              const heroPortrait = heroProj.video?.height > heroProj.video?.width;
              const heroAspect = heroPortrait ? '9:16' : heroProj.video?.width === heroProj.video?.height ? '1:1' : '16:9';
              const heroThumbUrl = `/api/projects/${heroProj.id}/thumbnail?t=${new Date(heroProj.updatedAt || 0).getTime()}`;
              const recentRest = recents.slice(1, 3);

              return (
                <section className="hero-deck recents-section obscura-enter" data-testid="recents-section">
                  <div
                    className="hero-spotlight"
                    onClick={() => onSelectProject && onSelectProject(heroProj.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="hero-ambient" />
                    <div className="hero-thumb-wrap">
                      {heroProj.hasSourceVideo ? (
                        <>
                          <img className="hero-thumb-bg" src={heroThumbUrl} alt="" aria-hidden="true" />
                          <img className="hero-thumb-fg" src={heroThumbUrl} alt={heroProj.name} />
                        </>
                      ) : (
                        <div className="recent-no-video" style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <VideoOff className="w-5 h-5 text-slate-500" />
                        </div>
                      )}
                      <span className="glass-badge gb-tl mono" style={{ fontSize: '10px', padding: '2px 6px' }}>{heroAspect}</span>
                    </div>
                    <div className="hero-copy">
                      <span className="kicker-pill">
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--vermilion)' }} />
                        Last cut in progress
                      </span>
                      <div className="hero-name">{heroProj.name}</div>
                      <div className="hero-quote">
                        {heroProj.previewText ? `"${heroProj.previewText}"` : `${heroProj.wordCount || 0} words ready in studio`}
                      </div>
                      <div className="mono" style={{ fontSize: '11.5px', color: 'var(--ink-3)' }}>
                        {formatDuration(heroProj.duration)} · {heroProj.wordCount || 0} words · {(heroProj.language || 'hi').toUpperCase()} · Saved {formatDate(heroProj.updatedAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="ivory-cta"
                      style={{ position: 'relative', zIndex: 1, flexShrink: 0 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectProject && onSelectProject(heroProj.id);
                      }}
                    >
                      <span>Open studio</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="recent-stack">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 4px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--ink-2)' }}>Recent sessions</span>
                      {incompleteProjects.length > 0 && (
                        <button
                          type="button"
                          className="mono"
                          style={{ fontSize: '11px', color: 'var(--saffron)', cursor: 'pointer', background: 'none', border: 'none' }}
                          onClick={() => {
                            setShowCleanUpBanner(true);
                            setCleanUpExpanded(true);
                          }}
                        >
                          Clean up {incompleteProjects.length} drafts →
                        </button>
                      )}
                    </div>
                    {(recentRest.length > 0 ? recentRest : [heroProj]).map((proj) => {
                      const isPortrait = proj.video?.height > proj.video?.width;
                      const aspect = isPortrait ? '9:16' : proj.video?.width === proj.video?.height ? '1:1' : '16:9';
                      return (
                        <div
                          key={`recent-${proj.id}`}
                          className="recent-item"
                          onClick={() => onSelectProject && onSelectProject(proj.id)}
                          title={`Open ${proj.name}`}
                        >
                          {!proj.hasSourceVideo ? (
                            <div className="recent-mini" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <VideoOff className="w-3.5 h-3.5 text-slate-500" />
                            </div>
                          ) : (
                            <img
                              src={`/api/projects/${proj.id}/thumbnail?t=${new Date(proj.updatedAt || 0).getTime()}`}
                              alt={proj.name}
                              className="recent-mini"
                              onError={() => setThumbErrorMap((prev) => ({ ...prev, [proj.id]: true }))}
                            />
                          )}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--ivory)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {proj.name}
                            </div>
                            <div className="mono" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>
                              {aspect} · {formatDuration(proj.duration)} · {(proj.language || 'hi').toUpperCase()}
                            </div>
                          </div>
                          <span className="mono" style={{ fontSize: '11px', color: 'var(--ink-3)' }}>{formatDate(proj.updatedAt)}</span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })()}

            {/* Project Cards Grid */}
            {loading ? (
              <div className="projects-loading-state">
                <RefreshCw className="w-6 h-6 animate-spin text-amber-400" />
                <span>Loading projects...</span>
              </div>
            ) : filteredProjects.length === 0 ? (
              <div className="projects-empty-card" data-testid="projects-empty-card">
                <div className="empty-icon-box">
                  <FileVideo className="w-10 h-10 text-amber-300" />
                </div>
                <h3>{searchQuery ? 'No matching projects' : 'No projects yet'}</h3>
                <p>
                  {searchQuery
                    ? `No project matches "${searchQuery}". Try a different keyword.`
                    : 'Upload a video to start transcribing, timing, and styling bilingual captions.'}
                </p>
                {!searchQuery && (
                  <button
                    type="button"
                    className="btn-control btn-primary mt-3"
                    onClick={() => {
                      setDroppedFile(null);
                      setIsModalOpen(true);
                    }}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create First Project</span>
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--ink-2)' }}>All projects</span>
                </div>
                <div className="projects-grid" data-testid="projects-grid">
                {filteredProjects.map((proj) => {
                  const isEditing = editingId === proj.id;
                  const isPortrait = proj.video?.height > proj.video?.width;
                  const aspectLabel = isPortrait
                    ? '9:16'
                    : proj.video?.width === proj.video?.height
                    ? '1:1'
                    : '16:9';
                  const isProcessing =
                    proj.status === 'processing' || proj.transcription?.status === 'processing';
                  const thumbSrc = `/api/projects/${proj.id}/thumbnail?t=${new Date(proj.updatedAt || 0).getTime()}`;

                  return (
                    <div
                      key={proj.id}
                      className="project-card film-card obscura-enter"
                      data-testid={`project-card-${proj.id}`}
                      onClick={() => onSelectProject && onSelectProject(proj.id)}
                    >
                      {/* 16:10 Film Thumbnail Box */}
                      <div className="project-thumbnail-box thumb-box">
                        {isProcessing ? (
                          <div className="thumb-processing-state" data-testid="thumb-processing-state">
                            <div className="processing-spinner-ring" />
                            <span className="processing-stage-label">
                              {proj.stage === 'transcribing'
                                ? `Transcribing (${proj.progress || 0}%)`
                                : proj.stage === 'extracting_audio'
                                ? 'Extracting Audio...'
                                : proj.stage === 'finalizing'
                                ? 'Finalizing...'
                                : 'Processing...'}
                            </span>
                          </div>
                        ) : !proj.hasSourceVideo ? (
                          <div className="thumb-no-video" data-testid="thumb-no-video">
                            <VideoOff className="w-7 h-7 text-slate-500 mb-1" />
                            <span className="no-video-text">No video source</span>
                          </div>
                        ) : (
                          <>
                            {!thumbLoadedMap[proj.id] && !thumbErrorMap[proj.id] && (
                              <div className="thumb-skeleton" />
                            )}
                            <img
                              src={thumbSrc}
                              alt=""
                              aria-hidden="true"
                              className="thumb-blur"
                            />
                            <img
                              src={thumbSrc}
                              alt={proj.name}
                              className="thumb-main"
                              onLoad={() => setThumbLoadedMap((prev) => ({ ...prev, [proj.id]: true }))}
                              onError={() => setThumbErrorMap((prev) => ({ ...prev, [proj.id]: true }))}
                            />
                          </>
                        )}

                        <span className="glass-badge gb-tl mono aspect-badge">{aspectLabel}</span>
                        {proj.duration > 0 && (
                          <span className="glass-badge gb-br mono duration-badge">
                            {formatDuration(proj.duration)}
                          </span>
                        )}
                        {proj.isIncomplete && (
                          <span
                            className="glass-badge badge-incomplete"
                            style={{ top: '8px', right: '8px', color: 'var(--saffron)', borderColor: 'rgba(242,184,75,0.35)' }}
                            title="Incomplete draft or test artifact"
                          >
                            Incomplete
                          </span>
                        )}

                        <div className="thumb-hover-overlay">
                          <span className="btn-open-project ivory-cta" style={{ height: '32px', padding: '0 12px', fontSize: '12px' }}>
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Open studio</span>
                          </span>
                        </div>
                      </div>

                      {/* Card Title Line */}
                      <div className="card-title-line">
                        {isEditing ? (
                          <div className="inline-rename-box rename-input-box" onClick={(e) => e.stopPropagation()} style={{ width: '100%' }}>
                            <input
                              type="text"
                              className="rename-input"
                              value={editName}
                              autoFocus
                              onChange={(e) => setEditName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveRename(e, proj.id);
                                if (e.key === 'Escape') setEditingId(null);
                              }}
                            />
                            <button
                              type="button"
                              className="btn-icon-action btn-rename-save text-emerald-400"
                              onClick={(e) => handleSaveRename(e, proj.id)}
                              title="Save name"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              className="btn-icon-action btn-rename-cancel"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingId(null);
                              }}
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5 text-slate-400" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <h3
                              className="card-name card-title project-card-title"
                              title={`Double click or click pencil to rename: ${proj.name}`}
                              onDoubleClick={(e) => handleStartRename(e, proj)}
                            >
                              {proj.name}
                            </h3>
                            <button
                              type="button"
                              className="ghost-ic btn-rename-trigger"
                              onClick={(e) => handleStartRename(e, proj)}
                              title="Rename project"
                              data-testid={`btn-rename-${proj.id}`}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>

                      {/* Metadata Footer */}
                      <div className="card-sub">
                        <div className="card-meta-left mono">
                          <span className="card-date-text">{formatDate(proj.updatedAt)}</span>
                          <span>·</span>
                          <span className="badge-lang-tag obscura-lang">
                            {(proj.language || 'hi').toUpperCase()}
                          </span>
                          <span>·</span>
                          <span>{proj.wordCount || 0}w</span>
                        </div>

                        <div className="card-actions flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="ghost-ic card-btn-action"
                            title="Duplicate project"
                            onClick={(e) => handleDuplicate(e, proj.id)}
                            data-testid={`btn-duplicate-${proj.id}`}
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            className="ghost-ic card-btn-action btn-danger-hover"
                            title="Move to trash"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteCandidate(proj);
                              }}
                              data-testid={`btn-trash-${proj.id}`}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                            </button>
                          </div>
                        </div>
                      </div>
                  );
                })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* 2. TRASH TAB                                                      */}
        {/* ================================================================= */}
        {activeTab === 'trash' && (
          <div className="trash-tab-view" data-testid="trash-tab-view">
            <header className="projects-header">
              <div className="projects-header-left">
                <h1 className="projects-page-title flex items-center gap-2">
                  <Trash2 className="w-5 h-5 text-rose-400" />
                  <span>Trash</span>
                </h1>
                <span className="projects-counter-pill">{trashItems.length} items</span>
              </div>

              <div className="projects-header-right">
                {trashItems.length > 0 && (
                  <button
                    type="button"
                    className="btn-control btn-danger"
                    data-testid="btn-empty-trash"
                    onClick={() => setShowEmptyTrashConfirm(true)}
                    title="Permanently remove all items in trash"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Empty Trash</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn-control btn-secondary"
                  onClick={fetchTrash}
                  title="Refresh trash"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>
            </header>

            <div className="trash-disclaimer-banner">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Items in trash can be restored back to your active projects at any time. Items older than 30 days are automatically purged.
              </span>
            </div>

            {trashLoading ? (
              <div className="projects-loading-state">
                <RefreshCw className="w-6 h-6 animate-spin text-amber-400" />
                <span>Loading trash...</span>
              </div>
            ) : trashItems.length === 0 ? (
              <div className="projects-empty-card" data-testid="trash-empty-card">
                <div className="empty-icon-box text-slate-500">
                  <Trash2 className="w-10 h-10" />
                </div>
                <h3>Trash is empty</h3>
                <p>Deleted projects will appear here before permanent purge.</p>
              </div>
            ) : (
              <div className="trash-list-container">
                <table className="trash-table" data-testid="trash-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Duration</th>
                      <th>Deleted At</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trashItems.map((item) => (
                      <tr key={item.trashId} className="trash-row" data-testid={`trash-item-${item.trashId}`}>
                        <td className="trash-name-cell">
                          <div className="flex items-center gap-3">
                            <div className="trash-thumb-mini">
                              {item.hasThumbnail ? (
                                <img
                                  src={`/api/projects/${item.originalId}/thumbnail`}
                                  alt={item.name}
                                  className="w-full h-full object-cover rounded"
                                />
                              ) : (
                                <FileVideo className="w-4 h-4 text-slate-500" />
                              )}
                            </div>
                            <div>
                              <div className="trash-project-name font-semibold text-slate-200">{item.name}</div>
                              <div className="text-xs text-slate-500 font-mono">{item.originalId}</div>
                            </div>
                          </div>
                        </td>
                        <td className="text-sm text-slate-400 font-mono">
                          {formatDuration(item.duration)}
                        </td>
                        <td className="text-sm text-slate-400">
                          {formatDate(item.trashedAt)}
                        </td>
                        <td className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              className="btn-control btn-secondary text-xs"
                              data-testid={`btn-restore-${item.trashId}`}
                              title="Restore project back to active list"
                              onClick={() => handleRestore(item.trashId)}
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Restore</span>
                            </button>
                            <button
                              type="button"
                              className="btn-control btn-danger text-xs"
                              title="Delete permanently"
                              onClick={() => setPermanentDeleteCandidate(item)}
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* 3. SETTINGS TAB                                                   */}
        {/* ================================================================= */}
        {activeTab === 'settings' && (
          <div className="settings-tab-view" data-testid="settings-tab-view">
            <header className="projects-header">
              <div className="projects-header-left">
                <h1 className="projects-page-title flex items-center gap-2">
                  <Settings className="w-5 h-5 text-amber-300" />
                  <span>Settings & System</span>
                </h1>
              </div>
            </header>

            <div className="settings-sections-container">
              {/* Legacy Import Box */}
              <div className="settings-card" data-testid="settings-legacy-card">
                <div className="settings-card-header">
                  <DownloadCloud className="w-5 h-5 text-amber-400" />
                  <div>
                    <h3 className="settings-card-title">Import Old Jobs</h3>
                    <p className="settings-card-desc">
                      Scan <code>data/outputs/</code> and bulk-import previous jobs as projects. Existing files in <code>data/outputs/</code> and <code>data/uploads/</code> are preserved untouched.
                    </p>
                  </div>
                </div>

                <div className="settings-card-body">
                  <button
                    type="button"
                    className="btn-control btn-primary btn-import-legacy"
                    data-testid="btn-import-old-jobs"
                    disabled={isImporting}
                    onClick={handleImportOldJobs}
                  >
                    {isImporting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Importing Old Jobs...</span>
                      </>
                    ) : (
                      <>
                        <Folder className="w-4 h-4" />
                        <span>Import Old Jobs</span>
                      </>
                    )}
                  </button>

                  {importStatus && (
                    <div className="import-status-pill mt-3">
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{importStatus}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Hardware & Acceleration Spec */}
              <div className="settings-card">
                <div className="settings-card-header">
                  <Cpu className="w-5 h-5 text-amber-400" />
                  <div>
                    <h3 className="settings-card-title">AI Engine & Acceleration</h3>
                    <p className="settings-card-desc">Local transcription configuration and runtime acceleration profile.</p>
                  </div>
                </div>
                <div className="settings-card-body">
                  <div className="spec-table">
                    <div className="spec-row">
                      <span className="spec-label">Model</span>
                      <span className="spec-value font-mono">large-v3-turbo (faster-whisper)</span>
                    </div>
                    <div className="spec-row">
                      <span className="spec-label">Compute Device</span>
                      <span className="spec-value font-mono">{hardware?.device || 'auto'}</span>
                    </div>
                    <div className="spec-row">
                      <span className="spec-label">Compute Type</span>
                      <span className="spec-value font-mono">{hardware?.compute_type || 'auto'}</span>
                    </div>
                    <div className="spec-row">
                      <span className="spec-label">Default Script Mode</span>
                      <span className="spec-value font-mono">Hindi (Devanagari)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Glossary & Privacy */}
              <div className="settings-card">
                <div className="settings-card-header">
                  <HardDrive className="w-5 h-5 text-amber-400" />
                  <div>
                    <h3 className="settings-card-title">Local Data & Privacy</h3>
                    <p className="settings-card-desc">CaptionLab runs 100% locally on your workstation. No audio or text leaves your machine.</p>
                  </div>
                </div>
                <div className="settings-card-body">
                  <div className="spec-table">
                    <div className="spec-row">
                      <span className="spec-label">Personal Glossary Path</span>
                      <span className="spec-value font-mono">data/glossary.json</span>
                    </div>
                    <div className="spec-row">
                      <span className="spec-label">Projects Directory</span>
                      <span className="spec-value font-mono">data/projects/</span>
                    </div>
                    <div className="spec-row">
                      <span className="spec-label">Trash Auto-Purge Policy</span>
                      <span className="spec-value font-mono">30 Days</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* =================================================================== */}
      {/* MODALS                                                              */}
      {/* =================================================================== */}

      {/* Apple-Smooth New Project Modal */}
      <NewProjectModal
        isOpen={isModalOpen}
        initialFile={droppedFile}
        onClose={() => {
          setIsModalOpen(false);
          setDroppedFile(null);
          fetchProjects();
        }}
        onContinueInBackground={(newId) => {
          setIsModalOpen(false);
          setDroppedFile(null);
          fetchProjects();
        }}
        onProjectCreated={(newId) => {
          setIsModalOpen(false);
          setDroppedFile(null);
          fetchProjects();
          if (onSelectProject) {
            onSelectProject(newId);
          }
        }}
        hardware={hardware}
      />

      {/* Delete Confirmation Modal */}
      {deleteCandidate && (
        <div className="modal-backdrop" onClick={() => setDeleteCandidate(null)}>
          <div className="modal-card modal-delete" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title text-rose-400 flex items-center gap-2">
                <Trash2 className="w-5 h-5" />
                <span>Move Project to Trash?</span>
              </h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setDeleteCandidate(null)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal-body">
              <p className="text-slate-300 text-sm">
                Are you sure you want to delete <strong>"{deleteCandidate.name}"</strong>?
              </p>
              <p className="text-slate-400 text-xs mt-2">
                This project will be safely moved to <code>data/projects/.trash/</code> and can be restored if needed.
              </p>
              <div className="modal-actions mt-4">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setDeleteCandidate(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-modal-danger"
                  onClick={confirmDelete}
                >
                  Move to Trash
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Batch Trash Cleanup Modal */}
      {showBatchTrashConfirm && (
        <div className="modal-backdrop" onClick={() => setShowBatchTrashConfirm(false)}>
          <div className="modal-card modal-delete" data-testid="modal-confirm-trash" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title text-rose-400 flex items-center gap-2">
                <Trash2 className="w-5 h-5" />
                <span>Move Selected to Trash?</span>
              </h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowBatchTrashConfirm(false)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal-body">
              <p className="text-slate-300 text-sm">
                Move <strong>{selectedForTrash.length} project(s)</strong> to Trash?
              </p>
              <p className="text-slate-400 text-xs mt-2">
                These projects will be moved to the Trash tab. You can restore them anytime or permanently delete them later.
              </p>
              <div className="modal-actions mt-4">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setShowBatchTrashConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-modal-danger"
                  onClick={handleBatchTrash}
                  data-testid="btn-confirm-trash"
                >
                  Move to Trash
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty Trash Confirmation Modal */}
      {showEmptyTrashConfirm && (
        <div className="modal-backdrop" onClick={() => setShowEmptyTrashConfirm(false)}>
          <div className="modal-card modal-delete" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title text-rose-400 flex items-center gap-2">
                <Trash2 className="w-5 h-5" />
                <span>Empty All Items in Trash?</span>
              </h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowEmptyTrashConfirm(false)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal-body">
              <p className="text-slate-300 text-sm">
                Are you sure you want to permanently delete all {trashItems.length} item(s) in trash?
              </p>
              <p className="text-rose-400 text-xs mt-2">
                This operation cannot be undone.
              </p>
              <div className="modal-actions mt-4">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setShowEmptyTrashConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-modal-danger"
                  onClick={handleEmptyTrash}
                >
                  Empty Trash Permanently
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Single Item Modal */}
      {permanentDeleteCandidate && (
        <div className="modal-backdrop" onClick={() => setPermanentDeleteCandidate(null)}>
          <div className="modal-card modal-delete" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title text-rose-400 flex items-center gap-2">
                <Trash2 className="w-5 h-5" />
                <span>Permanently Delete Item?</span>
              </h2>
              <button
                type="button"
                className="modal-close"
                onClick={() => setPermanentDeleteCandidate(null)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="modal-body">
              <p className="text-slate-300 text-sm">
                Permanently delete <strong>"{permanentDeleteCandidate.name}"</strong>?
              </p>
              <div className="modal-actions mt-4">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setPermanentDeleteCandidate(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-modal-danger"
                  onClick={() => handlePermanentDelete(permanentDeleteCandidate.trashId)}
                >
                  Delete Permanently
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
