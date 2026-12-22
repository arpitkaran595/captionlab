import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize2 } from 'lucide-react';

export default function VideoPlayer({ jobId, transcript, seekTime }) {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentWord, setCurrentWord] = useState(null);
  const [currentSegment, setCurrentSegment] = useState(null);

  // Jump to seekTime when clicked in table
  useEffect(() => {
    if (seekTime !== null && seekTime !== undefined && videoRef.current) {
      videoRef.current.currentTime = seekTime;
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
      }
    }
  }, [seekTime]);

  // Track active word & segment as video plays
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const t = videoRef.current.currentTime;
    setCurrentTime(t);

    if (!transcript) return;

    // Find current active word
    if (transcript.words) {
      const activeWord = transcript.words.find((w) => t >= w.start && t <= w.end);
      setCurrentWord(activeWord || null);
    }

    // Find current active segment
    if (transcript.segments) {
      const activeSeg = transcript.segments.find((s) => t >= s.start && t <= s.end);
      setCurrentSegment(activeSeg || null);
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
    } else {
      videoRef.current.pause();
    }
  };

  const videoUrl = `/api/media/${jobId}/video`;

  return (
    <div className="card overflow-hidden border-[#222d45] bg-black">
      <div className="relative group aspect-video max-h-[360px] flex items-center justify-center bg-black">
        <video
          ref={videoRef}
          src={videoUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={() => setDuration(videoRef.current?.duration || 0)}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          className="w-full h-full object-contain"
        />

        {/* Live Subtitle Overlay */}
        {(currentSegment || currentWord) && (
          <div className="absolute bottom-6 left-0 right-0 flex justify-center px-4 pointer-events-none">
            <div className="bg-black/80 backdrop-blur-sm border border-white/10 px-4 py-2 rounded-xl text-center max-w-lg shadow-2xl">
              {currentSegment ? (
                <div className="text-sm md:text-base font-medium text-white flex flex-wrap justify-center gap-1">
                  {currentSegment.words && currentSegment.words.length > 0 ? (
                    currentSegment.words.map((w, idx) => {
                      const isActive = currentTime >= w.start && currentTime <= w.end;
                      return (
                        <span
                          key={idx}
                          className={`transition-colors duration-100 ${
                            isActive
                              ? 'text-yellow-300 font-bold scale-110 drop-shadow-[0_0_8px_rgba(253,224,71,0.5)]'
                              : 'text-slate-200 opacity-90'
                          }`}
                        >
                          {w.word}
                        </span>
                      );
                    })
                  ) : (
                    <span>{currentSegment.text}</span>
                  )}
                </div>
              ) : currentWord ? (
                <span className="text-yellow-300 font-bold text-lg">
                  {currentWord.word}
                </span>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Video Controls Bar */}
      <div className="p-3 bg-[#111726] border-t border-[#222d45] flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={togglePlay}
            className="p-1.5 rounded-lg bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
          </button>
          <span className="font-mono text-slate-300">
            {currentTime.toFixed(2)}s / {duration.toFixed(2)}s
          </span>
        </div>

        {currentWord && (
          <div className="hidden sm:flex items-center gap-2 text-slate-400">
            <span>Word:</span>
            <span className="badge badge-cuda font-semibold text-white">
              {currentWord.word}
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              ({currentWord.start}s &rarr; {currentWord.end}s)
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
