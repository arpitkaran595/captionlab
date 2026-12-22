import React from 'react';
import { Cpu, Zap, RefreshCw, HardDrive, AlertCircle } from 'lucide-react';

export default function Header({ hardware, onRefreshHardware, isRefreshingHardware }) {
  const getBadgeStyle = () => {
    if (!hardware) return 'badge-cpu';
    if (hardware.tier === 'gpu_high') return 'badge-cuda';
    if (hardware.tier === 'gpu_medium' || hardware.tier === 'gpu_low') return 'badge-tight';
    return 'badge-cpu';
  };

  return (
    <header className="flex flex-col md:flex-row items-start md:items-center justify-between pb-6 mb-6 border-b border-[#222d45] gap-4">
      <div>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400 font-bold text-xl shadow-lg shadow-blue-500/10">
            CL
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              CaptionLab
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                Phase 1
              </span>
            </h1>
            <p className="text-sm text-slate-400">
              Local Word-Level Subtitles & Audio-to-Transcript Engine
            </p>
          </div>
        </div>
      </div>

      {/* Hardware / GPU Status Badge */}
      <div className="flex items-center gap-3 bg-[#111726] border border-[#222d45] px-3.5 py-2 rounded-xl text-xs">
        <div className="flex items-center gap-2">
          {hardware?.has_gpu ? (
            <Zap className="w-4 h-4 text-emerald-400" />
          ) : (
            <Cpu className="w-4 h-4 text-slate-400" />
          )}

          <div>
            <div className="flex items-center gap-2 font-medium">
              <span className="text-slate-200">
                {hardware?.gpu_name || 'CPU Mode'}
              </span>
              <span className={`badge ${getBadgeStyle()}`}>
                {hardware?.recommended_device === 'cuda'
                  ? `GPU (${hardware.recommended_compute_type})`
                  : 'CPU (int8)'}
              </span>
            </div>

            {hardware?.has_gpu && (
              <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                <span>VRAM: {hardware.free_vram_gb} GB Free / {hardware.total_vram_gb} GB Total</span>
                <span className="text-slate-600">•</span>
                <span className="text-blue-400">Default: {hardware.recommended_model}</span>
              </div>
            )}
          </div>
        </div>

        <button
          onClick={onRefreshHardware}
          disabled={isRefreshingHardware}
          title="Refresh hardware status"
          className="ml-2 p-1.5 rounded-lg hover:bg-[#1f293d] text-slate-400 hover:text-slate-200 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingHardware ? 'animate-spin text-blue-400' : ''}`} />
        </button>
      </div>
    </header>
  );
}
