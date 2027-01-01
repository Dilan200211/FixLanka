import type { ToolDefinition, ToolCategory } from '../types/tool';

export const TOOLS: ToolDefinition[] = [
  // 1. EXIF Metadata Viewer
  {
    id: 'exif-metadata-viewer',
    slug: 'exif-metadata-viewer',
    name: 'EXIF Metadata Viewer',
    category: 'security-tools',
    secondaryCategories: ['image-tools', 'file-tools'],
    description:
      'Inspect full EXIF, IPTC, XMP, camera specs, and GPS coordinates from your photos directly inside your browser without uploading files.',
    shortDescription: 'View full EXIF, camera settings, and GPS metadata from images.',
    icon: 'Camera',
    keywords: ['exif viewer', 'photo metadata', 'gps location', 'camera settings', 'iptc', 'xmp'],
    primaryKeyword: 'EXIF Metadata Viewer',
    secondaryKeywords: ['view photo metadata', 'check image exif online', 'photo gps viewer', 'exif reader'],
    longTailKeywords: [
      'how to check exif metadata in a photo without uploading',
      'view camera shutter speed and iso from jpg online',
      'check if a photo contains gps coordinates',
    ],
    questionKeywords: ['how do I see hidden metadata in a photo', 'what exif data does my phone save'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['image/jpeg', 'image/tiff', 'image/png', 'image/webp'],
    supportedOutputTypes: ['application/json', 'text/plain'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['exif-privacy-cleaner', 'ai-metadata-inspector', 'image-compressor'],
    relatedArticles: ['what-is-exif-data-and-why-it-matters', 'how-to-remove-metadata-from-images'],
    seoTitle: 'EXIF Metadata Viewer — Inspect Photo GPS & Camera Tags',
    seoDescription:
      'Inspect camera settings, ISO, focal length, timestamps, and GPS coordinates in JPEG, PNG, TIFF, and WebP photos locally in your browser with zero uploads.',
    instructions: [
      'Select or drag & drop an image file (JPEG, PNG, TIFF, or WebP).',
      'The file is parsed locally in browser memory without server upload.',
      'Explore categorized sections: Camera & Lens, Exposure & Capture, GPS Location, and Technical tags.',
      'Copy metadata as structured JSON or download the full metadata report.',
    ],
    featuresList: [
      'Extracts camera make, model, lens, aperture, shutter speed, and ISO',
      'Detects GPS latitude, longitude, and elevation with instant map link',
      'Parses IPTC and XMP extended tags',
      'Zero server upload with 100% in-browser binary parsing',
    ],
    examples: [
      {
        title: 'Audit a smartphone photo before sharing',
        input: 'IMG_2041.jpg (4.2 MB, captured on mobile)',
        output: 'Reveals GPS coordinates, capture timestamp, f/1.8 aperture, and device model in JSON or table view.',
      },
      {
        title: 'Export camera settings for photography review',
        input: 'landscape_raw_export.jpg',
        output: 'Downloadable metadata.json containing focal length (35mm), shutter speed (1/250s), and ISO 100.',
      },
    ],
    faqs: [
      {
        question: 'Are my images uploaded to any server?',
        answer:
          'No. FixLanka Tools reads and parses image binary headers completely within your browser memory. Your files never leave your device.',
      },
      {
        question: 'Which image formats contain EXIF metadata?',
        answer: 'JPEG, TIFF, and WebP formats commonly contain EXIF data. PNG images may include IPTC or XMP chunks.',
      },
    ],
    privacyNotice:
      'Your image is processed strictly in your local browser sandbox. No file content or metadata is transmitted or stored remotely.',
  },

  // 2. EXIF Privacy Cleaner
  {
    id: 'exif-privacy-cleaner',
    slug: 'exif-privacy-cleaner',
    name: 'EXIF Privacy Cleaner',
    category: 'security-tools',
    secondaryCategories: ['image-tools'],
    description:
      'Scrub sensitive GPS location coordinates, camera serial numbers, and personal device information before publishing images online.',
    shortDescription: 'Remove GPS coordinates, device info, and private EXIF data.',
    icon: 'ShieldOff',
    keywords: ['exif remover', 'remove gps', 'scrub photo metadata', 'privacy cleaner', 'anonymize image'],
    primaryKeyword: 'EXIF Privacy Cleaner',
    secondaryKeywords: ['remove exif data online', 'remove gps from photo', 'strip photo metadata', 'exif remover'],
    longTailKeywords: [
      'remove location data from photos before posting online',
      'strip exif metadata from jpg without uploading',
      'how to delete camera serial number from image',
    ],
    questionKeywords: ['how do I remove gps location from a picture', 'does stripping exif reduce quality'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['image/jpeg', 'image/png', 'image/webp'],
    supportedOutputTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxFileSize: 31457280,
    maxFileSizeFormatted: '30 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['exif-metadata-viewer', 'ai-metadata-inspector', 'image-compressor'],
    relatedArticles: ['how-to-remove-metadata-from-images', 'what-is-exif-data-and-why-it-matters'],
    seoTitle: 'EXIF Privacy Cleaner — Remove Photo GPS & Device Tags',
    seoDescription:
      'Safely remove GPS coordinates, camera serial numbers, and personal EXIF metadata from images locally in your browser without uploading files.',
    instructions: [
      'Upload an image to inspect its embedded personal metadata tags.',
      'Review detected privacy flags (such as GPS coordinates or device identifiers).',
      'Select your desired output format and compression quality.',
      'Click "Clean & Download Sanitized Image" to generate a clean version.',
    ],
    featuresList: [
      'Removes GPS latitude, longitude, and altitude tags',
      'Strips camera serial number, owner name, and software identifiers',
      'Preserves visual orientation and transparency',
      'Provides before-and-after file size and metadata verification',
    ],
    examples: [
      {
        title: 'Sanitize a marketplace listing photo',
        input: 'bike_for_sale.jpg containing home GPS coordinates',
        output: 'Clean JPEG with 0 GPS tags and 0 device identifiers while preserving image dimensions.',
      },
      {
        title: 'Lossless metadata removal via PNG export',
        input: 'scanned_id_card.jpg',
        output: 'Re-encoded PNG without EXIF software or scanner metadata.',
      },
    ],
    faqs: [
      {
        question: 'Does cleaning metadata alter image quality?',
        answer:
          'Re-encoding into JPEG may slightly adjust compression. You can select maximum quality (100%) or choose PNG/WebP to minimize any visual loss.',
      },
      {
        question: 'Does this strip C2PA Content Credentials?',
        answer:
          'Re-encoding strips standard EXIF tags. If an image contains cryptographic C2PA provenance signatures, re-encoding will invalidate them; the tool clearly notifies you when provenance manifests are present.',
      },
    ],
    privacyNotice: 'Sanitization happens purely in browser memory. The original file is never overwritten on your device.',
  },

  // 3. AI Metadata & C2PA Inspector
  {
    id: 'ai-metadata-inspector',
    slug: 'ai-metadata-inspector',
    name: 'AI Metadata & C2PA Inspector',
    category: 'security-tools',
    secondaryCategories: ['image-tools'],
    description:
      'Detect AI generation markers, generator software signatures, and inspect C2PA Content Credentials manifests in images locally.',
    shortDescription: 'Inspect C2PA Content Credentials and AI generator markers.',
    icon: 'Fingerprint',
    keywords: ['c2pa inspector', 'ai metadata', 'content credentials', 'midjourney metadata', 'dalle tags'],
    primaryKeyword: 'C2PA Content Credentials Inspector',
    secondaryKeywords: ['ai image metadata checker', 'inspect c2pa manifest', 'check if image has ai tags'],
    longTailKeywords: [
      'inspect c2pa content credentials in jpg and png locally',
      'check iptc digitalSourceType and ai generator tags in photos',
      'how to verify image provenance metadata in browser',
    ],
    questionKeywords: ['how do I check if an image has c2pa metadata', 'does missing ai metadata prove human origin'],
    searchIntent: 'informational-utility',
    supportedInputTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/tiff'],
    supportedOutputTypes: ['application/json'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['exif-metadata-viewer', 'exif-privacy-cleaner'],
    relatedArticles: ['what-is-exif-data-and-why-it-matters', 'how-to-remove-metadata-from-images'],
    seoTitle: 'AI Metadata & C2PA Inspector — Check Image Provenance',
    seoDescription:
      'Inspect C2PA Content Credentials JUMBF manifests, IPTC digitalSourceType assertions, and AI generator tags in images locally with zero uploads.',
    instructions: [
      'Drop an image into the inspector.',
      'The engine searches for JUMBF (C2PA) manifest boxes and IPTC/XMP generative AI tags.',
      'Review the evidence card detailing detected claims, generators, and software signatures.',
      'Inspect signing details and detection limitations clearly.',
    ],
    featuresList: [
      'Detects JUMBF (C2PA / CAI) Content Credentials boxes',
      'Identifies known generator tags in IPTC and XMP metadata',
      'Inspects IPTC DigitalSourceType and software assertions',
      'Reports detection scope honestly without false human-authorship claims',
    ],
    examples: [
      {
        title: 'Verify Content Credentials on a news graphic',
        input: 'editorial_photo.jpg with embedded C2PA JUMBF box',
        output: 'Displays detected C2PA claim generator, assertions, and JSON summary.',
      },
      {
        title: 'Inspect social download with stripped headers',
        input: 'recompressed_social.jpg',
        output: 'Reports no AI metadata found while clarifying that platforms often strip headers on upload.',
      },
    ],
    faqs: [
      {
        question: 'Does a missing AI tag prove an image was taken by a human?',
        answer:
          'No. AI metadata can be stripped or omitted by editing software or social platforms. A lack of AI markers is not proof of human authorship.',
      },
      {
        question: 'Can this tool remove invisible watermarks like SynthID?',
        answer:
          'No. FixLanka Tools does not provide tools to evade or remove invisible provenance watermarks or bypass platform AI labels.',
      },
    ],
    privacyNotice: 'Analyzed entirely in your browser. No image data or provenance claims are sent to remote servers.',
  },

  // 4. Image Compressor
  {
    id: 'image-compressor',
    slug: 'image-compressor',
    name: 'Image Compressor',
    category: 'image-tools',
    description:
      'Compress JPEG, WebP, and PNG images locally with adjustable quality and instant before/after byte savings calculation.',
    shortDescription: 'Compress JPEG, WebP, and PNG photos locally with zero uploads.',
    icon: 'Minimize2',
    keywords: ['image compressor', 'reduce photo size', 'compress jpg', 'shrink png', 'webp compressor'],
    primaryKeyword: 'Image Compressor',
    secondaryKeywords: ['compress image online', 'free image compressor', 'reduce image size', 'compress jpg', 'compress png'],
    longTailKeywords: [
      'compress images online without losing quality',
      'reduce jpg file size for free without uploading',
      'shrink photos for whatsapp and email in browser',
    ],
    questionKeywords: ['how to reduce image size for websites', 'what quality setting is best for jpeg compression'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['image/jpeg', 'image/png', 'image/webp'],
    supportedOutputTypes: ['image/jpeg', 'image/webp', 'image/png'],
    maxFileSize: 31457280,
    maxFileSizeFormatted: '30 MB',
    acceptsMultipleFiles: true,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['image-resizer', 'image-converter', 'exif-privacy-cleaner'],
    relatedArticles: ['how-to-compress-images-without-losing-quality', 'best-image-formats-jpg-png-webp-avif'],
    seoTitle: 'Free Image Compressor — Shrink JPG, PNG & WebP Locally',
    seoDescription:
      'Compress JPEG, PNG, and WebP images locally in your browser with adjustable quality, batch processing, and before/after file size comparison. Zero uploads.',
    instructions: [
      'Choose or drag & drop one or multiple images.',
      'Adjust the quality slider to balance image size and visual fidelity.',
      'Preview the compressed file size and percentage reduction.',
      'Download individual images or batch download all compressed results.',
    ],
    featuresList: [
      'Adjustable compression quality from 1% to 100%',
      'Batch processing of multiple files at once',
      'Before-and-after byte savings and reduction percentage',
      '100% browser-based compression with zero server uploads',
    ],
    examples: [
      {
        title: 'Compress a hero photograph for a blog post',
        input: 'hero_camera.jpg (4.5 MB, 4000x3000 px)',
        output: 'Output at 80% quality in WebP or JPEG drops to under 450 KB while preserving sharp detail.',
      },
      {
        title: 'Batch shrink photos for email attachments',
        input: '5 smartphone JPEGs totaling 22 MB',
        output: 'Compressed batch ready for standard 25 MB email attachment limits.',
      },
    ],
    faqs: [
      {
        question: 'What is the recommended compression quality?',
        answer:
          'A quality level between 75% and 85% typically reduces JPEG or WebP file size substantially with minimal visible quality loss.',
      },
    ],
    privacyNotice: 'All compression operations execute locally in your browser memory.',
  },

  // 5. Image Resizer
  {
    id: 'image-resizer',
    slug: 'image-resizer',
    name: 'Image Resizer',
    category: 'image-tools',
    description:
      'Resize image dimensions by width and height, percentage, or standard resolution presets with aspect ratio locking.',
    shortDescription: 'Resize image dimensions by pixel, percentage, or preset.',
    icon: 'Scaling',
    keywords: ['image resizer', 'resize photo', 'scale image', 'change picture dimensions'],
    primaryKeyword: 'Image Resizer',
    secondaryKeywords: ['resize image online', 'photo resizer', 'change image dimensions', 'scale photo pixels'],
    longTailKeywords: [
      'resize image by exact pixels without losing aspect ratio',
      'scale photo to 1080p or 50 percent locally in browser',
      'free online image resizer with no file upload',
    ],
    questionKeywords: ['how do I resize a photo without stretching it', 'will downscaling make an image blurry'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    supportedOutputTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxFileSize: 31457280,
    maxFileSizeFormatted: '30 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['image-compressor', 'image-converter', 'social-media-image-resizer'],
    relatedArticles: ['how-to-compress-images-without-losing-quality', 'best-image-formats-jpg-png-webp-avif'],
    seoTitle: 'Free Image Resizer — Scale Photos by Pixels or Presets',
    seoDescription:
      'Resize JPEG, PNG, and WebP dimensions by exact pixels, percentage, or presets with aspect ratio lock. Fast client-side scaling with zero uploads.',
    instructions: [
      'Upload an image to inspect its current pixel dimensions.',
      'Enter new width and height values, or choose a percentage or preset.',
      'Keep aspect ratio lock enabled to avoid visual distortion.',
      'Preview the resized image and click Download.',
    ],
    featuresList: [
      'Exact pixel dimension controls with aspect ratio lock',
      'Quick scaling presets (25%, 50%, 75%, 200%)',
      'High-quality Canvas interpolation',
      'Customizable output format (JPEG, PNG, WebP)',
    ],
    examples: [
      {
        title: 'Resize a 4K screenshot for documentation',
        input: 'dashboard_3840x2160.png',
        output: 'Scaled down to 1280x720 px with locked 16:9 ratio for crisp web embedding.',
      },
      {
        title: 'Create a 512x512 square avatar',
        input: 'portrait_2048x2048.jpg',
        output: 'Exact 512x512 px WebP or PNG ready for profile uploads.',
      },
    ],
    faqs: [
      {
        question: 'Will resizing my image make it blurry?',
        answer:
          'Downscaling preserves clarity. Upscaling beyond the original dimensions may cause soft edges because new pixel data is interpolated.',
      },
    ],
    privacyNotice: 'Zero server uploads. Processed purely in browser canvas memory.',
  },

  // 6. Image Format Converter
  {
    id: 'image-converter',
    slug: 'image-converter',
    name: 'Image Format Converter',
    category: 'image-tools',
    secondaryCategories: ['converter-tools'],
    description:
      'Convert images between PNG, JPEG, and modern WebP formats in browser memory with verified MIME types and magic byte checks.',
    shortDescription: 'Convert between PNG, JPEG, and WebP formats client-side.',
    icon: 'RefreshCw',
    keywords: ['image converter', 'png to jpg', 'jpg to webp', 'convert photo format', 'webp to png'],
    primaryKeyword: 'Image Format Converter',
    secondaryKeywords: ['png to jpg', 'jpg to webp', 'webp to png', 'convert image format online'],
    longTailKeywords: [
      'convert png and jpg to webp online without uploading',
      'convert transparent png to jpg with custom background color',
      'free batch image format converter in browser',
    ],
    questionKeywords: ['how to convert images to webp online', 'what happens to transparency when converting png to jpg'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp'],
    supportedOutputTypes: ['image/png', 'image/jpeg', 'image/webp'],
    maxFileSize: 31457280,
    maxFileSizeFormatted: '30 MB',
    acceptsMultipleFiles: true,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['image-compressor', 'image-resizer'],
    relatedArticles: ['how-to-convert-images-to-webp', 'best-image-formats-jpg-png-webp-avif'],
    seoTitle: 'Free Image Converter — Convert PNG, JPG & WebP Locally',
    seoDescription:
      'Convert PNG, JPEG, WebP, GIF, and BMP images in your browser with genuine binary encoding, transparency fill options, and zero server uploads.',
    instructions: [
      'Select or drop one or multiple images.',
      'Select your target format (PNG, JPEG, or WebP).',
      'Adjust background fill color for transparent images converting to JPEG.',
      'Download your converted files instantly.',
    ],
    featuresList: [
      'Converts to PNG, JPEG, and WebP',
      'Handles alpha transparency with custom fill color options',
      'Validates genuine binary file signatures (magic bytes)',
      'Zero server upload for total confidentiality',
    ],
    examples: [
      {
        title: 'Convert website PNG assets to WebP',
        input: 'product_shot.png (1.8 MB)',
        output: 'Converted product_shot.webp for smaller web payloads and faster LCP.',
      },
      {
        title: 'Flatten transparent PNG logo to white-background JPEG',
        input: 'logo_transparent.png',
        output: 'Clean logo.jpg filled with #ffffff behind transparent alpha pixels.',
      },
    ],
    faqs: [
      {
        question: 'Does this tool just rename the file extension?',
        answer:
          'No. The tool decodes the raw image bitmap and encodes it using the target format encoder, producing genuine binary files.',
      },
    ],
    privacyNotice: 'Conversion is performed entirely on your device.',
  },

  // 7. PDF Merger
  {
    id: 'pdf-merger',
    slug: 'pdf-merger',
    name: 'PDF Merger',
    category: 'file-tools',
    description:
      'Combine multiple PDF documents into a single organized file. Reorder files in browser memory without uploading sensitive records.',
    shortDescription: 'Combine multiple PDF files into one document in browser memory.',
    icon: 'FilePlus',
    keywords: ['merge pdf', 'combine pdf', 'join pdf documents', 'pdf combiner'],
    primaryKeyword: 'PDF Merger',
    secondaryKeywords: ['merge pdf online', 'combine pdf files', 'join pdf documents', 'free pdf combiner'],
    longTailKeywords: [
      'combine multiple pdf files into one without uploading',
      'merge confidential pdf contracts safely in browser',
      'reorder and join pdf documents for free',
    ],
    questionKeywords: ['is it safe to merge confidential pdfs online', 'how do I combine two pdf files on my phone'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['application/pdf'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: true,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['pdf-splitter', 'pdf-compressor'],
    relatedArticles: ['how-to-reduce-pdf-file-size'],
    seoTitle: 'Free PDF Merger — Combine PDF Files Privately Online',
    seoDescription:
      'Merge multiple PDF documents into one file directly in your browser using pdf-lib. Reorder documents easily with zero server uploads.',
    instructions: [
      'Select two or more PDF documents.',
      'Use the up/down controls to arrange files in the desired order.',
      'Click "Merge PDFs" to assemble the combined document.',
      'Download the final merged PDF immediately.',
    ],
    featuresList: [
      'Merge multiple PDF documents client-side',
      'Interactive file reordering controls',
      'Reads and displays page counts for each file',
      'Local PDF assembly via pdf-lib',
    ],
    examples: [
      {
        title: 'Assemble a job application packet',
        input: 'resume.pdf (2 pages) + cover_letter.pdf (1 page) + portfolio.pdf (4 pages)',
        output: 'Single ordered 7-page PDF ready to submit.',
      },
      {
        title: 'Combine monthly invoices for accounting',
        input: 'invoice_oct.pdf + invoice_nov.pdf',
        output: 'Combined PDF assembled locally without sending financial data to a server.',
      },
    ],
    faqs: [
      {
        question: 'Is it safe to merge confidential contracts here?',
        answer:
          'Yes. FixLanka Tools executes PDF operations locally in your browser memory. Your files are never sent over the internet to any server.',
      },
    ],
    privacyNotice: 'Processed strictly in local browser memory. Files are never transmitted.',
  },

  // 8. PDF Splitter
  {
    id: 'pdf-splitter',
    slug: 'pdf-splitter',
    name: 'PDF Splitter',
    category: 'file-tools',
    description:
      'Extract specific pages or page ranges from a PDF document into a newly generated, clean PDF file locally.',
    shortDescription: 'Extract specific pages or page ranges from any PDF document.',
    icon: 'Split',
    keywords: ['split pdf', 'extract pdf pages', 'separate pdf', 'pdf page extractor'],
    primaryKeyword: 'PDF Splitter',
    secondaryKeywords: ['split pdf online', 'extract pages from pdf', 'pdf page extractor', 'separate pdf pages'],
    longTailKeywords: [
      'extract specific page ranges from pdf without uploading',
      'save selected pages from a large pdf in browser',
      'split pdf by custom page numbers like 1-3, 5, 8-10',
    ],
    questionKeywords: ['how do I extract non-consecutive pages from a pdf', 'can I split a pdf without uploading it'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['application/pdf'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['pdf-merger', 'pdf-compressor'],
    relatedArticles: ['how-to-reduce-pdf-file-size'],
    seoTitle: 'Free PDF Splitter — Extract PDF Pages in Your Browser',
    seoDescription:
      'Extract custom page ranges (e.g. 1-3, 5, 8-10) or single pages from PDF documents locally in browser memory with zero uploads.',
    instructions: [
      'Upload the PDF document you want to split.',
      'Review the total page count displayed by the tool.',
      'Enter the pages or range you wish to extract (e.g., 1-4, 7, 10-12).',
      'Click "Extract Pages" and download your newly created PDF.',
    ],
    featuresList: [
      'Supports range syntax (e.g., "1-5, 8, 11-14")',
      'Interactive page selection controls',
      'Accurate page count and structure parsing',
      '100% private in-browser document generation',
    ],
    examples: [
      {
        title: 'Extract signed signature pages from a contract',
        input: 'agreement_24pages.pdf, range "1, 22-24"',
        output: 'New 4-page PDF containing only the cover and signature pages.',
      },
      {
        title: 'Pull one chapter from a study handbook',
        input: 'handbook.pdf, range "15-28"',
        output: 'Clean 14-page study excerpt PDF.',
      },
    ],
    faqs: [
      {
        question: 'Can I extract non-consecutive pages?',
        answer: 'Yes. Simply type comma-separated numbers and ranges, such as "1, 3, 5-8".',
      },
    ],
    privacyNotice: 'Document parsing occurs in browser memory. No data is sent to a server.',
  },

  // 9. PDF Compressor
  {
    id: 'pdf-compressor',
    slug: 'pdf-compressor',
    name: 'PDF Compressor',
    category: 'file-tools',
    description:
      'Optimize PDF file size by deduplicating objects and compressing internal streams without third-party server exposure.',
    shortDescription: 'Optimize PDF file size with client-side object stream compression.',
    icon: 'FileArchive',
    keywords: ['compress pdf', 'reduce pdf size', 'shrink pdf', 'pdf optimizer'],
    primaryKeyword: 'PDF Compressor',
    secondaryKeywords: ['compress pdf online', 'reduce pdf file size', 'shrink pdf', 'pdf optimizer'],
    longTailKeywords: [
      'reduce pdf file size locally without uploading sensitive files',
      'compress pdf object streams in browser for free',
      'why do some scanned pdfs not compress much',
    ],
    questionKeywords: ['how to reduce pdf file size without losing text quality', 'why did my scanned pdf stay the same size'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['application/pdf'],
    maxFileSize: 41943040,
    maxFileSizeFormatted: '40 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['pdf-merger', 'pdf-splitter'],
    relatedArticles: ['how-to-reduce-pdf-file-size'],
    seoTitle: 'Free PDF Compressor — Reduce PDF File Size Locally',
    seoDescription:
      'Optimize PDF size client-side using object stream compression while preserving crisp text and vector fidelity. Zero server uploads.',
    instructions: [
      'Upload a PDF file to analyze its structural overhead.',
      'Select compression level (Standard or Maximum Stream Optimization).',
      'Click "Compress PDF" to process streams in browser memory.',
      'Review the byte reduction and download your optimized PDF.',
    ],
    featuresList: [
      'Object stream deduplication and recompression',
      'Calculates accurate before and after byte savings',
      'Preserves vector fidelity and text searchability',
      'No server uploads for complete confidentiality',
    ],
    examples: [
      {
        title: 'Optimize an uncompressed report exported from design tools',
        input: 'annual_report_uncompressed.pdf (8.4 MB)',
        output: 'Stream-compressed PDF with smaller object overhead and crisp searchable text.',
      },
      {
        title: 'Inspect pre-compressed scan behavior',
        input: 'already_compressed_scan.pdf',
        output: 'Shows exact byte difference transparently so you keep whichever version is smaller.',
      },
    ],
    faqs: [
      {
        question: 'Why do some PDFs not shrink significantly?',
        answer:
          'PDFs that already consist mostly of pre-compressed scanned JPEG images or linearized streams cannot be substantially compressed without downsampling embedded bitmaps.',
      },
    ],
    privacyNotice: 'Optimized purely in local browser memory.',
  },

  // 10. Video to GIF
  {
    id: 'video-to-gif',
    slug: 'video-to-gif',
    name: 'Video to GIF',
    category: 'converter-tools',
    description:
      'Convert video clips (MP4, WebM, MOV) into animated GIFs locally with start/end time trimming, FPS, and width controls.',
    shortDescription: 'Convert video clips into animated GIFs with trim and FPS controls.',
    icon: 'Film',
    keywords: ['video to gif', 'mp4 to gif', 'make animated gif', 'gif maker'],
    primaryKeyword: 'Video to GIF Converter',
    secondaryKeywords: ['mp4 to gif', 'convert video to gif online', 'webm to gif', 'free gif maker'],
    longTailKeywords: [
      'convert mp4 clip to animated gif in browser without uploading',
      'trim video and export 10 fps gif for documentation',
      'mov to gif converter with width and frame rate control',
    ],
    questionKeywords: ['why are animated gifs larger than mp4 videos', 'what fps should I use for a documentation gif'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['video/mp4', 'video/webm', 'video/quicktime'],
    supportedOutputTypes: ['image/gif'],
    maxFileSize: 104857600,
    maxFileSizeFormatted: '100 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['audio-extractor', 'image-compressor'],
    relatedArticles: ['how-to-compress-images-without-losing-quality'],
    seoTitle: 'Free Video to GIF Converter — MP4 & WebM to GIF Online',
    seoDescription:
      'Convert MP4, WebM, and MOV clips into animated GIFs locally in your browser with start/end trim, FPS, and width scaling. Zero uploads.',
    instructions: [
      'Upload a video clip (MP4, WebM, or MOV).',
      'Set the start and end time markers for the segment you want to animate.',
      'Choose your frame rate (5 to 20 FPS) and target width.',
      'Click "Generate GIF", preview the animation, and download.',
    ],
    featuresList: [
      'Interactive video playback scrubber for precision trimming',
      'Configurable frame rates (5, 10, 15, 20 fps) and resolutions',
      'Real-time encoding progress percentage indicator',
      'Instant GIF playback preview before download',
    ],
    examples: [
      {
        title: 'Create a lightweight UI walkthrough GIF',
        input: 'screen_recording.mp4 (00:02 to 00:06, 10 FPS, 640 px width)',
        output: 'Smooth 4-second GIF89a animation suitable for GitHub READMEs or support tickets.',
      },
      {
        title: 'Extract a short reaction clip from MOV',
        input: 'clip.mov (3 seconds at 15 FPS)',
        output: 'Looping animated GIF encoded in browser memory.',
      },
    ],
    faqs: [
      {
        question: 'Why are GIFs larger than videos?',
        answer:
          'GIF is a legacy format without inter-frame temporal compression. Keeping the duration short (under 6 seconds) and FPS around 10 to 15 produces optimal file sizes.',
      },
    ],
    privacyNotice: 'Processed on your computer using HTML5 Video and Canvas encoding.',
  },

  // 11. Audio Extractor
  {
    id: 'audio-extractor',
    slug: 'audio-extractor',
    name: 'Audio Extractor',
    category: 'converter-tools',
    secondaryCategories: ['file-tools'],
    description:
      'Extract audio tracks from video files into uncompressed WAV audio directly on your device without uploading large videos.',
    shortDescription: 'Extract pristine audio tracks from videos right in your browser.',
    icon: 'Music',
    keywords: ['extract audio from video', 'video to wav', 'audio ripper', 'mp4 to audio'],
    primaryKeyword: 'Audio Extractor from Video',
    secondaryKeywords: ['extract audio from video online', 'mp4 to wav converter', 'save audio from video', 'video audio extractor'],
    longTailKeywords: [
      'extract wav audio from mp4 video without uploading',
      'save audio track from webm or mov locally in browser',
      'extract sound from large video file on device',
    ],
    questionKeywords: ['how to extract audio from a video without uploading it', 'what format does the audio extractor export'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
    supportedOutputTypes: ['audio/wav'],
    maxFileSize: 104857600,
    maxFileSizeFormatted: '100 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['video-to-gif'],
    relatedArticles: ['how-to-calculate-file-sizes-and-storage-units'],
    seoTitle: 'Audio Extractor — Extract WAV Audio from Video Locally',
    seoDescription:
      'Extract clean WAV audio tracks from MP4, WebM, MOV, and MKV video files locally via the Web Audio API without uploading gigabytes to a server.',
    instructions: [
      'Upload a video file containing an audio track.',
      'The browser decodes the audio track using Web Audio API.',
      'Preview the extracted audio in the built-in media player.',
      'Click "Download Audio File" to save the WAV track.',
    ],
    featuresList: [
      'Decodes multi-channel audio directly from video containers',
      'Uncompressed PCM WAV audio export',
      'Built-in audio player preview before download',
      'Zero data upload over the internet',
    ],
    examples: [
      {
        title: 'Save a spoken lecture audio track from MP4',
        input: 'lecture_recording.mp4 (45 MB)',
        output: 'Standalone audio.wav ready for offline listening or transcription.',
      },
      {
        title: 'Extract clean audio from a screen capture',
        input: 'demo_capture.webm',
        output: 'Uncompressed WAV track decoded via browser Web Audio API.',
      },
    ],
    faqs: [
      {
        question: 'Does this require uploading my video to a cloud server?',
        answer:
          'No. The audio stream is decoded directly by your browser using the HTML5 Web Audio API, saving bandwidth and protecting your privacy.',
      },
    ],
    privacyNotice: 'Extracted purely inside your browser memory.',
  },

  // 12. AI Prompt Optimizer
  {
    id: 'ai-prompt-optimizer',
    slug: 'ai-prompt-optimizer',
    name: 'AI Prompt Optimizer',
    category: 'text-tools',
    description:
      'Transform rough prompt drafts into structured instructions with role context, constraints, and formatting rules for LLMs and image generators.',
    shortDescription: 'Structure AI prompts with context, constraints, and clarity.',
    icon: 'Wand2',
    keywords: ['prompt optimizer', 'prompt engineering', 'chatgpt prompt helper', 'midjourney prompt enhancer'],
    primaryKeyword: 'AI Prompt Optimizer',
    secondaryKeywords: ['prompt improver', 'structured prompt builder', 'llm prompt optimizer', 'ai prompt generator'],
    longTailKeywords: [
      'structure rough prompts for chatgpt claude and gemini locally',
      'rule based ai prompt optimizer without api keys',
      'improve coding and writing prompts with constraints',
    ],
    questionKeywords: ['does this prompt optimizer send prompts to an external api', 'how do I structure a better ai prompt'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['text/plain'],
    supportedOutputTypes: ['text/plain'],
    maxFileSize: 1048576,
    maxFileSizeFormatted: '1 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['word-counter', 'ai-metadata-inspector'],
    relatedArticles: ['essential-free-online-tools-for-productivity'],
    seoTitle: 'AI Prompt Optimizer — Structure Better Prompts Locally',
    seoDescription:
      'Turn vague drafts into structured AI prompts with role context, constraints, and output formats locally in your browser without external API calls.',
    instructions: [
      'Enter your initial draft idea or prompt.',
      'Select your target domain (Coding, Writing, Image Generation, Research, or Reasoning).',
      'Customize role, tone, and constraint parameters.',
      'Click "Optimize Prompt" and copy the structured output to your clipboard.',
    ],
    featuresList: [
      'Templates for Coding, Copywriting, Image Generation, and Research',
      'Adds explicit constraints, boundary conditions, and output format',
      'One-click clipboard copy and Markdown formatting',
      'Works offline with zero external API fees',
    ],
    examples: [
      {
        title: 'Refine a vague coding request',
        input: '"write a script to rename files"',
        output: 'Structured prompt specifying language, error handling, dry-run flag, and edge-case constraints.',
      },
      {
        title: 'Structure a technical article brief',
        input: '"explain base64 encoding"',
        output: 'Prompt with audience level, section outline, and factual accuracy constraints.',
      },
    ],
    faqs: [
      {
        question: 'Does this call an external paid AI model?',
        answer:
          'No. The optimizer uses deterministic rule-based prompt engineering templates and heuristics inside your browser.',
      },
    ],
    privacyNotice: 'Your prompt text is never saved or transmitted to any third party.',
  },

  // 13. JSON Formatter & Validator
  {
    id: 'json-formatter',
    slug: 'json-formatter',
    name: 'JSON Formatter & Validator',
    category: 'developer-tools',
    description:
      'Format, validate, beautify, and minify JSON payloads locally with exact syntax error line and column detection.',
    shortDescription: 'Beautify, validate, and minify JSON with syntax error detection.',
    icon: 'Braces',
    keywords: ['json formatter', 'json validator', 'beautify json', 'minify json', 'json lint'],
    primaryKeyword: 'JSON Formatter & Validator',
    secondaryKeywords: ['format json online', 'json validator', 'beautify json', 'minify json'],
    longTailKeywords: [
      'validate and beautify json with line and column error detection',
      'format sensitive api json payload locally in browser',
      'minify json for production without server upload',
    ],
    questionKeywords: ['how to find a syntax error in json', 'is it safe to paste api payloads into a json formatter'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/json', 'text/plain'],
    supportedOutputTypes: ['application/json'],
    maxFileSize: 10485760,
    maxFileSizeFormatted: '10 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['base64-encoder-decoder', 'meta-tag-generator'],
    relatedArticles: ['how-to-format-and-validate-json-online', 'base64-encoding-explained'],
    seoTitle: 'JSON Formatter & Validator — Beautify & Lint JSON Locally',
    seoDescription:
      'Format, minify, and validate JSON data in your browser with line and column error highlighting, key counts, and zero server uploads.',
    instructions: [
      'Paste your raw JSON into the editor or upload a .json file.',
      'Select your desired indentation (2 spaces, 4 spaces, or compact minify).',
      'Syntax errors are automatically highlighted with precise error positions.',
      'Copy the clean JSON or download it as a .json file.',
    ],
    featuresList: [
      'Instant validation with exact line and column error indicators',
      '2-space, 4-space, and tab indentation options',
      'One-click JSON minification for production payloads',
      'Displays key count, node depth, and raw byte size metrics',
    ],
    examples: [
      {
        title: 'Catch a trailing comma in config.json',
        input: '{"name": "fixlanka", "port": 4321,}',
        output: 'Highlights exact syntax error line/column before you deploy.',
      },
      {
        title: 'Minify a formatted API fixture',
        input: 'Pretty-printed 4-space JSON (14.2 KB)',
        output: 'Compact single-line JSON with whitespace stripped.',
      },
    ],
    faqs: [
      {
        question: 'Can I format sensitive API responses or config files in JSON?',
        answer:
          'Yes. FixLanka Tools does not log or transmit your data. All parsing and formatting run locally in JavaScript memory.',
      },
    ],
    privacyNotice: 'Your JSON data remains strictly inside your browser tab.',
  },

  // 14. Base64 Encoder / Decoder
  {
    id: 'base64-encoder-decoder',
    slug: 'base64-encoder-decoder',
    name: 'Base64 Encoder / Decoder',
    category: 'developer-tools',
    secondaryCategories: ['converter-tools'],
    description:
      'Safely encode and decode UTF-8 text and binary files to and from Base64 strings without character corruption.',
    shortDescription: 'Encode and decode UTF-8 text and files with Base64 safely.',
    icon: 'Binary',
    keywords: ['base64 encoder', 'base64 decoder', 'base64 to text', 'utf8 base64', 'data uri'],
    primaryKeyword: 'Base64 Encoder & Decoder',
    secondaryKeywords: ['base64 encode online', 'base64 decode utf8', 'text to base64', 'file to data uri'],
    longTailKeywords: [
      'encode and decode utf8 unicode text to base64 without corruption',
      'convert small image or svg to base64 data uri locally',
      'url safe base64 encoder and decoder in browser',
    ],
    questionKeywords: ['why does btoa fail on unicode emojis', 'what is url-safe base64 encoding'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['text/plain', '*/*'],
    supportedOutputTypes: ['text/plain'],
    maxFileSize: 10485760,
    maxFileSizeFormatted: '10 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['json-formatter', 'password-generator'],
    relatedArticles: ['base64-encoding-explained', 'how-to-format-and-validate-json-online'],
    seoTitle: 'Base64 Encoder & Decoder — UTF-8 Safe Online Tool',
    seoDescription:
      'Encode and decode UTF-8 text, emojis, URL-safe Base64 strings, and file Data URIs locally in your browser with TextEncoder and zero uploads.',
    instructions: [
      'Select whether you want to Encode or Decode.',
      'Type or paste your text into the input field, or upload a small file.',
      'Toggle URL-safe encoding mode if passing strings in query parameters.',
      'Copy your encoded Base64 string or decoded output with one click.',
    ],
    featuresList: [
      'UTF-8 safe encoding via TextEncoder and TextDecoder',
      'URL-safe Base64 mode (- and _ substitution)',
      'Real-time encoding as you type',
      'File-to-Base64 Data URI converter mode',
    ],
    examples: [
      {
        title: 'Encode Unicode text safely',
        input: 'Hello FixLanka 🚀',
        output: 'SGVsbG8gRml4TGFua2Eg8J+agA== (round-trips back cleanly with UTF-8)',
      },
      {
        title: 'Generate a URL-safe token payload',
        input: '{"scope":"read+write"} with URL-safe toggle enabled',
        output: 'Base64url output replacing + and / with - and _.',
      },
    ],
    faqs: [
      {
        question: 'Why do standard atob/btoa functions corrupt emojis and foreign characters?',
        answer:
          'Standard browser btoa() treats input as Latin-1. FixLanka Tools uses modern TextEncoder to ensure full UTF-8 Unicode compatibility.',
      },
    ],
    privacyNotice: 'Executed in browser memory. Nothing is sent to any server.',
  },

  // 15. Meta Tag Generator
  {
    id: 'meta-tag-generator',
    slug: 'meta-tag-generator',
    name: 'Meta Tag Generator',
    category: 'developer-tools',
    description:
      'Generate complete SEO meta tags, Open Graph (OG) tags, Twitter Cards, and robots directives with live SERP and social previews.',
    shortDescription: 'Generate Open Graph, Twitter Cards, and SEO meta tags with live preview.',
    icon: 'Tag',
    keywords: ['meta tag generator', 'open graph generator', 'twitter card preview', 'seo meta tags', 'serp preview'],
    primaryKeyword: 'Meta Tag Generator',
    secondaryKeywords: ['open graph tag generator', 'seo meta tags generator', 'google serp preview tool'],
    longTailKeywords: [
      'generate html meta tags and open graph cards with live preview',
      'check seo title and meta description character length',
      'create twitter summary large image card tags',
    ],
    questionKeywords: ['what is the ideal length for title and meta description tags', 'which open graph tags are required'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['text/plain'],
    supportedOutputTypes: ['text/html'],
    maxFileSize: 1048576,
    maxFileSizeFormatted: '1 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['social-post-preview', 'word-counter'],
    relatedArticles: ['essential-free-online-tools-for-productivity'],
    seoTitle: 'Free Meta Tag Generator — SEO & Open Graph Preview',
    seoDescription:
      'Generate HTML SEO meta tags, Open Graph tags, Twitter Cards, and robots directives with live Google SERP snippet preview locally in your browser.',
    instructions: [
      'Fill in your webpage title, description, canonical URL, and social image.',
      'Toggle robots indexing directives (index, follow, noarchive).',
      'Review the live Google Search snippet and social card previews.',
      'Click "Copy HTML Meta Tags" and paste them inside your HTML <head> tag.',
    ],
    featuresList: [
      'Generates standard SEO, Open Graph, and Twitter Card metadata',
      'Live Google Search result snippet preview',
      'Character count indicators for title and description lengths',
      'One-click ready-to-paste HTML code output',
    ],
    examples: [
      {
        title: 'Prepare head tags for a product launch page',
        input: 'Title (54 chars), Description (148 chars), Canonical URL, OG image URL',
        output: 'Complete <title>, <meta>, <link rel="canonical">, og:*, and twitter:* HTML snippet.',
      },
      {
        title: 'Mark an internal page noindex',
        input: 'Robots toggle set to noindex, nofollow',
        output: 'Outputs <meta name="robots" content="noindex, nofollow" />.',
      },
    ],
    faqs: [
      {
        question: 'What is the optimal length for title and description tags?',
        answer:
          'Keep titles around 50 to 60 characters and descriptions around 140 to 160 characters so search snippets remain clear and readable.',
      },
    ],
    privacyNotice: 'All data entered remains strictly in your browser.',
  },

  // 16. Social Media Image Resizer
  {
    id: 'social-media-image-resizer',
    slug: 'social-media-image-resizer',
    name: 'Social Media Image Resizer',
    category: 'image-tools',
    description:
      'Resize and crop images to exact dimensions for YouTube, Instagram, X (Twitter), Facebook, and LinkedIn banners and posts.',
    shortDescription: 'Resize photos for YouTube, Instagram, X, Facebook, and LinkedIn.',
    icon: 'Maximize',
    keywords: ['social media image resizer', 'youtube thumbnail size', 'instagram square resizer', 'twitter banner size'],
    primaryKeyword: 'Social Media Image Resizer',
    secondaryKeywords: ['youtube thumbnail resizer', 'instagram image resizer', 'linkedin banner resizer'],
    longTailKeywords: [
      'resize photos for youtube thumbnail 1280x720 and instagram 1080x1350',
      'crop or pad images for linkedin cover and x header locally',
      'free social media graphic resizer without watermark',
    ],
    questionKeywords: ['what size is a youtube thumbnail or instagram portrait post', 'should I use cover crop or contain padding'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['image/jpeg', 'image/png', 'image/webp'],
    supportedOutputTypes: ['image/png', 'image/jpeg'],
    maxFileSize: 31457280,
    maxFileSizeFormatted: '30 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['social-post-preview', 'image-resizer', 'image-compressor'],
    relatedArticles: ['how-to-compress-images-without-losing-quality', 'best-image-formats-jpg-png-webp-avif'],
    seoTitle: 'Social Media Image Resizer — YouTube, IG & X Presets',
    seoDescription:
      'Resize and crop images for YouTube thumbnails, Instagram posts, X headers, Facebook covers, and LinkedIn banners locally with zero uploads.',
    instructions: [
      'Upload the graphic or photo you want to prepare.',
      'Select your target social platform and format preset.',
      'Choose fitting mode (Cover crop or Contain with padding).',
      'Preview the result and download your optimized social graphic.',
    ],
    featuresList: [
      'Presets for YouTube, Instagram, X (Twitter), Facebook, and LinkedIn',
      'Contain vs. Cover aspect ratio handling with background color selection',
      'High-quality Canvas pixel scaling',
      'Instant PNG or JPEG download',
    ],
    examples: [
      {
        title: 'Prepare a YouTube thumbnail',
        input: '1920x1080 capture -> YouTube Thumbnail preset (1280x720)',
        output: 'Exact 1280x720 PNG/JPEG ready for YouTube Studio.',
      },
      {
        title: 'Fit a wide graphic into an Instagram Portrait post',
        input: 'landscape_banner.png -> Instagram Portrait (1080x1350) in Contain mode',
        output: 'Centered 1080x1350 graphic with matched background fill and no cropped text.',
      },
    ],
    faqs: [
      {
        question: 'Are the platform preset dimensions up to date?',
        answer:
          'Yes. Presets cover common platform guidelines such as YouTube Thumbnail (1280x720) and Instagram Post (1080x1080 / 1080x1350).',
      },
    ],
    privacyNotice: 'Zero server uploads. Processed purely in browser canvas memory.',
  },

  // 17. Social Post Preview
  {
    id: 'social-post-preview',
    slug: 'social-post-preview',
    name: 'Social Post Preview',
    category: 'text-tools',
    description:
      'Preview how your social posts will look on X (Twitter), LinkedIn, Facebook, and Instagram before publishing.',
    shortDescription: 'Preview your posts for X, LinkedIn, Facebook, and Instagram.',
    icon: 'Eye',
    keywords: ['social post preview', 'twitter post simulator', 'linkedin post preview', 'facebook preview'],
    primaryKeyword: 'Social Post Preview Simulator',
    secondaryKeywords: ['x post preview', 'linkedin post preview tool', 'instagram caption preview'],
    longTailKeywords: [
      'preview social media post copy and image before publishing',
      'check character count limit for x linkedin and instagram',
      'test desktop and mobile social feed layout locally',
    ],
    questionKeywords: ['how will my linkedin or x post look on mobile', 'what is the character limit on x and linkedin'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['text/plain', 'image/*'],
    supportedOutputTypes: ['text/plain'],
    maxFileSize: 10485760,
    maxFileSizeFormatted: '10 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['social-media-image-resizer', 'meta-tag-generator'],
    relatedArticles: ['essential-free-online-tools-for-productivity'],
    seoTitle: 'Social Post Preview — X, LinkedIn & Instagram Simulator',
    seoDescription:
      'Simulate how social posts, attachments, and character counts appear across X (Twitter), LinkedIn, Facebook, and Instagram locally before publishing.',
    instructions: [
      'Select the social media platform you want to preview.',
      'Enter your display name, username handle, and post text.',
      'Optionally attach a local image preview.',
      'Inspect desktop and mobile feed layout previews before posting.',
    ],
    featuresList: [
      'Visual feed layouts for X (Twitter), LinkedIn, Facebook, and Instagram',
      'Live character counters with platform limit warnings',
      'Supports local image attachments without server upload',
      'Desktop and mobile feed width toggles',
    ],
    examples: [
      {
        title: 'Check line breaks in a LinkedIn announcement',
        input: 'Draft product update with 3 short paragraphs and 16:9 image',
        output: 'Live feed card showing fold truncation and image framing.',
      },
      {
        title: 'Verify a thread opener fits within 280 characters',
        input: '272-character draft for X',
        output: 'Live counter turns green with 8 characters remaining.',
      },
    ],
    faqs: [
      {
        question: 'Is this an official platform preview?',
        answer:
          'This tool provides a visual approximation based on public feed layout styles to help you review copy and imagery before publishing.',
      },
    ],
    privacyNotice: 'Previewed locally in browser DOM. No post drafts are saved.',
  },

  // 18. Password Generator
  {
    id: 'password-generator',
    slug: 'password-generator',
    name: 'Password Generator',
    category: 'security-tools',
    description:
      'Generate cryptographically strong passwords locally using window.crypto.getRandomValues() with bit entropy estimation.',
    shortDescription: 'Generate cryptographically strong passwords locally with zero tracking.',
    icon: 'Key',
    keywords: ['password generator', 'random password', 'strong password', 'secure password generator'],
    primaryKeyword: 'Cryptographic Password Generator',
    secondaryKeywords: ['strong password generator', 'random password generator', 'secure password maker'],
    longTailKeywords: [
      'generate strong random password locally with web crypto api',
      'create 24 character password excluding ambiguous characters',
      'offline password generator with entropy score',
    ],
    questionKeywords: ['how to generate a strong password', 'what makes a password secure'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: [],
    supportedOutputTypes: ['text/plain'],
    maxFileSize: 0,
    maxFileSizeFormatted: 'N/A',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['qr-code-generator', 'base64-encoder-decoder'],
    relatedArticles: ['how-to-generate-strong-passwords', 'what-makes-a-password-secure'],
    seoTitle: 'Free Password Generator — Cryptographic & 100% Private',
    seoDescription:
      'Generate strong random passwords locally using window.crypto.getRandomValues(). Customize length, character sets, and entropy with zero tracking.',
    instructions: [
      'Select your desired password length (8 to 128 characters).',
      'Toggle character options: uppercase, lowercase, numbers, and special symbols.',
      'Optionally exclude ambiguous characters (such as l, 1, I, O, 0).',
      'Click "Generate Password" and copy it to your password manager.',
    ],
    featuresList: [
      'Powered by window.crypto.getRandomValues() for cryptographic randomness',
      'Configurable length from 8 to 128 characters',
      'Bit entropy calculation and password strength grading',
      'Zero storage, transmission, or logging',
    ],
    examples: [
      {
        title: 'Create a high-entropy database or admin password',
        input: 'Length 24, uppercase + lowercase + numbers + symbols',
        output: 'Random 24-character string with ~150+ bits of entropy.',
      },
      {
        title: 'Generate a readable Wi-Fi or PIN-friendly key',
        input: 'Length 16, ambiguous characters excluded (no l/1/I/0/O)',
        output: 'Unambiguous random password easy to type manually.',
      },
    ],
    faqs: [
      {
        question: 'Can FixLanka Tools see my generated password?',
        answer:
          'Never. The password is generated entirely on your device using the browser native crypto API. It is never logged or sent across any network.',
      },
    ],
    privacyNotice:
      'Generated completely in client-side memory using Web Cryptography API. Passwords are never saved, tracked, or transmitted.',
  },

  // 19. QR Code Generator
  {
    id: 'qr-code-generator',
    slug: 'qr-code-generator',
    name: 'QR Code Generator',
    category: 'converter-tools',
    description:
      'Generate custom static QR codes for URLs, plain text, Wi-Fi credentials, and contacts locally with instant PNG and SVG export.',
    shortDescription: 'Create high-res QR codes for URLs, text, Wi-Fi, and contacts.',
    icon: 'QrCode',
    keywords: ['qr code generator', 'create qr code', 'wifi qr code', 'free qr generator', 'svg qr code'],
    primaryKeyword: 'QR Code Generator',
    secondaryKeywords: ['free qr code maker', 'wifi qr code generator', 'svg qr code generator', 'static qr code'],
    longTailKeywords: [
      'create non-expiring static qr code for wifi and urls',
      'generate vector svg qr code locally in browser',
      'custom color qr code generator with png export',
    ],
    questionKeywords: ['do static qr codes ever expire', 'how do I create a wifi qr code for guests'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['text/plain'],
    supportedOutputTypes: ['image/png', 'image/svg+xml'],
    maxFileSize: 1048576,
    maxFileSizeFormatted: '1 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['password-generator', 'word-counter'],
    relatedArticles: ['essential-free-online-tools-for-productivity'],
    seoTitle: 'Free QR Code Generator — Static PNG & SVG Export',
    seoDescription:
      'Create non-expiring static QR codes for URLs, plain text, Wi-Fi networks, and contacts locally in your browser with instant PNG and SVG download.',
    instructions: [
      'Select data type: Website URL, Plain Text, or Wi-Fi Network.',
      'Enter the content you want encoded.',
      'Choose your error correction level (L, M, Q, H) and customize colors.',
      'Download your QR code in crisp vector SVG or high-res PNG format.',
    ],
    featuresList: [
      'Supports URLs, raw text, Wi-Fi credentials, and contact info',
      'Four error correction levels (Low, Medium, Quartile, High)',
      'Custom foreground and background color pickers',
      'Instant vector SVG and raster PNG downloads',
    ],
    examples: [
      {
        title: 'Create a guest Wi-Fi QR code',
        input: 'SSID: GuestNet, Security: WPA/WPA2',
        output: 'Encodes standard WIFI:T:WPA;S:GuestNet;P:...;; payload as printable SVG.',
      },
      {
        title: 'Export a crisp vector QR for print flyers',
        input: 'https://fixlanka.com/ with Error Correction H',
        output: 'Scalable SVG file ready for print layouts at any DPI.',
      },
    ],
    faqs: [
      {
        question: 'Do these QR codes expire?',
        answer:
          'No. These are standard static QR codes. They directly encode your destination text or URL and work indefinitely without subscriptions or tracking redirects.',
      },
    ],
    privacyNotice: 'Generated purely in your browser without tracking or intermediary redirects.',
  },

  // 20. Word & Character Counter
  {
    id: 'word-counter',
    slug: 'word-counter',
    name: 'Word & Character Counter',
    category: 'text-tools',
    description:
      'Live text statistics: count words, characters with and without spaces, sentences, paragraphs, and estimated reading and speaking times.',
    shortDescription: 'Live word, character, sentence, paragraph & reading time counter.',
    icon: 'FileText',
    keywords: ['word counter', 'character counter', 'reading time calculator', 'sentence counter', 'text stats'],
    primaryKeyword: 'Word & Character Counter',
    secondaryKeywords: ['word counter online', 'character count tool', 'reading time calculator', 'sentence counter'],
    longTailKeywords: [
      'count words and characters without spaces in browser',
      'calculate article reading time and speaking time',
      'private word counter that does not store text',
    ],
    questionKeywords: ['how is article reading time calculated', 'how many characters fit in a meta description'],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['text/plain'],
    supportedOutputTypes: ['text/plain'],
    maxFileSize: 5242880,
    maxFileSizeFormatted: '5 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['ai-prompt-optimizer', 'meta-tag-generator'],
    relatedArticles: ['essential-free-online-tools-for-productivity'],
    seoTitle: 'Word & Character Counter — Live Text Stats & Reading Time',
    seoDescription:
      'Count words, characters with and without spaces, sentences, paragraphs, and reading or speaking time instantly in your browser with zero tracking.',
    instructions: [
      'Type or paste your text into the text area.',
      'Watch statistics update instantly in real time.',
      'Inspect word count, character count, sentences, paragraphs, and reading time.',
      'Use the copy or clear buttons to manage your text.',
    ],
    featuresList: [
      'Real-time counters for words, characters, sentences, and paragraphs',
      'Calculates estimated reading time (200 wpm) and speaking time (130 wpm)',
      'Distinguishes characters with spaces and without spaces',
      'One-click text copy and clear controls',
    ],
    examples: [
      {
        title: 'Verify a 155-character meta description',
        input: 'Draft SEO summary pasted into editor',
        output: 'Shows exact character count with spaces so snippets stay concise.',
      },
      {
        title: 'Time a 5-minute presentation script',
        input: '650-word speech draft',
        output: 'Reports ~5 min speaking time at 130 words per minute.',
      },
    ],
    faqs: [
      {
        question: 'How is reading time calculated?',
        answer:
          'Reading time is calculated using an average reading speed of 200 words per minute, and speaking time at 130 words per minute.',
      },
    ],
    privacyNotice: 'Your text is never sent over any network or stored on any server.',
  },
  // 21. Images to PDF Converter
  {
    id: 'images-to-pdf',
    slug: 'images-to-pdf',
    name: 'Images to PDF Converter',
    category: 'file-tools',
    secondaryCategories: ['image-tools', 'converter-tools'],
    description:
      'Combine JPG, PNG, and WebP photos into a single PDF document with custom page sizes (A4, US Letter, or Fit Image) and margins directly in your browser.',
    shortDescription: 'Convert JPG, PNG, and WebP photos into one PDF locally with zero uploads.',
    icon: 'FileImage',
    keywords: [
      'jpg to pdf',
      'images to pdf',
      'png to pdf',
      'convert photo to pdf',
      'combine images into pdf',
      'free jpg to pdf without uploading',
    ],
    primaryKeyword: 'Images to PDF Converter',
    secondaryKeywords: ['jpg to pdf online', 'png to pdf converter', 'combine photos to pdf'],
    longTailKeywords: [
      'convert jpg and png photos to pdf without uploading',
      'combine multiple images into one a4 pdf offline',
    ],
    questionKeywords: [
      'how do I convert photos to pdf without uploading them',
      'is it safe to convert id photos to pdf online',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['image/jpeg', 'image/png', 'image/webp'],
    supportedOutputTypes: ['application/pdf'],
    maxFileSize: 30 * 1024 * 1024,
    maxFileSizeFormatted: '30 MB per image',
    acceptsMultipleFiles: true,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['pdf-merger', 'pdf-compressor', 'image-compressor'],
    relatedArticles: ['how-to-reduce-pdf-file-size', 'how-to-compress-images-without-losing-quality'],
    seoTitle: 'Images to PDF Converter (JPG/PNG) | FixLanka Tools',
    seoDescription:
      'Convert JPG, PNG, and WebP images into a single A4, US Letter, or fit-to-image PDF locally in your browser. 100% private with zero server uploads.',
    instructions: [
      'Drop one or more JPG, PNG, or WebP images into the dropzone.',
      'Reorder images using the up/down arrows and choose A4, US Letter, or Fit Image.',
      'Click Convert to PDF and download your finished document immediately.',
    ],
    featuresList: [
      'Supports JPG, PNG, and WebP photos with automatic orientation fitting',
      'Choose A4, US Letter, or exact Fit-to-Image page sizing with custom margins',
      'Reorder pages visually before generating the PDF',
      '100% client-side pdf-lib processing — safe for IDs, receipts, and contracts',
    ],
    examples: [
      {
        title: 'Scan receipts into one expense PDF',
        input: '5 phone photos (JPG)',
        output: 'Single ordered A4 PDF ready for email or accounting.',
      },
      {
        title: 'Combine ID front & back privately',
        input: '2 PNG photos',
        output: 'Merged PDF created in browser memory without leaving your device.',
      },
    ],
    faqs: [
      {
        question: 'Are my photos uploaded when converting images to PDF?',
        answer:
          'No. Images are embedded into a PDF directly inside your browser using pdf-lib, so sensitive documents like IDs and receipts never leave your device.',
      },
      {
        question: 'Can I mix JPG, PNG, and WebP images in one PDF?',
        answer:
          'Yes. You can add any combination of JPG, PNG, and WebP images and reorder them before generating a single PDF.',
      },
    ],
    privacyNotice: 'All image-to-PDF conversion happens locally in browser memory with zero uploads.',
  },
  // 22. JWT Decoder & Inspector
  {
    id: 'jwt-decoder',
    slug: 'jwt-decoder',
    name: 'JWT Decoder & Inspector',
    category: 'developer-tools',
    secondaryCategories: ['security-tools'],
    description:
      'Decode JSON Web Tokens (JWT) locally in your browser to inspect header fields, payload claims, and expiration timestamps without sending auth tokens over the network.',
    shortDescription: 'Decode JWT headers, payload claims, and expiration locally in your browser.',
    icon: 'KeyRound',
    keywords: [
      'jwt decoder',
      'decode jwt online',
      'jwt parser',
      'jwt inspector',
      'inspect jwt token locally',
      'json web token decoder',
    ],
    primaryKeyword: 'JWT Decoder & Inspector',
    secondaryKeywords: ['decode jwt online', 'jwt payload viewer', 'check jwt expiration'],
    longTailKeywords: [
      'decode json web token locally without sending to server',
      'check jwt exp and iat timestamp in human readable date',
    ],
    questionKeywords: [
      'is it safe to paste a jwt into an online decoder',
      'how do I check if a jwt token is expired',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['text/plain'],
    supportedOutputTypes: ['application/json'],
    maxFileSize: 0,
    maxFileSizeFormatted: 'Text input',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['base64-encoder-decoder', 'json-formatter', 'hash-generator'],
    relatedArticles: ['base64-encoding-explained', 'how-to-format-and-validate-json-online'],
    seoTitle: 'JWT Decoder & Inspector — Offline | FixLanka Tools',
    seoDescription:
      'Decode JSON Web Token (JWT) headers, payload claims, and exp/iat timestamps locally in your browser. Zero server requests so auth tokens stay private.',
    instructions: [
      'Paste any JWT string (with or without a "Bearer " prefix) into the input box.',
      'Inspect the decoded Header JSON, Payload claims, algorithm, and active/expired badge.',
      'Use one-click Copy buttons to copy the formatted Header or Payload JSON.',
    ],
    featuresList: [
      'Full UTF-8 Base64URL decoding for Header and Payload segments',
      'Automatic human-readable conversion for exp and iat Unix timestamps',
      'Instant Active vs Expired status indicator',
      'Zero network calls — safe for staging and production auth tokens',
    ],
    examples: [
      {
        title: 'Debug an expired API access token',
        input: 'Bearer eyJhbGciOiJIUzI1NiIs…',
        output: 'Highlights "Expired" badge with exact local exp date and decoded claims.',
      },
    ],
    faqs: [
      {
        question: 'Does this JWT decoder send my token to a server?',
        answer:
          'Never. Decoding happens entirely inside your browser using JavaScript Base64URL decoding and TextDecoder.',
      },
      {
        question: 'Does decoding a JWT verify its cryptographic signature?',
        answer:
          'No. Decoding inspects the Base64URL header and payload. Signature verification requires the server signing secret or public key.',
      },
    ],
    privacyNotice: 'JWT strings are decoded strictly in browser memory and never leave your tab.',
  },
  // 23. SHA-256 & File Hash Generator
  {
    id: 'hash-generator',
    slug: 'hash-generator',
    name: 'SHA-256 & File Hash Generator',
    category: 'security-tools',
    secondaryCategories: ['developer-tools'],
    description:
      'Generate SHA-256, SHA-512, SHA-384, and SHA-1 cryptographic hashes for text or local files using the browser Web Crypto API, and verify download checksums instantly.',
    shortDescription: 'Generate SHA-256, SHA-512, and file checksums locally with Web Crypto API.',
    icon: 'Hash',
    keywords: [
      'sha256 hash generator',
      'file checksum verifier',
      'sha512 hash online',
      'sha256 file hash',
      'verify checksum online',
      'web crypto hash generator',
    ],
    primaryKeyword: 'SHA-256 & File Hash Generator',
    secondaryKeywords: ['sha256 generator online', 'file hash checker', 'sha512 checksum tool'],
    longTailKeywords: [
      'compute sha256 checksum of local file without uploading',
      'compare expected sha256 hash against downloaded file in browser',
    ],
    questionKeywords: [
      'how do I verify a file sha256 checksum without installing software',
      'what is the difference between sha256 and sha512',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['text/plain', '*/*'],
    supportedOutputTypes: ['text/plain'],
    maxFileSize: 200 * 1024 * 1024,
    maxFileSizeFormatted: '200 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: false,
    relatedTools: ['password-generator', 'base64-encoder-decoder', 'jwt-decoder'],
    relatedArticles: ['what-makes-a-password-secure'],
    seoTitle: 'SHA-256 & File Hash Generator | FixLanka Tools',
    seoDescription:
      'Generate SHA-256, SHA-512, SHA-384, and SHA-1 hashes for text or local files in your browser. Verify file checksums with zero uploads.',
    instructions: [
      'Choose Text Input or File Checksum mode.',
      'Type text or drop any local file to compute SHA-256, SHA-512, SHA-384, and SHA-1 digests.',
      'Optionally paste an expected checksum into the verifier box to confirm an exact match.',
    ],
    featuresList: [
      'Hardware-accelerated Web Crypto API (crypto.subtle.digest)',
      'Computes SHA-256, SHA-512, SHA-384, and SHA-1 simultaneously',
      'Built-in checksum verifier with instant match/mismatch indicator',
      'Uppercase/lowercase hex toggle and one-click copy',
    ],
    examples: [
      {
        title: 'Verify a downloaded installer ISO or ZIP',
        input: 'Drop local file + paste vendor SHA-256 string',
        output: 'Displays green "Exact match (SHA-256)" confirmation locally.',
      },
    ],
    faqs: [
      {
        question: 'Are large files uploaded to compute their SHA-256 hash?',
        answer:
          'No. Files are read directly into browser memory and hashed using your device via the Web Crypto API.',
      },
    ],
    privacyNotice: 'All text and file hashing runs locally via window.crypto.subtle with zero network transmission.',
  },
  // 24. Text Case Converter
  {
    id: 'case-converter',
    slug: 'case-converter',
    name: 'Text Case Converter',
    category: 'text-tools',
    secondaryCategories: ['developer-tools'],
    description:
      'Convert text instantly between UPPERCASE, lowercase, Title Case, Sentence case, camelCase, PascalCase, snake_case, kebab-case, and CONSTANT_CASE with extra-space cleanup.',
    shortDescription: 'Convert text to Title Case, UPPERCASE, camelCase, snake_case, and more.',
    icon: 'CaseSensitive',
    keywords: [
      'case converter',
      'title case converter',
      'uppercase to lowercase',
      'camelcase converter',
      'snake case converter',
      'kebab case converter',
    ],
    primaryKeyword: 'Text Case Converter',
    secondaryKeywords: ['convert uppercase to lowercase', 'title case generator', 'text formatter'],
    longTailKeywords: [
      'convert text to camelCase snake_case and kebab-case online',
      'clean extra spaces and format headings into title case',
    ],
    questionKeywords: [
      'how do I convert accidental caps lock text to sentence case',
      'what is the difference between camelCase and snake_case',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['text/plain'],
    supportedOutputTypes: ['text/plain'],
    maxFileSize: 0,
    maxFileSizeFormatted: 'Text input',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: false,
    relatedTools: ['word-counter', 'ai-prompt-optimizer', 'social-post-preview'],
    relatedArticles: ['essential-free-online-tools-for-productivity'],
    seoTitle: 'Text Case Converter (Title, Upper, Camel) | FixLanka',
    seoDescription:
      'Convert text between UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case, and kebab-case locally in your browser with instant copy.',
    instructions: [
      'Paste or type your text into the editor.',
      'Click any formatting button (Title Case, Sentence case, camelCase, snake_case, etc.).',
      'Copy the converted text or download it as a .txt file.',
    ],
    featuresList: [
      '10 instant text transformations including Title Case, Sentence case, and developer cases',
      'Built-in Trim Extra Spaces cleaner for messy copy-pasted text',
      'Live word, character, and line counter',
      'One-click copy and .txt export — 100% client-side',
    ],
    examples: [
      {
        title: 'Fix accidental CAPS LOCK paragraph',
        input: 'THIS WAS TYPED WITH CAPS LOCK ON.',
        output: 'This was typed with caps lock on.',
      },
      {
        title: 'Convert heading to URL slug',
        input: 'How To Compress Images Online',
        output: 'how-to-compress-images-online (kebab-case)',
      },
    ],
    faqs: [
      {
        question: 'Does the case converter support multi-line variable lists?',
        answer:
          'Yes. Developer transforms like camelCase, snake_case, and kebab-case process each line independently so you can convert lists in bulk.',
      },
    ],
    privacyNotice: 'Text transformations execute locally in JavaScript; nothing is logged or uploaded.',
  },
  // 25. UUID & ULID Generator
  {
    id: 'uuid-generator',
    slug: 'uuid-generator',
    name: 'UUID & ULID Generator',
    category: 'developer-tools',
    secondaryCategories: ['security-tools'],
    description:
      'Generate cryptographically random UUID v4 identifiers and time-sortable ULIDs in bulk (up to 100 at once) using the Web Crypto API, with JSON array and hyphen-free export.',
    shortDescription: 'Generate bulk UUID v4 and sortable ULIDs locally with Web Crypto API.',
    icon: 'Shuffle',
    keywords: [
      'uuid generator',
      'uuid v4 generator',
      'bulk guid generator',
      'ulid generator',
      'random uuid online',
      'crypto random uuid',
    ],
    primaryKeyword: 'UUID & ULID Generator',
    secondaryKeywords: ['guid generator online', 'bulk uuid v4', 'sortable ulid generator'],
    longTailKeywords: [
      'generate 100 random uuid v4 ids as json array online',
      'generate lexicographically sortable ulid in browser',
    ],
    questionKeywords: [
      'what is the difference between uuid v4 and ulid',
      'are browser generated uuid v4 values cryptographically random',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: [],
    supportedOutputTypes: ['text/plain', 'application/json'],
    maxFileSize: 0,
    maxFileSizeFormatted: 'Browser memory',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: false,
    relatedTools: ['password-generator', 'json-formatter', 'hash-generator'],
    relatedArticles: ['how-to-format-and-validate-json-online'],
    seoTitle: 'UUID v4 & ULID Generator (Bulk) | FixLanka Tools',
    seoDescription:
      'Generate up to 100 cryptographically random UUID v4 or time-sortable ULIDs locally in your browser. Export as plain text, uppercase, no-hyphens, or JSON.',
    instructions: [
      'Select UUID v4 or ULID format and set the quantity (1 to 100).',
      'Toggle Uppercase, Remove hyphens, or JSON array output if needed.',
      'Click Copy All or Download to use the generated IDs in your code or database.',
    ],
    featuresList: [
      'Uses native crypto.randomUUID() and crypto.getRandomValues()',
      'Supports both standard UUID v4 and Crockford Base32 time-sortable ULIDs',
      'Bulk generate 1 to 100 IDs with JSON array or plain-text export',
      '100% offline — generated IDs are never logged or transmitted',
    ],
    examples: [
      {
        title: 'Seed database test fixtures',
        input: 'UUID v4 · Quantity 10 · JSON array enabled',
        output: 'Ready-to-paste JSON array of 10 unique RFC 4122 UUID v4 strings.',
      },
    ],
    faqs: [
      {
        question: 'When should I use ULID instead of UUID v4?',
        answer:
          'ULIDs embed a 48-bit millisecond timestamp prefix so they sort chronologically in database indexes, reducing B-tree fragmentation compared to random UUID v4.',
      },
    ],
    privacyNotice: 'All UUIDs and ULIDs are generated locally via your browser CSPRNG.',
  },
  // 26. SVG to PNG & JPG Converter
  {
    id: 'svg-to-png',
    slug: 'svg-to-png',
    name: 'SVG to PNG & JPG Converter',
    category: 'converter-tools',
    secondaryCategories: ['image-tools'],
    description:
      'Convert vector SVG files or raw SVG markup into crisp high-resolution PNG or JPG images at 1×, 2×, 3×, or 4× scale with transparent or solid backgrounds locally.',
    shortDescription: 'Rasterize SVG files or code into crisp 1×–4× PNG or JPG images locally.',
    icon: 'ImageDown',
    keywords: [
      'svg to png',
      'svg to png converter',
      'convert svg to jpg',
      'svg to high res png',
      'svg rasterizer online',
      'vector to png free',
    ],
    primaryKeyword: 'SVG to PNG & JPG Converter',
    secondaryKeywords: ['convert svg to png online', 'svg to jpg converter', 'high resolution svg export'],
    longTailKeywords: [
      'convert svg logo to 4x transparent png without uploading',
      'paste svg code and download as png image in browser',
    ],
    questionKeywords: [
      'how do I convert an svg to a high resolution png without blur',
      'can I keep a transparent background when converting svg to png',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['image/svg+xml'],
    supportedOutputTypes: ['image/png', 'image/jpeg'],
    maxFileSize: 10 * 1024 * 1024,
    maxFileSizeFormatted: '10 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['image-converter', 'image-resizer', 'image-compressor'],
    relatedArticles: ['best-image-formats-jpg-png-webp-avif', 'how-to-convert-images-to-webp'],
    seoTitle: 'SVG to PNG & JPG Converter (4× HD) | FixLanka Tools',
    seoDescription:
      'Convert SVG files or pasted SVG code into crisp 1×–4× PNG or JPG images with transparent or solid backgrounds directly in your browser. Zero uploads.',
    instructions: [
      'Drop an .svg file or paste raw <svg> markup into the editor.',
      'Pick 1×, 2×, 3×, or 4× resolution scale, output format (PNG or JPG), and background.',
      'Click Convert to preview and download your rasterized image instantly.',
    ],
    featuresList: [
      'Crisp 1×, 2×, 3×, and 4× HiDPI scaling up to 8192px',
      'Preserves full alpha transparency for PNG or fills white/dark backgrounds',
      'Accepts both uploaded .svg files and directly pasted SVG code',
      'Zero server uploads — rendered locally on HTML5 Canvas',
    ],
    examples: [
      {
        title: 'Export an SVG brand icon for app stores',
        input: 'logo.svg (256×256) at 4× scale · PNG · Transparent',
        output: 'Sharp 1024×1024 transparent PNG ready for iOS/Android or social profiles.',
      },
    ],
    faqs: [
      {
        question: 'Why does SVG to PNG look sharper when exported at 2× or 4×?',
        answer:
          'Because SVG is mathematically scalable vector data, rasterizing it at 2×–4× on Canvas renders clean anti-aliased edges before saving pixels.',
      },
    ],
    privacyNotice: 'SVG files and markup are rasterized locally in your browser canvas with zero uploads.',
  },

  // 27. Sinhala & Singlish AI Captions Generator
  {
    id: 'sinhala-captions',
    slug: 'sinhala-captions',
    name: 'Sinhala Captions Generator',
    category: 'converter-tools',
    secondaryCategories: ['text-tools'],
    description:
      'Auto-generate Sinhala Unicode, mixed Sinhala+English, and Singlish captions for TikTok, Reels, YouTube Shorts, and videos with viral styles, Sinhala fonts, SRT/VTT/ASS export, and in-browser burned-in video export.',
    shortDescription: 'AI Sinhala & Singlish video captions, viral styles, SRT export & video burn-in.',
    icon: 'Captions',
    keywords: [
      'sinhala captions',
      'sinhala subtitle generator',
      'singlish captions',
      'sinhala auto captions',
      'tiktok sinhala captions',
      'reels sinhala subtitles',
      'srt sinhala',
      'burn sinhala subtitles',
    ],
    primaryKeyword: 'Sinhala Captions Generator',
    secondaryKeywords: [
      'auto sinhala subtitles online',
      'singlish video captions',
      'sinhala reels caption maker',
      'sinhala srt generator',
    ],
    longTailKeywords: [
      'how to add sinhala captions to tiktok and reels automatically',
      'generate sinhala and english mixed subtitles from video',
      'burn sinhala unicode subtitles into video online',
    ],
    questionKeywords: [
      'how do I generate sinhala captions for videos automatically',
      'can I export sinhala srt files for capcut and premiere pro',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['video/mp4', 'video/webm', 'video/quicktime', 'audio/mpeg', 'audio/wav', 'audio/mp4'],
    supportedOutputTypes: ['video/mp4', 'video/webm', 'text/plain', 'text/vtt'],
    maxFileSize: 157286400,
    maxFileSizeFormatted: '150 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['audio-extractor', 'video-to-gif', 'social-media-image-resizer'],
    seoTitle: 'Sinhala Captions Generator — AI Sinhala & Singlish Subtitles',
    seoDescription:
      'Generate Sinhala Unicode, mixed Sinhala+English, and Singlish captions with AI. Style with Sinhala fonts, export SRT/VTT/ASS, or burn into video.',
    instructions: [
      'Upload a video or audio file (MP4, WebM, MOV, MP3, or WAV up to 150 MB).',
      'Choose your script style (Mixed Sinhala+English, Sinhala Unicode, Romanized Singlish, or English) and pacing.',
      'Click "Generate AI Captions" using your free starter credits, or import an existing SRT/VTT file for free.',
      'Fine-tune wording, timestamps, Sinhala fonts, and karaoke highlights with live video preview.',
      'Download UTF-8 SRT/VTT/ASS subtitle files or burn styled captions directly into your video in-browser.',
    ],
    featuresList: [
      'AI transcription for Sinhala Unicode, natural Sri Lankan mixed Sinhala+English, Singlish, and English',
      '5 free starter AI credits on verified account signup (1 credit = 1 min); manual/SRT mode always free',
      'Curated Sinhala Google Fonts (Noto Sans Sinhala, Gemunu Libre, Yaldevi, Abhaya Libre) & viral presets',
      'Lossless UTF-8 SRT, VTT, and styled ASS export plus 100% client-side burned-in video rendering',
    ],
    examples: [
      {
        title: 'Auto-caption a 45-second Sri Lankan TikTok / Reel',
        input: 'tech_review_reel.mp4 (45s spoken Sinhala + English)',
        output: 'Uses 1 credit → 14 short-form mixed Sinhala+English cues with Reels Karaoke pill highlight & burned-in video.',
      },
      {
        title: 'Export Sinhala SRT for CapCut or Premiere Pro',
        input: 'vlog_clip.mp4 (2m 10s)',
        output: 'UTF-8 BOM .srt file with clean Sinhala Unicode that imports without broken characters.',
      },
    ],
    faqs: [
      {
        question: 'How does the free quota and credit system work?',
        answer:
          'Every verified FixLanka account receives 5 free AI caption credits (1 credit = 1 minute of audio, rounded up). Manual editing, importing SRT/VTT files, styling, and burning captions into video are always 100% free (0 credits). When you need more AI minutes, you can top up paid credits that never expire.',
      },
      {
        question: 'Does it support mixed Sinhala and English (Singlish)?',
        answer:
          'Yes. You can choose Mixed Sinhala+English (writes Sinhala in Unicode and keeps English words in English), pure Sinhala Unicode, Romanized Singlish, or English translation.',
      },
      {
        question: 'Are my full videos uploaded to your servers?',
        answer:
          'No. Your video stays in your browser for preview and burned-in rendering. Only a compact 16 kHz mono speech audio track is sent transiently to Gemini AI when you click Generate AI Captions, and it is never stored.',
      },
    ],
    privacyNotice:
      'Video playback, caption styling, and burned-in video export run 100% inside your browser. For AI transcription, only a temporary speech audio track is processed and never stored.',
  },

  // 28. Bank Statement PDF to CSV & Excel Converter
  {
    id: 'bank-statement-converter',
    slug: 'bank-statement-converter',
    name: 'Bank Statement PDF to CSV & Excel',
    category: 'file-tools',
    secondaryCategories: ['converter-tools', 'security-tools'],
    description:
      'Convert bank statement and invoice PDFs into clean CSV, Excel, QuickBooks, and Xero spreadsheets 100% locally in your browser with zero file uploads.',
    shortDescription: 'Convert PDF bank statements to CSV, Excel, QuickBooks & Xero locally.',
    icon: 'FileSpreadsheet',
    keywords: [
      'bank statement pdf to csv',
      'convert bank statement to excel',
      'pdf bank statement converter',
      'quickbooks csv converter',
      'xero bank statement csv',
      'private bank statement parser',
    ],
    primaryKeyword: 'Bank Statement PDF to CSV Converter',
    secondaryKeywords: [
      'convert bank statement pdf to excel',
      'pdf to quickbooks csv',
      'bank statement to xero csv',
      'extract transactions from pdf',
    ],
    longTailKeywords: [
      'convert pdf bank statement to csv without uploading to server',
      'extract bank transactions from pdf into quickbooks format',
      'batch convert monthly bank statements to excel privately',
    ],
    questionKeywords: [
      'how to convert a bank statement pdf to csv safely',
      'is it safe to upload bank statements to online converters',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['text/csv', 'application/vnd.ms-excel'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: true,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['pdf-redactor', 'pdf-merger', 'pdf-splitter'],
    relatedArticles: [
      'convert-bank-statement-pdf-to-csv-without-uploading',
      'import-pdf-bank-statements-into-quickbooks-and-xero',
      'how-to-reduce-pdf-file-size',
    ],
    seoTitle: 'Bank Statement PDF to CSV & Excel — Private Local Converter',
    seoDescription:
      'Convert PDF bank statements into clean CSV, Excel, QuickBooks, and Xero files directly in your browser. Zero server uploads for maximum financial privacy.',
    instructions: [
      'Drop one or more digital bank statement PDFs into the converter.',
      'FixLanka extracts dates, descriptions, debits, credits, and running balances locally in your browser.',
      'Review, filter, edit descriptions/categories, or flip debit/credit signs in the interactive table.',
      'Export to Standard CSV, Excel (.xls), QuickBooks CSV, or Xero CSV for free with no page limits.',
    ],
    featuresList: [
      '100% client-side PDF parsing — your financial statements never touch external servers',
      'Smart date, debit/credit column, currency, and running balance detection',
      'Interactive spreadsheet preview with inline editing and auto-categorization',
      'One-click exports for Standard CSV, Excel, QuickBooks, and Xero',
    ],
    examples: [
      {
        title: 'Monthly bookkeeping import for QuickBooks',
        input: 'chase_statement_march.pdf (4 pages, 84 transactions)',
        output: 'Clean Date, Description, Amount CSV formatted for direct QuickBooks Online import.',
      },
      {
        title: 'Batch quarterly tax prep',
        input: 'jan.pdf, feb.pdf, mar.pdf (combined in one session)',
        output: 'Unified Excel workbook with auto-categorized expenses and cash-flow totals.',
      },
    ],
    faqs: [
      {
        question: 'Are my bank statements uploaded to a server?',
        answer:
          'Never. All PDF text extraction, transaction parsing, and CSV/Excel generation happen strictly inside your browser memory. Your financial data never leaves your computer.',
      },
      {
        question: 'Is this Bank Statement PDF to CSV converter really free?',
        answer:
          'Yes — 100% free with no registration, no watermarks, and no page limits. You can convert single or multiple PDF statements into Standard CSV, Excel (.xls), QuickBooks CSV, and Xero CSV directly in your browser.',
      },
      {
        question: 'Does this work with scanned image PDFs?',
        answer:
          'This tool is optimized for digital text-based PDFs downloaded directly from online banking portals (Chase, Bank of America, Barclays, HSBC, Revolut, Wise, etc.). Scanned paper statements without an embedded text layer require OCR first.',
      },
    ],
    privacyNotice:
      'Your bank statements are parsed strictly inside local browser memory. Zero financial records or PDFs are uploaded or stored remotely.',
  },

  // 29. True PDF Redactor & PII Scrubber
  {
    id: 'pdf-redactor',
    slug: 'pdf-redactor',
    name: 'True PDF Redactor & PII Scrubber',
    category: 'security-tools',
    secondaryCategories: ['file-tools'],
    description:
      'Permanently redact confidential text, emails, SSNs, phone numbers, credit cards, and IBANs from PDFs locally in your browser by flattening pixels and stripping all underlying text and metadata.',
    shortDescription: 'Permanently blackout sensitive PDF data & auto-scrub PII locally.',
    icon: 'ShieldAlert',
    keywords: [
      'redact pdf online',
      'permanently blackout pdf',
      'pdf pii redactor',
      'remove sensitive info from pdf',
      'gdpr pdf redaction',
      'blackout text in pdf permanently',
    ],
    primaryKeyword: 'True PDF Redactor & PII Scrubber',
    secondaryKeywords: [
      'redact pdf without uploading',
      'permanent pdf blackout tool',
      'auto redact ssn email phone pdf',
      'strip hidden text from pdf',
    ],
    longTailKeywords: [
      'how to permanently redact a pdf so text cannot be copied',
      'redact confidential legal pdf without uploading to cloud',
      'auto detect and redact pii in pdf documents locally',
    ],
    questionKeywords: [
      'does drawing a black box in pdf actually redact text',
      'how do I permanently remove sensitive information from a pdf',
    ],
    searchIntent: 'transactional-utility',
    supportedInputTypes: ['application/pdf'],
    supportedOutputTypes: ['application/pdf', 'application/json'],
    maxFileSize: 52428800,
    maxFileSizeFormatted: '50 MB',
    acceptsMultipleFiles: false,
    processingMode: 'client',
    availabilityStatus: 'available',
    featured: true,
    relatedTools: ['bank-statement-converter', 'exif-privacy-cleaner', 'pdf-compressor'],
    relatedArticles: [
      'does-drawing-a-black-box-in-pdf-actually-hide-text',
      'remove-personal-information-pii-from-pdf-before-sharing',
      'how-to-reduce-pdf-file-size',
    ],
    seoTitle: 'True PDF Redactor & PII Scrubber — Permanent Local Blackout',
    seoDescription:
      'Permanently redact confidential PDFs locally with zero uploads. Auto-detect emails, SSNs, phones, cards, and IBANs, then flatten pages to strip hidden text.',
    instructions: [
      'Drop any confidential PDF contract, HR record, or legal document.',
      'Click and drag directly on the page to draw manual redaction boxes, or run the Auto-PII Scanner to detect emails, phones, SSNs, cards, IBANs, and custom keywords.',
      'Review and toggle any detected items page by page.',
      'Export the permanently flattened PDF (plus an optional JSON compliance audit certificate).',
    ],
    featuresList: [
      'True permanent redaction: rasterizes pages and strips underlying text & PDF metadata',
      'Auto-detects Emails, Phone Numbers, SSNs, Luhn-verified Credit Cards, IBANs, IP addresses, and custom names',
      '100% browser-local execution — confidential documents never leave your device',
      'Optional downloadable JSON Redaction Audit Certificate for legal & GDPR records',
    ],
    examples: [
      {
        title: 'Sanitize an HR or legal contract before sharing',
        input: 'employment_agreement.pdf (6 pages containing SSN, phone, and salary)',
        output: 'Flattened PDF with all PII permanently burned out and zero copyable underlying text.',
      },
      {
        title: 'Journalist or FOIA document release',
        input: 'internal_memo.pdf with custom source names',
        output: 'Redacted PDF with custom keyword matches scrubbed + timestamped audit JSON.',
      },
    ],
    faqs: [
      {
        question: 'Why is this called "True" PDF redaction?',
        answer:
          'Many basic PDF editors only draw a black rectangle on top of text, meaning anyone can still highlight, copy, or extract the hidden text underneath. FixLanka renders each page to pixels, burns the opaque redaction masks directly into the image, rebuilds a brand-new PDF with zero text layer, and strips all document metadata.',
      },
      {
        question: 'Are my confidential PDFs uploaded to FixLanka servers?',
        answer:
          'No. Every step—PDF rendering, PII pattern detection, pixel flattening, and export—runs strictly inside your local browser memory.',
      },
      {
        question: 'Is this PDF redaction tool completely free?',
        answer:
          'Yes — 100% free with no account required, no watermarks, and no page limits. Manual redaction, Auto-PII scanning, multi-page permanent flattening, and JSON compliance audit certificates are all free to use.',
      },
    ],
    privacyNotice:
      'Your confidential PDF is processed exclusively in your local browser memory. No document content or redacted values ever leave your device.',
  },
];

// Helper functions for registry querying
export function getAllTools(): ToolDefinition[] {
  return TOOLS;
}

export function getToolBySlug(slug: string): ToolDefinition | undefined {
  return TOOLS.find((t) => t.slug === slug || t.id === slug);
}

export function getToolsByCategory(
  category: ToolCategory,
  includeSecondary = false
): ToolDefinition[] {
  return TOOLS.filter(
    (t) =>
      t.category === category ||
      (includeSecondary && t.secondaryCategories?.includes(category))
  );
}

export function getFeaturedTools(): ToolDefinition[] {
  return TOOLS.filter((t) => t.featured && t.availabilityStatus === 'available');
}

export function getAvailableTools(): ToolDefinition[] {
  return TOOLS.filter((t) => t.availabilityStatus === 'available');
}

export function getRelatedTools(toolSlug: string): ToolDefinition[] {
  const current = getToolBySlug(toolSlug);
  if (!current) return [];

  if (current.relatedTools && current.relatedTools.length > 0) {
    const matched = current.relatedTools
      .map((slug) => getToolBySlug(slug))
      .filter((t): t is ToolDefinition => !!t);
    if (matched.length > 0) return matched;
  }

  return TOOLS.filter((t) => t.category === current.category && t.slug !== current.slug).slice(0, 3);
}

export function searchTools(query: string): ToolDefinition[] {
  if (!query || query.trim() === '') return [];
  const q = query.toLowerCase().trim();

  return TOOLS.filter((tool) => {
    return (
      tool.name.toLowerCase().includes(q) ||
      tool.description.toLowerCase().includes(q) ||
      tool.shortDescription.toLowerCase().includes(q) ||
      tool.category.toLowerCase().includes(q) ||
      tool.primaryKeyword.toLowerCase().includes(q) ||
      tool.keywords.some((kw) => kw.toLowerCase().includes(q))
    );
  });
}
