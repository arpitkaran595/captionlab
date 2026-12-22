import React, { useState, useEffect, useRef, useMemo } from 'react';
import TopBar from './components/TopBar';
import StepIndicator from './components/StepIndicator';
import UploadCard from './components/UploadCard';
import SettingsCard from './components/SettingsCard';
import CompactVideoPlayer from './components/CompactVideoPlayer';
import ResultsCard from './components/ResultsCard';
import GapsWarningCard from './components/GapsWarningCard';
import TranscriptCard from './components/TranscriptCard';
import ExportCard from './components/ExportCard';
import CaptionStyleCard from './components/CaptionStyleCard';
import VideoExportCard from './components/VideoExportCard';
import PreviousRunsCard from './components/PreviousRunsCard';
import WordEditorModal from './components/WordEditorModal';
import FindReplaceModal from './components/FindReplaceModal';
import GlossaryModal from './components/GlossaryModal';
import ReviewUncertainModal from './components/ReviewUncertainModal';
import ProjectsHome from './components/ProjectsHome';
import CaptionTimeline from './components/CaptionTimeline';
import ObscuraColorControl from './components/ObscuraColorControl';
import { FileText, Palette, Sparkles, Languages, Download, ChevronLeft, ChevronRight, Sliders, X, Layers } from 'lucide-react';
import { groupWordsIntoCaptions } from './utils/grouping';
import { normalizeWordText } from './utils/hinglishDict';
import { transliterateDevanagariToHinglish } from './utils/transliterate';
import {
  createAutoCaptions,
  deriveCaptionObjects,
  splitCaptionAt,
  mergeCaptionWithNext,
  moveWordToPrev,
  moveWordToNext,
  regroupPreservingLocks
} from './utils/captionModel';

export default function App() {
  // Hardware status
  const [hardware, setHardware] = useState(null);
  const [isRefreshingHw, setIsRefreshingHw] = useState(false);

  // Script Mode: Devanagari vs Roman (Hinglish)
  const [scriptMode, setScriptMode] = useState('devanagari'); // 'devanagari' | 'roman'

  // Captions Layer State: [{ id, wordIndexes: [...], locked: boolean }]
  const [captionsState, setCaptionsState] = useState([]);

  // Projects State (Milestone 4a & 4b Studio)
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [activeProject, setActiveProject] = useState(null);
  const [autosaveStatus, setAutosaveStatus] = useState('saved'); // 'saved' | 'saving' | 'dirty'
  const [activeStudioTab, setActiveStudioTab] = useState(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('style')) {
      return 'style';
    }
    return 'subtitles';
  });
  const [isPanelOpen, setIsPanelOpen] = useState(true);
  const [inspectorWidth, setInspectorWidth] = useState(() => {
    const saved = typeof window !== 'undefined' ? Number(localStorage.getItem('captionlab_inspector_w')) : 0;
    return saved >= 300 && saved <= 560 ? saved : 404;
  });
  const [timelineHeight, setTimelineHeight] = useState(() => {
    const saved = typeof window !== 'undefined' ? Number(localStorage.getItem('captionlab_timeline_h')) : 0;
    return saved >= 140 && saved <= 440 ? saved : 205;
  });
  const isLoadedRef = useRef(false);

  const startInspectorResize = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = inspectorWidth;
    const onMove = (mv) => {
      const next = Math.max(300, Math.min(560, startW + (mv.clientX - startX)));
      setInspectorWidth(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      localStorage.setItem('captionlab_inspector_w', String(inspectorWidth));
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startTimelineResize = (e) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = timelineHeight;
    const onMove = (mv) => {
      const next = Math.max(140, Math.min(440, startH - (mv.clientY - startY)));
      setTimelineHeight(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      localStorage.setItem('captionlab_timeline_h', String(timelineHeight));
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Uploaded file & job state
  const [file, setFile] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoInfo, setVideoInfo] = useState(null);
  const [isUploading, setIsUploading] = useState(false);

  // Transcription settings
  const [language, setLanguage] = useState('hi'); // Default Hindi (Devanagari)
  const [model, setModel] = useState('auto');
  const [device, setDevice] = useState('auto');
  const [computeType, setComputeType] = useState('auto');

  // English in Latin script setting (Default ON)
  const [englishInLatin, setEnglishInLatin] = useState(true);
  const [useGlossaryPrompt, setUseGlossaryPrompt] = useState(true);

  // Personal Glossary state (saved in data/glossary.json)
  const [glossary, setGlossary] = useState([]);

  // Caption grouping settings (applies instantly without re-transcription)
  const [grouping, setGrouping] = useState({
    maxWords: 3,
    breakSentence: true,
    breakPause: 0.5,
    minDuration: 0.8
  });

  // Caption styling & Remotion preset settings
  const [styleSettings, setStyleSettings] = useState({
    preset: 'bold-yellow', // 'clean-white' | 'bold-yellow' | 'active-highlight'
    fontFamily: 'Noto Sans Devanagari',
    fontSizePercent: 5.5,
    textColor: '#facc15',
    highlightColor: '#ffffff',
    hasStroke: true,
    strokeColor: '#000000',
    strokeWidth: 3,
    position: 'bottom'
  });

  // Job execution state
  const [jobStatus, setJobStatus] = useState('idle'); // idle | ready | processing | completed | error
  const [stage, setStage] = useState('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [errorCode, setErrorCode] = useState(null);
  const [transcript, setTranscript] = useState(null);

  // Interactive video seeking & looping
  const [seekRequest, setSeekRequest] = useState(null);
  const [currentTime, setCurrentTime] = useState(null);
  const [loopRange, setLoopRange] = useState(null);

  // Undo / Redo history for words
  const [historyStates, setHistoryStates] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Modals state (Phase 2a)
  const [editingWord, setEditingWord] = useState(null); // { word, index }
  const [isFindReplaceOpen, setIsFindReplaceOpen] = useState(false);
  const [isGlossaryOpen, setIsGlossaryOpen] = useState(false);
  const [isReviewUncertainOpen, setIsReviewUncertainOpen] = useState(false);

  // Session history for comparing runs
  const [history, setHistory] = useState([]);

  const eventSourceRef = useRef(null);
  const pollIntervalRef = useRef(null);
  const autosaveTimeoutRef = useRef(null);
  const projectAutosaveTimeoutRef = useRef(null);

  // 1. Fetch hardware specs & glossary
  const fetchHardware = async () => {
    setIsRefreshingHw(true);
    try {
      const res = await fetch('/api/hardware');
      const data = await res.json();
      if (data.success && data.hardware) {
        setHardware(data.hardware);
      }
    } catch (e) {
      console.warn('Hardware fetch error:', e);
    } finally {
      setIsRefreshingHw(false);
    }
  };

  const fetchGlossary = async () => {
    try {
      const res = await fetch('/api/glossary');
      const data = await res.json();
      if (data.success && Array.isArray(data.glossary)) {
        setGlossary(data.glossary);
      }
    } catch (e) {
      console.warn('Failed to load glossary:', e);
    }
  };

  const loadProject = async (id) => {
    try {
      let res = await fetch(`/api/projects/${id}`);
      let projectData = null;
      if (res.ok) {
        const json = await res.json();
        projectData = json.project;
      } else {
        // Fallback to /api/jobs/:id
        res = await fetch(`/api/jobs/${id}`);
        if (res.ok) {
          projectData = await res.json();
        }
      }

      if (projectData) {
        setActiveProjectId(id);
        setActiveProject(projectData);
        setJobId(id);

        const words = projectData.words || projectData.result?.words || [];
        const groupingObj = projectData.grouping || grouping;
        setGrouping(groupingObj);

        if (projectData.captionStyle) {
          setStyleSettings(projectData.captionStyle);
        }
        if (projectData.scriptMode) {
          setScriptMode(projectData.scriptMode);
        }
        if (projectData.englishInLatin !== undefined) {
          setEnglishInLatin(projectData.englishInLatin);
        }

        const initialCaps = (projectData.captions && projectData.captions.length > 0)
          ? projectData.captions
          : ((projectData.result?.captions && projectData.result.captions.length > 0)
            ? projectData.result.captions
            : createAutoCaptions(words, groupingObj));

        setCaptionsState(initialCaps);
        const transcriptObj = {
          words,
          captions: initialCaps,
          metadata: projectData.sourceVideo || projectData.result?.metadata || projectData.metadata || {}
        };
        setTranscript(transcriptObj);
        setJobStatus('completed');
        setVideoDuration(projectData.sourceVideo?.duration || projectData.duration || 0);
        if (projectData.sourceVideo) {
          setVideoInfo(projectData.sourceVideo);
        } else if (projectData.video) {
          setVideoInfo(projectData.video);
        }
        setHistoryStates([{ words, captions: initialCaps }]);
        setHistoryIndex(0);
        setAutosaveStatus('saved');

        // Update URL query string
        const newUrl = `${window.location.pathname}?project=${id}`;
        window.history.pushState({ projectId: id }, '', newUrl);
        localStorage.setItem('captionlab_active_project', id);
        setTimeout(() => {
          isLoadedRef.current = true;
        }, 300);
      }
    } catch (err) {
      console.error('Failed to load project:', err);
    }
  };

  const handleBackToProjects = () => {
    setActiveProjectId(null);
    setActiveProject(null);
    setJobId(null);
    setFile(null);
    setTranscript(null);
    setCaptionsState([]);
    isLoadedRef.current = false;
    window.history.pushState({}, '', window.location.pathname);
    localStorage.removeItem('captionlab_active_project');
    localStorage.removeItem('captionlab_active_job');
  };

  const handleRenameProject = async (newName) => {
    if (!activeProjectId || !newName) return;
    try {
      const res = await fetch(`/api/projects/${activeProjectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName })
      });
      if (res.ok) {
        const json = await res.json();
        setActiveProject(json.project);
      }
    } catch (e) {
      console.warn('Rename error:', e);
    }
  };

  // Debounced Autosave for Projects (~1s)
  const autosaveProject = (overrideData = {}) => {
    const projId = activeProjectId || jobId;
    if (!projId) return;
    setAutosaveStatus('dirty');
    if (projectAutosaveTimeoutRef.current) clearTimeout(projectAutosaveTimeoutRef.current);
    projectAutosaveTimeoutRef.current = setTimeout(async () => {
      try {
        setAutosaveStatus('saving');
        const payload = {
          ...(activeProject || {}),
          id: projId,
          name: activeProject?.name || file?.name?.replace(/\.[^/.]+$/, '') || 'Untitled Project',
          words: overrideData.words || transcript?.words || activeProject?.words || [],
          captions: overrideData.captions || captionsState || activeProject?.captions || [],
          captionStyle: overrideData.captionStyle || styleSettings || activeProject?.captionStyle || {},
          grouping: overrideData.grouping || grouping || activeProject?.grouping || {},
          scriptMode: overrideData.scriptMode || scriptMode || activeProject?.scriptMode || 'devanagari',
          englishInLatin: overrideData.englishInLatin !== undefined ? overrideData.englishInLatin : englishInLatin
        };
        const res = await fetch(`/api/projects/${projId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const resData = await res.json();
          if (resData.project) setActiveProject(resData.project);
          setAutosaveStatus('saved');
        } else {
          setAutosaveStatus('dirty');
        }
      } catch (err) {
        console.warn('Autosave project error:', err);
        setAutosaveStatus('dirty');
      }
    }, 450);
  };

  useEffect(() => {
    fetchHardware();
    fetchGlossary();

    const params = new URLSearchParams(window.location.search);
    const urlProj = params.get('project');
    const urlJob = params.get('job');
    const targetId = urlProj || urlJob;
    if (targetId) {
      loadProject(targetId);
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const targetId = params.get('project') || params.get('job');
      if (targetId) {
        loadProject(targetId);
      } else {
        handleBackToProjects();
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!isLoadedRef.current) return;
    if (activeProjectId || jobId) {
      autosaveProject({
        captionStyle: styleSettings,
        grouping,
        scriptMode,
        englishInLatin
      });
    }
  }, [styleSettings, grouping, scriptMode, englishInLatin]);

  // Save active job ID to localStorage
  useEffect(() => {
    if (jobId) {
      localStorage.setItem('captionlab_active_job', jobId);
    }
  }, [jobId]);

  // Save updated glossary
  const saveGlossary = async (newGlossary) => {
    setGlossary(newGlossary);
    try {
      await fetch('/api/glossary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ glossary: newGlossary })
      });
    } catch (e) {
      console.warn('Failed to save glossary:', e);
    }
  };

  const handleAddToGlossary = (fromWord, toWord) => {
    if (!fromWord || !toWord) return;
    const cleanFrom = fromWord.trim();
    const cleanTo = toWord.trim();
    if (!cleanFrom || !cleanTo) return;

    const existsIdx = glossary.findIndex((g) => g.from.toLowerCase() === cleanFrom.toLowerCase());
    let updated;
    if (existsIdx >= 0) {
      updated = [...glossary];
      updated[existsIdx] = { from: cleanFrom, to: cleanTo };
    } else {
      updated = [...glossary, { from: cleanFrom, to: cleanTo }];
    }
    saveGlossary(updated);
  };

  // Autosave transcript to server
  const autosaveTranscript = (wordsToSave, captionsToSave) => {
    if (!jobId) return;
    if (autosaveTimeoutRef.current) clearTimeout(autosaveTimeoutRef.current);
    autosaveTimeoutRef.current = setTimeout(async () => {
      try {
        await fetch(`/api/jobs/${jobId}/transcript`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            words: wordsToSave || transcript?.words || [],
            captions: captionsToSave || captionsState || []
          })
        });
      } catch (err) {
        console.warn('Autosave error:', err);
      }
    }, 350);
  };

  // Undo / Redo history operations
  const initHistory = (initialWords, initialCaptions = []) => {
    if (Array.isArray(initialWords)) {
      setHistoryStates([{
        words: initialWords,
        captions: initialCaptions || []
      }]);
      setHistoryIndex(0);
    }
  };

  const pushState = (newWords, newCaptions) => {
    const w = newWords || transcript?.words || [];
    const c = newCaptions || captionsState || [];
    const nextStates = historyStates.slice(0, historyIndex + 1);
    nextStates.push({ words: w, captions: c });
    setHistoryStates(nextStates);
    setHistoryIndex(nextStates.length - 1);

    if (newWords) {
      setTranscript((prev) => (prev ? { ...prev, words: newWords } : prev));
    }
    if (newCaptions) {
      setCaptionsState(newCaptions);
    }

    autosaveTranscript(w, c);
    autosaveProject({ words: w, captions: c });
  };

  const pushWordState = (newWords) => {
    pushState(newWords, null);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const newIdx = historyIndex - 1;
      const restored = historyStates[newIdx];
      setHistoryIndex(newIdx);
      if (restored.words) {
        setTranscript((prev) => (prev ? { ...prev, words: restored.words } : prev));
      }
      if (restored.captions) {
        setCaptionsState(restored.captions);
      }
      autosaveTranscript(restored.words, restored.captions);
      autosaveProject({ words: restored.words, captions: restored.captions });
    }
  };

  const handleRedo = () => {
    if (historyIndex < historyStates.length - 1) {
      const newIdx = historyIndex + 1;
      const restored = historyStates[newIdx];
      setHistoryIndex(newIdx);
      if (restored.words) {
        setTranscript((prev) => (prev ? { ...prev, words: restored.words } : prev));
      }
      if (restored.captions) {
        setCaptionsState(restored.captions);
      }
      autosaveTranscript(restored.words, restored.captions);
      autosaveProject({ words: restored.words, captions: restored.captions });
    }
  };

  // Manual Caption Operations (Phase 2c)
  const handleSplitCaption = (captionIndex, cutPoint) => {
    const updated = splitCaptionAt(captionsState, captionIndex, cutPoint);
    pushState(null, updated);
  };

  const handleMergeCaptionWithNext = (captionIndex) => {
    const updated = mergeCaptionWithNext(captionsState, captionIndex);
    pushState(null, updated);
  };

  const handleMoveWordToPrev = (captionIndex) => {
    const updated = moveWordToPrev(captionsState, captionIndex);
    pushState(null, updated);
  };

  const handleMoveWordToNext = (captionIndex) => {
    const updated = moveWordToNext(captionsState, captionIndex);
    pushState(null, updated);
  };

  const handleResetToAutoGrouping = () => {
    if (!transcript?.words) return;
    const reset = createAutoCaptions(transcript.words, grouping);
    pushState(null, reset);
  };

  // Phase 4b Studio Handlers
  const handleSplitAtPlayhead = () => {
    if (!captionsState || captionsState.length === 0 || !transcript?.words) return;
    const playheadTime = currentTime || 0;
    const capIdx = captions.findIndex((c) => playheadTime >= c.start && playheadTime <= c.end);
    if (capIdx === -1) return;
    const cap = captions[capIdx];
    if (!cap.words || cap.words.length <= 1) return;
    let cutPoint = cap.words.findIndex((w) => playheadTime <= w.end);
    if (cutPoint <= 0) cutPoint = 1;
    if (cutPoint >= cap.words.length) cutPoint = cap.words.length - 1;
    handleSplitCaption(capIdx, cutPoint);
  };

  const handleTimelineSeek = (targetTime) => {
    setCurrentTime(targetTime);
    setSeekRequest({ time: targetTime, playDuration: 0 });
  };

  const handleSelectCaption = (captionId) => {
    setActiveStudioTab('subtitles');
    setIsPanelOpen(true);
  };

  const handleRailTabClick = (tab) => {
    if (activeStudioTab === tab && isPanelOpen) {
      setIsPanelOpen(false);
    } else {
      setActiveStudioTab(tab);
      setIsPanelOpen(true);
    }
  };

  const handleUpdateStyle = (newStyle) => {
    setStyleSettings(newStyle);
    autosaveProject({ captionStyle: newStyle });
  };

  // Global keyboard shortcuts (Ctrl+Z / Ctrl+Y)
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [historyIndex, historyStates]);

  // Compute 3-step indicator step
  let currentStep = 1;
  if (jobStatus === 'processing') {
    currentStep = 2;
  } else if (jobStatus === 'completed' && transcript) {
    currentStep = 3;
  }

  // 2. Handle file selection & upload
  const handleFileSelected = async (selectedFile) => {
    setFile(selectedFile);
    setError(null);
    setErrorCode(null);
    setTranscript(null);
    setJobStatus('idle');
    setProgress(0);
    setStage('uploading');
    setIsUploading(true);
    setHistoryStates([]);
    setHistoryIndex(-1);

    const formData = new FormData();
    formData.append('video', selectedFile);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw { message: data.error || 'Upload failed', code: data.errorCode || 'UPLOAD_FAILED' };
      }

      setJobId(data.jobId);
      setVideoDuration(data.duration || 0);
      if (data.video) {
        setVideoInfo(data.video);
      }
      setJobStatus('ready');
      setStage('ready');
    } catch (err) {
      setError(err.message || 'Failed to upload video');
      setErrorCode(err.code || 'UPLOAD_ERROR');
      setJobStatus('error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleResetVideo = () => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setFile(null);
    setJobId(null);
    setVideoDuration(0);
    setVideoInfo(null);
    setTranscript(null);
    setJobStatus('idle');
    setProgress(0);
    setStage('');
    setError(null);
    setErrorCode(null);
    setHistoryStates([]);
    setHistoryIndex(-1);
    localStorage.removeItem('captionlab_active_job');
  };

  const onJobDone = (resultData) => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    const initialCaps = (resultData.captions && resultData.captions.length > 0)
      ? resultData.captions
      : createAutoCaptions(resultData.words, grouping);
    setJobStatus('completed');
    setProgress(100);
    setStage('Finished');
    setTranscript(resultData);
    setCaptionsState(initialCaps);
    initHistory(resultData.words, initialCaps);

    setHistory((prev) => [
      {
        jobId,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        filename: file?.name || 'video',
        result: resultData
      },
      ...prev
    ]);
  };

  // 3. Start Transcription
  const handleStartTranscription = async (forcedDevice = null, forcedCompute = null) => {
    if (!jobId) return;

    setError(null);
    setErrorCode(null);
    setJobStatus('processing');
    setProgress(5);
    setStage('Extracting audio with FFmpeg...');

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }

    // Connect to SSE stream
    try {
      const sse = new EventSource(`/api/jobs/${jobId}/events`);
      eventSourceRef.current = sse;

      sse.onmessage = async (e) => {
        try {
          const update = JSON.parse(e.data);
          if (update.progress !== undefined) setProgress(update.progress);
          if (update.stage) setStage(update.stage);

          if (update.status === 'completed') {
            const jobRes = await fetch(`/api/jobs/${jobId}`);
            const jobData = await jobRes.json();
            if (jobData.result) {
              onJobDone(jobData.result);
            }
          } else if (update.status === 'error') {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            sse.close();
            setJobStatus('error');
            setError(update.error || 'Transcription failed');
            setErrorCode(update.errorCode || 'TRANSCRIPTION_ERROR');
          }
        } catch (err) {
          console.error('SSE parse error:', err);
        }
      };

      sse.onerror = () => {
        // SSE disconnected, fallback polling handles it
      };
    } catch (e) {
      console.warn('SSE connection failed:', e);
    }

    // Fallback polling loop (checks every 1.2s)
    pollIntervalRef.current = setInterval(async () => {
      try {
        const checkRes = await fetch(`/api/jobs/${jobId}`);
        const checkData = await checkRes.json();
        if (checkData.status === 'completed' && checkData.result) {
          onJobDone(checkData.result);
        } else if (checkData.status === 'error') {
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          if (eventSourceRef.current) eventSourceRef.current.close();
          setJobStatus('error');
          setError(checkData.error || 'Transcription failed');
          setErrorCode(checkData.errorCode || 'TRANSCRIPTION_ERROR');
        } else if (checkData.progress) {
          setProgress(checkData.progress);
          if (checkData.stage) setStage(checkData.stage);
        }
      } catch (e) {}
    }, 1200);

    try {
      const activeDevice = forcedDevice || device;
      const activeCompute = forcedCompute || computeType;

      const res = await fetch(`/api/transcribe/${jobId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language,
          model,
          device: activeDevice,
          computeType: activeCompute,
          useGlossaryPrompt
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to start transcription');
      }
    } catch (err) {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (eventSourceRef.current) eventSourceRef.current.close();
      setError(err.message || 'Failed to start transcription');
      setErrorCode('TRANSCRIPTION_ERROR');
      setJobStatus('error');
    }
  };

  const handleCancel = () => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (eventSourceRef.current) eventSourceRef.current.close();
    setJobStatus('ready');
    setProgress(0);
    setStage('');
  };

  const handleRetryCpu = () => {
    setDevice('cpu');
    setComputeType('int8');
    handleStartTranscription('cpu', 'int8');
  };

  const handleWordClick = (timeSeconds, playDuration = 1.5) => {
    setSeekRequest({ time: timeSeconds, playDuration, id: Date.now() });
  };

  const handleLoadRun = (run) => {
    setJobId(run.jobId);
    setTranscript(run.result);
    setJobStatus('completed');
    const caps = (run.result?.captions && run.result.captions.length > 0)
      ? run.result.captions
      : createAutoCaptions(run.result?.words, grouping);
    setCaptionsState(caps);
    initHistory(run.result?.words, caps);
  };

  // Word Editor Handlers (Phase 2a)
  const handleEditWord = (wordObj, index) => {
    let resolvedIndex = index;
    if (resolvedIndex === undefined || resolvedIndex < 0) {
      resolvedIndex = transcript?.words?.findIndex(
        (w) => w.start === wordObj.start && w.end === wordObj.end
      );
    }
    if (resolvedIndex === undefined || resolvedIndex < 0) resolvedIndex = 0;
    setEditingWord({ word: wordObj, index: resolvedIndex });
  };

  const handleSaveWord = (updatedWord, rememberFix, originalWord, newWord) => {
    if (!transcript?.words || !editingWord) return;
    const updated = [...transcript.words];
    updated[editingWord.index] = updatedWord;

    if (rememberFix && originalWord && newWord) {
      handleAddToGlossary(originalWord, newWord);
    }

    pushWordState(updated);
  };

  const handleSplitWord = (part1, part2, rememberFix) => {
    if (!transcript?.words || !editingWord) return;
    const target = transcript.words[editingWord.index];
    const dur = target.end - target.start;
    const l1 = part1.length;
    const l2 = part2.length;
    const ratio = l1 / Math.max(1, l1 + l2);
    const splitTime = Math.round((target.start + dur * ratio) * 100) / 100;

    const w1 = {
      word: part1,
      start: target.start,
      end: splitTime,
      probability: target.probability,
      edited: true,
      original_word: target.original_word || target.word
    };
    const w2 = {
      word: part2,
      start: splitTime,
      end: target.end,
      probability: target.probability,
      edited: true,
      original_word: target.original_word || target.word
    };

    const updated = [...transcript.words];
    updated.splice(editingWord.index, 1, w1, w2);

    if (rememberFix) {
      handleAddToGlossary(target.original_word || target.word, `${part1} ${part2}`);
    }

    pushWordState(updated);
  };

  const handleMergeNext = () => {
    if (!transcript?.words || !editingWord || editingWord.index >= transcript.words.length - 1) return;
    const idx = editingWord.index;
    const w1 = transcript.words[idx];
    const w2 = transcript.words[idx + 1];

    const merged = {
      word: `${w1.word} ${w2.word}`.trim(),
      start: w1.start,
      end: w2.end,
      probability: Math.round(((w1.probability ?? 1) + (w2.probability ?? 1)) / 2 * 100) / 100,
      edited: true,
      original_word: `${w1.original_word || w1.word} ${w2.original_word || w2.word}`.trim()
    };

    const updated = [...transcript.words];
    updated.splice(idx, 2, merged);
    pushWordState(updated);
  };

  const handleDeleteWord = () => {
    if (!transcript?.words || !editingWord) return;
    const updated = [...transcript.words];
    updated.splice(editingWord.index, 1);
    pushWordState(updated);
  };

  const handleAddWordAfter = (newWordText) => {
    if (!transcript?.words || !editingWord) return;
    const idx = editingWord.index;
    const currentWord = transcript.words[idx];
    const nextWord = transcript.words[idx + 1];

    let start = currentWord.end;
    let end = nextWord ? Math.min(start + 0.5, nextWord.start) : start + 0.5;
    if (end <= start) {
      const mid = Math.round(((currentWord.start + currentWord.end) / 2) * 100) / 100;
      currentWord.end = mid;
      start = mid;
      end = Math.round((mid + 0.3) * 100) / 100;
    }

    const inserted = {
      word: newWordText,
      start: Math.round(start * 100) / 100,
      end: Math.round(end * 100) / 100,
      probability: 1.0,
      edited: true,
      original_word: newWordText
    };

    const updated = [...transcript.words];
    updated.splice(idx + 1, 0, inserted);
    pushWordState(updated);
  };

  // Find & Replace Handler
  const handleReplaceAll = (searchStr, replaceStr, wholeWordOnly) => {
    if (!transcript?.words) return;
    const lowerSearch = searchStr.toLowerCase();
    let replaceCount = 0;

    const updated = transcript.words.map((w) => {
      const originalText = w.original_word || w.word;
      const lowerWord = w.word.toLowerCase();
      let shouldReplace = false;

      if (wholeWordOnly) {
        const cleanWord = lowerWord.replace(/[.,!?;:'"()\[\]{}।॥\-—]/g, '');
        const cleanSearch = lowerSearch.replace(/[.,!?;:'"()\[\]{}।॥\-—]/g, '');
        shouldReplace = cleanWord === cleanSearch || lowerWord === lowerSearch;
      } else {
        shouldReplace = lowerWord.includes(lowerSearch);
      }

      if (shouldReplace) {
        replaceCount++;
        const match = w.word.match(/^([^\p{L}\p{N}]*)([\p{L}\p{N}\-_]+)?([^\p{L}\p{N}]*)$/u);
        let newText = replaceStr;
        if (match && wholeWordOnly) {
          newText = `${match[1] || ''}${replaceStr}${match[3] || ''}`;
        }
        return {
          ...w,
          word: newText,
          original_word: originalText,
          edited: true
        };
      }
      return w;
    });

    if (replaceCount > 0) {
      pushWordState(updated);
    }
  };

  // Apply Glossary Handler
  const handleApplyGlossary = () => {
    if (!transcript?.words || !glossary || glossary.length === 0) return 0;
    let replaceCount = 0;

    const updated = transcript.words.map((w) => {
      const originalText = w.original_word || w.word;
      const normalized = normalizeWordText(w.word, glossary, false);
      if (normalized !== w.word) {
        replaceCount++;
        return {
          ...w,
          word: normalized,
          original_word: originalText,
          edited: true
        };
      }
      return w;
    });

    if (replaceCount > 0) {
      pushWordState(updated);
    }
    return replaceCount;
  };

  // Number of uncertain words (< 60% confidence)
  const uncertainCount = useMemo(() => {
    if (!transcript || !transcript.words) return 0;
    return transcript.words.filter((w) => (w.probability ?? 1) < 0.6).length;
  }, [transcript]);

  // Determine current effective model and device for top pill
  const effectiveModel = transcript?.metadata?.model || (model === 'auto' ? hardware?.recommended_model : model);
  const effectiveDevice = transcript?.metadata?.device || (device === 'auto' ? hardware?.recommended_device : device);
  const effectiveCompute = transcript?.metadata?.compute_type || (computeType === 'auto' ? hardware?.recommended_compute_type : computeType);

  // Instant caption grouping & derivation with manual locks preserved
  const captions = useMemo(() => {
    if (!transcript || !transcript.words || transcript.words.length === 0) return [];
    const normalizedWords = transcript.words.map((w) => {
      const normText = normalizeWordText(w.word, glossary, englishInLatin);
      const romanText = w.word_roman || transliterateDevanagariToHinglish(normText);
      return {
        ...w,
        word: scriptMode === 'roman' ? romanText : normText,
        word_roman: romanText
      };
    });

    const activeModelCaptions = (captionsState && captionsState.length > 0)
      ? captionsState
      : createAutoCaptions(normalizedWords, grouping);

    return deriveCaptionObjects(activeModelCaptions, normalizedWords, scriptMode);
  }, [transcript, captionsState, grouping, glossary, englishInLatin, scriptMode]);

  // When grouping options change, regroup preserving locked captions
  useEffect(() => {
    if (transcript?.words && transcript.words.length > 0 && captionsState.length > 0) {
      const updated = regroupPreservingLocks(transcript.words, grouping, captionsState);
      setCaptionsState(updated);
    }
  }, [grouping]);

  if (!activeProjectId && !jobId && !file) {
    return (
      <ProjectsHome
        onSelectProject={loadProject}
        hardware={hardware}
      />
    );
  }

  return (
    <div className="app-container">
      {/* Top Bar with dynamic status pill */}
      <TopBar
        hardware={hardware}
        currentModel={effectiveModel}
        currentDevice={effectiveDevice}
        currentCompute={effectiveCompute}
        deviceDisplay={transcript?.metadata?.model_device_display || hardware?.model_device_display}
        deviceReason={transcript?.metadata?.device_reason || hardware?.device_reason}
        onRefresh={fetchHardware}
        isRefreshing={isRefreshingHw}
        projectId={activeProjectId || jobId}
        projectName={activeProject?.name || file?.name?.replace(/\.[^/.]+$/, '')}
        onRenameProject={handleRenameProject}
        onBackToProjects={handleBackToProjects}
        autosaveStatus={autosaveStatus}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < historyStates.length - 1}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenExport={() => {
          setActiveStudioTab('export');
          setIsPanelOpen(true);
        }}
      />

      {/* Studio Shell: Middle Deck (Tool Rail + Inspector + Cinema Theater) + Full-Width Bottom Timeline */}
      <div className="studio-shell" data-testid="studio-shell">
        <div className="studio-workspace middle-deck">
        {/* Left Tool Rail (68px) */}
        <div className="studio-tool-rail" data-testid="studio-tool-rail">
          <button
            type="button"
            className={`studio-tool-btn ${activeStudioTab === 'subtitles' && isPanelOpen ? 'is-active' : ''}`}
            onClick={() => handleRailTabClick('subtitles')}
            title="Subtitles & Captions"
            data-testid="rail-btn-subtitles"
          >
            <FileText className="w-5 h-5" />
            <span>Subtitles</span>
          </button>

          <button
            type="button"
            className={`studio-tool-btn ${activeStudioTab === 'style' && isPanelOpen ? 'is-active' : ''}`}
            onClick={() => handleRailTabClick('style')}
            title="Style & Presets"
            data-testid="rail-btn-style"
          >
            <Palette className="w-5 h-5" />
            <span>Style</span>
          </button>

          <button
            type="button"
            className={`studio-tool-btn ${activeStudioTab === 'animation' && isPanelOpen ? 'is-active' : ''}`}
            onClick={() => handleRailTabClick('animation')}
            title="Animation"
            data-testid="rail-btn-animation"
          >
            <Sparkles className="w-5 h-5" />
            <span>Animation</span>
          </button>

          <button
            type="button"
            className={`studio-tool-btn ${activeStudioTab === 'language' && isPanelOpen ? 'is-active' : ''}`}
            onClick={() => handleRailTabClick('language')}
            title="Language & Transliteration"
            data-testid="rail-btn-language"
          >
            <Languages className="w-5 h-5" />
            <span>Language</span>
          </button>

          <button
            type="button"
            className={`studio-tool-btn ${activeStudioTab === 'export' && isPanelOpen ? 'is-active' : ''}`}
            onClick={() => handleRailTabClick('export')}
            title="Export Video & Subtitles"
            data-testid="rail-btn-export"
          >
            <Download className="w-5 h-5" />
            <span>Export</span>
          </button>
        </div>

        {/* Collapsible & Resizable Studio Side Panel */}
        <div
          className={`studio-side-panel ${!isPanelOpen ? 'is-collapsed' : ''}`}
          style={isPanelOpen ? { width: `${inspectorWidth}px` } : undefined}
          data-testid="studio-side-panel"
        >
          {/* Panel Header */}
          <div className="studio-panel-header">
            <span className="studio-panel-title" style={{ textTransform: 'none', letterSpacing: '-0.01em', fontSize: '13.5px', fontWeight: 500 }}>
              {activeStudioTab === 'subtitles' && 'Subtitles'}
              {activeStudioTab === 'style' && 'Caption style'}
              {activeStudioTab === 'animation' && 'Text animation'}
              {activeStudioTab === 'language' && 'Language'}
              {activeStudioTab === 'export' && 'Export'}
            </span>
            <button
              type="button"
              className="ghost-ic"
              onClick={() => setIsPanelOpen(false)}
              title="Collapse Side Panel"
              data-testid="btn-collapse-panel"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="studio-panel-content">
            {/* 1. SUBTITLES TAB */}
            {activeStudioTab === 'subtitles' && (
              <>
                {!transcript && (
                  <>
                    <UploadCard
                      file={file}
                      videoDuration={videoDuration}
                      isUploading={isUploading}
                      isProcessing={jobStatus === 'processing'}
                      onFileSelected={handleFileSelected}
                      onChangeVideo={handleResetVideo}
                    />
                    <SettingsCard
                      language={language}
                      setLanguage={setLanguage}
                      model={model}
                      setModel={setModel}
                      device={device}
                      setDevice={setDevice}
                      computeType={computeType}
                      setComputeType={setComputeType}
                      grouping={grouping}
                      setGrouping={setGrouping}
                      englishInLatin={englishInLatin}
                      setEnglishInLatin={setEnglishInLatin}
                      useGlossaryPrompt={useGlossaryPrompt}
                      setUseGlossaryPrompt={setUseGlossaryPrompt}
                      hardware={hardware}
                      canGenerate={file && (jobStatus === 'ready' || jobStatus === 'completed' || jobStatus === 'error')}
                      isProcessing={jobStatus === 'processing'}
                      progress={progress}
                      stage={stage}
                      onGenerate={() => handleStartTranscription()}
                      onCancel={handleCancel}
                    />
                  </>
                )}

                {transcript && (
                  <>
                    <ResultsCard
                      metadata={transcript.metadata}
                      words={transcript.words}
                    />
                    {transcript.metadata && (
                      <GapsWarningCard
                        metadata={transcript.metadata}
                        onPlayGap={(start, dur) => handleWordClick(start, dur)}
                      />
                    )}
                    <TranscriptCard
                      transcript={transcript}
                      captions={captions}
                      onWordClick={handleWordClick}
                      currentTime={currentTime}
                      onEditWord={handleEditWord}
                      onOpenFindReplace={() => setIsFindReplaceOpen(true)}
                      onOpenGlossary={() => setIsGlossaryOpen(true)}
                      onOpenReviewUncertain={() => setIsReviewUncertainOpen(true)}
                      uncertainCount={uncertainCount}
                      canUndo={historyIndex > 0}
                      canRedo={historyIndex < historyStates.length - 1}
                      onUndo={handleUndo}
                      onRedo={handleRedo}
                      englishInLatin={englishInLatin}
                      glossary={glossary}
                      scriptMode={scriptMode}
                      onScriptModeChange={setScriptMode}
                      onSplitCaption={handleSplitCaption}
                      onMergeCaptionWithNext={handleMergeCaptionWithNext}
                      onMoveWordToPrev={handleMoveWordToPrev}
                      onMoveWordToNext={handleMoveWordToNext}
                      onResetAutoGrouping={handleResetToAutoGrouping}
                    />
                  </>
                )}
              </>
            )}

            {/* 2. STYLE TAB */}
            {activeStudioTab === 'style' && (
              <CaptionStyleCard
                styleSettings={styleSettings}
                setStyleSettings={handleUpdateStyle}
              />
            )}

            {/* 3. ANIMATION TAB */}
            {activeStudioTab === 'animation' && (
              <div className="card-panel" data-testid="animation-card-panel" style={{ background: 'transparent', border: 'none', boxShadow: 'none', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div>
                  <label className="settings-field-label" style={{ marginBottom: '6px', display: 'block' }}>
                    Animation Mode
                  </label>
                  <p style={{ fontSize: '12px', color: 'var(--ink-2)', lineHeight: 1.5, marginBottom: '12px' }}>
                    Choose how captions and words animate in both live preview and exported video.
                  </p>
                  <div className="obscura-choice-grid" style={{ gap: '10px' }}>
                    {[
                      { id: 'karaoke', label: 'Word Highlight', desc: 'Highlights spoken word' },
                      { id: 'pop', label: 'Pop & Scale', desc: 'Crisp spring zoom' },
                      { id: 'bounce', label: 'Elastic Bounce', desc: 'Energetic overshoot' },
                      { id: 'slide-up', label: 'Slide Up', desc: 'Cinematic upward reveal' },
                      { id: 'fade', label: 'Fade In / Out', desc: 'Gentle opacity fade' },
                      { id: 'typewriter', label: 'Typewriter', desc: 'Types words as spoken' },
                      { id: 'none', label: 'Static (None)', desc: 'Clean instant cut' }
                    ].map((mode) => {
                      const currentAnim = styleSettings.animation || (styleSettings.preset === 'active-highlight' ? 'karaoke' : 'none');
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          className={`obscura-choice-card ${currentAnim === mode.id ? 'is-selected' : ''}`}
                          onClick={() =>
                            handleUpdateStyle({
                              ...styleSettings,
                              animation: mode.id,
                              useWordHighlight: mode.id === 'karaoke'
                            })
                          }
                        >
                          <div className="anim-preview-box" aria-hidden="true">
                            {mode.id === 'karaoke' && (
                              <span>
                                <span className="anim-prev-word-a">Say</span>
                                <span className="anim-prev-word-b">this</span>
                              </span>
                            )}
                            {mode.id === 'pop' && <span className="anim-prev-pop">Pop Scale</span>}
                            {mode.id === 'bounce' && <span className="anim-prev-bounce">Bounce</span>}
                            {mode.id === 'slide-up' && <span className="anim-prev-slide">Slide Up</span>}
                            {mode.id === 'fade' && <span className="anim-prev-fade">Fade In</span>}
                            {mode.id === 'typewriter' && <span className="anim-prev-type">Typewrite</span>}
                            {mode.id === 'none' && <span style={{ color: 'var(--ink-2)' }}>Static</span>}
                          </div>
                          <div className="obscura-choice-title">{mode.label}</div>
                          <div className="obscura-choice-desc">{mode.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="obscura-section-divider">
                  <label className="settings-field-label" style={{ marginBottom: '8px', display: 'block' }}>
                    Animation Speed
                  </label>
                  <div className="seg-box" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    {['slow', 'normal', 'fast'].map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        className={`seg-tab ${(styleSettings.animationSpeed || 'normal') === spd ? 'active' : ''}`}
                        style={{ textTransform: 'capitalize', padding: '6px 0' }}
                        onClick={() => handleUpdateStyle({ ...styleSettings, animationSpeed: spd })}
                      >
                        {spd}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="obscura-section-divider">
                  <ObscuraColorControl
                    label="Active Word Highlight Color"
                    value={styleSettings.highlightColor || '#facc15'}
                    onChange={(hex) => handleUpdateStyle({ ...styleSettings, highlightColor: hex })}
                    testId="anim-highlight-color"
                  />
                </div>
              </div>
            )}

            {/* 4. LANGUAGE TAB */}
            {activeStudioTab === 'language' && (
              <div className="card-panel" data-testid="language-card-panel" style={{ background: 'transparent', border: 'none', boxShadow: 'none', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                <div>
                  <label className="settings-field-label" style={{ display: 'block', marginBottom: '8px' }}>
                    Script Representation
                  </label>
                  <div className="obscura-choice-grid" style={{ gap: '10px' }}>
                    <button
                      type="button"
                      className={`obscura-choice-card ${scriptMode === 'devanagari' ? 'is-selected' : ''}`}
                      onClick={() => setScriptMode('devanagari')}
                    >
                      <div className="obscura-choice-title">Devanagari (हिन्दी)</div>
                    </button>
                    <button
                      type="button"
                      className={`obscura-choice-card ${scriptMode === 'roman' ? 'is-selected' : ''}`}
                      onClick={() => setScriptMode('roman')}
                    >
                      <div className="obscura-choice-title">Roman / Hinglish</div>
                    </button>
                  </div>
                </div>

                <div className="obscura-section-divider" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="obscura-setting-row">
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--ivory)' }}>English in Latin Script</div>
                      <div style={{ fontSize: '11px', color: 'var(--ink-3)', marginTop: '2px' }}>Keep English words as Latin text in Hindi</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={englishInLatin}
                      onChange={(e) => setEnglishInLatin(e.target.checked)}
                      style={{ width: '16px', height: '16px', accentColor: 'var(--vermilion)', cursor: 'pointer' }}
                    />
                  </div>

                  <div className="obscura-setting-row">
                    <div>
                      <div style={{ fontSize: '12.5px', fontWeight: 500, color: 'var(--ivory)' }}>Use Glossary as Whisper Prompt</div>
                      <div style={{ fontSize: '11px', color: 'var(--ink-3)', marginTop: '2px' }}>Bias transcription toward your terminology</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={useGlossaryPrompt}
                      onChange={(e) => setUseGlossaryPrompt(e.target.checked)}
                      style={{ width: '16px', height: '16px', accentColor: 'var(--vermilion)', cursor: 'pointer' }}
                    />
                  </div>
                </div>

                <div className="obscura-section-divider">
                  <button
                    type="button"
                    onClick={() => setIsGlossaryOpen(true)}
                    className="tactile-btn"
                    style={{ width: '100%', justifyContent: 'center', height: '38px' }}
                  >
                    <span>Manage Personal Glossary ({glossary.length} entries)</span>
                  </button>
                </div>
              </div>
            )}

            {/* 5. EXPORT TAB */}
            {activeStudioTab === 'export' && (
              <>
                <VideoExportCard
                  jobId={jobId}
                  hasResult={!!transcript}
                  styleSettings={{ ...styleSettings, scriptMode }}
                  grouping={grouping}
                  englishInLatin={englishInLatin}
                  captions={captions}
                  scriptMode={scriptMode}
                />
                <ExportCard
                  jobId={jobId}
                  hasResult={!!transcript}
                  grouping={grouping}
                  englishInLatin={englishInLatin}
                  scriptMode={scriptMode}
                />
                <PreviousRunsCard
                  history={history}
                  activeRunId={jobId}
                  onLoadRun={handleLoadRun}
                />
              </>
            )}
          </div>
        </div>

        {/* Vertical Resizer (Inspector <-> Theater) */}
        {isPanelOpen && (
          <div
            className="studio-resizer-v"
            onPointerDown={startInspectorResize}
            title="Drag to resize inspector width"
          />
        )}

        {/* Center Stage */}
        <div className="studio-center-stage">
          {/* Error Banner if any */}
          {error && (
            <div className="error-banner m-3 mb-0">
              <div>
                <div className="error-banner-title">{error}</div>
              </div>
              {errorCode === 'GPU_OOM' && (
                <button
                  type="button"
                  onClick={handleRetryCpu}
                  className="btn-control btn-danger text-xs"
                >
                  Retry on CPU
                </button>
              )}
            </div>
          )}

          {/* Large Remotion Preview with Floating Glass Toolbar & Canvas Overlay */}
          <div className="studio-preview-area theater-island">
            {activeProjectId && (
              <div className="theater-ambilight" aria-hidden="true">
                <img src={`/api/projects/${activeProjectId}/thumbnail`} alt="" />
              </div>
            )}
            <div className="vf-bracket vf-tl" aria-hidden="true" />
            <div className="vf-bracket vf-tr" aria-hidden="true" />
            <div className="vf-bracket vf-bl" aria-hidden="true" />
            <div className="vf-bracket vf-br" aria-hidden="true" />
            <CompactVideoPlayer
              jobId={jobId}
              transcript={transcript}
              captions={captions}
              styleSettings={{ ...styleSettings, scriptMode }}
              onUpdateStyle={handleUpdateStyle}
              videoInfo={videoInfo || transcript?.metadata?.video}
              seekRequest={seekRequest}
              onEditWord={handleEditWord}
              onTimeUpdate={(t) => setCurrentTime(t)}
              loopRange={loopRange}
              isStudio={true}
            />
          </div>
        </div>
        </div>

        {/* Horizontal Resizer (Workspace <-> Timeline) */}
        <div
          className="studio-resizer-h"
          onPointerDown={startTimelineResize}
          title="Drag to resize timeline height"
        />

        {/* Full-Width Resizable Bottom Caption Timeline */}
        <CaptionTimeline
          projectId={activeProjectId}
          jobId={jobId}
          currentTime={currentTime || 0}
          duration={videoDuration}
          captions={captions}
          height={timelineHeight}
          onSeek={handleTimelineSeek}
          onSelectCaption={handleSelectCaption}
          onSplitAtPlayhead={handleSplitAtPlayhead}
          isPlaying={false}
        />
      </div>

      {/* Phase 2a Modals */}
      <WordEditorModal
        isOpen={!!editingWord}
        word={editingWord?.word}
        wordIndex={editingWord?.index ?? 0}
        totalWords={transcript?.words?.length || 0}
        nextWord={editingWord && transcript?.words ? transcript.words[editingWord.index + 1] : null}
        onSave={handleSaveWord}
        onSplit={handleSplitWord}
        onMergeNext={handleMergeNext}
        onDelete={handleDeleteWord}
        onAddAfter={handleAddWordAfter}
        onClose={() => setEditingWord(null)}
        scriptMode={scriptMode}
      />

      <FindReplaceModal
        isOpen={isFindReplaceOpen}
        onClose={() => setIsFindReplaceOpen(false)}
        words={transcript?.words || []}
        onReplaceAll={handleReplaceAll}
        onJumpToTime={(t, dur) => handleWordClick(t, dur)}
      />

      <GlossaryModal
        isOpen={isGlossaryOpen}
        onClose={() => setIsGlossaryOpen(false)}
        glossary={glossary}
        onSaveGlossary={saveGlossary}
        onApplyGlossary={handleApplyGlossary}
      />

      <ReviewUncertainModal
        isOpen={isReviewUncertainOpen}
        onClose={() => {
          setIsReviewUncertainOpen(false);
          setLoopRange(null);
        }}
        words={transcript?.words || []}
        onUpdateWord={(idx, updatedWord) => {
          if (!transcript?.words) return;
          const updated = [...transcript.words];
          updated[idx] = updatedWord;
          pushWordState(updated);
        }}
        onStartLoop={(start, end) => setLoopRange({ start, end })}
        onStopLoop={() => setLoopRange(null)}
      />
    </div>
  );
}
