import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, FileText, Film, Loader2, XCircle } from 'lucide-react';
import type { CaptionCue, CaptionStyle } from '../../../lib/captions/types';
import { generateAss, generateSrt, generateVtt } from '../../../lib/captions/formats';
import { exportBurnedInVideo } from '../../../lib/captions/video-exporter';
import { downloadBlob } from '../../../lib/download/download';

interface ExportPanelProps {
  mediaFile: File;
  isAudioOnly: boolean;
  videoDims: { width: number; height: number };
  cues: CaptionCue[];
  style: CaptionStyle;
}

export default function ExportPanel({
  mediaFile,
  isAudioOnly,
  videoDims,
  cues,
  style,
}: ExportPanelProps) {
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const baseName = mediaFile.name.replace(/\.[^/.]+$/, '') || 'sinhala_captions';
  const hasCues = cues.some((c) => c.text.trim().length > 0);

  const downloadTextFile = (content: string, ext: string, mime: string) => {
    const blob = new Blob(['\uFEFF', content], { type: `${mime};charset=utf-8` });
    downloadBlob(blob, `${baseName}.${ext}`);
  };

  const handleBurnVideo = async () => {
    if (!hasCues || isAudioOnly) return;
    setRendering(true);
    setProgress(0);
    setError(null);
    setDoneMsg(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await exportBurnedInVideo({
        videoFile: mediaFile,
        cues,
        style,
        onProgress: (pct) => setProgress(pct),
        signal: controller.signal,
      });

      downloadBlob(result.blob, `${baseName}_sinhala_captions.${result.extension}`);
      setDoneMsg(`Exported ${baseName}_sinhala_captions.${result.extension} with burned-in Sinhala captions!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video export failed.';
      if (!msg.toLowerCase().includes('cancel')) {
        setError(msg);
      }
    } finally {
      setRendering(false);
      abortRef.current = null;
    }
  };

  const handleCancelRender = () => {
    abortRef.current?.abort();
  };

  return (
    <div className="space-y-5">
      {/* Subtitle Files */}
      <div className="p-4 rounded-xl bg-dark-raised/60 border border-dark-border space-y-3">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-brand-400" />
          <div>
            <p className="text-xs font-bold text-dark-text">Subtitle Files (Free · Instant)</p>
            <p className="text-[11px] text-dark-secondary">
              UTF-8 encoded with BOM so Sinhala Unicode opens cleanly in CapCut, Premiere Pro, DaVinci Resolve &amp; YouTube.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            disabled={!hasCues}
            onClick={() => downloadTextFile(generateSrt(cues), 'srt', 'text/plain')}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-dark-surface hover:bg-dark-border border border-dark-border text-xs font-semibold text-dark-text disabled:opacity-40 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            .SRT
          </button>
          <button
            type="button"
            disabled={!hasCues}
            onClick={() => downloadTextFile(generateVtt(cues), 'vtt', 'text/vtt')}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-dark-surface hover:bg-dark-border border border-dark-border text-xs font-semibold text-dark-text disabled:opacity-40 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            .VTT
          </button>
          <button
            type="button"
            disabled={!hasCues}
            onClick={() =>
              downloadTextFile(
                generateAss(cues, style, videoDims.width, videoDims.height),
                'ass',
                'text/plain'
              )
            }
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-dark-surface hover:bg-dark-border border border-dark-border text-xs font-semibold text-dark-text disabled:opacity-40 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            .ASS (Styled)
          </button>
        </div>
      </div>

      {/* Burned-in Video Export */}
      <div className="p-4 rounded-xl bg-dark-raised/60 border border-dark-border space-y-3">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-emerald-400" />
          <div>
            <p className="text-xs font-bold text-dark-text">Burn Captions Into Video (100% Client-Side · 0 Credits)</p>
            <p className="text-[11px] text-dark-secondary">
              Renders your styled Sinhala captions directly onto your video in browser memory using native Sinhala font shaping. Keep this tab active during export.
            </p>
          </div>
        </div>

        {isAudioOnly ? (
          <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg p-3">
            You uploaded an audio-only file. Download .SRT, .VTT, or .ASS above, or upload a video file to burn captions directly into video.
          </p>
        ) : rendering ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-dark-text font-medium">
                <Loader2 className="w-4 h-4 animate-spin text-brand-400" />
                Rendering video with Sinhala captions...
              </span>
              <span className="font-mono font-bold text-brand-300">{progress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-dark-surface overflow-hidden">
              <div
                className="h-full bg-brand-500 transition-all duration-200"
                style={{ width: `${progress}%` }}
              />
            </div>
            <button
              type="button"
              onClick={handleCancelRender}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30"
            >
              <XCircle className="w-3.5 h-3.5" />
              Cancel Export
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!hasCues}
            onClick={handleBurnVideo}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-40"
          >
            <Film className="w-4 h-4" />
            Export Video with Burned-In Captions
          </button>
        )}

        {error && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
            {error}
          </div>
        )}

        {doneMsg && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{doneMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
}
