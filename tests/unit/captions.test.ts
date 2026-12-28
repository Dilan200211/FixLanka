import { describe, expect, it } from 'vitest';
import {
  distributeWordsTiming,
  enforceMaxWordsPerCue,
  formatAssTime,
  formatSrtTime,
  formatVttTime,
  generateAss,
  generateSrt,
  generateVtt,
  mergeCues,
  parseSubtitleFile,
  splitCue,
  splitWordsIntoBalancedChunks,
} from '../../src/lib/captions/formats';
import { DEFAULT_CAPTION_STYLE } from '../../src/lib/captions/presets';
import { calculateCreditsForSeconds } from '../../src/lib/captions/packs';
import { parseWavDurationSeconds } from '../../src/lib/captions/audio-prep';
import type { CaptionCue } from '../../src/lib/captions/types';

function makeSilentWavBytes(durationSec: number, sampleRate = 16000): Uint8Array {
  const numSamples = Math.round(durationSec * sampleRate);
  const dataSize = numSamples * 2; // 16-bit mono
  const buf = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buf);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);
  return new Uint8Array(buf);
}

describe('Sinhala Captions Formats & Helpers', () => {
  const sampleCues: CaptionCue[] = [
    {
      id: 'c1',
      start: 0.5,
      end: 2.75,
      text: 'අද අපි video edit කරමු',
    },
    {
      id: 'c2',
      start: 3.0,
      end: 5.5,
      text: 'FixLanka Sinhala Captions සුපිරි!',
    },
  ];

  it('formats SRT, VTT, and ASS timestamps accurately', () => {
    expect(formatSrtTime(65.432)).toBe('00:01:05,432');
    expect(formatVttTime(65.432)).toBe('00:01:05.432');
    expect(formatAssTime(65.432)).toBe('0:01:05.43');
  });

  it('preserves Sinhala Unicode across SRT & VTT round-trips', () => {
    const srt = generateSrt(sampleCues);
    expect(srt).toContain('00:00:00,500 --> 00:00:02,750');
    expect(srt).toContain('අද අපි video edit කරමු');

    const parsedSrt = parseSubtitleFile(srt);
    expect(parsedSrt).toHaveLength(2);
    expect(parsedSrt[0].text).toBe('අද අපි video edit කරමු');
    expect(parsedSrt[1].text).toBe('FixLanka Sinhala Captions සුපිරි!');
    expect(parsedSrt[0].words?.length).toBeGreaterThan(0);

    const vtt = generateVtt(sampleCues);
    expect(vtt.startsWith('WEBVTT')).toBe(true);
    const parsedVtt = parseSubtitleFile(vtt);
    expect(parsedVtt).toHaveLength(2);
    expect(parsedVtt[1].start).toBeCloseTo(3.0, 2);
  });

  it('generates valid ASS subtitle file with font and dialogue events', () => {
    const ass = generateAss(sampleCues, DEFAULT_CAPTION_STYLE, 1080, 1920);
    expect(ass).toContain('[V4+ Styles]');
    expect(ass).toContain('Style: Default,');
    expect(ass).toContain('Dialogue: 0,0:00:00.50,0:00:02.75,Default,,0,0,0,,අද අපි video edit කරමු');
  });

  it('splits and merges cues cleanly', () => {
    const [a, b] = splitCue(sampleCues[0]);
    expect(a.start).toBe(0.5);
    expect(b.end).toBe(2.75);
    expect(a.end).toBe(b.start);
    expect(`${a.text} ${b.text}`).toBe(sampleCues[0].text);

    const merged = mergeCues(a, b);
    expect(merged.start).toBe(0.5);
    expect(merged.end).toBe(2.75);
    expect(merged.text).toBe(sampleCues[0].text);
  });

  it('calculates transcription credits at 1 credit per minute rounded up', () => {
    expect(calculateCreditsForSeconds(1)).toBe(1);
    expect(calculateCreditsForSeconds(45)).toBe(1);
    expect(calculateCreditsForSeconds(60)).toBe(1);
    expect(calculateCreditsForSeconds(61)).toBe(2);
    expect(calculateCreditsForSeconds(125)).toBe(3);
  });

  it('parses WAV duration accurately from binary header', () => {
    const wavBytes = makeSilentWavBytes(4.5, 16000);
    const dur = parseWavDurationSeconds(wavBytes);
    expect(dur).not.toBeNull();
    expect(dur!).toBeCloseTo(4.5, 2);

    const invalid = new Uint8Array([1, 2, 3, 4]);
    expect(parseWavDurationSeconds(invalid)).toBeNull();
  });

  it('enforces strict max 4 words per cue without orphan 1-word tails', () => {
    const eightWords = 'බලමු අපේ උන් මේ ගේම ගැහුවේ කොහොමද කියලා.';
    const words = distributeWordsTiming(eightWords, 0, 4);
    const chunks = splitWordsIntoBalancedChunks(words, 4);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toHaveLength(4);
    expect(chunks[1]).toHaveLength(4);

    const split = enforceMaxWordsPerCue(
      [{ id: 'long1', start: 0, end: 4, text: eightWords, words }],
      4
    );
    expect(split).toHaveLength(2);
    expect(split.every((c) => c.text.split(/\s+/).length <= 4)).toBe(true);
    expect(split[0].text).toBe('බලමු අපේ උන් මේ');
    expect(split[1].text).toBe('ගේම ගැහුවේ කොහොමද කියලා.');
  });
});
