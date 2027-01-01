import { PDFDocument } from 'pdf-lib';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { PdfTextItem } from './pdfjs-engine';

export type PiiCategory = 'email' | 'phone' | 'ssn' | 'card' | 'iban' | 'ip' | 'custom';

export interface RedactionBox {
  id: string;
  pageNumber: number;
  // Coordinates in PDF point space (scale = 1, top-left origin)
  x: number;
  y: number;
  width: number;
  height: number;
  category: PiiCategory | 'manual';
  matchedText?: string;
  enabled: boolean;
}

export const PII_CATEGORY_LABELS: Record<PiiCategory, string> = {
  email: 'Email Addresses',
  phone: 'Phone Numbers',
  ssn: 'SSN / National IDs',
  card: 'Credit / Debit Cards',
  iban: 'IBAN / Bank Accounts',
  ip: 'IP Addresses',
  custom: 'Custom Keywords',
};

function passesLuhn(digits: string): boolean {
  const clean = digits.replace(/\D/g, '');
  if (clean.length < 13 || clean.length > 19) return false;
  let sum = 0;
  let alternate = false;
  for (let i = clean.length - 1; i >= 0; i--) {
    let n = parseInt(clean[i], 10);
    if (alternate) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alternate = !alternate;
  }
  return sum % 10 === 0;
}

const PII_PATTERNS: Record<Exclude<PiiCategory, 'custom'>, RegExp> = {
  email: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  phone: /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g,
  ssn: /\b\d{3}-\d{2}-\d{4}\b/g,
  card: /\b(?:\d[ -]*?){13,19}\b/g,
  iban: /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g,
  ip: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g,
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Scans extracted PDF text items and returns precise bounding boxes for all matching PII.
 * Handles matches within individual items and across adjacent items on the same line.
 */
export function detectPiiRedactionBoxes(
  items: PdfTextItem[],
  enabledCategories: PiiCategory[],
  customTerms: string[] = []
): RedactionBox[] {
  const boxes: RedactionBox[] = [];
  const enabledSet = new Set(enabledCategories);
  const pad = 2;

  // Group items by page & line Y so split tokens can also be matched
  const byPage = new Map<number, PdfTextItem[]>();
  for (const item of items) {
    const arr = byPage.get(item.pageNumber) || [];
    arr.push(item);
    byPage.set(item.pageNumber, arr);
  }

  for (const [pageNumber, pageItems] of byPage.entries()) {
    const sorted = [...pageItems].sort((a, b) =>
      Math.abs(a.y - b.y) > 3.5 ? a.y - b.y : a.x - b.x
    );

    const lines: PdfTextItem[][] = [];
    for (const item of sorted) {
      const lastLine = lines[lines.length - 1];
      if (lastLine && Math.abs(lastLine[0].y - item.y) <= 3.5) {
        lastLine.push(item);
      } else {
        lines.push([item]);
      }
    }

    for (const line of lines) {
      line.sort((a, b) => a.x - b.x);
      // Build full line string + char offset -> item mapping
      let lineText = '';
      const spans: Array<{ start: number; end: number; item: PdfTextItem }> = [];
      for (let i = 0; i < line.length; i++) {
        if (i > 0) lineText += ' ';
        const start = lineText.length;
        lineText += line[i].text;
        const end = lineText.length;
        spans.push({ start, end, item: line[i] });
      }

      const runRegex = (category: PiiCategory, regex: RegExp) => {
        regex.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(lineText)) !== null) {
          const matchedText = match[0];
          if (!matchedText.trim()) continue;
          if (category === 'card' && !passesLuhn(matchedText)) continue;

          const matchStart = match.index;
          const matchEnd = matchStart + matchedText.length;

          // Compute tight bounding box across overlapping spans
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;

          for (const span of spans) {
            if (span.end <= matchStart || span.start >= matchEnd) continue;
            const spanLen = Math.max(1, span.end - span.start);
            const overlapStart = Math.max(span.start, matchStart) - span.start;
            const overlapEnd = Math.min(span.end, matchEnd) - span.start;
            const ratioStart = overlapStart / spanLen;
            const ratioEnd = overlapEnd / spanLen;

            const sx = span.item.x + span.item.width * ratioStart;
            const ex = span.item.x + span.item.width * ratioEnd;

            minX = Math.min(minX, sx);
            maxX = Math.max(maxX, ex);
            minY = Math.min(minY, span.item.y);
            maxY = Math.max(maxY, span.item.y + span.item.height);
          }

          if (Number.isFinite(minX) && maxX > minX) {
            boxes.push({
              id: `pii_${pageNumber}_${category}_${boxes.length + 1}`,
              pageNumber,
              x: Math.max(0, minX - pad),
              y: Math.max(0, minY - pad),
              width: maxX - minX + pad * 2,
              height: Math.max(10, maxY - minY + pad * 2),
              category,
              matchedText,
              enabled: true,
            });
          }
        }
      };

      (Object.keys(PII_PATTERNS) as Array<Exclude<PiiCategory, 'custom'>>).forEach((cat) => {
        if (enabledSet.has(cat)) {
          runRegex(cat, new RegExp(PII_PATTERNS[cat].source, PII_PATTERNS[cat].flags));
        }
      });

      if (enabledSet.has('custom') && customTerms.length > 0) {
        const cleanedTerms = customTerms.map((t) => t.trim()).filter((t) => t.length >= 2);
        if (cleanedTerms.length > 0) {
          const customRegex = new RegExp(cleanedTerms.map(escapeRegExp).join('|'), 'gi');
          runRegex('custom', customRegex);
        }
      }
    }
  }

  return boxes;
}

export interface RedactionExportOptions {
  dpiScale?: number; // 2 = ~144 DPI, 2.5 = ~180 DPI
  fillColor?: string;
  showLabel?: boolean;
  labelText?: string;
  maxPagesToExport?: number;
  onProgress?: (currentPage: number, totalPages: number) => void;
}

/**
 * Performs TRUE permanent PDF redaction by rendering every page to a flattened bitmap,
 * burning opaque redaction rectangles directly into the pixels, rebuilding a clean PDF
 * with zero underlying text objects, and stripping all document metadata.
 */
export async function buildPermanentlyRedactedPdf(
  pdf: PDFDocumentProxy,
  boxes: RedactionBox[],
  options: RedactionExportOptions = {}
): Promise<Uint8Array> {
  const {
    dpiScale = 2,
    fillColor = '#000000',
    showLabel = false,
    labelText = 'REDACTED',
    maxPagesToExport = pdf.numPages,
    onProgress,
  } = options;

  const totalPages = Math.min(pdf.numPages, maxPagesToExport);
  const outDoc = await PDFDocument.create();

  // Scrub all metadata from output PDF
  outDoc.setTitle('');
  outDoc.setAuthor('');
  outDoc.setSubject('');
  outDoc.setKeywords([]);
  outDoc.setProducer('FixLanka Local PDF Redactor');
  outDoc.setCreator('');

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create canvas context for redaction.');

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.(pageNum, totalPages);

    const page = await pdf.getPage(pageNum);
    const baseViewport = page.getViewport({ scale: 1 });
    const renderViewport = page.getViewport({ scale: dpiScale });

    canvas.width = Math.ceil(renderViewport.width);
    canvas.height = Math.ceil(renderViewport.height);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;

    const pageBoxes = boxes.filter((b) => b.pageNumber === pageNum && b.enabled);
    for (const box of pageBoxes) {
      const rx = box.x * dpiScale;
      const ry = box.y * dpiScale;
      const rw = box.width * dpiScale;
      const rh = box.height * dpiScale;

      ctx.fillStyle = fillColor;
      ctx.fillRect(rx, ry, rw, rh);

      if (showLabel && rw > 42 && rh > 12) {
        ctx.fillStyle = '#ffffff';
        const fontSize = Math.max(8, Math.min(12 * dpiScale, rh * 0.55));
        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, rx + rw / 2, ry + rh / 2, rw - 6);
      }
    }

    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const jpegBytes = Uint8Array.from(atob(jpegDataUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const embeddedImg = await outDoc.embedJpg(jpegBytes);

    const outPage = outDoc.addPage([baseViewport.width, baseViewport.height]);
    outPage.drawImage(embeddedImg, {
      x: 0,
      y: 0,
      width: baseViewport.width,
      height: baseViewport.height,
    });
  }

  return outDoc.save();
}

export function buildRedactionAuditCertificate(params: {
  fileName: string;
  totalPages: number;
  boxes: RedactionBox[];
}): string {
  const active = params.boxes.filter((b) => b.enabled);
  const byCategory: Record<string, number> = {};
  for (const box of active) {
    byCategory[box.category] = (byCategory[box.category] || 0) + 1;
  }

  return JSON.stringify(
    {
      tool: 'FixLanka True PDF Redactor',
      method: 'Permanent pixel rasterization + full text layer & metadata removal (100% local browser processing)',
      timestamp: new Date().toISOString(),
      sourceFileName: params.fileName,
      pagesProcessed: params.totalPages,
      totalRedactionsApplied: active.length,
      redactionsByCategory: byCategory,
      note: 'Original redacted values are intentionally excluded from this certificate for privacy compliance.',
    },
    null,
    2
  );
}
