import React, { useEffect, useState } from 'react';
import { Copy, Check, Hash, CheckCircle2, XCircle } from 'lucide-react';
import FileDropzone from '../../components/file-upload/FileDropzone';
import { formatBytes } from '../../lib/formatting/bytes';

type Algorithm = 'SHA-256' | 'SHA-512' | 'SHA-384' | 'SHA-1';
const ALGORITHMS: Algorithm[] = ['SHA-256', 'SHA-512', 'SHA-384', 'SHA-1'];

function bufferToHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function computeAllHashes(data: ArrayBuffer): Promise<Record<Algorithm, string>> {
  const entries = await Promise.all(
    ALGORITHMS.map(async (alg) => {
      const digest = await crypto.subtle.digest(alg, data);
      return [alg, bufferToHex(digest)] as const;
    })
  );
  return Object.fromEntries(entries) as Record<Algorithm, string>;
}

export default function HashGenerator() {
  const [mode, setMode] = useState<'text' | 'file'>('text');
  const [text, setText] = useState('');
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null);
  const [hashes, setHashes] = useState<Record<Algorithm, string> | null>(null);
  const [uppercase, setUppercase] = useState(false);
  const [verifyInput, setVerifyInput] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== 'text') return;
    if (!text) {
      setHashes(null);
      return;
    }
    let cancelled = false;
    const encoded = new TextEncoder().encode(text);
    computeAllHashes(encoded.buffer as ArrayBuffer).then((res) => {
      if (!cancelled) setHashes(res);
    });
    return () => {
      cancelled = true;
    };
  }, [mode, text]);

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setBusy(true);
    setFileInfo({ name: file.name, size: file.size });
    try {
      const buf = await file.arrayBuffer();
      const res = await computeAllHashes(buf);
      setHashes(res);
    } finally {
      setBusy(false);
    }
  };

  const formatHash = (val: string) => (uppercase ? val.toUpperCase() : val);

  const copyHash = async (alg: Algorithm, val: string) => {
    await navigator.clipboard.writeText(formatHash(val));
    setCopied(alg);
    setTimeout(() => setCopied(null), 1500);
  };

  const normalizedVerify = verifyInput.trim().toLowerCase();
  const matchedAlg =
    normalizedVerify && hashes
      ? ALGORITHMS.find((alg) => hashes[alg].toLowerCase() === normalizedVerify) ?? null
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl p-1 bg-dark-surface border border-dark-border">
          <button
            type="button"
            onClick={() => {
              setMode('text');
              setFileInfo(null);
            }}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              mode === 'text' ? 'bg-brand-600 text-white' : 'text-dark-secondary hover:text-dark-text'
            }`}
          >
            Text Input
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('file');
              setHashes(null);
            }}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              mode === 'file' ? 'bg-brand-600 text-white' : 'text-dark-secondary hover:text-dark-text'
            }`}
          >
            File Checksum
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-dark-secondary cursor-pointer">
          <input
            type="checkbox"
            checked={uppercase}
            onChange={(e) => setUppercase(e.target.checked)}
            className="accent-brand-500"
          />
          Uppercase hex
        </label>
      </div>

      {mode === 'text' ? (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          placeholder="Type or paste text to generate SHA-256, SHA-512, SHA-384, and SHA-1 hashes instantly…"
          className="w-full p-4 rounded-xl bg-dark-surface border border-dark-border focus:border-brand-500 text-sm font-mono text-dark-text placeholder-dark-muted focus:outline-none"
        />
      ) : (
        <div className="space-y-3">
          <FileDropzone
            onFilesSelected={handleFiles}
            multiple={false}
            maxSizeMB={200}
            label="Drop any file to compute its cryptographic checksum"
            sublabel="Hashed locally with Web Crypto API — never uploaded"
          />
          {fileInfo && (
            <div className="text-xs font-mono text-dark-muted">
              {busy ? 'Hashing…' : `File: ${fileInfo.name} (${formatBytes(fileInfo.size)})`}
            </div>
          )}
        </div>
      )}

      {hashes && (
        <div className="space-y-3">
          {ALGORITHMS.map((alg) => (
            <div
              key={alg}
              className="p-3.5 rounded-xl bg-dark-surface border border-dark-border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <Hash className="w-3.5 h-3.5 text-brand-500" />
                  <span className="text-xs font-mono font-semibold text-dark-text">{alg}</span>
                </div>
                <p className="text-xs font-mono text-dark-secondary break-all select-all">
                  {formatHash(hashes[alg])}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyHash(alg, hashes[alg])}
                className="px-3 py-1.5 rounded-lg border border-dark-border bg-dark-card hover:bg-dark-raised text-xs text-dark-secondary hover:text-dark-text inline-flex items-center gap-1.5 flex-shrink-0 self-start sm:self-center"
              >
                {copied === alg ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied === alg ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}

          {/* Checksum verifier */}
          <div className="p-4 rounded-xl bg-dark-surface border border-dark-border space-y-2">
            <label className="text-xs font-medium text-dark-text block">Verify Expected Checksum (optional)</label>
            <input
              type="text"
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
              placeholder="Paste expected SHA-256 / SHA-512 hash to compare…"
              className="w-full px-3.5 py-2.5 rounded-lg bg-dark-card border border-dark-border text-xs font-mono text-dark-text placeholder-dark-muted focus:outline-none focus:border-brand-500"
            />
            {normalizedVerify && (
              <div
                className={`flex items-center gap-2 text-xs font-medium pt-1 ${
                  matchedAlg ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {matchedAlg ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Exact match ({matchedAlg})</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    <span>No match — checksum differs</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
