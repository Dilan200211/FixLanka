import React, { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  Trash2,
  RefreshCw,
  ArrowUpDown,
  Search,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import FileDropzone from '../../components/file-upload/FileDropzone';
import { downloadBlob } from '../../lib/download/download';
import { extractPageTextItems, loadPdfFromFile, type PdfTextItem } from '../../lib/pdf/pdfjs-engine';
import {
  parseBankStatementItems,
  toExcelXml,
  toQuickBooksCsv,
  toStandardCsv,
  toXeroCsv,
  type BankTransaction,
} from '../../lib/pdf/bank-statement-parser';

type ExportFormat = 'csv' | 'quickbooks' | 'xero' | 'excel';

const CATEGORY_OPTIONS = [
  'Income',
  'Transfer In',
  'Credit / Deposit',
  'Software & SaaS',
  'Travel & Transport',
  'Meals & Dining',
  'Bank Fees',
  'Utilities & Rent',
  'Payroll',
  'Transfers',
  'General Expense',
];

export default function BankStatementConverter() {
  const [files, setFiles] = useState<File[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [transactions, setTransactions] = useState<BankTransaction[]>([]);
  const [detectedCurrency, setDetectedCurrency] = useState('USD');
  const [parsing, setParsing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleFilesSelected = async (selected: File[]) => {
    setError(null);
    setStatusMessage(null);
    setParsing(true);
    setFiles(selected);
    setTransactions([]);
    setTotalPages(0);

    try {
      const allItems: PdfTextItem[] = [];
      let pageAccumulator = 0;

      for (let fIdx = 0; fIdx < selected.length; fIdx++) {
        const file = selected[fIdx];
        setProgressText(`Reading ${file.name} (${fIdx + 1}/${selected.length})…`);
        const { pdf, pageCount } = await loadPdfFromFile(file);

        for (let p = 1; p <= pageCount; p++) {
          setProgressText(`Extracting text from ${file.name} — page ${p} of ${pageCount}…`);
          const { items } = await extractPageTextItems(pdf, p);
          for (const item of items) {
            allItems.push({ ...item, pageNumber: pageAccumulator + p });
          }
        }
        pageAccumulator += pageCount;
        await pdf.destroy();
      }

      const summary = parseBankStatementItems(allItems, pageAccumulator);
      setTotalPages(pageAccumulator);
      setTransactions(summary.transactions);
      setDetectedCurrency(summary.detectedCurrency);

      if (summary.transactions.length === 0) {
        setError(
          'No structured transaction rows were detected. If this PDF is a scanned image rather than a digital bank statement, please use a text-based PDF exported from your online banking portal.'
        );
      }
    } catch (err: any) {
      console.error('[BankStatementConverter] parse error:', err);
      setError(
        err?.message?.toLowerCase().includes('password')
          ? 'This PDF is password-protected. Please unlock it first before converting.'
          : `Could not parse this PDF${err?.message ? ` (${err.message})` : ''}. Please verify it is a valid, uncorrupted bank statement PDF.`
      );
    } finally {
      setParsing(false);
      setProgressText('');
    }
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter(
      (tx) =>
        tx.description.toLowerCase().includes(q) ||
        tx.date.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q)
    );
  }, [transactions, searchQuery]);

  const totals = useMemo(() => {
    let debits = 0;
    let credits = 0;
    for (const tx of transactions) {
      if (tx.debit) debits += tx.debit;
      if (tx.credit) credits += tx.credit;
    }
    return {
      debits: Number(debits.toFixed(2)),
      credits: Number(credits.toFixed(2)),
      net: Number((credits - debits).toFixed(2)),
    };
  }, [transactions]);

  const updateTransaction = (id: string, patch: Partial<BankTransaction>) => {
    setTransactions((prev) => prev.map((tx) => (tx.id === id ? { ...tx, ...patch } : tx)));
  };

  const flipSign = (id: string) => {
    setTransactions((prev) =>
      prev.map((tx) => {
        if (tx.id !== id) return tx;
        const abs = Math.abs(tx.amount);
        const nextIsCredit = tx.amount < 0;
        return {
          ...tx,
          debit: nextIsCredit ? null : abs,
          credit: nextIsCredit ? abs : null,
          amount: nextIsCredit ? abs : -abs,
        };
      })
    );
  };

  const removeTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  };

  const triggerFileDownload = (format: ExportFormat) => {
    const baseName =
      files.length === 1
        ? files[0].name.replace(/\.pdf$/i, '')
        : `bank_statements_batch_${files.length}_files`;

    if (format === 'csv') {
      const content = toStandardCsv(transactions);
      downloadBlob(new Blob([content], { type: 'text/csv;charset=utf-8;' }), `${baseName}.csv`);
    } else if (format === 'quickbooks') {
      const content = toQuickBooksCsv(transactions);
      downloadBlob(
        new Blob([content], { type: 'text/csv;charset=utf-8;' }),
        `${baseName}_quickbooks.csv`
      );
    } else if (format === 'xero') {
      const content = toXeroCsv(transactions);
      downloadBlob(
        new Blob([content], { type: 'text/csv;charset=utf-8;' }),
        `${baseName}_xero.csv`
      );
    } else if (format === 'excel') {
      const content = toExcelXml(transactions, 'Bank Statement');
      downloadBlob(
        new Blob([content], { type: 'application/vnd.ms-excel;charset=utf-8;' }),
        `${baseName}.xls`
      );
    }
  };

  const handleExport = (format: ExportFormat) => {
    if (transactions.length === 0) return;
    setError(null);
    triggerFileDownload(format);
    setStatusMessage(`Exported ${transactions.length} transactions (${format.toUpperCase()}).`);
  };

  const handleReset = () => {
    setFiles([]);
    setTotalPages(0);
    setTransactions([]);
    setError(null);
    setStatusMessage(null);
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>100% Free & Unlimited • Files never leave your browser</span>
        </div>
        <span className="text-slate-600 dark:text-zinc-400">
          Unlimited pages • Multi-PDF batch • CSV, Excel, QuickBooks & Xero exports
        </span>
      </div>

      {files.length === 0 ? (
        <FileDropzone
          accept="application/pdf,.pdf"
          multiple={true}
          maxSizeBytes={52428800}
          onFilesSelected={handleFilesSelected}
          label="Drop bank statement or invoice PDF(s) here"
          sublabel="100% private in-browser extraction • Multiple monthly PDFs supported • Max 50 MB each"
        />
      ) : (
        <div className="space-y-5">
          {/* File Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {files.length === 1 ? files[0].name : `${files.length} PDF Statements Loaded`}
                </div>
                <div className="text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-2">
                  <span>{totalPages} page{totalPages === 1 ? '' : 's'}</span>
                  <span>•</span>
                  <span>{transactions.length} transactions detected</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5" /> Local RAM only
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Load Different PDF</span>
            </button>
          </div>

          {parsing && (
            <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/50 p-6 text-center space-y-2">
              <div className="inline-block w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">{progressText}</p>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {statusMessage && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {transactions.length > 0 && (
            <>
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5">
                  <div className="text-xs text-slate-500 dark:text-zinc-400">Transactions</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {transactions.length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5">
                  <div className="text-xs text-slate-500 dark:text-zinc-400">Total Debits ({detectedCurrency})</div>
                  <div className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                    -{totals.debits.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5">
                  <div className="text-xs text-slate-500 dark:text-zinc-400">Total Credits ({detectedCurrency})</div>
                  <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    +{totals.credits.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5">
                  <div className="text-xs text-slate-500 dark:text-zinc-400">Net Cash Flow</div>
                  <div className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {totals.net >= 0 ? '+' : ''}
                    {totals.net.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>

              {/* Export Bar */}
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Export Clean Accounting Data
                  </div>
                  <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    ✓ All export formats free & unlocked
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleExport('csv')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Standard CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExport('excel')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-slate-900 dark:bg-white text-white dark:text-zinc-950 hover:opacity-90 transition-opacity"
                  >
                    <Download className="w-4 h-4" />
                    <span>Excel (.xls)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExport('quickbooks')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold border border-slate-300 dark:border-zinc-700 text-slate-800 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>QuickBooks CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExport('xero')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold border border-slate-300 dark:border-zinc-700 text-slate-800 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>Xero CSV</span>
                  </button>
                </div>
              </div>

              {/* Filter + Editable Table */}
              <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
                <div className="p-3 border-b border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter by date, description, or category…"
                      className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400">
                    Click any description or category to edit before exporting
                  </div>
                </div>

                <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-slate-100 dark:bg-zinc-950 text-slate-600 dark:text-zinc-400 border-b border-slate-200 dark:border-zinc-800">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Date</th>
                        <th className="py-2.5 px-3 font-semibold">Description</th>
                        <th className="py-2.5 px-3 font-semibold">Category</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Balance</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                      {filteredTransactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40">
                          <td className="py-2 px-3 whitespace-nowrap font-mono text-slate-700 dark:text-zinc-300">
                            {tx.date}
                          </td>
                          <td className="py-2 px-3 min-w-[240px]">
                            <input
                              type="text"
                              value={tx.description}
                              onChange={(e) =>
                                updateTransaction(tx.id, { description: e.target.value })
                              }
                              className="w-full bg-transparent text-slate-900 dark:text-zinc-100 focus:outline-none focus:bg-white dark:focus:bg-zinc-950 focus:px-1.5 rounded"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <select
                              value={tx.category}
                              onChange={(e) =>
                                updateTransaction(tx.id, { category: e.target.value })
                              }
                              className="bg-slate-100 dark:bg-zinc-800 text-slate-800 dark:text-zinc-200 rounded px-2 py-1 text-xs border-0 focus:ring-1 focus:ring-emerald-500"
                            >
                              {CATEGORY_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td
                            className={`py-2 px-3 whitespace-nowrap text-right font-mono font-semibold ${
                              tx.amount >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {tx.amount >= 0 ? '+' : ''}
                            {tx.amount.toFixed(2)}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap text-right font-mono text-slate-600 dark:text-zinc-400">
                            {tx.balance !== null ? tx.balance.toFixed(2) : '—'}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap text-center">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => flipSign(tx.id)}
                                title="Flip Debit / Credit"
                                className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-zinc-700"
                              >
                                <ArrowUpDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeTransaction(tx.id)}
                                title="Remove row"
                                className="p-1 rounded text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
