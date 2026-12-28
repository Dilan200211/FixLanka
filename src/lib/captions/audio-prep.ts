import { audioBufferToWav } from '../media/wav-encoder';

export interface PreparedAudioResult {
  wavBlob: Blob;
  durationSeconds: number;
  sizeBytes: number;
}

/**
 * Extracts audio from a video or audio File in-browser and downsamples it
 * to 16 kHz Mono 16-bit PCM WAV (~1.9 MB/min) for fast AI speech transcription.
 */
export async function extractCompactSpeechWav(file: File): Promise<PreparedAudioResult> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new AudioCtx();

  try {
    if (decodeCtx.state === 'suspended') {
      await decodeCtx.resume().catch(() => {});
    }

    const decoded = await decodeCtx.decodeAudioData(arrayBuffer);
    if (!decoded || decoded.length === 0) {
      throw new Error('No audio track found in this file.');
    }

    const targetSampleRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetSampleRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetSampleRate);

    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);

    const rendered = await offlineCtx.startRendering();
    const wavBlob = audioBufferToWav(rendered);

    return {
      wavBlob,
      durationSeconds: rendered.duration,
      sizeBytes: wavBlob.size,
    };
  } finally {
    await decodeCtx.close().catch(() => {});
  }
}

/**
 * Parses a standard RIFF/WAVE header on either client or server to compute
 * exact audio duration in seconds without trusting client-reported metadata.
 */
export function parseWavDurationSeconds(buffer: Uint8Array): number | null {
  if (buffer.byteLength < 44) return null;
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  const readFourCC = (offset: number) =>
    String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );

  if (readFourCC(0) !== 'RIFF' || readFourCC(8) !== 'WAVE') {
    return null;
  }

  let offset = 12;
  let byteRate = 0;
  let dataSize = 0;

  while (offset + 8 <= buffer.byteLength) {
    const chunkId = readFourCC(offset);
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;

    if (chunkId === 'fmt ' && dataStart + 16 <= buffer.byteLength) {
      byteRate = view.getUint32(dataStart + 8, true);
    } else if (chunkId === 'data') {
      dataSize = Math.min(chunkSize, buffer.byteLength - dataStart);
      break;
    }

    // Chunks are word-aligned (even byte boundary)
    offset = dataStart + chunkSize + (chunkSize % 2);
  }

  if (byteRate <= 0 || dataSize <= 0) return null;
  return dataSize / byteRate;
}
