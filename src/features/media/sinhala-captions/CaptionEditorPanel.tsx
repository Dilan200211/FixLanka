import React, { useRef } from 'react';
import { Merge, Plus, Scissors, Trash2, Upload } from 'lucide-react';
import type { CaptionCue } from '../../../lib/captions/types';
import {
  distributeWordsTiming,
  enforceMaxWordsPerCue,
  parseSubtitleFile,
} from '../../../lib/captions/formats';

interface CaptionEditorPanelProps {
  cues: CaptionCue[];
  currentTime: number;
  duration: number;
  onChangeCues: (next: CaptionCue[]) => void;
  onSeek: (time: number) => void;
}

export default function CaptionEditorPanel({
  cues,
  currentTime,
  duration,
  onChangeCues,
  onSeek,
}: CaptionEditorPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleTextChange = (id: string, text: string) => {
    onChangeCues(
      cues.map((c) =>
        c.id === id ? { ...c, text, words: distributeWordsTiming(text, c.start, c.end) } : c
      )
    );
  };

  const handleTimeChange = (id: string, field: 'start' | 'end', raw: string) => {
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0) return;
    onChangeCues(
      cues.map((c) => {
        if (c.id !== id) return c;
        const start = field === 'start' ? Math.min(val, c.end - 0.1) : c.start;
        const end = field === 'end' ? Math.max(val, c.start + 0.1) : c.end;
        return {
          ...c,
          start: Number(Math.max(0, start).toFixed(2)),
          end: Number(end.toFixed(2)),
          words: distributeWordsTiming(c.text, start, end),
        };
      })
    );
  };

  const handleAddCue = () => {
    const lastEnd = cues.length > 0 ? cues[cues.length - 1].end : 0;
    const start = Number(Math.min(lastEnd, Math.max(0, duration - 1)).toFixed(2));
    const end = Number(Math.min(Math.max(duration, start + 2.5), start + 2.5).toFixed(2));
    const text = 'අලුත් සිංහල උපසිරැසිය';
    const next: CaptionCue = {
      id: `cue_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      start,
      end,
      text,
      words: distributeWordsTiming(text, start, end),
    };
    onChangeCues([...cues, next]);
    onSeek(start);
  };

  const handleSplit = (idx: number) => {
    const target = cues[idx];
    if (!target) return;
    const words = target.text.trim().split(/\s+/).filter(Boolean);
    const mid = Math.max(1, Math.ceil(words.length / 2));
    const tMid = Number(((target.start + target.end) / 2).toFixed(2));
    const firstText = words.slice(0, mid).join(' ') || target.text;
    const secondText = words.slice(mid).join(' ') || target.text;
    const first: CaptionCue = {
      id: `${target.id}_a`,
      start: target.start,
      end: Math.max(target.start + 0.1, tMid),
      text: firstText,
      words: distributeWordsTiming(firstText, target.start, Math.max(target.start + 0.1, tMid)),
    };
    const second: CaptionCue = {
      id: `${target.id}_b`,
      start: first.end,
      end: Math.max(first.end + 0.1, target.end),
      text: secondText,
      words: distributeWordsTiming(secondText, first.end, Math.max(first.end + 0.1, target.end)),
    };
    const next = [...cues];
    next.splice(idx, 1, first, second);
    onChangeCues(next);
  };

  const handleMergeNext = (idx: number) => {
    if (idx >= cues.length - 1) return;
    const a = cues[idx];
    const b = cues[idx + 1];
    const text = `${a.text.trim()} ${b.text.trim()}`.trim();
    const merged: CaptionCue = {
      id: a.id,
      start: Math.min(a.start, b.start),
      end: Math.max(a.end, b.end),
      text,
      words: distributeWordsTiming(text, Math.min(a.start, b.start), Math.max(a.end, b.end)),
    };
    const next = [...cues];
    next.splice(idx, 2, merged);
    onChangeCues(next);
  };

  const handleDelete = (id: string) => {
    onChangeCues(cues.filter((c) => c.id !== id));
  };

  const handleImportSrt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = enforceMaxWordsPerCue(parseSubtitleFile(text), 4);
    if (parsed.length > 0) {
      onChangeCues(parsed);
      onSeek(parsed[0].start);
    }
    e.target.value = '';
  };

  const hasLongCues = cues.some((c) => c.text.trim().split(/\s+/).filter(Boolean).length > 4);

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-dark-secondary">
          {cues.length} caption cue{cues.length === 1 ? '' : 's'}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {hasLongCues && (
            <button
              type="button"
              onClick={() => onChangeCues(enforceMaxWordsPerCue(cues, 4))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition-colors"
              title="Split all long sentences into max 4-word cues"
            >
              <Scissors className="w-3.5 h-3.5" />
              Split All ≤4 Words
            </button>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".srt,.vtt,text/plain"
            onChange={handleImportSrt}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-dark-raised hover:bg-dark-border text-dark-text border border-dark-border transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Import SRT/VTT (Free)
          </button>
          <button
            type="button"
            onClick={handleAddCue}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-500/15 hover:bg-brand-500/25 text-brand-300 border border-brand-500/30 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Cue
          </button>
        </div>
      </div>

      {/* Cue list */}
      {cues.length === 0 ? (
        <div className="p-8 text-center rounded-xl bg-dark-raised/50 border border-dashed border-dark-border space-y-2">
          <p className="text-sm font-medium text-dark-text">No captions yet</p>
          <p className="text-xs text-dark-secondary max-w-sm mx-auto">
            Click <strong>Generate AI Captions</strong> above to auto-transcribe Sinhala/Singlish audio, import an existing <code>.srt</code>/<code>.vtt</code> file, or click <strong>Add Cue</strong> to type manually.
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
          {cues.map((cue, idx) => {
            const isActive = currentTime >= cue.start && currentTime <= cue.end;
            return (
              <div
                key={cue.id}
                className={`p-3 rounded-xl border transition-colors space-y-2 ${
                  isActive
                    ? 'bg-brand-500/10 border-brand-500/50'
                    : 'bg-dark-raised/60 border-dark-border hover:border-dark-border-strong'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => onSeek(cue.start)}
                      className="px-2 py-0.5 rounded bg-dark-surface border border-dark-border font-mono text-brand-300 hover:border-brand-500"
                      title="Jump video to this caption"
                    >
                      #{idx + 1}
                    </button>
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={cue.start}
                      onChange={(e) => handleTimeChange(cue.id, 'start', e.target.value)}
                      className="w-16 px-1.5 py-0.5 rounded bg-dark-surface border border-dark-border font-mono text-dark-text"
                      aria-label="Start seconds"
                    />
                    <span className="text-dark-secondary">→</span>
                    <input
                      type="number"
                      step={0.1}
                      min={0.1}
                      value={cue.end}
                      onChange={(e) => handleTimeChange(cue.id, 'end', e.target.value)}
                      className="w-16 px-1.5 py-0.5 rounded bg-dark-surface border border-dark-border font-mono text-dark-text"
                      aria-label="End seconds"
                    />
                    <span className="text-dark-secondary">s</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSplit(idx)}
                      title="Split cue in half"
                      className="p-1 rounded hover:bg-dark-surface text-dark-secondary hover:text-dark-text"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                    </button>
                    {idx < cues.length - 1 && (
                      <button
                        type="button"
                        onClick={() => handleMergeNext(idx)}
                        title="Merge with next cue"
                        className="p-1 rounded hover:bg-dark-surface text-dark-secondary hover:text-dark-text"
                      >
                        <Merge className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(cue.id)}
                      title="Delete cue"
                      className="p-1 rounded hover:bg-rose-500/15 text-dark-secondary hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={cue.text}
                  onFocus={() => onSeek(cue.start + 0.05)}
                  onChange={(e) => handleTextChange(cue.id, e.target.value)}
                  style={{ fontFamily: '"Noto Sans Sinhala", sans-serif' }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-dark-surface border border-dark-border text-sm text-dark-text focus:outline-none focus:border-brand-500 resize-none"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
