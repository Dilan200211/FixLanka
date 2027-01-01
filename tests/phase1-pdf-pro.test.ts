import { describe, it, expect } from 'vitest';
import type { PdfTextItem } from '../src/lib/pdf/pdfjs-engine';
import {
  parseBankStatementItems,
  toStandardCsv,
  toQuickBooksCsv,
  toXeroCsv,
  toExcelXml,
} from '../src/lib/pdf/bank-statement-parser';
import {
  detectPiiRedactionBoxes,
  buildRedactionAuditCertificate,
} from '../src/lib/pdf/pii-redactor';
import { SEO_LANDING_PAGES } from '../src/data/seoLandingPages';

function makeItem(text: string, x: number, y: number, width = 60, pageNumber = 1): PdfTextItem {
  return {
    text,
    x,
    y,
    width,
    height: 11,
    pageNumber,
    viewportWidth: 612,
    viewportHeight: 792,
  };
}

describe('Bank Statement PDF Parser', () => {
  it('parses debit/credit transactions, continuation lines, and generates accounting exports', () => {
    const items: PdfTextItem[] = [
      // Header row
      makeItem('Date', 40, 100),
      makeItem('Description', 110, 100),
      makeItem('Debit', 360, 100),
      makeItem('Credit', 440, 100),
      makeItem('Balance', 520, 100),
      // Tx 1: Debit
      makeItem('04/01/2026', 40, 130),
      makeItem('AWS Cloud Services', 110, 130),
      makeItem('$120.50', 360, 130),
      makeItem('$2,879.50', 520, 130),
      // Continuation line for Tx 1
      makeItem('US-EAST-1 Monthly Hosting', 110, 144),
      // Tx 2: Credit
      makeItem('04/03/2026', 40, 170),
      makeItem('Stripe Payout Invoice 104', 110, 170),
      makeItem('$1,500.00', 440, 170),
      makeItem('$4,379.50', 520, 170),
    ];

    const summary = parseBankStatementItems(items, 1);
    expect(summary.transactions).toHaveLength(2);
    expect(summary.detectedCurrency).toBe('USD');

    const [tx1, tx2] = summary.transactions;
    expect(tx1.date).toBe('04/01/2026');
    expect(tx1.description).toContain('AWS Cloud Services');
    expect(tx1.description).toContain('US-EAST-1 Monthly Hosting');
    expect(tx1.amount).toBe(-120.5);
    expect(tx1.debit).toBe(120.5);
    expect(tx1.credit).toBeNull();
    expect(tx1.balance).toBe(2879.5);
    expect(tx1.category).toBe('Software & SaaS');

    expect(tx2.amount).toBe(1500);
    expect(tx2.credit).toBe(1500);
    expect(tx2.debit).toBeNull();
    expect(tx2.category).toBe('Income');

    expect(summary.totalDebits).toBe(120.5);
    expect(summary.totalCredits).toBe(1500);
    expect(summary.netFlow).toBe(1379.5);

    const csv = toStandardCsv(summary.transactions);
    expect(csv).toContain('Date,Description,Category,Debit,Credit,Amount,Balance,Currency');
    expect(csv).toContain('-120.50');

    const qb = toQuickBooksCsv(summary.transactions);
    expect(qb).toContain('Date,Description,Amount');

    const xero = toXeroCsv(summary.transactions);
    expect(xero).toContain('*Date,*Amount,Payee,Description,Reference');

    const xls = toExcelXml(summary.transactions);
    expect(xls).toContain('<Workbook');
    expect(xls).toContain('1500.00');
  });
});

describe('True PDF PII Redactor Detector', () => {
  it('detects emails, SSNs, phone numbers, IP addresses, custom terms, and excludes non-Luhn numbers', () => {
    const items: PdfTextItem[] = [
      makeItem('Contact: alice@example.com or +1 415-555-0199', 50, 100, 260),
      makeItem('SSN: 123-45-6789 | Server: 192.168.1.42', 50, 130, 240),
      makeItem('Client: Acme Holdings LLC | Ref: 1234567890123456', 50, 160, 260),
    ];

    const boxes = detectPiiRedactionBoxes(
      items,
      ['email', 'phone', 'ssn', 'card', 'ip', 'custom'],
      ['Acme Holdings']
    );

    const categories = boxes.map((b) => b.category);
    expect(categories).toContain('email');
    expect(categories).toContain('phone');
    expect(categories).toContain('ssn');
    expect(categories).toContain('ip');
    expect(categories).toContain('custom');
    // 1234567890123456 fails Luhn check so it should not false-positive as a credit card
    expect(categories).not.toContain('card');

    const cert = JSON.parse(
      buildRedactionAuditCertificate({
        fileName: 'contract.pdf',
        totalPages: 2,
        boxes,
      })
    );
    expect(cert.totalRedactionsApplied).toBe(boxes.length);
    expect(cert.sourceFileName).toBe('contract.pdf');
  });
});

describe('Programmatic Long-Tail SEO Landing Pages', () => {
  it('validates all 6 SEO landing pages have compliant metadata, unique slugs, FAQs, and HowTo steps', () => {
    expect(SEO_LANDING_PAGES).toHaveLength(6);
    const seenSlugs = new Set<string>();

    for (const page of SEO_LANDING_PAGES) {
      expect(seenSlugs.has(page.slug)).toBe(false);
      seenSlugs.add(page.slug);
      expect(page.seoTitle.length).toBeLessThanOrEqual(65);
      expect(page.seoDescription.length).toBeGreaterThanOrEqual(110);
      expect(page.seoDescription.length).toBeLessThanOrEqual(165);
      expect(page.faqs.length).toBeGreaterThanOrEqual(2);
      expect(page.instructions.length).toBeGreaterThanOrEqual(4);
    }
  });
});
