import type { CaptionCue, CaptionStyle } from './types';
import { findActiveCue, renderCaptionOnCanvas } from './canvas-renderer';

export interface BurnInExportOptions {
  videoFile: File;
  cues: CaptionCue[];
  style: CaptionStyle;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export interface BurnInExportResult {
  blob: Blob;
  extension: 'mp4' | 'webm';
  mimeType: string;
}

function pickRecorderMimeType(): { mimeType: string; extension: 'mp4' | 'webm' } {
  const candidates: Array<{ mimeType: string; extension: 'mp4' | 'webm' }> = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', extension: 'mp4' },
    { mimeType: 'video/mp4', extension: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
  ];

  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

/**
 * Burns styled Sinhala/English captions directly into the video in-browser using
 * HTML5 Canvas + Web Audio API + MediaRecorder (native Sinhala text shaping, zero server upload).
 */
export async function exportBurnedInVideo({
  videoFile,
  cues,
  style,
  onProgress,
  signal,
}: BurnInExportOptions): Promise<BurnInExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Your browser does not support in-browser video recording (MediaRecorder).');
  }

  // Ensure Sinhala web fonts are loaded before drawing frames
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready.catch(() => {});
  }

  const videoUrl = URL.createObjectURL(videoFile);
  const video = document.createElement('video');
  video.src = videoUrl;
  video.crossOrigin = 'anonymous';
  video.playsInline = true;
  video.muted = false;
  video.preload = 'auto';

  let audioCtx: AudioContext | null = null;
  let rafId = 0;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('Failed to load video for export.'));
    });

    const width = video.videoWidth || 1080;
    const height = video.videoHeight || 1920;
    const duration = video.duration || 1;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create Canvas 2D context for export.');

    // Capture canvas video stream at 30fps
    const canvasStream = canvas.captureStream(30);
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    // Route original video audio into a MediaStreamAudioDestinationNode
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }
      const source = audioCtx.createMediaElementSource(video);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      // Do not connect to audioCtx.destination so export runs silently
      const audioTracks = dest.stream.getAudioTracks();
      combinedTracks.push(...audioTracks);
    } catch {
      // Video might be silent; proceed with video-only track
    }

    const combinedStream = new MediaStream(combinedTracks);
    const { mimeType, extension } = pickRecorderMimeType();
    const chunks: BlobPart[] = [];

    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: Math.min(8_000_000, Math.max(2_500_000, width * height * 3)),
    });

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    const recordingFinished = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      recorder.onerror = (ev) => reject(new Error(`Recorder error: ${(ev as ErrorEvent).message || 'unknown'}`));
    });

    const onAbort = () => {
      video.pause();
      if (recorder.state !== 'inactive') recorder.stop();
    };
    if (signal) {
      if (signal.aborted) throw new Error('Export cancelled.');
      signal.addEventListener('abort', onAbort, { once: true });
    }

    recorder.start(250);
    video.currentTime = 0;

    const drawFrame = () => {
      if (signal?.aborted) return;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(video, 0, 0, width, height);
      const activeCue = findActiveCue(cues, video.currentTime);
      renderCaptionOnCanvas(ctx, width, height, activeCue, video.currentTime, style);

      if (onProgress && duration > 0) {
        onProgress(Math.min(99, Math.round((video.currentTime / duration) * 100)));
      }

      if (!video.paused && !video.ended) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    await video.play();
    rafId = requestAnimationFrame(drawFrame);

    await new Promise<void>((resolve, reject) => {
      video.onended = () => resolve();
      video.onerror = () => reject(new Error('Playback error during video export.'));
      if (signal) {
        signal.addEventListener('abort', () => reject(new Error('Export cancelled.')), { once: true });
      }
    });

    // Draw final frame and stop recorder
    drawFrame();
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    const blob = await recordingFinished;
    onProgress?.(100);

    return { blob, extension, mimeType };
  } finally {
    if (rafId) cancelAnimationFrame(rafId);
    video.pause();
    video.src = '';
    URL.revokeObjectURL(videoUrl);
    if (audioCtx) {
      await audioCtx.close().catch(() => {});
    }
  }
}
