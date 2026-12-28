import type { CaptionCue, CaptionStyle, WordTiming } from './types';

function pad(n: number, len = 2): string {
  return String(Math.floor(Math.max(0, n))).padStart(len, '0');
}

export function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  const carrySec = ms >= 1000 ? 1 : 0;
  return `${pad(hrs)}:${pad(mins)}:${pad(secs + carrySec)},${pad(ms % 1000, 3)}`;
}

export function formatVttTime(seconds: number): string {
  return formatSrtTime(seconds).replace(',', '.');
}

export function formatAssTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const cs = Math.min(99, Math.round((safe - Math.floor(safe)) * 100));
  return `${hrs}:${pad(mins)}:${pad(secs)}.${pad(cs)}`;
}

export function formatShortTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${pad(mins)}:${pad(secs)}.${tenths}`;
}

export function parseTimecode(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] || 0;
}

export function generateSrt(cues: CaptionCue[]): string {
  return cues
    .filter((c) => c.text.trim().length > 0)
    .map((cue, idx) => {
      const start = formatSrtTime(cue.start);
      const end = formatSrtTime(Math.max(cue.end, cue.start + 0.1));
      return `${idx + 1}\n${start} --> ${end}\n${cue.text.trim()}`;
    })
    .join('\n\n');
}

export function generateVtt(cues: CaptionCue[]): string {
  const body = cues
    .filter((c) => c.text.trim().length > 0)
    .map((cue) => {
      const start = formatVttTime(cue.start);
      const end = formatVttTime(Math.max(cue.end, cue.start + 0.1));
      return `${start} --> ${end}\n${cue.text.trim()}`;
    })
    .join('\n\n');
  return `WEBVTT\n\n${body}\n`;
}

function hexToAssBgr(hex: string, alpha = 0): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '&H00FFFFFF';
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  const a = Math.round(Math.max(0, Math.min(255, alpha)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
  return `&H${a}${b}${g}${r}`.toUpperCase();
}

export function generateAss(
  cues: CaptionCue[],
  style: CaptionStyle,
  videoWidth = 1080,
  videoHeight = 1920
): string {
  const primaryFont = style.fontFamily.split(',')[0].replace(/["']/g, '').trim() || 'Noto Sans Sinhala';
  const primaryColor = hexToAssBgr(style.textColor, 0);
  const outlineColor = hexToAssBgr(style.strokeColor, 0);
  const backAlpha = style.backgroundEnabled ? Math.round((1 - style.backgroundOpacity) * 255) : 160;
  const backColor = hexToAssBgr(style.backgroundColor, backAlpha);
  const bold = style.fontWeight >= 700 ? -1 : 0;
  const borderStyle = style.backgroundEnabled ? 3 : 1;
  const outline = Math.max(0, Math.round(style.strokeWidth * 0.5));
  const shadow = style.shadowEnabled ? 2 : 0;
  const alignment = style.alignment === 'left' ? 1 : style.alignment === 'right' ? 3 : 2;
  const marginV = Math.max(20, Math.round(((100 - style.positionY) / 100) * videoHeight));
  const scaledFontSize = Math.round((style.fontSize / 1080) * Math.min(videoWidth, videoHeight) * 1.15);

  const header = `[Script Info]
Title: FixLanka Sinhala Captions
ScriptType: v4.00+
PlayResX: ${videoWidth}
PlayResY: ${videoHeight}
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${primaryFont},${scaledFontSize},${primaryColor},&H0000FFFF,${outlineColor},${backColor},${bold},0,0,0,100,100,0,0,${borderStyle},${outline},${shadow},${alignment},40,40,${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;

  const lines = cues
    .filter((c) => c.text.trim().length > 0)
    .map((cue) => {
      const start = formatAssTime(cue.start);
      const end = formatAssTime(Math.max(cue.end, cue.start + 0.1));
      const escaped = cue.text.trim().replace(/\r?\n/g, '\\N');
      return `Dialogue: 0,${start},${end},Default,,0,0,0,,${escaped}`;
    });

  return `${header}\n${lines.join('\n')}\n`;
}

/**
 * Parse SRT or WebVTT text into CaptionCue[]
 */
export function parseSubtitleFile(content: string): CaptionCue[] {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const blocks = normalized.split(/\n{2,}/);
  const cues: CaptionCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;
    if (lines[0].toUpperCase().startsWith('WEBVTT') || lines[0].startsWith('NOTE')) continue;

    const timingLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingLineIdx === -1) continue;

    const [rawStart, rawEndPart] = lines[timingLineIdx].split('-->');
    if (!rawStart || !rawEndPart) continue;

    const rawEnd = rawEndPart.trim().split(/\s+/)[0];
    const start = parseTimecode(rawStart);
    const end = Math.max(start + 0.2, parseTimecode(rawEnd));
    const text = lines
      .slice(timingLineIdx + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (!text) continue;

    cues.push({
      id: `cue_${cues.length + 1}_${Math.round(start * 1000)}`,
      start,
      end,
      text,
      words: distributeWordsTiming(text, start, end),
    });
  }

  return cues.sort((a, b) => a.start - b.start);
}

/**
 * Evenly distribute word timings across a cue's duration (weighted by character length)
 * when exact per-word timestamps are not provided or after manual text edits.
 */
export function distributeWordsTiming(text: string, start: number, end: number): WordTiming[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const totalDuration = Math.max(0.1, end - start);
  const totalChars = tokens.reduce((sum, w) => sum + Math.max(1, w.length), 0);

  let cursor = start;
  return tokens.map((word, idx) => {
    const weight = Math.max(1, word.length) / totalChars;
    const wordStart = cursor;
    const wordEnd = idx === tokens.length - 1 ? end : Math.min(end, cursor + totalDuration * weight);
    cursor = wordEnd;
    return {
      word,
      start: Number(wordStart.toFixed(3)),
      end: Number(wordEnd.toFixed(3)),
    };
  });
}

export function splitCue(cue: CaptionCue): [CaptionCue, CaptionCue] {
  const words = cue.text.trim().split(/\s+/).filter(Boolean);
  const midWord = Math.max(1, Math.ceil(words.length / 2));
  const firstText = words.slice(0, midWord).join(' ') || cue.text;
  const secondText = words.slice(midWord).join(' ') || cue.text;
  const midTime = Number(((cue.start + cue.end) / 2).toFixed(2));

  const first: CaptionCue = {
    id: `${cue.id}_a`,
    start: cue.start,
    end: Math.max(cue.start + 0.1, midTime),
    text: firstText,
    words: distributeWordsTiming(firstText, cue.start, Math.max(cue.start + 0.1, midTime)),
  };
  const second: CaptionCue = {
    id: `${cue.id}_b`,
    start: first.end,
    end: Math.max(first.end + 0.1, cue.end),
    text: secondText,
    words: distributeWordsTiming(secondText, first.end, Math.max(first.end + 0.1, cue.end)),
  };
  return [first, second];
}

export function mergeCues(a: CaptionCue, b: CaptionCue): CaptionCue {
  const start = Math.min(a.start, b.start);
  const end = Math.max(a.end, b.end);
  const text = `${a.text.trim()} ${b.text.trim()}`.trim();
  return {
    id: a.id,
    start,
    end,
    text,
    words: distributeWordsTiming(text, start, end),
  };
}

/**
 * Splits a word-timing array into balanced chunks where EVERY chunk has at most `maxWords` words
 * (e.g. with maxWords=4: 5 words -> 3+2, 7 words -> 4+3, 8 words -> 4+4).
 */
export function splitWordsIntoBalancedChunks(
  words: WordTiming[],
  maxWords = 4
): WordTiming[][] {
  const cap = Math.max(1, Math.floor(maxWords));
  if (words.length <= cap) return words.length > 0 ? [words] : [];

  const numChunks = Math.ceil(words.length / cap);
  const baseSize = Math.floor(words.length / numChunks);
  const remainder = words.length % numChunks;

  const chunks: WordTiming[][] = [];
  let cursor = 0;
  for (let i = 0; i < numChunks; i++) {
    const size = baseSize + (i < remainder ? 1 : 0);
    chunks.push(words.slice(cursor, cursor + size));
    cursor += size;
  }
  return chunks;
}

/**
 * Enforces a strict maximum word count per cue across an entire CaptionCue[] list,
 * proportionally splitting timestamps for any cue exceeding `maxWords`.
 */
export function enforceMaxWordsPerCue(cues: CaptionCue[], maxWords = 4): CaptionCue[] {
  const cap = Math.max(1, Math.floor(maxWords));
  const out: CaptionCue[] = [];

  for (const cue of cues) {
    const words =
      cue.words && cue.words.length > 0
        ? cue.words
        : distributeWordsTiming(cue.text, cue.start, cue.end);

    if (words.length <= cap) {
      out.push({ ...cue, words });
      continue;
    }

    const chunks = splitWordsIntoBalancedChunks(words, cap);
    chunks.forEach((chunk, idx) => {
      if (chunk.length === 0) return;
      const start = Number(chunk[0].start.toFixed(2));
      const rawEnd = chunk[chunk.length - 1].end;
      const end = Number(Math.max(start + 0.12, rawEnd).toFixed(2));
      const text = chunk.map((w) => w.word).join(' ');
      out.push({
        id: `${cue.id}_p${idx + 1}`,
        start,
        end,
        text,
        words: distributeWordsTiming(text, start, end),
      });
    });
  }

  return out;
}
