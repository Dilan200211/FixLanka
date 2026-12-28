export const prerender = false;

import type { APIRoute } from 'astro';
import { getServerEnv, verifyBearerUser } from '../../../lib/supabase/server-admin';
import { parseWavDurationSeconds } from '../../../lib/captions/audio-prep';
import {
  calculateCreditsForSeconds,
  MAX_AI_AUDIO_DURATION_SECONDS,
} from '../../../lib/captions/packs';
import { distributeWordsTiming, enforceMaxWordsPerCue } from '../../../lib/captions/formats';
import type { CaptionCue, CaptionPacing, ScriptMode } from '../../../lib/captions/types';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB (covers ~10 mins of 16kHz mono WAV)
const GEMINI_MODEL = 'gemini-2.5-flash';

function buildPrompt(scriptMode: ScriptMode, pacing: CaptionPacing, durationSeconds: number): string {
  const scriptInstruction: Record<ScriptMode, string> = {
    sinhala:
      'Transcribe all spoken Sinhala in clean, natural Sri Lankan Sinhala Unicode script (සිංහල). If an English proper noun or brand name is spoken, keep it natural.',
    mixed:
      'Transcribe natural Sri Lankan code-switching ("Singlish"): write Sinhala words in Sinhala Unicode script (සිංහල) and keep spoken English words/tech terms in English (e.g., "අද අපි video edit කරමු").',
    singlish:
      'Transcribe spoken Sinhala into clean, readable Romanized Singlish using Latin letters (e.g., "Ada api balamu kohomada meka karanne"), keeping English words in English.',
    english:
      'Transcribe English speech as-is, and translate any spoken Sinhala accurately into natural conversational English captions.',
  }[scriptMode];

  const pacingInstruction =
    pacing === 'short_form'
      ? 'Split into punchy short-form captions of 2 to 4 words per segment (STRICT MAXIMUM 4 words per segment — NEVER return a full long sentence in one segment).'
      : 'Split into compact readable subtitle phrases of 3 to 6 words per segment (maximum 6 words per segment).';

  return `You are an expert Sri Lankan speech-to-text captioner for Sinhala, English, and mixed Singlish audio.
Audio duration: ${durationSeconds.toFixed(2)} seconds.

Rules:
1. ${scriptInstruction}
2. ${pacingInstruction}
3. Provide accurate timestamps in seconds (numbers, e.g., 1.25) strictly between 0 and ${durationSeconds.toFixed(2)}.
4. Ensure segments are strictly chronological, non-overlapping, and every segment has end > start.
5. Omit purely silent gaps and do NOT invent speech that is not in the audio.
6. Return ONLY valid JSON matching the requested schema.`;
}

interface RawGeminiSegment {
  start?: number;
  end?: number;
  text?: string;
}

function normalizeGeminiSegments(
  rawSegments: RawGeminiSegment[],
  maxDuration: number,
  maxWords: number
): CaptionCue[] {
  const cues: CaptionCue[] = [];
  let prevEnd = 0;

  for (let i = 0; i < rawSegments.length; i++) {
    const seg = rawSegments[i];
    const text = typeof seg?.text === 'string' ? seg.text.trim() : '';
    if (!text) continue;

    let start = Number(seg.start);
    let end = Number(seg.end);
    if (!Number.isFinite(start) || start < 0) start = prevEnd;
    start = Math.max(prevEnd, Math.min(maxDuration, start));
    if (!Number.isFinite(end) || end <= start) {
      end = Math.min(maxDuration, start + 1.5);
    } else {
      end = Math.min(maxDuration, Math.max(start + 0.15, end));
    }

    prevEnd = end;
    const roundedStart = Number(start.toFixed(2));
    const roundedEnd = Number(end.toFixed(2));

    cues.push({
      id: `cue_${cues.length + 1}_${Math.round(roundedStart * 1000)}`,
      start: roundedStart,
      end: roundedEnd,
      text,
      words: distributeWordsTiming(text, roundedStart, roundedEnd),
    });
  }

  return enforceMaxWordsPerCue(cues, maxWords);
}

export const POST: APIRoute = async ({ request }) => {
  const auth = await verifyBearerUser(request);
  if ('error' in auth) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: auth.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const { user, adminClient } = auth;

  if (!user.email_confirmed_at) {
    return new Response(
      JSON.stringify({
        error: 'Please verify your email address in your Account Portal before using free AI caption credits.',
        code: 'email_unverified',
      }),
      {
        status: 403,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }

  const geminiKey = getServerEnv('GEMINI_API_KEY');
  if (!geminiKey) {
    return new Response(
      JSON.stringify({
        error: 'AI transcription is not configured yet (missing GEMINI_API_KEY on server).',
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid multipart upload.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const audioFile = formData.get('audio');
  if (!(audioFile instanceof Blob) || audioFile.size === 0) {
    return new Response(JSON.stringify({ error: 'Missing audio file.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (audioFile.size > MAX_UPLOAD_BYTES) {
    return new Response(
      JSON.stringify({ error: 'Extracted audio exceeds the 20 MB limit (max 10 minutes per clip).' }),
      {
        status: 413,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const rawScriptMode = String(formData.get('scriptMode') || 'sinhala');
  const scriptMode: ScriptMode = (['sinhala', 'mixed', 'singlish', 'english'] as const).includes(
    rawScriptMode as ScriptMode
  )
    ? (rawScriptMode as ScriptMode)
    : 'sinhala';

  const rawPacing = String(formData.get('pacing') || 'short_form');
  const pacing: CaptionPacing = rawPacing === 'standard' ? 'standard' : 'short_form';

  const audioBytes = new Uint8Array(await audioFile.arrayBuffer());
  const durationSeconds = parseWavDurationSeconds(audioBytes);
  if (!durationSeconds || durationSeconds <= 0) {
    return new Response(
      JSON.stringify({ error: 'Invalid WAV audio payload. Please re-select your video/audio file.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  if (durationSeconds > MAX_AI_AUDIO_DURATION_SECONDS) {
    return new Response(
      JSON.stringify({
        error: `Clip duration (${Math.ceil(durationSeconds / 60)} min) exceeds the 10-minute per-clip limit.`,
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const creditsNeeded = calculateCreditsForSeconds(durationSeconds);
  const jobId = `cap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // 1. Atomically reserve credits BEFORE calling Gemini
  const { data: reserveRes, error: reserveErr } = await adminClient.rpc(
    'reserve_transcription_credits',
    {
      p_user_id: user.id,
      p_credits: creditsNeeded,
      p_job_id: jobId,
      p_metadata: {
        duration_seconds: Number(durationSeconds.toFixed(2)),
        script_mode: scriptMode,
        pacing,
        model: GEMINI_MODEL,
      },
    }
  );

  if (reserveErr || !reserveRes) {
    console.error('[captions/transcribe] reserve_transcription_credits error:', reserveErr);
    return new Response(
      JSON.stringify({
        error: `Credit verification failed: ${reserveErr?.message || 'Please try again.'}`,
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  if (!reserveRes.ok) {
    if (reserveRes.error === 'account_suspended') {
      return new Response(
        JSON.stringify({ error: 'Your account is suspended and cannot use AI credits.' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(
      JSON.stringify({
        error: `Not enough credits. This clip needs ${creditsNeeded} credit${creditsNeeded > 1 ? 's' : ''}, and you have ${reserveRes.total_credits ?? 0}.`,
        code: 'insufficient_credits',
        required: creditsNeeded,
        wallet: {
          freeCredits: Number(reserveRes.free_credits ?? 0),
          paidCredits: Number(reserveRes.paid_credits ?? 0),
          totalCredits: Number(reserveRes.total_credits ?? 0),
        },
      }),
      { status: 402, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const debitedFree = Number(reserveRes.debited_free ?? 0);
  const debitedPaid = Number(reserveRes.debited_paid ?? 0);

  const refundOnFailure = async (reason: string) => {
    await adminClient.rpc('refund_transcription_credits', {
      p_user_id: user.id,
      p_free_credits: debitedFree,
      p_paid_credits: debitedPaid,
      p_job_id: jobId,
      p_reason: reason,
    });
  };

  // 2. Call Free Gemini API (gemini-2.5-flash) with inline WAV audio
  try {
    const base64Audio = Buffer.from(audioBytes).toString('base64');
    const prompt = buildPrompt(scriptMode, pacing, durationSeconds);

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(geminiKey)}`;

    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: 'audio/wav',
                  data: base64Audio,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              segments: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    start: { type: 'NUMBER' },
                    end: { type: 'NUMBER' },
                    text: { type: 'STRING' },
                  },
                  required: ['start', 'end', 'text'],
                },
              },
            },
            required: ['segments'],
          },
        },
      }),
    });

    if (!geminiResponse.ok) {
      const errStatus = geminiResponse.status;
      await refundOnFailure(`Gemini API HTTP ${errStatus}`);

      if (errStatus === 429) {
        return new Response(
          JSON.stringify({
            error:
              'Free Gemini AI rate limit reached right now. Your credit was automatically refunded — please wait 30 seconds and try again.',
            code: 'rate_limited',
          }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          error: `AI transcription failed (status ${errStatus}). Your credit was automatically refunded.`,
        }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const payload = (await geminiResponse.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text || '';
    let parsed: { segments?: RawGeminiSegment[] };
    try {
      parsed = JSON.parse(rawText);
    } catch {
      await refundOnFailure('Invalid JSON from Gemini');
      return new Response(
        JSON.stringify({
          error: 'AI returned an unreadable response. Your credit was automatically refunded — please retry.',
        }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const maxWordsPerCue = pacing === 'short_form' ? 4 : 6;
    const cues = normalizeGeminiSegments(parsed.segments ?? [], durationSeconds, maxWordsPerCue);

    return new Response(
      JSON.stringify({
        cues,
        durationSeconds: Number(durationSeconds.toFixed(2)),
        creditsCharged: creditsNeeded,
        wallet: {
          freeCredits: Number(reserveRes.free_credits ?? 0),
          paidCredits: Number(reserveRes.paid_credits ?? 0),
          totalCredits: Number(reserveRes.total_credits ?? 0),
        },
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  } catch (err) {
    await refundOnFailure(err instanceof Error ? err.message : 'Unexpected transcription error');
    return new Response(
      JSON.stringify({
        error: 'Network error while contacting Gemini AI. Your credit was automatically refunded.',
      }),
      { status: 502, headers: { 'Content-Type': 'application/json' } }
    );
  }
};
