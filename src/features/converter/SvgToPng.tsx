import React, { useState } from 'react';
import { Download, ImageDown, Trash2 } from 'lucide-react';
import FileDropzone from '../../components/file-upload/FileDropzone';
import { downloadBlob } from '../../lib/download/download';
import { formatBytes } from '../../lib/formatting/bytes';

function parseSvgDimensions(svgText: string): { width: number; height: number } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const svg = doc.querySelector('svg');
  if (!svg) return { width: 512, height: 512 };

  const wAttr = parseFloat(svg.getAttribute('width') || '');
  const hAttr = parseFloat(svg.getAttribute('height') || '');
  if (wAttr > 0 && hAttr > 0) return { width: Math.round(wAttr), height: Math.round(hAttr) };

  const vb = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
  if (vb && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
    return { width: Math.round(vb[2]), height: Math.round(vb[3]) };
  }
  return { width: 512, height: 512 };
}

export default function SvgToPng() {
  const [svgCode, setSvgCode] = useState('');
  const [fileName, setFileName] = useState('image');
  const [baseDims, setBaseDims] = useState({ width: 512, height: 512 });
  const [scale, setScale] = useState<number>(2);
  const [format, setFormat] = useState<'image/png' | 'image/jpeg'>('image/png');
  const [bgMode, setBgMode] = useState<'transparent' | 'white' | 'dark'>('transparent');
  const [result, setResult] = useState<{ blob: Blob; url: string; w: number; h: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSvgText = (text: string, name = 'image') => {
    setError(null);
    if (result) URL.revokeObjectURL(result.url);
    setResult(null);
    setSvgCode(text);
    setFileName(name.replace(/\.svg$/i, ''));
    setBaseDims(parseSvgDimensions(text));
  };

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const text = await file.text();
    loadSvgText(text, file.name);
  };

  const convert = async () => {
    if (!svgCode.trim().includes('<svg')) {
      setError('Please upload an SVG file or paste valid <svg>…</svg> markup.');
      return;
    }
    setError(null);
    try {
      const targetW = Math.max(16, Math.min(8192, Math.round(baseDims.width * scale)));
      const targetH = Math.max(16, Math.min(8192, Math.round(baseDims.height * scale)));
      const svgBlob = new Blob([svgCode], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);

      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Browser could not render this SVG. Check for invalid markup.'));
          el.src = svgUrl;
        });

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context unavailable');

        if (format === 'image/jpeg' || bgMode !== 'transparent') {
          ctx.fillStyle = bgMode === 'dark' ? '#141715' : '#ffffff';
          ctx.fillRect(0, 0, targetW, targetH);
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const outBlob = await new Promise<Blob | null>((res) => canvas.toBlob(res, format, 0.94));
        if (!outBlob) throw new Error('Failed to encode output image.');

        if (result) URL.revokeObjectURL(result.url);
        setResult({ blob: outBlob, url: URL.createObjectURL(outBlob), w: targetW, h: targetH });
      } finally {
        URL.revokeObjectURL(svgUrl);
      }
    } catch (e: any) {
      setError(e?.message || 'Conversion failed.');
    }
  };

  const ext = format === 'image/png' ? 'png' : 'jpg';

  return (
    <div className="space-y-6">
      <FileDropzone
        onFilesSelected={handleFiles}
        accept=".svg,image/svg+xml"
        multiple={false}
        maxSizeMB={10}
        label="Drop an SVG file here"
        sublabel="Or paste raw SVG markup below — rasterized locally on HTML5 Canvas"
      />

      <textarea
        value={svgCode}
        onChange={(e) => loadSvgText(e.target.value, fileName)}
        rows={4}
        placeholder='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">…</svg>'
        className="w-full p-3.5 rounded-xl bg-dark-surface border border-dark-border focus:border-brand-500 text-xs font-mono text-dark-text placeholder-dark-muted focus:outline-none"
      />

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
          {error}
        </div>
      )}

      {svgCode.trim() && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-dark-surface border border-dark-border">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-dark-secondary block">
                Scale ({Math.round(baseDims.width * scale)}×{Math.round(baseDims.height * scale)}px)
              </span>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScale(s)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono border ${
                      scale === s
                        ? 'bg-brand-600 border-brand-600 text-white'
                        : 'bg-dark-card border-dark-border text-dark-secondary hover:text-dark-text'
                    }`}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-dark-secondary block">Output Format</span>
              <div className="flex gap-2">
                {(['image/png', 'image/jpeg'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono border ${
                      format === f
                        ? 'bg-brand-600 border-brand-600 text-white'
                        : 'bg-dark-card border-dark-border text-dark-secondary hover:text-dark-text'
                    }`}
                  >
                    {f === 'image/png' ? 'PNG' : 'JPG'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-dark-secondary block">Background</span>
              <div className="flex gap-1.5">
                {(['transparent', 'white', 'dark'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    disabled={format === 'image/jpeg' && b === 'transparent'}
                    onClick={() => setBgMode(b)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs capitalize border disabled:opacity-40 ${
                      bgMode === b
                        ? 'bg-brand-600 border-brand-600 text-white'
                        : 'bg-dark-card border-dark-border text-dark-secondary hover:text-dark-text'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={convert}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-2"
            >
              <ImageDown className="w-4 h-4" />
              Convert to {ext.toUpperCase()}
            </button>

            {result && (
              <button
                type="button"
                onClick={() => downloadBlob(result.blob, `${fileName}-${result.w}x${result.h}.${ext}`)}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Download {ext.toUpperCase()} ({formatBytes(result.blob.size)})
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (result) URL.revokeObjectURL(result.url);
                setResult(null);
                setSvgCode('');
              }}
              className="px-3.5 py-2.5 rounded-xl border border-dark-border bg-dark-surface text-xs text-dark-secondary hover:text-red-400 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          {result && (
            <div className="p-4 rounded-xl bg-dark-surface border border-dark-border space-y-2">
              <p className="text-xs font-mono text-dark-muted">
                Preview: {result.w}×{result.h}px · {formatBytes(result.blob.size)}
              </p>
              <img
                src={result.url}
                alt="Converted preview"
                className="max-h-64 rounded-lg border border-dark-border object-contain bg-[repeating-conic-gradient(#80808022_0%_25%,transparent_0%_50%)] bg-[length:16px_16px]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
