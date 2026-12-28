import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Captions,
  Download,
  Loader2,
  Palette,
  RefreshCw,
  Sparkles,
  Undo2,
  Wand2,
} from 'lucide-react';
import FileDropzone from '../../components/file-upload/FileDropzone';
import { formatBytes } from '../../lib/formatting/bytes';
import { getSupabaseClient, type CreditOrderRow } from '../../lib/supabase/client';
import type {
  CaptionCue,
  CaptionPacing,
  CaptionStyle,
  CreditBalanceSummary,
  ScriptMode,
} from '../../lib/captions/types';
import { DEFAULT_CAPTION_STYLE } from '../../lib/captions/presets';
import { extractCompactSpeechWav } from '../../lib/captions/audio-prep';
import {
  calculateCreditsForSeconds,
  MAX_AI_AUDIO_DURATION_SECONDS,
} from '../../lib/captions/packs';
import { formatShortTime } from '../../lib/captions/formats';
import CreditBar from './sinhala-captions/CreditBar';
import BuyCreditsModal from './sinhala-captions/BuyCreditsModal';
import VideoPreview from './sinhala-captions/VideoPreview';
import CaptionEditorPanel from './sinhala-captions/CaptionEditorPanel';
import StyleControlsPanel from './sinhala-captions/StyleControlsPanel';
import ExportPanel from './sinhala-captions/ExportPanel';

type StudioTab = 'captions' | 'style' | 'export';

export default function SinhalaCaptions() {
  const supabase = useMemo(() => getSupabaseClient(), []);

  // Auth & Credits state
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [emailVerified, setEmailVerified] = useState(true);
  const [wallet, setWallet] = useState<CreditBalanceSummary | null>(null);
  const [orders, setOrders] = useState<CreditOrderRow[]>([]);
  const [refreshingWallet, setRefreshingWallet] = useState(false);
  const [buyModalOpen, setBuyModalOpen] = useState(false);

  // Media state
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [isAudioOnly, setIsAudioOnly] = useState(false);
  const [duration, setDuration] = useState(0);
  const [videoDims, setVideoDims] = useState({ width: 1080, height: 1920 });
  const [currentTime, setCurrentTime] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{ time: number; seq: number } | null>(null);

  // Transcription controls
  const [scriptMode, setScriptMode] = useState<ScriptMode>('mixed');
  const [pacing, setPacing] = useState<CaptionPacing>('short_form');
  const [transcribing, setTranscribing] = useState(false);
  const [transcribeStage, setTranscribeStage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Captions & Styling
  const [cues, setCues] = useState<CaptionCue[]>([]);
  const [undoStack, setUndoStack] = useState<CaptionCue[][]>([]);
  const [style, setStyle] = useState<CaptionStyle>(DEFAULT_CAPTION_STYLE);
  const [activeTab, setActiveTab] = useState<StudioTab>('captions');

  const fetchBalance = useCallback(async (token: string) => {
    setRefreshingWallet(true);
    try {
      const res = await fetch('/api/captions/balance', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.wallet) setWallet(data.wallet);
      if (typeof data.emailVerified === 'boolean') setEmailVerified(data.emailVerified);
      if (Array.isArray(data.orders)) setOrders(data.orders);
    } catch {
      // ignore
    } finally {
      setRefreshingWallet(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoadingAuth(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const session = data.session;
      if (session?.user && session.access_token) {
        setAccessToken(session.access_token);
        setUserEmail(session.user.email || null);
        setEmailVerified(Boolean(session.user.email_confirmed_at));
        fetchBalance(session.access_token);
      }
      setLoadingAuth(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session?.user && session.access_token) {
        setAccessToken(session.access_token);
        setUserEmail(session.user.email || null);
        setEmailVerified(Boolean(session.user.email_confirmed_at));
        fetchBalance(session.access_token);
      } else {
        setAccessToken(null);
        setUserEmail(null);
        setWallet(null);
        setOrders([]);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [supabase, fetchBalance]);

  // Clean up object URL
  useEffect(() => {
    return () => {
      if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    };
  }, [mediaUrl]);

  const handleFilesSelected = (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    const url = URL.createObjectURL(file);
    setMediaFile(file);
    setMediaUrl(url);
    setIsAudioOnly(file.type.startsWith('audio/'));
    setDuration(0);
    setCurrentTime(0);
    setCues([]);
    setUndoStack([]);
    setError(null);
    setStatusNotice(null);
  };

  const handleReset = () => {
    if (mediaUrl) URL.revokeObjectURL(mediaUrl);
    setMediaFile(null);
    setMediaUrl(null);
    setDuration(0);
    setCurrentTime(0);
    setCues([]);
    setUndoStack([]);
    setError(null);
    setStatusNotice(null);
  };

  const handleUpdateCues = (next: CaptionCue[]) => {
    setUndoStack((prev) => [...prev.slice(-19), cues]);
    setCues(next);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((stack) => stack.slice(0, -1));
    setCues(prev);
  };

  const handleSeek = useCallback((time: number) => {
    setSeekRequest((prev) => ({ time, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const estimatedCredits = duration > 0 ? calculateCreditsForSeconds(duration) : 1;

  const handleGenerateAiCaptions = async () => {
    if (!mediaFile) return;
    setError(null);
    setStatusNotice(null);

    if (!accessToken || !userEmail) {
      setError('Please sign in at /account/ to claim your 5 free AI caption credits.');
      return;
    }

    if (!emailVerified) {
      setError('Please verify your email address in /account/ first to unlock AI credits.');
      return;
    }

    if (duration > MAX_AI_AUDIO_DURATION_SECONDS) {
      setError('This clip is longer than 10 minutes. Please trim it to 10 minutes or less for AI transcription.');
      return;
    }

    if (wallet && wallet.totalCredits < estimatedCredits) {
      setBuyModalOpen(true);
      return;
    }

    setTranscribing(true);
    setTranscribeStage('Extracting 16 kHz speech audio in browser...');

    try {
      const prepared = await extractCompactSpeechWav(mediaFile);
      if (prepared.durationSeconds > MAX_AI_AUDIO_DURATION_SECONDS) {
        throw new Error('Audio exceeds the 10-minute per-clip limit.');
      }

      const needed = calculateCreditsForSeconds(prepared.durationSeconds);
      setTranscribeStage(
        `Transcribing with Gemini AI (${formatShortTime(prepared.durationSeconds)} · ${needed} credit${needed > 1 ? 's' : ''})...`
      );

      const form = new FormData();
      form.append('audio', prepared.wavBlob, 'speech.wav');
      form.append('scriptMode', scriptMode);
      form.append('pacing', pacing);

      const res = await fetch('/api/captions/transcribe', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: form,
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 402) {
        if (data.wallet) {
          setWallet((prev) => ({
            ...(prev ?? { freeCredits: 0, paidCredits: 0, totalCredits: 0, totalUsed: 0 }),
            ...data.wallet,
          }));
        }
        setError(data.error || 'Not enough credits.');
        setBuyModalOpen(true);
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || 'AI transcription failed.');
      }

      const generated: CaptionCue[] = Array.isArray(data.cues) ? data.cues : [];
      handleUpdateCues(generated);
      if (data.wallet) {
        setWallet((prev) => ({
          ...(prev ?? { freeCredits: 0, paidCredits: 0, totalCredits: 0, totalUsed: 0 }),
          ...data.wallet,
        }));
      }

      setStatusNotice(
        generated.length > 0
          ? `Generated ${generated.length} caption cues (${data.creditsCharged} credit${data.creditsCharged > 1 ? 's' : ''} used).`
          : 'No clear speech was detected in this clip. You can add cues manually below.'
      );
      setActiveTab('captions');
      if (generated.length > 0) {
        handleSeek(generated[0].start);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not transcribe audio.');
    } finally {
      setTranscribing(false);
      setTranscribeStage('');
    }
  };

  return (
    <div className="space-y-5">
      {/* Credit Status Bar */}
      <CreditBar
        loadingAuth={loadingAuth}
        userEmail={userEmail}
        emailVerified={emailVerified}
        wallet={wallet}
        refreshing={refreshingWallet}
        onRefresh={() => accessToken && fetchBalance(accessToken)}
        onOpenBuyModal={() => setBuyModalOpen(true)}
      />

      {/* Upload or Studio Workspace */}
      {!mediaFile || !mediaUrl ? (
        <FileDropzone
          accept="video/mp4,video/webm,video/quicktime,video/x-matroska,audio/*"
          maxSize={157286400} // 150 MB
          onFilesSelected={handleFilesSelected}
          helpText="Drop a TikTok, Reel, Short, YouTube video, or audio clip (MP4, WebM, MOV, MP3, WAV — up to 150 MB)"
        />
      ) : (
        <div className="space-y-5">
          {/* File Header + AI Generate Bar */}
          <div className="p-4 rounded-2xl bg-dark-surface border border-dark-border space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-brand-500/15 border border-brand-500/30 flex items-center justify-center shrink-0">
                  <Captions className="w-5 h-5 text-brand-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-dark-text truncate max-w-xs sm:max-w-md">
                    {mediaFile.name}
                  </p>
                  <p className="text-xs text-dark-secondary">
                    {formatBytes(mediaFile.size)}
                    {duration > 0 ? ` · ${formatShortTime(duration)}` : ''}
                    {!isAudioOnly ? ` · ${videoDims.width}×${videoDims.height}` : ' · Audio'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {undoStack.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-dark-raised hover:bg-dark-border text-dark-secondary"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    Undo
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-dark-raised hover:bg-dark-border text-dark-secondary transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Change File
                </button>
              </div>
            </div>

            {/* AI Transcription Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-dark-border">
              <div>
                <label className="block text-[11px] text-dark-secondary mb-1">Language &amp; Script</label>
                <select
                  value={scriptMode}
                  onChange={(e) => setScriptMode(e.target.value as ScriptMode)}
                  disabled={transcribing}
                  className="w-full px-3 py-2 rounded-xl bg-dark-raised border border-dark-border text-xs text-dark-text focus:outline-none focus:border-brand-500"
                >
                  <option value="mixed">Mixed Sinhala + English (Natural)</option>
                  <option value="sinhala">Sinhala Unicode (සිංහල)</option>
                  <option value="singlish">Singlish (Romanized)</option>
                  <option value="english">English (Transcribe / Translate)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-dark-secondary mb-1">Caption Pacing</label>
                <select
                  value={pacing}
                  onChange={(e) => setPacing(e.target.value as CaptionPacing)}
                  disabled={transcribing}
                  className="w-full px-3 py-2 rounded-xl bg-dark-raised border border-dark-border text-xs text-dark-text focus:outline-none focus:border-brand-500"
                >
                  <option value="short_form">Short-form (Max 4 words · Reels / TikTok)</option>
                  <option value="standard">Standard (Max 6 words · YouTube)</option>
                </select>
              </div>

              <div className="flex flex-col justify-end">
                <button
                  type="button"
                  disabled={transcribing}
                  onClick={handleGenerateAiCaptions}
                  className="w-full py-2 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {transcribing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4" />
                      Generate AI Captions ({estimatedCredits} cr)
                    </>
                  )}
                </button>
              </div>
            </div>

            {transcribing && transcribeStage && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-brand-500/10 border border-brand-500/30 text-xs text-brand-300">
                <Sparkles className="w-4 h-4 animate-pulse shrink-0" />
                <span>{transcribeStage}</span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs">
                {error}
              </div>
            )}

            {statusNotice && !error && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs">
                {statusNotice}
              </div>
            )}
          </div>

          {/* Main Split Studio */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Live Video Preview */}
            <div className="lg:col-span-5">
              <VideoPreview
                mediaUrl={mediaUrl}
                isAudioOnly={isAudioOnly}
                cues={cues}
                style={style}
                currentTime={currentTime}
                duration={duration}
                seekRequest={seekRequest}
                onTimeUpdate={setCurrentTime}
                onDurationLoaded={(dur, w, h) => {
                  setDuration(dur);
                  setVideoDims({ width: w, height: h });
                }}
              />
            </div>

            {/* Right: Tabbed Editor / Style / Export */}
            <div className="lg:col-span-7 rounded-2xl bg-dark-surface border border-dark-border overflow-hidden">
              <div className="grid grid-cols-3 border-b border-dark-border bg-dark-raised/40 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveTab('captions')}
                  className={`flex items-center justify-center gap-1.5 py-3 border-b-2 transition-colors ${
                    activeTab === 'captions'
                      ? 'border-brand-500 text-dark-text bg-dark-surface'
                      : 'border-transparent text-dark-secondary hover:text-dark-text'
                  }`}
                >
                  <Captions className="w-3.5 h-3.5" />
                  Captions ({cues.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('style')}
                  className={`flex items-center justify-center gap-1.5 py-3 border-b-2 transition-colors ${
                    activeTab === 'style'
                      ? 'border-brand-500 text-dark-text bg-dark-surface'
                      : 'border-transparent text-dark-secondary hover:text-dark-text'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5" />
                  Style &amp; Fonts
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('export')}
                  className={`flex items-center justify-center gap-1.5 py-3 border-b-2 transition-colors ${
                    activeTab === 'export'
                      ? 'border-brand-500 text-dark-text bg-dark-surface'
                      : 'border-transparent text-dark-secondary hover:text-dark-text'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  Export
                </button>
              </div>

              <div className="p-4">
                {activeTab === 'captions' && (
                  <CaptionEditorPanel
                    cues={cues}
                    currentTime={currentTime}
                    duration={duration}
                    onChangeCues={handleUpdateCues}
                    onSeek={handleSeek}
                  />
                )}
                {activeTab === 'style' && <StyleControlsPanel style={style} onChange={setStyle} />}
                {activeTab === 'export' && (
                  <ExportPanel
                    mediaFile={mediaFile}
                    isAudioOnly={isAudioOnly}
                    videoDims={videoDims}
                    cues={cues}
                    style={style}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Buy Credits Modal */}
      <BuyCreditsModal
        open={buyModalOpen}
        accessToken={accessToken}
        orders={orders}
        onClose={() => setBuyModalOpen(false)}
        onOrderCreated={() => accessToken && fetchBalance(accessToken)}
      />
    </div>
  );
}
