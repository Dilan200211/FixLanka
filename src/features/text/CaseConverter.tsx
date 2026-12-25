import React, { useState } from 'react';
import { Copy, Check, Download, Trash2 } from 'lucide-react';
import { downloadText } from '../../lib/download/download';

function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

const TRANSFORMS: { id: string; label: string; fn: (s: string) => string }[] = [
  { id: 'upper', label: 'UPPERCASE', fn: (s) => s.toUpperCase() },
  { id: 'lower', label: 'lowercase', fn: (s) => s.toLowerCase() },
  {
    id: 'title',
    label: 'Title Case',
    fn: (s) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()),
  },
  {
    id: 'sentence',
    label: 'Sentence case',
    fn: (s) =>
      s
        .toLowerCase()
        .replace(/(^\s*[a-z]|[.!?]\s+[a-z])/g, (m) => m.toUpperCase()),
  },
  {
    id: 'camel',
    label: 'camelCase',
    fn: (s) =>
      s
        .split('\n')
        .map((line) => {
          const w = splitWords(line);
          return w
            .map((word, idx) =>
              idx === 0 ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
            )
            .join('');
        })
        .join('\n'),
  },
  {
    id: 'pascal',
    label: 'PascalCase',
    fn: (s) =>
      s
        .split('\n')
        .map((line) =>
          splitWords(line)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
            .join('')
        )
        .join('\n'),
  },
  {
    id: 'snake',
    label: 'snake_case',
    fn: (s) =>
      s
        .split('\n')
        .map((line) => splitWords(line).map((w) => w.toLowerCase()).join('_'))
        .join('\n'),
  },
  {
    id: 'kebab',
    label: 'kebab-case',
    fn: (s) =>
      s
        .split('\n')
        .map((line) => splitWords(line).map((w) => w.toLowerCase()).join('-'))
        .join('\n'),
  },
  {
    id: 'constant',
    label: 'CONSTANT_CASE',
    fn: (s) =>
      s
        .split('\n')
        .map((line) => splitWords(line).map((w) => w.toUpperCase()).join('_'))
        .join('\n'),
  },
  {
    id: 'clean',
    label: 'Trim Extra Spaces',
    fn: (s) =>
      s
        .split('\n')
        .map((line) => line.trim().replace(/\s+/g, ' '))
        .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
        .join('\n')
        .trim(),
  },
];

export default function CaseConverter() {
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const lines = text ? text.split('\n').length : 0;

  const copy = async () => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TRANSFORMS.map((t) => (
          <button
            key={t.id}
            type="button"
            disabled={!text}
            onClick={() => setText((prev) => t.fn(prev))}
            className="px-3 py-1.5 rounded-lg border border-dark-border bg-dark-surface hover:bg-dark-raised hover:border-brand-500/40 text-xs font-medium text-dark-text transition-colors disabled:opacity-40"
          >
            {t.label}
          </button>
        ))}
      </div>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={8}
        placeholder="Paste or type your text here, then click any case format button above…"
        className="w-full p-4 rounded-xl bg-dark-surface border border-dark-border focus:border-brand-500 text-sm text-dark-text placeholder-dark-muted focus:outline-none leading-relaxed"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs font-mono text-dark-muted">
          <span>{words} words</span>
          <span>{chars} chars</span>
          <span>{lines} lines</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!text}
            onClick={copy}
            className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Text'}
          </button>
          <button
            type="button"
            disabled={!text}
            onClick={() => downloadText(text, 'converted-text.txt')}
            className="px-3.5 py-2 rounded-lg border border-dark-border bg-dark-surface hover:bg-dark-raised text-xs text-dark-secondary hover:text-dark-text inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Download .txt
          </button>
          <button
            type="button"
            disabled={!text}
            onClick={() => setText('')}
            className="px-3 py-2 rounded-lg border border-dark-border bg-dark-surface hover:bg-dark-raised text-xs text-dark-secondary hover:text-red-400 inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear
          </button>
        </div>
      </div>
    </div>
  );
}
