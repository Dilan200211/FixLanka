---
title: "How to Import PDF Bank Statements into QuickBooks Online and Xero"
seoTitle: "Import PDF Bank Statements into QuickBooks & Xero (Free)"
metaDescription: "Step-by-step guide to converting PDF bank statements into exact 3-column QuickBooks Online CSV and Xero bank import CSV templates without uploading files."
excerpt: "QuickBooks Online and Xero do not import PDF bank statements directly. Here is how to convert PDFs into exact QuickBooks and Xero CSV templates locally for free."
status: "published"
publishDate: 2027-01-01
updatedDate: 2027-01-01
author: "dilan-vinod"
category: "how-to-guides"
tags: ["quickbooks csv", "xero csv", "bank statement converter", "accounting"]
featuredImage: "/blog-covers/default.svg"
imageAlt: "Step-by-step guide to importing PDF bank statements into QuickBooks and Xero"
relatedTools: ["bank-statement-converter", "pdf-splitter", "pdf-merger"]
relatedArticles: ["convert-bank-statement-pdf-to-csv-without-uploading", "how-to-reduce-pdf-file-size"]
references:
  - title: "QuickBooks Online: Format CSV files in Excel to get bank transactions"
    url: "https://quickbooks.intuit.com/learn-support/en-us/help-article/bank-transactions/format-csv-files-excel-get-bank-transactions/L3F6f5c7Q_US_en_US"
faqs:
  - question: "What CSV columns does QuickBooks Online require?"
    answer: "QuickBooks Online accepts a 3-column CSV (Date, Description, Amount) where expenses are negative numbers and deposits are positive numbers, or a 4-column CSV with separate Credit and Debit columns."
  - question: "What CSV columns does Xero require for bank statement imports?"
    answer: "Xero requires *Date and *Amount (negative for spent, positive for received), and optionally accepts Payee, Description, Reference, and Check Number."
---

Both **QuickBooks Online** and **Xero** require bank transactions in CSV, QBO, or OFX format—neither lets you upload a raw PDF bank statement directly.

If you are catching up historical bookkeeping or reconciling an account whose bank feed disconnected, you can convert your PDF statements into exact QuickBooks or Xero CSV templates in under a minute.

## Part 1: Convert & Import into QuickBooks Online

1. Open the free [PDF Bank Statement to QuickBooks CSV](/tools/pdf-bank-statement-to-quickbooks/) tool.
2. Drop your digital PDF bank statement(s) into the browser. Everything is parsed locally with zero server upload.
3. Verify that withdrawals show negative amounts (`-120.50`) and deposits show positive amounts (`+1500.00`). If any row is inverted, click the **Flip Debit / Credit** icon.
4. Click **QuickBooks CSV** to download a clean 3-column CSV (`Date, Description, Amount`).
5. In **QuickBooks Online**:
   - Go to **Transactions → Bank transactions**.
   - Click the dropdown next to **Link account** and choose **Upload from file**.
   - Select your downloaded CSV, pick the target bank account, and map **Date**, **Description**, and **Amount** (1-column format).
   - Review the preview rows and click **Import**.

## Part 2: Convert & Import into Xero

1. Open the free [PDF Bank Statement to Xero CSV](/tools/pdf-bank-statement-to-xero/) tool.
2. Drop your PDF statement(s) and check the extracted rows and net cash-flow totals.
3. Click **Xero CSV** to download a pre-mapped CSV with Xero's standard headers: `*Date, *Amount, Payee, Description, Reference`.
4. In **Xero**:
   - Go to **Accounting → Bank accounts**.
   - Click **Manage Account → Import a Statement**.
   - Upload your downloaded `_xero.csv` file. Because the headers match Xero's template, columns auto-map immediately.
   - Confirm the date format and click **Save**.

## Common Import Errors (and How to Avoid Them)

- **Duplicate transactions:** Check the last reconciled transaction date in QuickBooks or Xero and remove overlapping rows in the FixLanka preview table before exporting.
- **Currency symbols in amount columns:** Both QuickBooks and Xero prefer plain signed decimals (`-45.20`, `1250.00`) without `$` or `£` symbols. FixLanka's QuickBooks and Xero exports format numbers cleanly as plain signed decimals automatically.
- **Summary lines accidentally imported:** Always verify that "Opening Balance", "Closing Balance", or "Total Debits" rows are excluded so your bank balance reconciles to the penny.
