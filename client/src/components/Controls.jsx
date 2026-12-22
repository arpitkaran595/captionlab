import React, { useState } from 'react';
import { Settings, Play, Globe, Cpu, Sparkles } from 'lucide-react';

export default function Controls({
  language,
  setLanguage,
  model,
  setModel,
  device,
  setDevice,
  computeType,
  setComputeType,
  hardware,
  isProcessing,
  canStart,
  onStart
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="card p-5 space-y-4">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        {/* Language Selection */}
        <div className="flex-1 w-full">
          <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1.5 mb-2">
            <Globe className="w-3.5 h-3.5 text-blue-400" />
            Transcription Language
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              disabled={isProcessing}
              className={`p-2.5 rounded-lg text-xs font-medium border text-left transition-all ${
                language === 'hi'
                  ? 'bg-blue-600/20 border-blue-500 text-white shadow-sm shadow-blue-500/20'
                  : 'bg-[#182032] border-[#222d45] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="font-semibold text-sm">Hindi (हिन्दी)</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Devanagari output</div>
            </button>

            <button
              type="button"
              onClick={() => setLanguage('en')}
              disabled={isProcessing}
              className={`p-2.5 rounded-lg text-xs font-medium border text-left transition-all ${
                language === 'en'
                  ? 'bg-blue-600/20 border-blue-500 text-white shadow-sm shadow-blue-500/20'
                  : 'bg-[#182032] border-[#222d45] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="font-semibold text-sm">English</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Latin characters</div>
            </button>

            <button
              type="button"
              onClick={() => setLanguage('auto')}
              disabled={isProcessing}
              className={`p-2.5 rounded-lg text-xs font-medium border text-left transition-all ${
                language === 'auto'
                  ? 'bg-blue-600/20 border-blue-500 text-white shadow-sm shadow-blue-500/20'
                  : 'bg-[#182032] border-[#222d45] text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="font-semibold text-sm">Auto Detect</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Detects spoken language</div>
            </button>
          </div>
        </div>

        {/* Start Button */}
        <div className="w-full md:w-auto flex flex-col justify-end">
          <label className="text-xs font-semibold text-transparent select-none hidden md:block mb-2">
            Action
          </label>
          <button
            type="button"
            onClick={onStart}
            disabled={!canStart || isProcessing}
            className="btn btn-primary w-full md:w-48 py-3 text-sm font-semibold shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2"
          >
            {isProcessing ? (
              <>
                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-white" />
                <span>Generate Subtitles</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Advanced Settings Toggle */}
      <div className="pt-2 border-t border-[#222d45]">
        <button
          type="button"
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1.5 transition-colors"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>{showAdvanced ? 'Hide Advanced Hardware & Model Options' : 'Show Advanced Hardware & Model Options'}</span>
        </button>

        {showAdvanced && (
          <div className="mt-3 p-3.5 bg-[#182032] rounded-lg border border-[#222d45] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {/* Model Selector */}
            <div>
              <label className="block text-slate-400 font-medium mb-1">Whisper Model</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                disabled={isProcessing}
                className="w-full bg-[#111726] border border-[#222d45] rounded-md px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="auto">Auto (Recommended: large-v3-turbo)</option>
                <option value="large-v3-turbo">large-v3-turbo (Highest Accuracy)</option>
                <option value="medium">medium (~5 GB VRAM)</option>
                <option value="small">small (~2 GB VRAM)</option>
                <option value="base">base (~1 GB VRAM / fast)</option>
                <option value="tiny">tiny (Ultra fast)</option>
              </select>
            </div>

            {/* Device Selector */}
            <div>
              <label className="block text-slate-400 font-medium mb-1">Compute Device</label>
              <select
                value={device}
                onChange={(e) => setDevice(e.target.value)}
                disabled={isProcessing}
                className="w-full bg-[#111726] border border-[#222d45] rounded-md px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="auto">Auto-Detect</option>
                <option value="cuda">CUDA (NVIDIA GPU)</option>
                <option value="cpu">CPU Only</option>
              </select>
            </div>

            {/* Precision / Compute Type */}
            <div>
              <label className="block text-slate-400 font-medium mb-1">Precision (Compute Type)</label>
              <select
                value={computeType}
                onChange={(e) => setComputeType(e.target.value)}
                disabled={isProcessing}
                className="w-full bg-[#111726] border border-[#222d45] rounded-md px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="auto">Auto-Select (Optimized)</option>
                <option value="float16">float16 (Standard GPU)</option>
                <option value="int8_float16">int8_float16 (Low VRAM GPU)</option>
                <option value="int8">int8 (CPU / Low RAM)</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
