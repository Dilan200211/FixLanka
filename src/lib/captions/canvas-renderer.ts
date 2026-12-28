import type { CaptionCue, CaptionStyle, WordTiming } from './types';
import { distributeWordsTiming, splitWordsIntoBalancedChunks } from './formats';

const SINHALA_REGEX = /[\u0D80-\u0DFF]/;

function isEnglishToken(word: string): boolean {
  return !SINHALA_REGEX.test(word) && /[A-Za-z0-9]/.test(word);
}

interface MeasuredWord {
  word: string;
  start: number;
  end: number;
  width: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: number;
  italic: boolean;
  isHero: boolean;
  isEnglish: boolean;
}

interface RenderLine {
  words: MeasuredWord[];
  maxFontSize: number;
  lineHeight: number;
  width: number;
  isHeroLine: boolean;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function hexToRgba(hex: string, opacity: number): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return hex.startsWith('rgba') || hex.startsWith('rgb') ? hex : `rgba(0, 0, 0, ${opacity})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, opacity))})`;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const x = Math.max(0, Math.min(1, t));
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - x, 3);
}

export function findActiveCue(cues: CaptionCue[], currentTime: number): CaptionCue | null {
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (currentTime >= cue.start && currentTime <= cue.end) {
      return cue;
    }
  }
  return null;
}

function wrapWordsIntoLines(
  ctx: CanvasRenderingContext2D,
  words: WordTiming[],
  baseFontSize: number,
  style: CaptionStyle,
  maxLineWidth: number,
  isHeroLine: boolean
): RenderLine[] {
  if (words.length === 0) return [];

  const lines: RenderLine[] = [];
  let current: MeasuredWord[] = [];
  let currentW = 0;

  for (const wt of words) {
    const isEng = isEnglishToken(wt.word);
    const shouldUpper = style.uppercase && (isHeroLine || style.layout === 'standard') && isEng;
    const text = shouldUpper ? wt.word.toUpperCase() : wt.word;

    const fontFamily = isHeroLine
      ? isEng
        ? style.bigEnglishFontFamily || style.bigFontFamily
        : style.bigFontFamily || style.fontFamily
      : isEng
        ? style.englishFontFamily || style.fontFamily
        : style.fontFamily;

    const fontSize = Math.max(
      12,
      Math.round(baseFontSize * (isEng ? style.englishScale || 1 : 1))
    );
    const fontWeight = isHeroLine ? 800 : style.fontWeight;
    const italic = isHeroLine ? Boolean(style.bigItalic) : Boolean(style.smallItalic);

    ctx.font = `${italic ? 'italic ' : ''}${fontWeight} ${fontSize}px ${fontFamily}`;
    const width = ctx.measureText(text).width;
    const spaceWidth = ctx.measureText(' ').width;
    const added = current.length === 0 ? width : spaceWidth + width;

    if (current.length > 0 && currentW + added > maxLineWidth) {
      const maxFs = Math.max(...current.map((w) => w.fontSize));
      lines.push({
        words: current,
        maxFontSize: maxFs,
        lineHeight: Math.round(maxFs * (isHeroLine ? 1.12 : 1.24)),
        width: currentW,
        isHeroLine,
      });
      current = [
        {
          word: text,
          start: wt.start,
          end: wt.end,
          width,
          fontSize,
          fontFamily,
          fontWeight,
          italic,
          isHero: isHeroLine,
          isEnglish: isEng,
        },
      ];
      currentW = width;
    } else {
      current.push({
        word: text,
        start: wt.start,
        end: wt.end,
        width,
        fontSize,
        fontFamily,
        fontWeight,
        italic,
        isHero: isHeroLine,
        isEnglish: isEng,
      });
      currentW += added;
    }
  }

  if (current.length > 0) {
    const maxFs = Math.max(...current.map((w) => w.fontSize));
    lines.push({
      words: current,
      maxFontSize: maxFs,
      lineHeight: Math.round(maxFs * (isHeroLine ? 1.12 : 1.24)),
      width: currentW,
      isHeroLine,
    });
  }

  return lines;
}

/**
 * Dual-font (Sinhala + English) SinCap-grade Canvas 2D caption renderer.
 * Supports 2-tier Big Text layouts, Metallic Shine, 3D Emboss/Relief, Halo Glow,
 * VHS Chromatic Split, Signature Underline, and frame-accurate animations.
 * Shared between live video preview, style preview tiles, and burned-in video export.
 */
export function renderCaptionOnCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  cue: CaptionCue | null,
  currentTime: number,
  style: CaptionStyle
) {
  if (!cue || !cue.text.trim()) return;

  const scale = Math.min(canvasWidth, canvasHeight) / 1080;
  const baseFontSize = Math.max(12, Math.round(style.fontSize * scale));
  const heroFontSize = Math.max(
    baseFontSize,
    Math.round(baseFontSize * Math.max(1, style.heroScale || 1))
  );
  const smallStroke = Math.max(0, style.strokeWidth * scale);
  const bigStroke = Math.max(0, (style.bigStrokeWidth ?? 0) * scale);
  const padX = style.backgroundPaddingX * scale;
  const padY = style.backgroundPaddingY * scale;
  const radius = style.backgroundRadius * scale;
  const maxLineWidth = canvasWidth * (style.maxWidthPercent / 100);

  let rawWords: WordTiming[] =
    cue.words && cue.words.length > 0
      ? cue.words
      : distributeWordsTiming(cue.text, cue.start, cue.end);

  if (rawWords.length === 0) return;

  // Hard cap words visible on screen at once (default 4 words max — never show a whole sentence!)
  let blockStartTime = cue.start;
  let blockEndTime = cue.end;
  const maxWordsCap = Math.max(1, style.maxWordsPerScreen ?? 4);

  if (style.layout !== 'one_word' && rawWords.length > maxWordsCap) {
    const chunks = splitWordsIntoBalancedChunks(rawWords, maxWordsCap);
    const activeChunk =
      chunks.find((ch) => currentTime <= ch[ch.length - 1].end + 0.02) ||
      chunks[chunks.length - 1];
    rawWords = activeChunk;
    blockStartTime = activeChunk[0].start;
    blockEndTime = activeChunk[activeChunk.length - 1].end;
  }

  // Typewriter reveal slices characters progressively
  if (style.animation === 'typewriter') {
    const cueDur = Math.max(0.2, blockEndTime - blockStartTime);
    const speedMul =
      style.animationSpeed === 'snappy' ? 0.55 : style.animationSpeed === 'calm' ? 0.95 : 0.75;
    const progress = Math.max(
      0.08,
      Math.min(1, (currentTime - blockStartTime) / (cueDur * speedMul))
    );
    const fullText = rawWords.map((w) => w.word).join(' ');
    const visibleChars = Math.max(1, Math.round(fullText.length * progress));
    const sliced = fullText.slice(0, visibleChars).trim();
    rawWords = distributeWordsTiming(sliced || fullText.slice(0, 1), blockStartTime, blockEndTime);
  }

  // Entrance animation progress
  const speedFactor =
    style.animationSpeed === 'snappy' ? 0.6 : style.animationSpeed === 'calm' ? 1.55 : 1.0;
  const elapsed = Math.max(0, currentTime - blockStartTime);
  let blockScale = 1;
  let blockAlpha = 1;
  let blockOffsetY = 0;
  let blockBlurPx = 0;
  let blockRotateRad = 0;

  if (style.animation === 'pop') {
    const p = Math.min(1, elapsed / (0.16 * speedFactor));
    blockScale = 0.86 + 0.14 * easeOutBack(p);
    blockAlpha = Math.min(1, elapsed / (0.08 * speedFactor));
  } else if (style.animation === 'word_pop') {
    const p = Math.min(1, elapsed / (0.12 * speedFactor));
    blockAlpha = easeOutCubic(p);
  } else if (style.animation === 'slide_up') {
    const p = Math.min(1, elapsed / (0.22 * speedFactor));
    blockOffsetY = (1 - easeOutCubic(p)) * 30 * scale;
    blockAlpha = easeOutCubic(p);
  } else if (style.animation === 'blur_reveal') {
    const p = Math.min(1, elapsed / (0.28 * speedFactor));
    blockAlpha = easeOutCubic(p);
    blockScale = 0.94 + 0.06 * easeOutCubic(p);
    blockBlurPx = (1 - easeOutCubic(p)) * 12 * scale;
  } else if (style.animation === 'rotate_pop') {
    const p = Math.min(1, elapsed / (0.22 * speedFactor));
    blockScale = 0.82 + 0.18 * easeOutBack(p);
    blockRotateRad = (1 - easeOutBack(p)) * -0.095; // playful ~-5.5 deg tilt snap
    blockAlpha = Math.min(1, elapsed / (0.09 * speedFactor));
  } else if (style.animation === 'fade') {
    const p = Math.min(1, elapsed / (0.2 * speedFactor));
    blockAlpha = easeOutCubic(p);
  }

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  // Build layout lines (One Word / Inline Hero First / Hero Middle / Hero Bottom / Signature / Poster Top / Standard)
  let lines: RenderLine[] = [];

  if (style.layout === 'one_word') {
    // Video 8 style: Show ONLY the currently active word centered cleanly
    const activeWord =
      rawWords.find((w) => currentTime >= w.start && currentTime <= w.end + 0.04) ||
      rawWords.filter((w) => currentTime >= w.start).slice(-1)[0] ||
      rawWords[0];
    lines = wrapWordsIntoLines(ctx, [activeWord], heroFontSize, style, maxLineWidth, true);
  } else if (style.layout === 'inline_hero_first' && rawWords.length >= 2) {
    // Video 6 (Red Orange) style: First word HUGE & colored inline with 2nd word on line 1, rest on line 2
    const firstWord = rawWords[0];
    const secondWord = rawWords[1];
    const restWords = rawWords.slice(2);

    const firstLines = wrapWordsIntoLines(ctx, [firstWord], heroFontSize, style, maxLineWidth, true);
    const secondLines = wrapWordsIntoLines(ctx, [secondWord], baseFontSize, style, maxLineWidth, false);
    const firstItem = firstLines[0]?.words[0];
    const secondItem = secondLines[0]?.words[0];

    if (firstItem && secondItem) {
      ctx.font = `${secondItem.fontWeight} ${secondItem.fontSize}px ${secondItem.fontFamily}`;
      const gap = ctx.measureText(' ').width * 1.4;
      const combinedW = firstItem.width + gap + secondItem.width;
      if (combinedW <= maxLineWidth) {
        lines.push({
          words: [firstItem, secondItem],
          maxFontSize: Math.max(firstItem.fontSize, secondItem.fontSize),
          lineHeight: Math.round(Math.max(firstItem.fontSize, secondItem.fontSize) * 1.15),
          width: combinedW,
          isHeroLine: false, // per-word item.isHero drives hero styling!
        });
      } else {
        lines.push(...firstLines, ...secondLines);
      }
    } else {
      lines.push(...firstLines, ...secondLines);
    }

    if (restWords.length > 0) {
      const restLines = wrapWordsIntoLines(ctx, restWords, baseFontSize, style, maxLineWidth, false);
      lines.push(...restLines);
    }
  } else if (style.layout === 'hero_middle' && rawWords.length >= 3) {
    // 3-tier sandwich (Video 2/4/5 "ඒක / නිකම්ම / ගඩොල්"): top small -> GIANT middle -> bottom small
    const midIdx = Math.floor(rawWords.length / 2);
    const topWords = rawWords.slice(0, midIdx);
    const heroWords = [rawWords[midIdx]];
    const bottomWords = rawWords.slice(midIdx + 1);
    lines = [
      ...wrapWordsIntoLines(ctx, topWords, baseFontSize, style, maxLineWidth, false),
      ...wrapWordsIntoLines(ctx, heroWords, heroFontSize, style, maxLineWidth, true),
      ...wrapWordsIntoLines(ctx, bottomWords, baseFontSize, style, maxLineWidth, false),
    ];
  } else if ((style.layout === 'hero_bottom' || style.layout === 'signature') && rawWords.length >= 2) {
    const heroCount =
      rawWords.length >= 4 && rawWords[rawWords.length - 1].word.length <= 3 ? 2 : 1;
    const topWords = rawWords.slice(0, rawWords.length - heroCount);
    const heroWords = rawWords.slice(rawWords.length - heroCount);

    const topLines = wrapWordsIntoLines(ctx, topWords, baseFontSize, style, maxLineWidth, false);
    const heroLines = wrapWordsIntoLines(ctx, heroWords, heroFontSize, style, maxLineWidth, true);
    lines = [...topLines, ...heroLines];
  } else if (style.layout === 'poster_top' && rawWords.length >= 2) {
    const heroWords = rawWords.slice(0, 1);
    const subWords = rawWords.slice(1);

    const heroLines = wrapWordsIntoLines(ctx, heroWords, heroFontSize, style, maxLineWidth, true);
    const subLines = wrapWordsIntoLines(
      ctx,
      subWords,
      Math.max(12, Math.round(baseFontSize * 0.9)),
      style,
      maxLineWidth,
      false
    );
    lines = [...heroLines, ...subLines];
  } else {
    const isSingleHero =
      style.layout === 'hero_bottom' ||
      style.layout === 'hero_middle' ||
      style.layout === 'poster_top' ||
      style.layout === 'inline_hero_first' ||
      style.layout === 'signature';
    lines = wrapWordsIntoLines(
      ctx,
      rawWords,
      isSingleHero ? heroFontSize : baseFontSize,
      style,
      maxLineWidth,
      isSingleHero
    );
  }

  if (lines.length === 0) {
    ctx.restore();
    return;
  }

  const blockWidth = Math.max(...lines.map((l) => l.width));
  const blockHeight = lines.reduce((sum, l) => sum + l.lineHeight, 0);

  const centerY = (style.positionY / 100) * canvasHeight;
  const clampedCenterY = Math.max(
    blockHeight / 2 + padY + 8,
    Math.min(canvasHeight - blockHeight / 2 - padY - 8, centerY)
  );
  const blockTop = clampedCenterY - blockHeight / 2;

  ctx.globalAlpha = blockAlpha;
  ctx.translate(canvasWidth / 2, clampedCenterY + blockOffsetY);
  if (blockRotateRad !== 0) {
    ctx.rotate(blockRotateRad);
  }
  ctx.scale(blockScale, blockScale);
  ctx.translate(-canvasWidth / 2, -clampedCenterY);
  if (blockBlurPx > 0.4 && style.wordReveal !== 'progressive') {
    ctx.filter = `blur(${blockBlurPx.toFixed(1)}px)`;
  }

  // Optional background box behind caption block
  if (style.backgroundEnabled) {
    const boxW = blockWidth + padX * 2;
    const boxH = blockHeight + padY * 2;
    let boxX = (canvasWidth - boxW) / 2;
    if (style.alignment === 'left') {
      boxX = canvasWidth * ((100 - style.maxWidthPercent) / 200) - padX;
    } else if (style.alignment === 'right') {
      boxX = canvasWidth - canvasWidth * ((100 - style.maxWidthPercent) / 200) - boxW + padX;
    }
    ctx.fillStyle = hexToRgba(style.backgroundColor, style.backgroundOpacity);
    drawRoundedRect(ctx, boxX, blockTop - padY, boxW, boxH, radius);
    ctx.fill();
  }

  let cursorY = blockTop;

  for (const line of lines) {
    const y = cursorY + line.lineHeight / 2;

    let x = (canvasWidth - line.width) / 2;
    if (style.alignment === 'left') {
      x = canvasWidth * ((100 - style.maxWidthPercent) / 200);
    } else if (style.alignment === 'right') {
      x = canvasWidth - canvasWidth * ((100 - style.maxWidthPercent) / 200) - line.width;
    }

    // Signature double hand-drawn red underline (matching v0 reference video!)
    if (style.layout === 'signature' && line.isHeroLine && style.underlineColor) {
      const firstHero = line.words[0];
      const heroReady =
        style.wordReveal !== 'progressive' || !firstHero || currentTime >= firstHero.start - 0.02;
      if (heroReady) {
        const uW = line.width * 0.62;
        const uX = x + (line.width - uW) / 2;
        const barH = Math.max(2.5, line.maxFontSize * 0.065);
        const barY = y + line.maxFontSize * 0.44;
        ctx.save();
        ctx.fillStyle = style.underlineColor;
        ctx.shadowColor = style.underlineColor;
        ctx.shadowBlur = 8 * scale;
        // Primary curved/tapered bar
        drawRoundedRect(ctx, uX, barY, uW, barH, barH / 2);
        ctx.fill();
        // Secondary shorter thin red accent stroke underneath
        drawRoundedRect(
          ctx,
          uX + uW * 0.14,
          barY + barH * 1.9,
          uW * 0.72,
          Math.max(1.5, barH * 0.6),
          barH / 2
        );
        ctx.fill();
        ctx.restore();
      }
    }

    for (let i = 0; i < line.words.length; i++) {
      const item = line.words[i];
      ctx.font = `${item.italic ? 'italic ' : ''}${item.fontWeight} ${item.fontSize}px ${item.fontFamily}`;
      const spaceWidth = ctx.measureText(' ').width;

      const isActiveWord =
        style.highlightMode !== 'none' &&
        currentTime >= item.start &&
        currentTime <= item.end + 0.05;

      // Progressive word-by-word reveal (hides future words until spoken)
      const isProgressive =
        style.wordReveal === 'progressive' &&
        style.animation !== 'none' &&
        style.animation !== 'typewriter';
      if (isProgressive && currentTime < item.start - 0.02) {
        x += item.width + spaceWidth;
        continue;
      }

      const wElapsed = Math.max(0, currentTime - item.start);
      let wordScale = 1;
      let wordOffsetY = 0;
      let wordAlpha = blockAlpha;
      let wordBlurPx = 0;
      let wordRotateRad = 0;

      if (style.animation === 'word_pop') {
        const wp = Math.min(1, wElapsed / (0.16 * speedFactor));
        wordScale = 0.92 + 0.08 * easeOutCubic(wp);
        wordAlpha = blockAlpha * easeOutCubic(Math.min(1, wElapsed / (0.12 * speedFactor)));
      } else if (style.animation === 'fade' && isProgressive) {
        const wp = Math.min(1, wElapsed / (0.16 * speedFactor));
        wordScale = 0.96 + 0.04 * easeOutCubic(wp);
        wordAlpha = blockAlpha * easeOutCubic(wp);
      } else if (isActiveWord && style.animation === 'pop') {
        wordScale = 1 + 0.07 * easeOutCubic(Math.min(1, wElapsed / (0.1 * speedFactor)));
      } else if (style.animation === 'wave') {
        const phase = currentTime * (5.2 / speedFactor) - i * 0.75;
        wordOffsetY = Math.sin(phase) * 9 * scale + (isActiveWord ? -7 * scale : 0);
      } else if (style.animation === 'blur_reveal' && isProgressive) {
        const wp = Math.min(1, wElapsed / (0.26 * speedFactor));
        wordAlpha = blockAlpha * easeOutCubic(wp);
        wordBlurPx = (1 - easeOutCubic(wp)) * 15 * scale;
      } else if (style.animation === 'slide_up' && isProgressive) {
        const wp = Math.min(1, wElapsed / (0.18 * speedFactor));
        wordOffsetY = (1 - easeOutCubic(wp)) * 18 * scale;
        wordAlpha = blockAlpha * easeOutCubic(wp);
      } else if (style.animation === 'rotate_pop' && isActiveWord) {
        const wp = Math.min(1, wElapsed / (0.18 * speedFactor));
        wordRotateRad = (1 - easeOutBack(wp)) * (i % 2 === 0 ? 0.08 : -0.08);
        wordScale = 1 + 0.08 * easeOutCubic(wp);
      }

      const wordCenterX = x + item.width / 2;

      ctx.save();
      ctx.globalAlpha =
        style.dimInactiveWords && !isActiveWord && style.layout === 'standard'
          ? wordAlpha * 0.55
          : wordAlpha;

      if (wordBlurPx > 0.4) {
        ctx.filter = `blur(${wordBlurPx.toFixed(1)}px)`;
      }

      if (wordScale !== 1 || wordOffsetY !== 0 || wordRotateRad !== 0) {
        ctx.translate(wordCenterX, y + wordOffsetY);
        if (wordRotateRad !== 0) ctx.rotate(wordRotateRad);
        if (wordScale !== 1) ctx.scale(wordScale, wordScale);
        ctx.translate(-wordCenterX, -y);
      }

      // Active-word pill highlight (e.g. Orange Block)
      if (isActiveWord && style.highlightMode === 'word_pill') {
        const pillPadX = Math.max(5, item.fontSize * 0.18);
        const pillPadY = Math.max(3, item.fontSize * 0.1);
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = style.highlightBgColor;
        drawRoundedRect(
          ctx,
          x - pillPadX,
          y - item.fontSize * 0.54 - pillPadY * 0.5,
          item.width + pillPadX * 2,
          item.fontSize * 1.1 + pillPadY,
          Math.max(4, item.fontSize * 0.2)
        );
        ctx.fill();
        ctx.restore();
      }

      const useHeroStyling =
        item.isHero ||
        line.isHeroLine ||
        (style.layout === 'standard' && isActiveWord && Boolean(style.gradientColors));

      // 1. VHS Chromatic RGB Split
      if (style.vhsChromatic && useHeroStyling) {
        const split = Math.max(1.5, 3.5 * scale);
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = 'rgba(0, 245, 255, 0.75)';
        ctx.fillText(item.word, x - split, y);
        ctx.fillStyle = 'rgba(255, 30, 86, 0.75)';
        ctx.fillText(item.word, x + split, y);
        ctx.restore();
      }

      // 2. Multi-pass 3D Relief Extrusion
      const extDepth = useHeroStyling ? (style.extrusionDepth ?? 0) * scale : 0;
      if (extDepth > 0 && !(isActiveWord && style.highlightMode === 'word_pill')) {
        const steps = Math.max(2, Math.min(7, Math.round(extDepth)));
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = style.extrusionColor || 'rgba(0,0,0,0.75)';
        for (let s = steps; s >= 1; s--) {
          const off = (s / steps) * extDepth;
          ctx.fillText(item.word, x + off * 0.18, y + off);
        }
        ctx.restore();
      }

      // 3. Layered Soft Neon Halo Glow (SinCap Candy / Halo / Headline look)
      if (useHeroStyling && style.glowColor && (style.glowBlur ?? 0) > 0) {
        const intensity = style.glowIntensity ?? 0.75;
        const glowRadius = (style.glowBlur ?? 24) * scale;
        ctx.save();
        ctx.fillStyle = hexToRgba(style.glowColor, Math.min(0.9, intensity));
        ctx.shadowColor = hexToRgba(style.glowColor, Math.min(0.95, intensity));
        ctx.shadowBlur = glowRadius;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.fillText(item.word, x, y);
        // Second tighter core bloom
        ctx.shadowBlur = glowRadius * 0.42;
        ctx.fillText(item.word, x, y);
        ctx.restore();
      }

      // 4. Drop Shadow
      if (style.shadowEnabled) {
        const sBlur = useHeroStyling ? (style.bigShadowBlur ?? style.shadowBlur) : style.shadowBlur;
        const sOffY = useHeroStyling ? (style.bigShadowOffsetY ?? 4) : 2.5;
        ctx.shadowColor = style.shadowColor;
        ctx.shadowBlur = sBlur * scale;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = sOffY * scale;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }

      // 5. Outline Stroke (cleanly separate Small vs Big stroke width!)
      const activeStroke = item.isHero || line.isHeroLine ? bigStroke : smallStroke;
      if (activeStroke > 0 && !(isActiveWord && style.highlightMode === 'word_pill')) {
        ctx.lineWidth = activeStroke;
        ctx.strokeStyle = style.strokeColor;
        ctx.strokeText(item.word, x, y);
      }

      // 6. Main Text Fill (Metallic Shine / 3-Stop Gradient / Solid)
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';

      if (useHeroStyling && style.gradientColors && !(isActiveWord && style.highlightMode === 'word_pill')) {
        const grad = ctx.createLinearGradient(
          0,
          y - item.fontSize * 0.52,
          0,
          y + item.fontSize * 0.52
        );
        if (style.metallicShine) {
          // 5-stop metallic chrome sheen band
          grad.addColorStop(0, style.gradientColors[0]);
          grad.addColorStop(0.28, '#ffffff');
          grad.addColorStop(0.48, style.gradientColors[1]);
          grad.addColorStop(0.76, style.gradientColors[2]);
          grad.addColorStop(1, style.gradientColors[1]);
        } else {
          grad.addColorStop(0, style.gradientColors[0]);
          grad.addColorStop(0.5, style.gradientColors[1]);
          grad.addColorStop(1, style.gradientColors[2]);
        }
        ctx.fillStyle = grad;
      } else if (isActiveWord) {
        ctx.fillStyle = style.highlightColor;
      } else {
        ctx.fillStyle = style.textColor;
      }

      ctx.fillText(item.word, x, y);

      // 7. Subtle Top Specular Emboss Rim for Candy/Gloss/Relief family
      if (useHeroStyling && style.emboss && !(isActiveWord && style.highlightMode === 'word_pill')) {
        ctx.save();
        ctx.shadowColor = 'transparent';
        ctx.globalCompositeOperation = 'source-atop';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.fillText(item.word, x, y - Math.max(0.8, 1.4 * scale));
        ctx.restore();
      }

      ctx.restore();

      x += item.width + spaceWidth;
    }

    cursorY += line.lineHeight;
  }

  ctx.restore();
}
