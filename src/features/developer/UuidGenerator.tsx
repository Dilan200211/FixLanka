import React, { useEffect, useState } from 'react';
import { RefreshCw, Copy, Check, Download } from 'lucide-react';
import { downloadText } from '../../lib/download/download';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function generateUlid(): string {
  let time = Date.now();
  let timeChars = '';
  for (let i = 0; i < 10; i++) {
    timeChars = CROCKFORD[time % 32] + timeChars;
    time = Math.floor(time / 32);
  }
  const randBytes = new Uint8Array(16);
  crypto.getRandomValues(randBytes);
  let randChars = '';
  for (let i = 0; i < 16; i++) {
    randChars += CROCKFORD[randBytes[i] & 31];
  }
  return timeChars + randChars;
}

export default function UuidGenerator() {
  const [kind, setKind] = useState<'uuid' | 'ulid'>('uuid');
  const [count, setCount] = useState<number>(5);
  const [uppercase, setUppercase] = useState(false);
  const [noHyphens, setNoHyphens] = useState(false);
  const [asJson, setAsJson] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const regenerate = (nextKind = kind, nextCount = count) => {
    const safeCount = Math.min(100, Math.max(1, nextCount));
    const list: string[] = [];
    for (let i = 0; i < safeCount; i++) {
      list.push(nextKind === 'uuid' ? generateUuidV4() : generateUlid());
    }
    setIds(list);
  };

  useEffect(() => {
    regenerate(kind, count);
  }, [kind, count]);

  const formatted = ids.map((id) => {
    let out = id;
    if (noHyphens) out = out.replace(/-/g, '');
    return uppercase ? out.toUpperCase() : out.toLowerCase();
  });

  const outputText = asJson ? JSON.stringify(formatted, null, 2) : formatted.join('\n');

  const copyAll = async () => {
    await navigator.clipboard.writeText(outputText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl bg-dark-surface border border-dark-border">
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-dark-secondary block">Format</span>
          <div className="flex gap-2">
            {(['uuid', 'ulid'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border transition-colors ${
                  kind === k
                    ? 'bg-brand-600 border-brand-600 text-white'
                    : 'bg-dark-card border-dark-border text-dark-secondary hover:text-dark-text'
                }`}
              >
                {k === 'uuid' ? 'UUID v4' : 'ULID'}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-dark-secondary">Quantity</span>
            <span className="font-mono text-dark-muted">{count}</span>
          </div>
          <input
            type="range"
            min={1}
            max={100}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-full accent-brand-500"
          />
        </div>

        <div className="sm:col-span-2 flex flex-wrap items-center gap-4 text-xs text-dark-secondary">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={uppercase}
              onChange={(e) => setUppercase(e.target.checked)}
              className="accent-brand-500"
            />
            Uppercase
          </label>
          {kind === 'uuid' && (
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={noHyphens}
                onChange={(e) => setNoHyphens(e.target.checked)}
                className="accent-brand-500"
              />
              Remove hyphens
            </label>
          )}
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={asJson}
              onChange={(e) => setAsJson(e.target.checked)}
              className="accent-brand-500"
            />
            JSON array
          </label>
        </div>
      </div>

      <pre className="p-4 rounded-xl bg-dark-surface border border-dark-border text-xs sm:text-sm font-mono text-dark-text max-h-80 overflow-y-auto select-all leading-relaxed">
        {outputText}
      </pre>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => regenerate(kind, count)}
          className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Generate New
        </button>
        <button
          type="button"
          onClick={copyAll}
          className="px-4 py-2 rounded-lg border border-dark-border bg-dark-surface hover:bg-dark-raised text-xs font-medium text-dark-text inline-flex items-center gap-1.5"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied' : 'Copy All'}
        </button>
        <button
          type="button"
          onClick={() => downloadText(outputText, `${kind}-list.${asJson ? 'json' : 'txt'}`)}
          className="px-3.5 py-2 rounded-lg border border-dark-border bg-dark-surface hover:bg-dark-raised text-xs text-dark-secondary hover:text-dark-text inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          Download
        </button>
      </div>
    </div>
  );
}
