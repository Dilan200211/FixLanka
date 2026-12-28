import React, { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Sparkles, Upload } from 'lucide-react';
import type {
  AnimationSpeed,
  CaptionAlignment,
  CaptionAnimationMode,
  CaptionCue,
  CaptionLayoutMode,
  CaptionStyle,
  FontOption,
  StylePreset,
  WordRevealMode,
} from '../../../lib/captions/types';
import { ENGLISH_FONTS, SINHALA_FONTS, STYLE_PRESETS } from '../../../lib/captions/presets';
import { distributeWordsTiming } from '../../../lib/captions/formats';
import { renderCaptionOnCanvas } from '../../../lib/captions/canvas-renderer';

interface StyleControlsPanelProps {
  style: CaptionStyle;
  onChange: (next: CaptionStyle) => void;
}

/**
 * High-DPI Canvas-rendered studio preset tile:
 * - Renders full, bold, edge-to-edge typography at rest (hero word always visible!)
 * - Plays the preset's real kinetic animation smoothly when hovered or selected!
 */
function CanvasPresetTile({
  preset,
  active,
  fontsReadyTick,
  onSelect,
}: {
  preset: StylePreset;
  active: boolean;
  fontsReadyTick: number;
  onSelect: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Exact 16:9.5 retina tile canvas matching the card aspect ratio (no letterbox shrink!)
    const w = 640;
    const h = 360;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const cycleSec = 2.6;
    const words = distributeWordsTiming(preset.previewText, 0, 1.5);
    const cue: CaptionCue = {
      id: `preview_${preset.id}`,
      start: 0,
      end: cycleSec,
      text: preset.previewText,
      words,
    };

    // Scale font cleanly so every tile fills ~78% of the card cleanly
    const isOneWord = preset.style.layout === 'one_word';
    const isStandard = preset.style.layout === 'standard';
    const scaleBoost = isOneWord ? 3.4 : isStandard ? 3.1 : 2.85;

    const tileStyle: CaptionStyle = {
      ...preset.style,
      fontSize: Math.round(preset.style.fontSize * scaleBoost),
      positionY: 50,
      maxWidthPercent: 92,
    };

    const drawStaticHeroFrame = () => {
      ctx.clearRect(0, 0, w, h);
      // Render at t = 1.65s so ALL progressive words + hero word are fully visible,
      // and active word highlight (for Karaoke) lands cleanly on the highlight word!
      const staticStyle: CaptionStyle = {
        ...tileStyle,
        animation: 'none',
        wordReveal: 'all',
      };
      const midWord = words[Math.min(words.length - 1, Math.max(0, words.length - 1))];
      const staticTime = midWord ? (midWord.start + midWord.end) / 2 : 1.0;
      renderCaptionOnCanvas(ctx, w, h, cue, staticTime, staticStyle);
    };

    const shouldAnimate =
      (hovered || active) && preset.category === 'animated' && preset.style.animation !== 'none';

    if (!shouldAnimate) {
      drawStaticHeroFrame();
      return;
    }

    let rafId = 0;
    let lastDraw = 0;
    const startMs = performance.now();

    const loop = (now: number) => {
      if (now - lastDraw >= 33) {
        lastDraw = now;
        const t = ((now - startMs) / 1000) % cycleSec;
        ctx.clearRect(0, 0, w, h);
        renderCaptionOnCanvas(ctx, w, h, cue, t, tileStyle);
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [preset, fontsReadyTick, hovered, active]);

  return (
    <button
      type="button"
      onClick={onSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group text-left space-y-1.5 focus:outline-none"
    >
      <div
        className={`relative aspect-[16/9] w-full rounded-xl overflow-hidden transition-all border ${
          active
            ? 'border-brand-500 ring-2 ring-brand-500/45'
            : 'border-dark-border hover:border-dark-border-strong'
        }`}
        style={{
          background:
            'radial-gradient(120% 90% at 20% 10%, rgba(255, 255, 255, 0.12), transparent 55%), linear-gradient(150deg, #434957 0%, #272b35 55%, #181b22 100%)',
        }}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
        {active && (
          <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-brand-400 shadow-[0_0_8px_#a3e635]" />
        )}
      </div>
      <div className="flex items-center justify-between px-0.5">
        <span
          className={`text-xs font-semibold truncate ${
            active ? 'text-brand-300' : 'text-dark-text group-hover:text-white'
          }`}
        >
          {preset.name}
        </span>
      </div>
    </button>
  );
}

export default function StyleControlsPanel({ style, onChange }: StyleControlsPanelProps) {
  const [categoryTab, setCategoryTab] = useState<'animated' | 'basic'>('animated');
  const [showCustomize, setShowCustomize] = useState(false);
  const [customizeScope, setCustomizeScope] = useState<'small' | 'big'>('big');
  const [fontsReadyTick, setFontsReadyTick] = useState(0);
  const [customFonts, setCustomFonts] = useState<FontOption[]>([]);
  const fontUploadRef = useRef<HTMLInputElement | null>(null);

  // Re-render all canvas preset tiles once Google Fonts finish loading
  useEffect(() => {
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => setFontsReadyTick((t) => t + 1));
    }
  }, []);

  const patch = (partial: Partial<CaptionStyle>) => onChange({ ...style, ...partial });

  const animatedPresets = STYLE_PRESETS.filter((p) => p.category === 'animated');
  const basicPresets = STYLE_PRESETS.filter((p) => p.category === 'basic');
  const visiblePresets = categoryTab === 'animated' ? animatedPresets : basicPresets;

  const allSinhalaFonts = [...customFonts, ...SINHALA_FONTS];

  const handleUploadCustomFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_\- ]/g, '').trim() || 'CustomFont';
      const fontFamilyName = `FixLanka_${cleanName.replace(/\s+/g, '_')}`;
      const buffer = await file.arrayBuffer();
      const face = new FontFace(fontFamilyName, buffer);
      await face.load();
      document.fonts.add(face);
      const option: FontOption = {
        id: fontFamilyName,
        label: `${cleanName} (Custom)`,
        family: `"${fontFamilyName}", "Noto Sans Sinhala", sans-serif`,
        sample: 'සිංහල',
        script: 'sinhala',
        category: 'display',
      };
      setCustomFonts((prev) => [option, ...prev]);
      if (customizeScope === 'big') {
        patch({ bigFontFamily: option.family });
      } else {
        patch({ fontFamily: option.family });
      }
      setFontsReadyTick((t) => t + 1);
    } catch {
      // ignore invalid font
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4 max-h-[540px] overflow-y-auto pr-1">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-dark-text">Studio Styles</p>
          <p className="text-[11px] text-dark-secondary">
            Pick a look and fine-tune Small text &amp; Big word in Customize.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCustomize((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
            showCustomize
              ? 'bg-brand-500 text-white border-brand-500'
              : 'bg-dark-raised border-dark-border text-dark-text hover:border-brand-500/60'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          {showCustomize ? 'Back to Styles' : 'Customize'}
        </button>
      </div>

      {!showCustomize ? (
        <>
          {/* Big Text Mode */}
          <div className="space-y-1.5">
            <span className="text-[11px] text-dark-secondary font-medium">Caption Layout Mode</span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 p-1 rounded-xl bg-dark-raised border border-dark-border text-[10px] font-semibold">
              {(
                [
                  { id: 'hero_bottom', label: 'Hero Bottom' },
                  { id: 'hero_middle', label: '3-Tier' },
                  { id: 'inline_hero_first', label: 'Inline Hero' },
                  { id: 'poster_top', label: 'Poster Top' },
                  { id: 'one_word', label: 'One Word' },
                  { id: 'standard', label: 'Uniform' },
                ] as Array<{ id: CaptionLayoutMode; label: string }>
              ).map((opt) => {
                const active =
                  style.layout === opt.id || (opt.id === 'hero_bottom' && style.layout === 'signature');
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      patch({
                        layout: opt.id,
                        heroScale:
                          opt.id === 'standard'
                            ? 1
                            : opt.id === 'one_word'
                              ? 1.18
                              : opt.id === 'poster_top' || opt.id === 'hero_middle'
                                ? 1.85
                                : 1.5,
                      })
                    }
                    className={`py-1.5 px-1.5 rounded-lg transition-colors truncate ${
                      active
                        ? 'bg-dark-surface text-dark-text shadow-sm border border-dark-border'
                        : 'text-dark-secondary hover:text-dark-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Animated vs Basic Tabs */}
          <div className="flex items-center gap-5 border-b border-dark-border text-xs font-semibold">
            <button
              type="button"
              onClick={() => setCategoryTab('animated')}
              className={`pb-2 border-b-2 transition-colors flex items-center gap-1.5 ${
                categoryTab === 'animated'
                  ? 'border-brand-500 text-dark-text'
                  : 'border-transparent text-dark-secondary hover:text-dark-text'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-brand-400" />
              Animated
              <span className="px-1.5 py-0.5 rounded bg-dark-raised text-[10px] font-mono">
                {animatedPresets.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCategoryTab('basic')}
              className={`pb-2 border-b-2 transition-colors flex items-center gap-1.5 ${
                categoryTab === 'basic'
                  ? 'border-brand-500 text-dark-text'
                  : 'border-transparent text-dark-secondary hover:text-dark-text'
              }`}
            >
              Basic
              <span className="px-1.5 py-0.5 rounded bg-dark-raised text-[10px] font-mono">
                {basicPresets.length}
              </span>
            </button>
          </div>

          {/* Live Canvas Preset Grid */}
          <div className="grid grid-cols-2 gap-3">
            {visiblePresets.map((preset) => (
              <CanvasPresetTile
                key={preset.id}
                preset={preset}
                active={style.presetId === preset.id}
                fontsReadyTick={fontsReadyTick}
                onSelect={() => onChange({ ...preset.style })}
              />
            ))}
          </div>
        </>
      ) : (
        /* Customize Drawer: Small Text vs Big Word */
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-dark-raised border border-dark-border text-xs font-semibold">
            <button
              type="button"
              onClick={() => setCustomizeScope('small')}
              className={`py-1.5 rounded-lg transition-colors ${
                customizeScope === 'small'
                  ? 'bg-dark-surface text-dark-text border border-dark-border'
                  : 'text-dark-secondary hover:text-dark-text'
              }`}
            >
              Small Text
            </button>
            <button
              type="button"
              onClick={() => setCustomizeScope('big')}
              className={`py-1.5 rounded-lg transition-colors ${
                customizeScope === 'big'
                  ? 'bg-dark-surface text-dark-text border border-dark-border'
                  : 'text-dark-secondary hover:text-dark-text'
              }`}
            >
              Big Word (Hero)
            </button>
          </div>

          {/* Dual Font Pairing (Sinhala + English) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-dark-text">
                  Sinhala Font ({customizeScope === 'big' ? 'Big' : 'Small'})
                </label>
                <input
                  ref={fontUploadRef}
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2"
                  onChange={handleUploadCustomFont}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fontUploadRef.current?.click()}
                  className="inline-flex items-center gap-1 text-[10px] text-brand-300 hover:underline"
                >
                  <Upload className="w-3 h-3" />
                  Upload .TTF
                </button>
              </div>
              <select
                value={customizeScope === 'big' ? style.bigFontFamily : style.fontFamily}
                onChange={(e) =>
                  customizeScope === 'big'
                    ? patch({ bigFontFamily: e.target.value })
                    : patch({ fontFamily: e.target.value })
                }
                className="w-full px-2.5 py-2 rounded-xl bg-dark-raised border border-dark-border text-xs text-dark-text"
              >
                {allSinhalaFonts.map((f) => (
                  <option key={f.id} value={f.family}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-dark-text block">
                English Font ({customizeScope === 'big' ? 'Big' : 'Small'})
              </label>
              <select
                value={customizeScope === 'big' ? style.bigEnglishFontFamily : style.englishFontFamily}
                onChange={(e) =>
                  customizeScope === 'big'
                    ? patch({ bigEnglishFontFamily: e.target.value })
                    : patch({ englishFontFamily: e.target.value })
                }
                className="w-full px-2.5 py-2 rounded-xl bg-dark-raised border border-dark-border text-xs text-dark-text"
              >
                {ENGLISH_FONTS.map((f) => (
                  <option key={f.id} value={f.family}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Animation & Speed */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-dark-text block">Animation</label>
              <select
                value={style.animation}
                onChange={(e) => patch({ animation: e.target.value as CaptionAnimationMode })}
                className="w-full px-2.5 py-2 rounded-xl bg-dark-raised border border-dark-border text-xs text-dark-text"
              >
                <option value="word_pop">Word Pop (Per-Word Bounce)</option>
                <option value="pop">Pop (Spring)</option>
                <option value="slide_up">Slide Up</option>
                <option value="blur_reveal">Blur Reveal (Gaussian)</option>
                <option value="wave">Wave (Float)</option>
                <option value="rotate_pop">Rotate Pop (Dynamic)</option>
                <option value="fade">Fade</option>
                <option value="typewriter">Typewriter</option>
                <option value="none">None (Static)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-dark-text block">Words Reveal</label>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'progressive', label: 'Word by Word' },
                    { id: 'all', label: 'Full Line' },
                  ] as Array<{ id: WordRevealMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => patch({ wordReveal: opt.id })}
                    className={`py-2 rounded-lg border text-[11px] ${
                      (style.wordReveal || 'all') === opt.id
                        ? 'bg-brand-500/15 border-brand-500 text-brand-300 font-semibold'
                        : 'bg-dark-raised border-dark-border text-dark-secondary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-[11px] font-semibold text-dark-text block">Animation Speed</label>
              <div className="grid grid-cols-3 gap-1">
                {(['calm', 'normal', 'snappy'] as AnimationSpeed[]).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => patch({ animationSpeed: spd })}
                    className={`py-1.5 rounded-lg border text-[11px] capitalize ${
                      style.animationSpeed === spd
                        ? 'bg-brand-500/15 border-brand-500 text-brand-300 font-semibold'
                        : 'bg-dark-raised border-dark-border text-dark-secondary'
                    }`}
                  >
                    {spd}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Size, Position & Effects Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-dark-secondary">Max Words on Screen</span>
                <span className="font-mono text-dark-text">{style.maxWordsPerScreen ?? 4} words</span>
              </div>
              <input
                type="range"
                min={1}
                max={6}
                step={1}
                value={style.maxWordsPerScreen ?? 4}
                onChange={(e) => patch({ maxWordsPerScreen: Number(e.target.value) })}
                className="w-full accent-brand-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-dark-secondary">Small Text Size</span>
                <span className="font-mono text-dark-text">{style.fontSize}px</span>
              </div>
              <input
                type="range"
                min={26}
                max={82}
                value={style.fontSize}
                onChange={(e) => patch({ fontSize: Number(e.target.value) })}
                className="w-full accent-brand-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-dark-secondary">Big Word Size</span>
                <span className="font-mono text-dark-text">{Math.round(style.heroScale * 100)}%</span>
              </div>
              <input
                type="range"
                min={1}
                max={2.2}
                step={0.05}
                value={style.heroScale}
                onChange={(e) => patch({ heroScale: Number(e.target.value) })}
                className="w-full accent-brand-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-dark-secondary">Vertical Position (Y)</span>
                <span className="font-mono text-dark-text">{style.positionY}%</span>
              </div>
              <input
                type="range"
                min={15}
                max={92}
                value={style.positionY}
                onChange={(e) => patch({ positionY: Number(e.target.value) })}
                className="w-full accent-brand-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-dark-secondary">
                  {customizeScope === 'big' ? 'Big Word Outline' : 'Small Text Outline'}
                </span>
                <span className="font-mono text-dark-text">
                  {customizeScope === 'big' ? style.bigStrokeWidth : style.strokeWidth}px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={customizeScope === 'big' ? style.bigStrokeWidth : style.strokeWidth}
                onChange={(e) =>
                  customizeScope === 'big'
                    ? patch({ bigStrokeWidth: Number(e.target.value) })
                    : patch({ strokeWidth: Number(e.target.value) })
                }
                className="w-full accent-brand-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-dark-secondary">Halo Glow Size</span>
                <span className="font-mono text-dark-text">{style.glowBlur ?? 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={56}
                value={style.glowBlur ?? 0}
                onChange={(e) =>
                  patch({
                    glowBlur: Number(e.target.value),
                    glowColor: style.glowColor || style.highlightColor,
                  })
                }
                className="w-full accent-brand-500"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-dark-secondary">3D Relief Depth</span>
                <span className="font-mono text-dark-text">{style.extrusionDepth ?? 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={0.5}
                value={style.extrusionDepth ?? 0}
                onChange={(e) => patch({ extrusionDepth: Number(e.target.value) })}
                className="w-full accent-brand-500"
              />
            </label>
          </div>

          {/* Colors */}
          <div className="grid grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-dark-secondary block">Small Text</span>
              <input
                type="color"
                value={style.textColor}
                onChange={(e) => patch({ textColor: e.target.value })}
                className="w-full h-8 rounded-lg bg-dark-raised border border-dark-border cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-dark-secondary block">Big / Highlight</span>
              <input
                type="color"
                value={style.highlightColor}
                onChange={(e) =>
                  patch({
                    highlightColor: e.target.value,
                    glowColor: e.target.value,
                    gradientColors: undefined,
                  })
                }
                className="w-full h-8 rounded-lg bg-dark-raised border border-dark-border cursor-pointer"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-dark-secondary block">Outline</span>
              <input
                type="color"
                value={style.strokeColor}
                onChange={(e) => patch({ strokeColor: e.target.value })}
                className="w-full h-8 rounded-lg bg-dark-raised border border-dark-border cursor-pointer"
              />
            </label>
          </div>

          {/* Toggles & Alignment */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-dark-border text-xs">
            <div className="flex items-center gap-1.5">
              {(['left', 'center', 'right'] as CaptionAlignment[]).map((align) => (
                <button
                  key={align}
                  type="button"
                  onClick={() => patch({ alignment: align })}
                  className={`px-2.5 py-1 rounded-lg border capitalize ${
                    style.alignment === align
                      ? 'bg-brand-500/15 border-brand-500 text-brand-300'
                      : 'bg-dark-raised border-dark-border text-dark-secondary'
                  }`}
                >
                  {align}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-dark-secondary">
                <input
                  type="checkbox"
                  checked={Boolean(style.metallicShine)}
                  onChange={(e) => patch({ metallicShine: e.target.checked })}
                  className="accent-brand-500"
                />
                Metallic Shine
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-dark-secondary">
                <input
                  type="checkbox"
                  checked={Boolean(style.emboss)}
                  onChange={(e) => patch({ emboss: e.target.checked })}
                  className="accent-brand-500"
                />
                Emboss
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-dark-secondary">
                <input
                  type="checkbox"
                  checked={style.backgroundEnabled}
                  onChange={(e) => patch({ backgroundEnabled: e.target.checked })}
                  className="accent-brand-500"
                />
                Box
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
