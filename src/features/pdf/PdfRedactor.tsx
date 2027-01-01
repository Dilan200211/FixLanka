import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  ShieldAlert,
  ShieldCheck,
  ScanSearch,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  FileCheck2,
  Eye,
  EyeOff,
} from 'lucide-react';
import FileDropzone from '../../components/file-upload/FileDropzone';
import { downloadBlob } from '../../lib/download/download';
import {
  extractPageTextItems,
  loadPdfFromFile,
  renderPdfPageToCanvas,
  type PdfTextItem,
} from '../../lib/pdf/pdfjs-engine';
import {
  buildPermanentlyRedactedPdf,
  buildRedactionAuditCertificate,
  detectPiiRedactionBoxes,
  PII_CATEGORY_LABELS,
  type PiiCategory,
  type RedactionBox,
} from '../../lib/pdf/pii-redactor';

const AUTO_CATEGORIES: Array<Exclude<PiiCategory, 'custom'>> = [
  'email',
  'phone',
  'ssn',
  'card',
  'iban',
  'ip',
];

export default function PdfRedactor() {
  const [file, setFile] = useState<File | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageViewport, setPageViewport] = useState({ width: 612, height: 792 });
  const [boxes, setBoxes] = useState<RedactionBox[]>([]);
  const [allTextItems, setAllTextItems] = useState<PdfTextItem[] | null>(null);

  // Auto-PII settings
  const [selectedCategories, setSelectedCategories] = useState<PiiCategory[]>([
    'email',
    'phone',
    'ssn',
    'card',
  ]);
  const [customKeywords, setCustomKeywords] = useState('');

  // Style settings
  const [fillColor, setFillColor] = useState('#000000');
  const [showLabel, setShowLabel] = useState(true);
  const [dpiScale, setDpiScale] = useState(2);

  // Drawing state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);

  // Status
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Render active page whenever pdfDoc or currentPage changes
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    let cancelled = false;

    renderPdfPageToCanvas(pdfDoc, currentPage, canvasRef.current, 1.5)
      .then((res) => {
        if (!cancelled) {
          setPageViewport({ width: res.viewportWidth, height: res.viewportHeight });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.error('[PdfRedactor] render error:', err);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage]);

  const handleFileSelected = async (selected: File[]) => {
    const f = selected[0];
    if (!f) return;
    setError(null);
    setStatusMessage(null);
    setLoading(true);
    setBoxes([]);
    setAllTextItems(null);

    try {
      if (pdfDoc) {
        await pdfDoc.destroy();
      }
      const { pdf, pageCount: count } = await loadPdfFromFile(f);
      setFile(f);
      setPdfDoc(pdf);
      setPageCount(count);
      setCurrentPage(1);
    } catch (err: any) {
      console.error('[PdfRedactor] load error:', err);
      setError(
        err?.message?.toLowerCase().includes('password')
          ? 'This PDF is password-protected. Please unlock it first.'
          : `Could not open this PDF${err?.message ? ` (${err.message})` : ''}. Please verify it is a valid PDF document.`
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleCategory = (cat: PiiCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleAutoScanPii = async () => {
    if (!pdfDoc) return;
    setError(null);
    setStatusMessage(null);
    setScanning(true);

    try {
      let items = allTextItems;
      if (!items) {
        const extracted: PdfTextItem[] = [];
        for (let p = 1; p <= pageCount; p++) {
          const res = await extractPageTextItems(pdfDoc, p);
          extracted.push(...res.items);
        }
        items = extracted;
        setAllTextItems(extracted);
      }

      const customTerms = customKeywords
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length >= 2);
      const cats: PiiCategory[] = customTerms.length
        ? [...selectedCategories, 'custom']
        : selectedCategories;

      const detected = detectPiiRedactionBoxes(items, cats, customTerms);
      // Keep manual boxes, replace previous auto-detected boxes
      setBoxes((prev) => [...prev.filter((b) => b.category === 'manual'), ...detected]);
      setStatusMessage(
        detected.length > 0
          ? `Found ${detected.length} sensitive item${detected.length === 1 ? '' : 's'} across ${pageCount} page${pageCount === 1 ? '' : 's'}. Review and export permanently.`
          : 'No matching PII patterns found in text layer. You can still draw manual redaction boxes on any page.'
      );
    } catch (err) {
      console.error('[PdfRedactor] PII scan error:', err);
      setError('Failed to scan PDF text layer for PII.');
    } finally {
      setScanning(false);
    }
  };

  const toPdfPoint = (clientX: number, clientY: number) => {
    const el = overlayRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return {
      x: relX * pageViewport.width,
      y: relY * pageViewport.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.boxControl === 'true') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toPdfPoint(e.clientX, e.clientY);
    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStart) return;
    setDragCurrent(toPdfPoint(e.clientX, e.clientY));
  };

  const handlePointerUp = () => {
    if (!dragStart || !dragCurrent) {
      setDragStart(null);
      setDragCurrent(null);
      return;
    }

    const x = Math.min(dragStart.x, dragCurrent.x);
    const y = Math.min(dragStart.y, dragCurrent.y);
    const width = Math.abs(dragCurrent.x - dragStart.x);
    const height = Math.abs(dragCurrent.y - dragStart.y);

    if (width >= 6 && height >= 6) {
      setBoxes((prev) => [
        ...prev,
        {
          id: `manual_${currentPage}_${Date.now()}`,
          pageNumber: currentPage,
          x,
          y,
          width,
          height,
          category: 'manual',
          enabled: true,
        },
      ]);
    }

    setDragStart(null);
    setDragCurrent(null);
  };

  const currentPageBoxes = useMemo(
    () => boxes.filter((b) => b.pageNumber === currentPage),
    [boxes, currentPage]
  );

  const activeBoxCount = useMemo(() => boxes.filter((b) => b.enabled).length, [boxes]);

  const toggleBoxEnabled = (id: string) => {
    setBoxes((prev) => prev.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b)));
  };

  const removeBox = (id: string) => {
    setBoxes((prev) => prev.filter((b) => b.id !== id));
  };

  const handleExportRedacted = async (includeAuditCert: boolean) => {
    if (!pdfDoc || !file) return;
    if (activeBoxCount === 0) {
      setError('Add at least one redaction box (manual drag or Auto-PII scan) before exporting.');
      return;
    }

    setError(null);
    setStatusMessage(null);
    setExporting(true);
    try {
      const pdfBytes = await buildPermanentlyRedactedPdf(pdfDoc, boxes, {
        dpiScale,
        fillColor,
        showLabel,
        labelText: 'REDACTED',
        onProgress: (cur, total) => setExportProgress(`Flattening & redacting page ${cur}/${total}…`),
      });

      const baseName = file.name.replace(/\.pdf$/i, '');
      downloadBlob(new Blob([pdfBytes.slice()], { type: 'application/pdf' }), `${baseName}_redacted.pdf`);

      if (includeAuditCert) {
        const certJson = buildRedactionAuditCertificate({
          fileName: file.name,
          totalPages: pageCount,
          boxes,
        });
        downloadBlob(
          new Blob([certJson], { type: 'application/json' }),
          `${baseName}_redaction_audit.json`
        );
      }

      setStatusMessage(
        `Exported permanently redacted PDF (${activeBoxCount} redactions flattened, text layer & metadata scrubbed).`
      );
    } catch (err) {
      console.error('[PdfRedactor] export error:', err);
      setError('An error occurred while generating the permanently redacted PDF.');
    } finally {
      setExporting(false);
      setExportProgress('');
    }
  };

  const handleReset = async () => {
    if (pdfDoc) await pdfDoc.destroy();
    setFile(null);
    setPdfDoc(null);
    setPageCount(0);
    setCurrentPage(1);
    setBoxes([]);
    setAllTextItems(null);
    setError(null);
    setStatusMessage(null);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>100% Free & Unlimited • True Local Redaction</span>
        </div>
        <span className="text-slate-600 dark:text-zinc-400">
          Auto-PII Scanner • Unlimited pages • Flattens pixels & strips hidden text + metadata
        </span>
      </div>

      {!file ? (
        <FileDropzone
          accept="application/pdf,.pdf"
          multiple={false}
          maxSizeBytes={52428800}
          onFilesSelected={handleFileSelected}
          label="Drop a confidential PDF to permanently redact"
          sublabel="Files never leave your device • True pixel-level redaction (strips underlying text & metadata)"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Interactive PDF Canvas */}
          <div className="lg:col-span-8 space-y-3">
            {/* Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-zinc-800"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                  Page {currentPage} of {pageCount}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= pageCount}
                  onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-zinc-800"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs text-slate-500 dark:text-zinc-400">
                Click & drag on the page to draw a redaction box
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>New PDF</span>
              </button>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3.5 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {statusMessage && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}

            {/* Page Canvas + Interactive Redaction Layer */}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-200/70 dark:bg-zinc-950 p-3 flex justify-center overflow-auto">
              {loading ? (
                <div className="py-16 text-sm text-slate-500">Loading PDF…</div>
              ) : (
                <div
                  ref={overlayRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className="relative select-none touch-none cursor-crosshair shadow-lg bg-white max-w-full"
                >
                  <canvas ref={canvasRef} className="block max-w-full h-auto" />

                  {/* Existing Redaction Boxes */}
                  {currentPageBoxes.map((box) => {
                    const leftPct = (box.x / pageViewport.width) * 100;
                    const topPct = (box.y / pageViewport.height) * 100;
                    const widthPct = (box.width / pageViewport.width) * 100;
                    const heightPct = (box.height / pageViewport.height) * 100;

                    return (
                      <div
                        key={box.id}
                        data-box-control="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleBoxEnabled(box.id);
                        }}
                        title={
                          box.enabled
                            ? 'Click to temporarily disable this redaction'
                            : 'Click to re-enable this redaction'
                        }
                        style={{
                          left: `${leftPct}%`,
                          top: `${topPct}%`,
                          width: `${widthPct}%`,
                          height: `${heightPct}%`,
                          backgroundColor: box.enabled ? fillColor : 'rgba(239, 68, 68, 0.15)',
                        }}
                        className={`absolute transition-opacity cursor-pointer flex items-center justify-center ${
                          box.enabled
                            ? 'opacity-90 border border-rose-500/70'
                            : 'border border-dashed border-rose-500 opacity-60'
                        }`}
                      >
                        {box.enabled && showLabel && (
                          <span className="text-[8px] font-bold tracking-wider text-white/90 truncate px-0.5 pointer-events-none">
                            REDACTED
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* Active Drag Preview */}
                  {dragStart && dragCurrent && (
                    <div
                      style={{
                        left: `${(Math.min(dragStart.x, dragCurrent.x) / pageViewport.width) * 100}%`,
                        top: `${(Math.min(dragStart.y, dragCurrent.y) / pageViewport.height) * 100}%`,
                        width: `${(Math.abs(dragCurrent.x - dragStart.x) / pageViewport.width) * 100}%`,
                        height: `${(Math.abs(dragCurrent.y - dragStart.y) / pageViewport.height) * 100}%`,
                      }}
                      className="absolute bg-rose-600/35 border-2 border-rose-500 pointer-events-none"
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Controls & Auto-PII Scanner */}
          <div className="lg:col-span-4 space-y-4">
            {/* Auto-PII Scanner */}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <ScanSearch className="w-4 h-4 text-emerald-500" />
                  <span>Auto-Detect Sensitive PII</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  FREE
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {AUTO_CATEGORIES.map((cat) => (
                  <label
                    key={cat}
                    className="flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(cat)}
                      onChange={() => toggleCategory(cat)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{PII_CATEGORY_LABELS[cat]}</span>
                  </label>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                  Custom Names / Keywords (comma-separated)
                </label>
                <input
                  type="text"
                  value={customKeywords}
                  onChange={(e) => setCustomKeywords(e.target.value)}
                  placeholder="e.g. John Doe, Acme LLC, 123 Main St"
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                />
              </div>

              <button
                type="button"
                disabled={scanning || loading}
                onClick={handleAutoScanPii}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                <ScanSearch className="w-3.5 h-3.5" />
                <span>{scanning ? 'Scanning all pages…' : `Scan All ${pageCount} Pages for PII`}</span>
              </button>
            </div>

            {/* Redaction Options & Export */}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <ShieldAlert className="w-4 h-4 text-rose-500" />
                <span>Permanent Export ({activeBoxCount} active)</span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-zinc-400">Mask Color</span>
                <div className="flex items-center gap-1.5">
                  {['#000000', '#18181b', '#ffffff'].map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setFillColor(hex)}
                      style={{ backgroundColor: hex }}
                      className={`w-5 h-5 rounded-full border ${
                        fillColor === hex
                          ? 'ring-2 ring-emerald-500 border-emerald-500'
                          : 'border-slate-300 dark:border-zinc-600'
                      }`}
                      aria-label={`Set redaction color ${hex}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showLabel}
                    onChange={(e) => setShowLabel(e.target.checked)}
                    className="rounded text-emerald-600"
                  />
                  <span>Stamp “REDACTED” text</span>
                </label>

                <select
                  value={dpiScale}
                  onChange={(e) => setDpiScale(Number(e.target.value))}
                  className="rounded border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 px-2 py-1 text-xs text-slate-800 dark:text-zinc-200"
                >
                  <option value={1.75}>150 DPI (Fast)</option>
                  <option value={2.25}>200 DPI (Crisp)</option>
                </select>
              </div>

              <button
                type="button"
                disabled={exporting || activeBoxCount === 0}
                onClick={() => handleExportRedacted(false)}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>
                  {exporting ? exportProgress || 'Exporting…' : 'Export Permanently Redacted PDF'}
                </span>
              </button>

              <button
                type="button"
                disabled={exporting || activeBoxCount === 0}
                onClick={() => handleExportRedacted(true)}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>Export PDF + Compliance Audit JSON</span>
              </button>

              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-zinc-400">
                Unlike fake PDF blackouts, this flattens every page to pixels and removes the underlying text layer & metadata so redacted data can never be copied or recovered.
              </p>
            </div>

            {/* Active Page Boxes List */}
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Page {currentPage} Redactions ({currentPageBoxes.length})
                </span>
                {currentPageBoxes.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setBoxes((prev) => prev.filter((b) => b.pageNumber !== currentPage))
                    }
                    className="text-[11px] text-rose-600 hover:underline"
                  >
                    Clear page
                  </button>
                )}
              </div>

              {currentPageBoxes.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  No boxes on this page yet. Drag on the document or click Scan for PII.
                </p>
              ) : (
                <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                  {currentPageBoxes.map((box) => (
                    <div
                      key={box.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold uppercase text-[10px] text-emerald-600 dark:text-emerald-400 mr-1.5">
                          {box.category}
                        </span>
                        <span className="text-slate-700 dark:text-zinc-300 truncate">
                          {box.matchedText || 'Manual selection'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleBoxEnabled(box.id)}
                          className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                          title={box.enabled ? 'Disable' : 'Enable'}
                        >
                          {box.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeBox(box.id)}
                          className="p-1 text-slate-500 hover:text-rose-600"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
