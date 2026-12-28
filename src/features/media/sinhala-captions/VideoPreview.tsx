import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { CaptionCue, CaptionStyle } from '../../../lib/captions/types';
import { findActiveCue, renderCaptionOnCanvas } from '../../../lib/captions/canvas-renderer';
import { formatShortTime } from '../../../lib/captions/formats';

interface VideoPreviewProps {
  mediaUrl: string;
  isAudioOnly: boolean;
  cues: CaptionCue[];
  style: CaptionStyle;
  currentTime: number;
  duration: number;
  seekRequest: { time: number; seq: number } | null;
  onTimeUpdate: (time: number) => void;
  onDurationLoaded: (duration: number, width: number, height: number) => void;
}

export default function VideoPreview({
  mediaUrl,
  isAudioOnly,
  cues,
  style,
  currentTime,
  duration,
  seekRequest,
  onTimeUpdate,
  onDurationLoaded,
}: VideoPreviewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [videoDims, setVideoDims] = useState({ width: 1080, height: 1920 });

  // Handle external seek requests (e.g. clicking a caption cue)
  useEffect(() => {
    if (!seekRequest || !videoRef.current) return;
    videoRef.current.currentTime = Math.max(0, seekRequest.time);
    onTimeUpdate(seekRequest.time);
  }, [seekRequest]);

  // Render live canvas caption overlay whenever time, cues, or style change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = videoDims.width || 1080;
    const h = videoDims.height || 1920;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    ctx.clearRect(0, 0, w, h);
    const activeCue = findActiveCue(cues, currentTime);
    renderCaptionOnCanvas(ctx, w, h, activeCue, currentTime, style);
  }, [cues, style, currentTime, videoDims]);

  // Smooth animation loop while playing for crisp karaoke word highlights
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    const tick = () => {
      if (videoRef.current) {
        onTimeUpdate(videoRef.current.currentTime);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, onTimeUpdate]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const handleScrub = (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = t;
    }
    onTimeUpdate(t);
  };

  const isPortrait = videoDims.height > videoDims.width;

  return (
    <div className="rounded-2xl bg-dark-surface border border-dark-border overflow-hidden flex flex-col">
      {/* Stage */}
      <div className="relative bg-black flex items-center justify-center min-h-[300px] max-h-[540px] overflow-hidden">
        <div
          className="relative flex items-center justify-center"
          style={{
            aspectRatio: `${videoDims.width} / ${videoDims.height}`,
            maxHeight: '520px',
            maxWidth: '100%',
            width: isPortrait ? 'auto' : '100%',
          }}
        >
          <video
            ref={videoRef}
            src={mediaUrl}
            playsInline
            onClick={togglePlay}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              const w = v.videoWidth || 1080;
              const h = v.videoHeight || (isAudioOnly ? 1080 : 1920);
              setVideoDims({ width: w, height: h });
              onDurationLoaded(v.duration || 0, w, h);
            }}
            onTimeUpdate={(e) => onTimeUpdate(e.currentTarget.currentTime)}
            className={`w-full h-full object-contain cursor-pointer ${isAudioOnly ? 'opacity-0' : ''}`}
          />

          {isAudioOnly && (
            <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-zinc-950 to-brand-950/40 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xs uppercase tracking-widest text-dark-secondary">Audio Track Preview</span>
            </div>
          )}

          {/* WYSIWYG Canvas Caption Layer */}
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {/* Optional Reels / TikTok Safe-Zone Overlay */}
          {showSafeZone && (
            <div className="absolute inset-0 pointer-events-none border-2 border-dashed border-cyan-400/50">
              <div className="absolute top-0 inset-x-0 h-[12%] bg-cyan-500/10 border-b border-cyan-400/40 flex items-center justify-center text-[10px] text-cyan-300">
                Top UI Safe Margin
              </div>
              <div className="absolute bottom-0 inset-x-0 h-[20%] bg-cyan-500/10 border-t border-cyan-400/40 flex items-center justify-center text-[10px] text-cyan-300">
                Reels / TikTok Caption &amp; Buttons Zone
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Transport Controls */}
      <div className="p-3.5 bg-dark-surface border-t border-dark-border space-y-2.5">
        <input
          type="range"
          min={0}
          max={Math.max(0.1, duration)}
          step={0.05}
          value={Math.min(currentTime, duration || 0)}
          onChange={handleScrub}
          aria-label="Seek timeline"
          className="w-full accent-brand-500 cursor-pointer"
        />

        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-semibold transition-colors"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              className="p-1.5 rounded-lg bg-dark-raised hover:bg-dark-border text-dark-secondary transition-colors"
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <span className="font-mono text-dark-secondary tabular-nums">
              {formatShortTime(currentTime)} / {formatShortTime(duration)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowSafeZone((s) => !s)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
              showSafeZone
                ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                : 'bg-dark-raised border-dark-border text-dark-secondary hover:text-dark-text'
            }`}
          >
            <Maximize2 className="w-3 h-3" />
            Safe Zones
          </button>
        </div>
      </div>
    </div>
  );
}
