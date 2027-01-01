import type { ToolDefinition } from '../types/tool';

export interface SeoLandingTool extends ToolDefinition {
  componentKey: 'bank-statement-converter' | 'pdf-redactor';
  parentToolSlug: string;
}

export const SEO_LANDING_PAGES: SeoLandingTool[] = [
  // 1. PDF Bank Statement to QuickBooks CSV
  {
    id: 'pdf-bank-statement-to-quickbooks',
    slug: 'pdf-bank-statement-to-quickbooks',
    componentKey: 'bank-statement-converter',
    parentToolSlug: 'bank-statement-converter',
    name: 'PDF Bank Statement to QuickBooks CSV',
    category: 'file-tools',
    secondaryCategories: ['converter-tools'],
    description:
      'Convert any digital PDF bank statement into a clean 3-column QuickBooks Online CSV (Date, Description, Amount) locally in your browser with zero server uploads and no page limits.',
    shortDescription: 'Convert PDF bank statements into QuickBooks-ready CSV files free.',
    icon: 'FileSpreadsheet',
    keywords: [
      'pdf bank statement to quickbooks',
      'convert bank statement pdf to quickbooks csv',
      'quickbooks csv bank import',
      'free bank statement converter quickbooks',
    ],
    primaryKeyword: 'PDF Bank Statement to QuickBooks CSV',
    secondaryKeywords: [
      'convert pdf bank statement to quickbooks online',
      'bank statement to qbo csv free',
      'quickbooks 3 column csv converter',
    ],
    longTailKeywords: [
      'how to convert a pdf bank statement to quickbooks csv for free',
      'import pdf bank statement into quickbooks without uploading',
    ],
    questionKeywords: [
      'what csv format does quickbooks online require for bank imports',
      'can I convert a pdf bank statement to quickbooks csv locally',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['text/csv'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: true,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: false,
    relatedTools: ['bank-statement-converter', 'pdf-redactor', 'pdf-merger'],
    relatedArticles: [
      'import-pdf-bank-statements-into-quickbooks-and-xero',
      'convert-bank-statement-pdf-to-csv-without-uploading',
    ],
    seoTitle: 'PDF Bank Statement to QuickBooks CSV — Free Local Converter',
    seoDescription:
      'Convert PDF bank statements into QuickBooks Online 3-column CSV files free in your browser. Zero server uploads, unlimited pages, and instant sign review.',
    instructions: [
      'Drop one or more digital PDF bank statements from your bank portal.',
      'Review extracted dates, payee descriptions, and debit/credit signs in the live table.',
      'Fix any row description or flip a transaction sign with one click if needed.',
      'Click "QuickBooks CSV" to download a clean Date, Description, Amount CSV ready for QuickBooks Online import.',
    ],
    featuresList: [
      'Exports exact 3-column QuickBooks Online format (Date, Description, Amount)',
      '100% client-side browser processing — bank statements never touch external servers',
      'Handles multi-page statements and multi-month PDF batches for free',
      'Inline editing and one-click debit/credit sign flip before download',
    ],
    examples: [
      {
        title: 'Import 12 months of missing checking transactions',
        input: '12 monthly bank statement PDFs dropped together',
        output: 'Single QuickBooks-formatted CSV ready for Transactions → Upload from file.',
      },
    ],
    faqs: [
      {
        question: 'Does QuickBooks Online accept the exported CSV directly?',
        answer:
          'Yes. The QuickBooks CSV export outputs the standard 3-column format (Date, Description, Amount) with negative values for debits and positive values for credits, which maps directly inside QuickBooks Online Bank Transactions.',
      },
      {
        question: 'Are my bank statements uploaded to a cloud server?',
        answer:
          'No. Everything runs locally inside your web browser memory. Your financial statements are never uploaded or stored.',
      },
      {
        question: 'Is there a page limit or sign-up required?',
        answer:
          'No. You can convert unlimited pages and multiple PDFs completely free without creating an account.',
      },
    ],
    privacyNotice:
      'Your PDF bank statements are parsed strictly inside local browser memory. Zero financial records leave your device.',
  },

  // 2. PDF Bank Statement to Xero CSV
  {
    id: 'pdf-bank-statement-to-xero',
    slug: 'pdf-bank-statement-to-xero',
    componentKey: 'bank-statement-converter',
    parentToolSlug: 'bank-statement-converter',
    name: 'PDF Bank Statement to Xero CSV',
    category: 'file-tools',
    secondaryCategories: ['converter-tools'],
    description:
      'Convert PDF bank statements into Xero-ready bank import CSV files (*Date, *Amount, Payee, Description, Reference) 100% locally in your browser with zero uploads.',
    shortDescription: 'Convert PDF bank statements into Xero import CSV format free.',
    icon: 'FileSpreadsheet',
    keywords: [
      'pdf bank statement to xero',
      'convert bank statement to xero csv',
      'xero bank statement import csv',
      'free xero pdf converter',
    ],
    primaryKeyword: 'PDF Bank Statement to Xero CSV',
    secondaryKeywords: [
      'convert pdf bank statement to xero format',
      'xero bank feed csv converter free',
      'bank statement pdf to xero accounting',
    ],
    longTailKeywords: [
      'how to convert pdf bank statement to xero csv template free',
      'private local pdf to xero csv bank statement converter',
    ],
    questionKeywords: [
      'what columns does xero need for csv bank statement import',
      'how do I import a pdf bank statement into xero',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['text/csv'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: true,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: false,
    relatedTools: ['bank-statement-converter', 'pdf-redactor', 'pdf-splitter'],
    relatedArticles: [
      'import-pdf-bank-statements-into-quickbooks-and-xero',
      'convert-bank-statement-pdf-to-csv-without-uploading',
    ],
    seoTitle: 'PDF Bank Statement to Xero CSV — Free Private Converter',
    seoDescription:
      'Convert PDF bank statements into Xero bank import CSV files (*Date, *Amount, Payee, Description, Reference) locally in your browser. 100% free, zero uploads.',
    instructions: [
      'Drop your digital PDF bank statement(s) into the local browser converter.',
      'Check extracted dates, payee descriptions, and debit/credit amounts.',
      'Edit any payee description or category directly inside the preview table.',
      'Click "Xero CSV" to download a file formatted with Xero’s required *Date and *Amount columns.',
    ],
    featuresList: [
      'Outputs Xero-ready columns: *Date, *Amount, Payee, Description, Reference',
      '100% local in-browser PDF parsing — zero cloud uploads',
      'Supports multi-page and multi-statement batches completely free',
      'Auto-categorizes common expenses into Reference labels',
    ],
    examples: [
      {
        title: 'Reconcile historical statements in Xero',
        input: 'barclays_q1_statement.pdf (9 pages)',
        output: 'Clean Xero CSV ready for Accounting → Bank Accounts → Import a Statement.',
      },
    ],
    faqs: [
      {
        question: 'Which columns are included in the Xero CSV export?',
        answer:
          'The Xero export includes *Date, *Amount (negative for spent, positive for received), Payee, Description, and Reference so Xero auto-maps every column on upload.',
      },
      {
        question: 'Is my client banking data safe?',
        answer:
          'Yes. All extraction happens locally in your browser RAM with zero server transmission, making it ideal for bookkeepers and accountants handling confidential client statements.',
      },
    ],
    privacyNotice:
      'Your bank statements are processed exclusively inside your browser memory. Nothing is uploaded or logged.',
  },

  // 3. Bank Statement PDF to Excel
  {
    id: 'bank-statement-pdf-to-excel',
    slug: 'bank-statement-pdf-to-excel',
    componentKey: 'bank-statement-converter',
    parentToolSlug: 'bank-statement-converter',
    name: 'Bank Statement PDF to Excel Converter',
    category: 'file-tools',
    secondaryCategories: ['converter-tools'],
    description:
      'Convert PDF bank statements into clean Excel spreadsheets (.xls) with separate Debit, Credit, Amount, Balance, and Category columns—100% free and processed locally in your browser.',
    shortDescription: 'Convert PDF bank statements to Excel spreadsheets locally for free.',
    icon: 'FileSpreadsheet',
    keywords: [
      'bank statement pdf to excel',
      'convert bank statement to excel free',
      'pdf bank statement to xls',
      'extract bank transactions to excel',
    ],
    primaryKeyword: 'Bank Statement PDF to Excel Converter',
    secondaryKeywords: [
      'convert pdf bank statement to excel online free',
      'bank statement to spreadsheet without uploading',
      'pdf transactions to excel',
    ],
    longTailKeywords: [
      'how to convert a bank statement pdf to excel without uploading',
      'free unlimited bank statement pdf to excel converter',
    ],
    questionKeywords: [
      'how do I convert a pdf bank statement into excel columns',
      'is there a free bank statement to excel converter without page limits',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['application/vnd.ms-excel', 'text/csv'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: true,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: false,
    relatedTools: ['bank-statement-converter', 'pdf-merger', 'pdf-redactor'],
    relatedArticles: [
      'convert-bank-statement-pdf-to-csv-without-uploading',
      'import-pdf-bank-statements-into-quickbooks-and-xero',
    ],
    seoTitle: 'Bank Statement PDF to Excel — Free Unlimited Local Converter',
    seoDescription:
      'Convert PDF bank statements to Excel (.xls) spreadsheets locally in your browser. Separate Debit, Credit, Balance, and Category columns—100% free with zero uploads.',
    instructions: [
      'Drop one or more PDF bank statements into the browser tool.',
      'Verify the extracted transaction table, totals, and cash-flow summary.',
      'Filter or edit any description, category, or sign inline.',
      'Click "Excel (.xls)" to download a structured spreadsheet ready for Excel, Google Sheets, or LibreOffice.',
    ],
    featuresList: [
      'Typed numeric columns for Debit, Credit, Amount, and Running Balance',
      'Instant summary totals (Total Debits, Total Credits, Net Cash Flow)',
      '100% free, unlimited pages, and zero server uploads',
      'Also exports Standard CSV, QuickBooks CSV, and Xero CSV',
    ],
    examples: [
      {
        title: 'Prepare annual tax expense spreadsheet',
        input: 'Multiple monthly checking and credit card PDF statements',
        output: 'Structured Excel workbook with numeric columns ready for SUM and Pivot Tables.',
      },
    ],
    faqs: [
      {
        question: 'Will the exported Excel file open in Microsoft Excel and Google Sheets?',
        answer:
          'Yes. The exported .xls workbook uses standard XML Spreadsheet format with typed numeric cells so formulas like SUM and Pivot Tables work immediately in Excel, Google Sheets, and LibreOffice Calc.',
      },
      {
        question: 'Why is local conversion safer than cloud PDF converters?',
        answer:
          'Cloud converters require uploading your account numbers and transaction history to third-party servers. FixLanka parses your PDF strictly in local browser memory with zero network transfer.',
      },
    ],
    privacyNotice:
      'All PDF parsing and Excel workbook generation run locally in your browser sandbox with zero uploads.',
  },

  // 4. Redact SSN from PDF
  {
    id: 'redact-ssn-from-pdf',
    slug: 'redact-ssn-from-pdf',
    componentKey: 'pdf-redactor',
    parentToolSlug: 'pdf-redactor',
    name: 'Redact SSN from PDF Online (Permanent)',
    category: 'security-tools',
    secondaryCategories: ['file-tools'],
    description:
      'Automatically find and permanently redact Social Security Numbers (SSNs), tax IDs, phone numbers, and emails from PDF forms and tax returns locally in your browser with zero uploads.',
    shortDescription: 'Auto-detect and permanently redact SSNs from PDFs locally.',
    icon: 'ShieldAlert',
    keywords: [
      'redact ssn from pdf',
      'remove social security number from pdf',
      'blackout ssn on tax return pdf',
      'hide ssn in pdf permanently',
    ],
    primaryKeyword: 'Redact SSN from PDF Online',
    secondaryKeywords: [
      'remove ssn from w2 pdf free',
      'permanently blackout social security number pdf',
      'redact tax return pdf without uploading',
    ],
    longTailKeywords: [
      'how to permanently redact ssn from a pdf tax return for free',
      'hide social security number in pdf so it cannot be copied',
    ],
    questionKeywords: [
      'how do I safely remove my ssn from a pdf without uploading it',
      'can someone copy an ssn behind a black box in a pdf',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['application/pdf', 'application/json'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: false,
    relatedTools: ['pdf-redactor', 'exif-privacy-cleaner', 'pdf-compressor'],
    relatedArticles: [
      'does-drawing-a-black-box-in-pdf-actually-hide-text',
      'remove-personal-information-pii-from-pdf-before-sharing',
    ],
    seoTitle: 'Redact SSN from PDF Free — Permanent Local Blackout Tool',
    seoDescription:
      'Auto-detect and permanently redact Social Security Numbers (SSNs) from PDF tax returns, W-2s, and HR forms locally in your browser. Zero uploads and 100% free.',
    instructions: [
      'Drop your PDF tax return, W-2, pay stub, or HR form (processed strictly on your device).',
      'Click "Scan All Pages for PII" to automatically locate every XXX-XX-XXXX Social Security Number, email, and phone number.',
      'Optionally drag extra manual boxes over account numbers or addresses.',
      'Click "Export Permanently Redacted PDF" to flatten pages and destroy all underlying hidden text.',
    ],
    featuresList: [
      'One-click Auto-PII Scanner detects SSNs (XXX-XX-XXXX), phones, emails, and cards',
      'True permanent pixel flattening removes underlying copyable SSN text completely',
      'Zero server uploads — tax returns and W-2s never leave your computer',
      '100% free with no account required and optional JSON audit certificate',
    ],
    examples: [
      {
        title: 'Share a W-2 or 1040 for apartment rental verification',
        input: 'tax_return_2026.pdf containing SSN on every page',
        output: 'Flattened PDF with all SSN instances permanently scrubbed and metadata stripped.',
      },
    ],
    faqs: [
      {
        question: 'Can anyone copy-paste my SSN from the redacted PDF?',
        answer:
          'No. Unlike standard PDF annotation tools that merely place a black shape over live text, FixLanka rasterizes every page to pixels, burns the opaque redaction mask directly into the image, and builds a new PDF with zero text layer.',
      },
      {
        question: 'Is it safe to redact my tax return or W-2 here?',
        answer:
          'Yes. The PDF never leaves your device—all scanning, flattening, and PDF reconstruction run 100% inside your local browser memory.',
      },
    ],
    privacyNotice:
      'Your tax documents and SSNs never leave your device. All redaction happens locally in browser RAM.',
  },

  // 5. Permanently Blackout PDF Text
  {
    id: 'permanently-blackout-pdf',
    slug: 'permanently-blackout-pdf',
    componentKey: 'pdf-redactor',
    parentToolSlug: 'pdf-redactor',
    name: 'Permanently Blackout Text in PDF Free',
    category: 'security-tools',
    secondaryCategories: ['file-tools'],
    description:
      'Permanently blackout sensitive words, names, prices, or paragraphs in any PDF without Adobe Acrobat. Flattens pages to pixels locally in your browser so hidden text can never be recovered.',
    shortDescription: 'Permanently blackout text in PDFs without Adobe Acrobat.',
    icon: 'ShieldAlert',
    keywords: [
      'permanently blackout pdf',
      'blackout text in pdf free',
      'black out parts of a pdf without adobe',
      'true pdf blackout tool',
    ],
    primaryKeyword: 'Permanently Blackout Text in PDF',
    secondaryKeywords: [
      'black out text in pdf permanently online free',
      'cover text in pdf so it cannot be copied',
      'free adobe acrobat redact alternative',
    ],
    longTailKeywords: [
      'how to permanently black out text in a pdf without adobe acrobat',
      'free browser tool to blackout pdf text and strip metadata',
    ],
    questionKeywords: [
      'why does blacked out text in a pdf still copy and paste',
      'how do I permanently black out text in a pdf for free',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['application/pdf', 'application/json'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: false,
    relatedTools: ['pdf-redactor', 'pdf-compressor', 'pdf-splitter'],
    relatedArticles: [
      'does-drawing-a-black-box-in-pdf-actually-hide-text',
      'remove-personal-information-pii-from-pdf-before-sharing',
    ],
    seoTitle: 'Permanently Blackout Text in PDF Free — No Adobe Needed',
    seoDescription:
      'Permanently blackout text in any PDF without Adobe Acrobat. Flattens pages and strips hidden text layers locally in your browser—100% free with zero uploads.',
    instructions: [
      'Load your PDF document directly in your browser.',
      'Click and drag over any text, price, or signature to draw opaque blackout boxes, or enter custom names to redact across all pages.',
      'Choose black, dark charcoal, or whiteout mask color and optional REDACTED label.',
      'Export your permanently flattened PDF with zero recoverable text underneath.',
    ],
    featuresList: [
      'Click-and-drag manual blackout boxes + custom keyword search across all pages',
      'Destroys underlying text layer so Ctrl+F and copy-paste cannot reveal hidden words',
      'Strips hidden PDF metadata (Author, Title, Creator, Subject)',
      '100% free Adobe Acrobat Pro redaction alternative — no install or upload',
    ],
    examples: [
      {
        title: 'Hide pricing or client names in a proposal PDF',
        input: 'agency_case_study.pdf',
        output: 'Cleanly redacted PDF with client names and pricing permanently removed.',
      },
    ],
    faqs: [
      {
        question: 'Why is this better than drawing a black rectangle in Preview or Word?',
        answer:
          'Drawing a rectangle over text in Preview, Word, or basic PDF editors leaves the original text intact underneath—anyone can highlight and copy it. FixLanka flattens every page to pixels and removes the text layer completely.',
      },
      {
        question: 'Can I search and blackout a specific name on every page automatically?',
        answer:
          'Yes. Type any comma-separated names or terms in the Custom Names / Keywords box and click Scan All Pages to mark every occurrence automatically.',
      },
    ],
    privacyNotice:
      'Your PDF is flattened strictly inside local browser memory. Zero files or text leave your device.',
  },

  // 6. GDPR PDF Redaction Tool
  {
    id: 'gdpr-pdf-redaction-tool',
    slug: 'gdpr-pdf-redaction-tool',
    componentKey: 'pdf-redactor',
    parentToolSlug: 'pdf-redactor',
    name: 'GDPR & HIPAA Local PDF Redaction Tool',
    category: 'security-tools',
    secondaryCategories: ['file-tools'],
    description:
      'Zero-upload PDF redaction tool built for GDPR Subject Access Requests (DSAR), HR compliance, and legal discovery. Auto-scrub PII locally in your browser and export a JSON redaction audit certificate.',
    shortDescription: 'Zero-upload local PDF redactor with PII scan & audit report.',
    icon: 'ShieldAlert',
    keywords: [
      'gdpr pdf redaction tool',
      'local pdf redactor no upload',
      'dsar pdf redaction free',
      'hipaa safe pdf redaction browser',
    ],
    primaryKeyword: 'GDPR Local PDF Redaction Tool',
    secondaryKeywords: [
      'redact pdf without uploading to cloud',
      'pdf pii scrubber with audit log',
      'offline browser pdf redaction',
    ],
    longTailKeywords: [
      'zero upload pdf redaction tool for gdpr subject access requests',
      'free local pdf pii redactor with compliance audit certificate',
    ],
    questionKeywords: [
      'how can I redact pdfs for gdpr without sending data to a third party',
      'does local browser redaction keep personal data off external servers',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['application/pdf', 'application/json'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: false,
    relatedTools: ['pdf-redactor', 'exif-privacy-cleaner', 'ai-metadata-inspector'],
    relatedArticles: [
      'remove-personal-information-pii-from-pdf-before-sharing',
      'does-drawing-a-black-box-in-pdf-actually-hide-text',
    ],
    seoTitle: 'GDPR Local PDF Redaction Tool — Zero-Upload PII Scrubber',
    seoDescription:
      'Redact PDFs for GDPR & HR compliance with zero cloud uploads. Auto-detect emails, IBANs, phones, and names locally in your browser plus export a JSON audit log.',
    instructions: [
      'Open your confidential HR, legal, or DSAR PDF locally in your browser.',
      'Select PII categories (Emails, Phones, SSNs, Credit Cards, IBANs, IP Addresses) and add custom names to scrub.',
      'Review every detected match page by page and adjust or add manual redactions.',
      'Click "Export PDF + Compliance Audit JSON" to download the permanently flattened PDF and a privacy-safe audit certificate.',
    ],
    featuresList: [
      'Zero third-party data transfer — 100% client-side execution avoids sub-processor risk',
      'Auto-detects IBANs, Emails, Phone Numbers, SSNs, Luhn-verified Cards, and IP addresses',
      'Permanently flattens pages and scrubs PDF metadata fields',
      'Generates a downloadable JSON Compliance Audit Certificate (without storing redacted values)',
    ],
    examples: [
      {
        title: 'Fulfill a GDPR Data Subject Access Request (DSAR)',
        input: 'hr_correspondence_bundle.pdf (14 pages)',
        output: 'Third-party names, emails, and IBANs permanently redacted + timestamped audit JSON.',
      },
    ],
    faqs: [
      {
        question: 'Why does zero-upload redaction matter for GDPR compliance?',
        answer:
          'Uploading personal data to an external cloud PDF service introduces a third-party data processor and cross-border transfer risk. FixLanka processes the entire PDF in your local browser memory so no personal data is transmitted.',
      },
      {
        question: 'Does the Compliance Audit JSON include the redacted text?',
        answer:
          'No. For privacy compliance, the audit certificate records the filename, timestamp, page count, and redaction counts by category—never the sensitive values themselves.',
      },
    ],
    privacyNotice:
      '100% on-device browser execution. No personal data, PDF files, or redacted strings ever leave your machine.',
  },
];

export function getSeoLandingPageBySlug(slug: string): SeoLandingTool | undefined {
  return SEO_LANDING_PAGES.find((p) => p.slug === slug);
}
