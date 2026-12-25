import React, { useMemo, useState } from 'react';
import { Copy, Check, Trash2, KeyRound, Clock, ShieldCheck, AlertTriangle } from 'lucide-react';

const SAMPLE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEyMzQ1IiwibmFtZSI6IkRpbGFuIFZpbm9kIiwicm9sZSI6ImFkbWluIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjE5OTk5OTk5OTl9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

function decodeBase64Url(segment: string): string {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(segment.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  error?: string;
}

function parseJwt(raw: string): DecodedJwt | null {
  const token = raw.trim().replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) {
    return {
      header: {},
      payload: {},
      signature: '',
      error: `Expected 3 dot-separated JWT segments (header.payload.signature), found ${parts.length}.`,
    };
  }
  try {
    const header = JSON.parse(decodeBase64Url(parts[0]));
    const payload = JSON.parse(decodeBase64Url(parts[1]));
    return { header, payload, signature: parts[2] };
  } catch (e: any) {
    return {
      header: {},
      payload: {},
      signature: parts[2] || '',
      error: e?.message || 'Failed to decode Base64URL JSON segments.',
    };
  }
}

export default function JwtDecoder() {
  const [token, setToken] = useState('');
  const [copied, setCopied] = useState<'header' | 'payload' | null>(null);

  const decoded = useMemo(() => parseJwt(token), [token]);

  const copyJson = async (kind: 'header' | 'payload', data: Record<string, unknown>) => {
    await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopied(kind);
    setTimeout(() => setCopied(null), 1500);
  };

  const exp = typeof decoded?.payload?.exp === 'number' ? decoded.payload.exp : null;
  const iat = typeof decoded?.payload?.iat === 'number' ? decoded.payload.iat : null;
  const isExpired = exp !== null ? exp * 1000 < Date.now() : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-dark-secondary">
          <ShieldCheck className="w-4 h-4 text-brand-500" />
          <span>100% client-side decoding — your tokens never leave this browser tab.</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setToken(SAMPLE_JWT)}
            className="px-3 py-1.5 rounded-lg border border-dark-border bg-dark-surface hover:bg-dark-raised text-xs text-dark-secondary hover:text-dark-text transition-colors"
          >
            Load sample JWT
          </button>
          {token && (
            <button
              type="button"
              onClick={() => setToken('')}
              className="px-3 py-1.5 rounded-lg border border-dark-border bg-dark-surface hover:bg-dark-raised text-xs text-dark-secondary hover:text-red-400 inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      <textarea
        value={token}
        onChange={(e) => setToken(e.target.value)}
        rows={4}
        placeholder="Paste a JWT token here (with or without 'Bearer ' prefix)…"
        className="w-full p-4 rounded-xl bg-dark-surface border border-dark-border focus:border-brand-500 text-xs font-mono text-dark-text placeholder-dark-muted focus:outline-none break-all"
      />

      {decoded?.error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{decoded.error}</span>
        </div>
      )}

      {decoded && !decoded.error && (
        <div className="space-y-5">
          {/* Token status strip */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {typeof decoded.header.alg === 'string' && (
              <span className="px-2.5 py-1 rounded-lg bg-dark-surface border border-dark-border font-mono text-dark-text inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-brand-500" />
                alg: {decoded.header.alg}
              </span>
            )}
            {exp !== null && (
              <span
                className={`px-2.5 py-1 rounded-lg border font-mono inline-flex items-center gap-1.5 ${
                  isExpired
                    ? 'bg-red-500/10 border-red-500/30 text-red-400'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {isExpired ? 'Expired' : 'Active'} · exp: {new Date(exp * 1000).toLocaleString()}
              </span>
            )}
            {iat !== null && (
              <span className="px-2.5 py-1 rounded-lg bg-dark-surface border border-dark-border font-mono text-dark-muted">
                iat: {new Date(iat * 1000).toLocaleString()}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Header */}
            <div className="rounded-xl bg-dark-surface border border-dark-border overflow-hidden">
              <div className="px-4 py-2.5 border-b border-dark-border flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-dark-text">HEADER</span>
                <button
                  type="button"
                  onClick={() => copyJson('header', decoded.header)}
                  className="inline-flex items-center gap-1 text-dark-muted hover:text-dark-text"
                >
                  {copied === 'header' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === 'header' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 text-xs font-mono text-dark-text overflow-x-auto leading-relaxed">
                {JSON.stringify(decoded.header, null, 2)}
              </pre>
            </div>

            {/* Payload */}
            <div className="rounded-xl bg-dark-surface border border-dark-border overflow-hidden">
              <div className="px-4 py-2.5 border-b border-dark-border flex items-center justify-between text-xs">
                <span className="font-mono font-semibold text-dark-text">PAYLOAD (CLAIMS)</span>
                <button
                  type="button"
                  onClick={() => copyJson('payload', decoded.payload)}
                  className="inline-flex items-center gap-1 text-dark-muted hover:text-dark-text"
                >
                  {copied === 'payload' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied === 'payload' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="p-4 text-xs font-mono text-dark-text overflow-x-auto leading-relaxed">
                {JSON.stringify(decoded.payload, null, 2)}
              </pre>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-dark-surface border border-dark-border text-xs font-mono text-dark-muted break-all">
            <span className="text-dark-text font-semibold mr-2">SIGNATURE:</span>
            {decoded.signature || '(unsigned)'}
          </div>
        </div>
      )}
    </div>
  );
}
