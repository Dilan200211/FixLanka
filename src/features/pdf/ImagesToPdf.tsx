import React, { useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import { ArrowUp, ArrowDown, Trash2, Download, RefreshCw, FileImage } from 'lucide-react';
import FileDropzone from '../../components/file-upload/FileDropzone';
import { formatBytes } from '../../lib/formatting/bytes';
import { downloadBlob } from '../../lib/download/download';

interface ImageItem {
  id: string;
  file: File;
  previewUrl: string;
  width: number;
  height: number;
}

type PageMode = 'fit' | 'a4' | 'letter';

const PAGE_DIMS: Record<Exclude<PageMode, 'fit'>, [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

async function imageToPngBytes(file: File): Promise<Uint8Array> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not decode ${file.name}`));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    if (!blob) throw new Error('Failed to rasterize image');
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

function readDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('Invalid image'));
    img.src = url;
  });
}

export default function ImagesToPdf() {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [pageMode, setPageMode] = useState<PageMode>('a4');
  const [margin, setMargin] = useState<number>(24);
  const [building, setBuilding] = useState(false);
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFiles = async (files: File[]) => {
    setError(null);
    setPdfBlob(null);
    const added: ImageItem[] = [];
    for (const file of files) {
      const previewUrl = URL.createObjectURL(file);
      try {
        const dims = await readDimensions(previewUrl);
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl,
          width: dims.width,
          height: dims.height,
        });
      } catch {
        URL.revokeObjectURL(previewUrl);
        setError(`Skipped "${file.name}" because it could not be decoded as an image.`);
      }
    }
    setItems((prev) => [...prev, ...added]);
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    setPdfBlob(null);
    setItems((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const remove = (id: string) => {
    setPdfBlob(null);
    setItems((prev) => {
      const found = prev.find((i) => i.id === id);
      if (found) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const clearAll = () => {
    items.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    setItems([]);
    setPdfBlob(null);
    setError(null);
  };

  const buildPdf = async () => {
    if (items.length === 0) return;
    setBuilding(true);
    setError(null);
    try {
      const pdfDoc = await PDFDocument.create();
      for (const item of items) {
        let embedded;
        const mime = item.file.type.toLowerCase();
        if (mime === 'image/jpeg' || mime === 'image/jpg') {
          embedded = await pdfDoc.embedJpg(await item.file.arrayBuffer());
        } else if (mime === 'image/png') {
          embedded = await pdfDoc.embedPng(await item.file.arrayBuffer());
        } else {
          const pngBytes = await imageToPngBytes(item.file);
          embedded = await pdfDoc.embedPng(pngBytes);
        }

        if (pageMode === 'fit') {
          const page = pdfDoc.addPage([embedded.width + margin * 2, embedded.height + margin * 2]);
          page.drawImage(embedded, {
            x: margin,
            y: margin,
            width: embedded.width,
            height: embedded.height,
          });
        } else {
          const [pw, ph] = PAGE_DIMS[pageMode];
          const landscape = embedded.width > embedded.height;
          const pageW = landscape ? ph : pw;
          const pageH = landscape ? pw : ph;
          const page = pdfDoc.addPage([pageW, pageH]);
          const maxW = Math.max(20, pageW - margin * 2);
          const maxH = Math.max(20, pageH - margin * 2);
          const scale = Math.min(maxW / embedded.width, maxH / embedded.height);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          page.drawImage(embedded, {
            x: (pageW - drawW) / 2,
            y: (pageH - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        }
      }

      const bytes = await pdfDoc.save();
      setPdfBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
    } catch (e: any) {
      setError(e?.message || 'Failed to build PDF.');
    } finally {
      setBuilding(false);
    }
  };

  return (
    <div className="space-y-6">
      <FileDropzone
        onFilesSelected={handleFiles}
        accept="image/jpeg,image/png,image/webp"
        multiple={true}
        maxSizeMB={30}
        label="Drop JPG, PNG, or WebP images here"
        sublabel="Combine multiple photos into one PDF locally — zero server uploads"
      />

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
          {error}
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-5">
          {/* Page Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-dark-surface border border-dark-border">
            <div className="space-y-2">
              <label className="text-xs font-medium text-dark-secondary block">Page Size</label>
              <div className="flex gap-2">
                {(['a4', 'letter', 'fit'] as PageMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setPageMode(mode);
                      setPdfBlob(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      pageMode === mode
                        ? 'bg-brand-600 border-brand-600 text-white'
                        : 'bg-dark-card border-dark-border text-dark-secondary hover:text-dark-text'
                    }`}
                  >
                    {mode === 'a4' ? 'A4' : mode === 'letter' ? 'US Letter' : 'Fit Image'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-dark-secondary">Page Margin</span>
                <span className="font-mono text-dark-muted">{margin} pt</span>
              </div>
              <input
                type="range"
                min={0}
                max={72}
                step={4}
                value={margin}
                onChange={(e) => {
                  setMargin(Number(e.target.value));
                  setPdfBlob(null);
                }}
                className="w-full accent-brand-500"
              />
            </div>
          </div>

          {/* Image Queue */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-dark-muted">
              <span className="font-mono">{items.length} image(s) queued</span>
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1 hover:text-dark-text transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Clear all
              </button>
            </div>

            <ul className="space-y-2">
              {items.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-dark-surface border border-dark-border"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="w-11 h-11 rounded-lg object-cover border border-dark-border flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-dark-text truncate">
                        {idx + 1}. {item.file.name}
                      </p>
                      <p className="text-[11px] font-mono text-dark-muted">
                        {item.width}×{item.height}px · {formatBytes(item.file.size)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0}
                      className="p-1.5 rounded-lg border border-dark-border bg-dark-card text-dark-secondary hover:text-dark-text disabled:opacity-40"
                      aria-label="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(idx, 1)}
                      disabled={idx === items.length - 1}
                      className="p-1.5 rounded-lg border border-dark-border bg-dark-card text-dark-secondary hover:text-dark-text disabled:opacity-40"
                      aria-label="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      className="p-1.5 rounded-lg border border-dark-border bg-dark-card text-dark-secondary hover:text-red-400"
                      aria-label="Remove image"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={buildPdf}
              disabled={building}
              className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
            >
              <FileImage className="w-4 h-4" />
              {building ? 'Creating PDF…' : `Convert ${items.length} Image${items.length > 1 ? 's' : ''} to PDF`}
            </button>

            {pdfBlob && (
              <button
                type="button"
                onClick={() => downloadBlob(pdfBlob, 'fixlanka-images.pdf')}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                Download PDF ({formatBytes(pdfBlob.size)})
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
