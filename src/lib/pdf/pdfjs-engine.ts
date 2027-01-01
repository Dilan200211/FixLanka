import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';

export interface PdfTextItem {
  text: string;
  x: number; // top-left X in PDF points (scale 1)
  y: number; // top-left Y in PDF points (scale 1)
  width: number;
  height: number;
  pageNumber: number;
  viewportWidth: number;
  viewportHeight: number;
}

let pdfjsLoaded: typeof import('pdfjs-dist/legacy/build/pdf.mjs') | null = null;

async function getPdfJs(): Promise<typeof import('pdfjs-dist/legacy/build/pdf.mjs')> {
  if (pdfjsLoaded) return pdfjsLoaded;
  // Use the legacy build so modern ES2026 APIs (e.g. Map.prototype.getOrInsertComputed)
  // are polyfilled across all desktop & mobile browsers.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const workerUrl = new URL(
    'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString();
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  pdfjsLoaded = pdfjs;
  return pdfjs;
}

export async function loadPdfFromFile(file: File): Promise<{
  pdf: PDFDocumentProxy;
  pageCount: number;
  bytes: Uint8Array;
}> {
  const pdfjs = await getPdfJs();
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(),
    useSystemFonts: true,
    isEvalSupported: false,
  });
  const pdf = await loadingTask.promise;
  return { pdf, pageCount: pdf.numPages, bytes };
}

export async function extractPageTextItems(
  pdf: PDFDocumentProxy,
  pageNumber: number
): Promise<{ items: PdfTextItem[]; viewportWidth: number; viewportHeight: number }> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale: 1 });
  const textContent = await page.getTextContent();

  const items: PdfTextItem[] = [];

  for (const raw of textContent.items) {
    if (!('str' in raw)) continue;
    const str = raw.str;
    if (!str || !str.trim()) continue;

    // Transform [a, b, c, d, e, f]: (e, f) is baseline origin in PDF bottom-left coords
    const tx = raw.transform;
    const fontHeight = Math.max(Math.hypot(tx[2], tx[3]), Math.hypot(tx[0], tx[1]), raw.height || 10);
    const pdfX = tx[4];
    const pdfY = tx[5];

    const topLeftX = pdfX;
    const topLeftY = viewport.height - pdfY - fontHeight * 0.85;
    const width = Math.max(raw.width || str.length * fontHeight * 0.5, 2);

    items.push({
      text: str,
      x: topLeftX,
      y: Math.max(0, topLeftY),
      width,
      height: fontHeight,
      pageNumber,
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
    });
  }

  return {
    items,
    viewportWidth: viewport.width,
    viewportHeight: viewport.height,
  };
}

export async function renderPdfPageToCanvas(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale = 1.5
): Promise<{ width: number; height: number; viewportWidth: number; viewportHeight: number; task: RenderTask }> {
  const page = await pdf.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale });

  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const task = page.render({
    canvasContext: ctx,
    viewport,
  });

  await task.promise;

  return {
    width: canvas.width,
    height: canvas.height,
    viewportWidth: baseViewport.width,
    viewportHeight: baseViewport.height,
    task,
  };
}
