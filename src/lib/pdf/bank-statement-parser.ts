import type { PdfTextItem } from './pdfjs-engine';

export interface BankTransaction {
  id: string;
  page: number;
  date: string;
  description: string;
  debit: number | null;
  credit: number | null;
  amount: number; // negative for debit, positive for credit
  balance: number | null;
  currency: string;
  category: string;
}

export interface ParsedStatementSummary {
  transactions: BankTransaction[];
  totalDebits: number;
  totalCredits: number;
  netFlow: number;
  detectedCurrency: string;
  pagesParsed: number;
}

interface TextRow {
  page: number;
  y: number;
  items: PdfTextItem[];
  fullText: string;
}

interface ColumnAnchors {
  debitX: number | null;
  creditX: number | null;
  balanceX: number | null;
}

// Matches common global bank statement date formats at the start of a row
const DATE_REGEX =
  /^(?:(\d{4}[-/]\d{1,2}[-/]\d{1,2})|(\d{1,2}[-/]\d{1,2}(?:[-/]\d{2,4})?)|(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*(?:\s+\d{2,4})?)|((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{2,4})?))\b/i;

// Matches monetary amounts like -$1,234.56, (450.00), 1,200.50 CR, £99.99, 45.00-
const AMOUNT_TOKEN_REGEX =
  /^(?:([+-])?\s*([$£€¥₹]|USD|GBP|EUR|AUD|CAD|LKR)?\s*(\()?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))\s*(\))?\s*(CR|DR|-)?)$/i;

const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  $: 'USD',
  '£': 'GBP',
  '€': 'EUR',
  '¥': 'JPY',
  '₹': 'INR',
};

const SKIP_LINE_PATTERNS = [
  /^page\s+\d+\s+of\s+\d+/i,
  /^statement\s+(period|date|summary)/i,
  /^opening\s+balance\b/i,
  /^beginning\s+balance\b/i,
  /^closing\s+balance\b/i,
  /^ending\s+balance\b/i,
  /^total\s+(debits|credits|withdrawals|deposits)/i,
  /^continued\s+on\s+next\s+page/i,
];

function parseAmountToken(raw: string): { value: number; explicitSign: -1 | 1 | 0; currency?: string } | null {
  const cleaned = raw.trim();
  const match = cleaned.match(AMOUNT_TOKEN_REGEX);
  if (!match) return null;

  const [, leadSign, curToken, openParen, intPart, decPart, closeParen, trailTag] = match;
  const numeric = Number(`${intPart.replace(/,/g, '')}.${decPart}`);
  if (!Number.isFinite(numeric)) return null;

  let explicitSign: -1 | 1 | 0 = 0;
  if (leadSign === '-' || (openParen && closeParen) || trailTag === '-' || trailTag?.toUpperCase() === 'DR') {
    explicitSign = -1;
  } else if (leadSign === '+' || trailTag?.toUpperCase() === 'CR') {
    explicitSign = 1;
  }

  let currency: string | undefined;
  if (curToken) {
    currency = CURRENCY_SYMBOL_MAP[curToken] || curToken.toUpperCase();
  }

  return { value: numeric, explicitSign, currency };
}

export function groupItemsIntoRows(items: PdfTextItem[], yTolerance = 3.5): TextRow[] {
  if (items.length === 0) return [];

  const sorted = [...items].sort((a, b) => {
    if (a.pageNumber !== b.pageNumber) return a.pageNumber - b.pageNumber;
    if (Math.abs(a.y - b.y) > yTolerance) return a.y - b.y;
    return a.x - b.x;
  });

  const rows: TextRow[] = [];

  for (const item of sorted) {
    const last = rows[rows.length - 1];
    if (last && last.page === item.pageNumber && Math.abs(last.y - item.y) <= yTolerance) {
      last.items.push(item);
    } else {
      rows.push({
        page: item.pageNumber,
        y: item.y,
        items: [item],
        fullText: '',
      });
    }
  }

  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x);
    row.fullText = row.items.map((it) => it.text.trim()).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  }

  return rows;
}

function detectColumnAnchors(rows: TextRow[]): ColumnAnchors {
  const anchors: ColumnAnchors = { debitX: null, creditX: null, balanceX: null };

  for (const row of rows.slice(0, 60)) {
    const lower = row.fullText.toLowerCase();
    if (!lower.includes('date') && !lower.includes('description') && !lower.includes('balance')) {
      continue;
    }
    for (const item of row.items) {
      const t = item.text.trim().toLowerCase();
      const centerX = item.x + item.width / 2;
      if (/(debit|withdrawal|paid out|money out|charge|outflow)/i.test(t) && anchors.debitX === null) {
        anchors.debitX = centerX;
      } else if (/(credit|deposit|paid in|money in|inflow)/i.test(t) && anchors.creditX === null) {
        anchors.creditX = centerX;
      } else if (/(balance|running bal)/i.test(t) && anchors.balanceX === null) {
        anchors.balanceX = centerX;
      }
    }
    if (anchors.debitX !== null || anchors.creditX !== null || anchors.balanceX !== null) {
      break;
    }
  }

  return anchors;
}

export function categorizeDescription(description: string, amount: number): string {
  const d = description.toLowerCase();
  if (amount > 0) {
    if (/(payroll|salary|direct dep|stripe payout|shopify|invoice|client|refund)/i.test(d)) {
      return 'Income';
    }
    if (/(transfer|zelle|venmo|wise|ach)/i.test(d)) return 'Transfer In';
    return 'Credit / Deposit';
  }
  if (/(aws|amazon web|google cloud|vercel|netlify|github|figma|notion|slack|openai|stripe|adobe|saas|hosting|cloudflare)/i.test(d)) {
    return 'Software & SaaS';
  }
  if (/(uber|lyft|delta|united|airbnb|hotel|airline|flight|parking|shell|chevron|fuel|gas)/i.test(d)) {
    return 'Travel & Transport';
  }
  if (/(starbucks|coffee|restaurant|cafe|doordash|ubereats|grubhub|mcdonald|dining)/i.test(d)) {
    return 'Meals & Dining';
  }
  if (/(fee|interest|overdraft|service charge|wire fee|monthly fee)/i.test(d)) {
    return 'Bank Fees';
  }
  if (/(electric|water|internet|comcast|verizon|at&t|utility|rent|lease)/i.test(d)) {
    return 'Utilities & Rent';
  }
  if (/(payroll|gusto|adp|contractor|salary)/i.test(d)) {
    return 'Payroll';
  }
  if (/(transfer|zelle|venmo|paypal|wise|wire|atm|cash)/i.test(d)) {
    return 'Transfers';
  }
  return 'General Expense';
}

export function parseBankStatementItems(
  allItems: PdfTextItem[],
  pagesParsed: number
): ParsedStatementSummary {
  const rows = groupItemsIntoRows(allItems);
  const anchors = detectColumnAnchors(rows);
  const transactions: BankTransaction[] = [];

  let detectedCurrency = 'USD';
  let prevBalance: number | null = null;

  for (const row of rows) {
    if (!row.fullText || SKIP_LINE_PATTERNS.some((re) => re.test(row.fullText))) {
      continue;
    }

    const dateMatch = row.fullText.match(DATE_REGEX);

    // Find all monetary tokens in this row (typically right-aligned columns)
    const amountHits: Array<{
      itemIndex: number;
      centerX: number;
      parsed: NonNullable<ReturnType<typeof parseAmountToken>>;
    }> = [];

    row.items.forEach((item, idx) => {
      // Split item text if two amounts were merged with spaces
      const pieces = item.text.trim().split(/\s+/);
      if (pieces.length === 1) {
        const parsed = parseAmountToken(pieces[0]);
        if (parsed) {
          amountHits.push({ itemIndex: idx, centerX: item.x + item.width / 2, parsed });
          if (parsed.currency) detectedCurrency = parsed.currency;
        }
      } else {
        // Also try full item text (e.g. "$ 120.00" or "120.00 CR")
        const whole = parseAmountToken(item.text.trim());
        if (whole) {
          amountHits.push({ itemIndex: idx, centerX: item.x + item.width / 2, parsed: whole });
          if (whole.currency) detectedCurrency = whole.currency;
        }
      }
    });

    if (dateMatch && amountHits.length > 0) {
      const dateStr = dateMatch[0].trim();
      const amountIndices = new Set(amountHits.map((h) => h.itemIndex));

      // Description is everything between the date and the amount columns
      const descParts: string[] = [];
      let dateStripped = false;
      row.items.forEach((item, idx) => {
        if (amountIndices.has(idx)) return;
        let txt = item.text.trim();
        if (!dateStripped && txt.toLowerCase().startsWith(dateStr.toLowerCase())) {
          txt = txt.slice(dateStr.length).trim();
          dateStripped = true;
        }
        if (txt) descParts.push(txt);
      });

      const description = descParts.join(' ').replace(/\s+/g, ' ').trim() || 'Bank Transaction';

      let balance: number | null = null;
      let txAmountHit = amountHits[0];

      if (amountHits.length >= 2) {
        // Usually the rightmost number is running balance, and the one before it is the transaction amount
        const lastHit = amountHits[amountHits.length - 1];
        balance = lastHit.parsed.explicitSign === -1 ? -lastHit.parsed.value : lastHit.parsed.value;
        txAmountHit = amountHits[amountHits.length - 2];
      }

      // Determine debit vs credit
      let isCredit = false;
      if (txAmountHit.parsed.explicitSign === 1) {
        isCredit = true;
      } else if (txAmountHit.parsed.explicitSign === -1) {
        isCredit = false;
      } else if (anchors.debitX !== null && anchors.creditX !== null) {
        const distDebit = Math.abs(txAmountHit.centerX - anchors.debitX);
        const distCredit = Math.abs(txAmountHit.centerX - anchors.creditX);
        isCredit = distCredit < distDebit;
      } else if (balance !== null && prevBalance !== null) {
        isCredit = balance > prevBalance;
      } else {
        // Fallback keyword heuristic
        isCredit = /(deposit|credit|refund|payroll|salary|interest earned|transfer from|payment received)/i.test(
          description
        );
      }

      const absVal = Number(txAmountHit.parsed.value.toFixed(2));
      const signedAmount = isCredit ? absVal : -absVal;

      if (balance !== null) {
        prevBalance = balance;
      }

      transactions.push({
        id: `tx_${row.page}_${transactions.length + 1}`,
        page: row.page,
        date: dateStr,
        description,
        debit: isCredit ? null : absVal,
        credit: isCredit ? absVal : null,
        amount: signedAmount,
        balance,
        currency: txAmountHit.parsed.currency || detectedCurrency,
        category: categorizeDescription(description, signedAmount),
      });
    } else if (!dateMatch && amountHits.length === 0 && transactions.length > 0) {
      // Continuation line of the previous transaction's description (if on same page and short)
      const prev = transactions[transactions.length - 1];
      if (
        prev.page === row.page &&
        row.fullText.length >= 3 &&
        row.fullText.length <= 90 &&
        !/^(date|description|balance|debit|credit|amount)\b/i.test(row.fullText)
      ) {
        prev.description = `${prev.description} ${row.fullText}`.replace(/\s+/g, ' ').trim();
        prev.category = categorizeDescription(prev.description, prev.amount);
      }
    }
  }

  let totalDebits = 0;
  let totalCredits = 0;
  for (const tx of transactions) {
    if (tx.debit) totalDebits += tx.debit;
    if (tx.credit) totalCredits += tx.credit;
  }

  return {
    transactions,
    totalDebits: Number(totalDebits.toFixed(2)),
    totalCredits: Number(totalCredits.toFixed(2)),
    netFlow: Number((totalCredits - totalDebits).toFixed(2)),
    detectedCurrency,
    pagesParsed,
  };
}

function escapeCsvCell(value: string | number | null): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toStandardCsv(rows: BankTransaction[]): string {
  const header = ['Date', 'Description', 'Category', 'Debit', 'Credit', 'Amount', 'Balance', 'Currency'];
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [
        r.date,
        r.description,
        r.category,
        r.debit !== null ? r.debit.toFixed(2) : '',
        r.credit !== null ? r.credit.toFixed(2) : '',
        r.amount.toFixed(2),
        r.balance !== null ? r.balance.toFixed(2) : '',
        r.currency,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}

export function toQuickBooksCsv(rows: BankTransaction[]): string {
  const header = ['Date', 'Description', 'Amount'];
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [r.date, r.description, r.amount.toFixed(2)].map(escapeCsvCell).join(',')
    ),
  ];
  return lines.join('\r\n');
}

export function toXeroCsv(rows: BankTransaction[]): string {
  const header = ['*Date', '*Amount', 'Payee', 'Description', 'Reference'];
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [r.date, r.amount.toFixed(2), r.description.slice(0, 48), r.description, r.category]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates an Excel-compatible SpreadsheetML (.xls) workbook with typed numeric cells
 * and styled headers, with zero external runtime dependencies.
 */
export function toExcelXml(rows: BankTransaction[], sheetName = 'Transactions'): string {
  const safeSheet = escapeXml(sheetName.slice(0, 31) || 'Transactions');
  const headers = ['Date', 'Description', 'Category', 'Debit', 'Credit', 'Amount', 'Balance', 'Currency'];

  const headerXml = `<Row ss:StyleID="header">${headers
    .map((h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
    .join('')}</Row>`;

  const bodyXml = rows
    .map((r) => {
      const cells = [
        `<Cell><Data ss:Type="String">${escapeXml(r.date)}</Data></Cell>`,
        `<Cell><Data ss:Type="String">${escapeXml(r.description)}</Data></Cell>`,
        `<Cell><Data ss:Type="String">${escapeXml(r.category)}</Data></Cell>`,
        r.debit !== null
          ? `<Cell><Data ss:Type="Number">${r.debit.toFixed(2)}</Data></Cell>`
          : `<Cell><Data ss:Type="String"></Data></Cell>`,
        r.credit !== null
          ? `<Cell><Data ss:Type="Number">${r.credit.toFixed(2)}</Data></Cell>`
          : `<Cell><Data ss:Type="String"></Data></Cell>`,
        `<Cell><Data ss:Type="Number">${r.amount.toFixed(2)}</Data></Cell>`,
        r.balance !== null
          ? `<Cell><Data ss:Type="Number">${r.balance.toFixed(2)}</Data></Cell>`
          : `<Cell><Data ss:Type="String"></Data></Cell>`,
        `<Cell><Data ss:Type="String">${escapeXml(r.currency)}</Data></Cell>`,
      ];
      return `<Row>${cells.join('')}</Row>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="header">
   <Font ss:Bold="1"/>
   <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${safeSheet}">
  <Table>
   ${headerXml}
   ${bodyXml}
  </Table>
 </Worksheet>
</Workbook>`;
}
