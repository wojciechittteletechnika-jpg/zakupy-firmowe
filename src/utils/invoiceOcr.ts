export interface ParsedInvoiceData {
  documentNumber: string | null;
  priceGross: number | null;
  priceNet: number | null;
  netEstimatedFromVat23: boolean;
  detectedDate: string | null;
  suggestedItem: string | null;
  rawText: string;
}

/**
 * Downscales and enhances contrast/grayscale of a phone photo on an offscreen canvas
 * so Tesseract OCR runs faster and reads faint receipts/screens more accurately.
 */
async function preprocessImageForOcr(file: File): Promise<Blob | File> {
  try {
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = imgUrl;
      });

      const maxDim = 1800;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;

      ctx.drawImage(img, 0, 0, width, height);

      // Mild grayscale + contrast boost for better text legibility
      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;
      const contrast = 1.25;
      const intercept = 128 * (1 - contrast);

      for (let i = 0; i < data.length; i += 4) {
        const gray =
          0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const enhanced = Math.min(255, Math.max(0, gray * contrast + intercept));
        data[i] = enhanced;
        data[i + 1] = enhanced;
        data[i + 2] = enhanced;
      }
      ctx.putImageData(imageData, 0, 0);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', 0.9)
      );
      return blob ?? file;
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  } catch {
    return file;
  }
}

function parseMoneyString(raw: string): number | null {
  // Handle spaces as thousands separators (e.g. "1 234,56") and comma decimal
  const normalized = raw
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, '')
    .replace(/,(?=\d{2}$)/, '.')
    .replace(/\.(?=\d{3}[.,])/g, '');
  const val = Number.parseFloat(normalized);
  if (!Number.isFinite(val) || val <= 0 || val > 500000) return null;
  return Math.round(val * 100) / 100;
}

const INVALID_DOC_TOKENS = new Set([
  'VAT',
  'NIP',
  'DATA',
  'PLN',
  'BRUTTO',
  'NETTO',
  'ORYGINAL',
  'ORYGINAŁ',
  'KOPIA',
  'SPRZEDAWCA',
  'NABYWCA',
  'RAZEM',
  'SUMA',
  'PARAGON',
  'FISKALNY',
  'FAKTURA',
]);

function cleanDocCandidate(raw: string): string | null {
  const cleaned = raw.trim().replace(/^[:.#\-\s]+|[,.;:\s]+$/g, '');
  if (cleaned.length < 3 || cleaned.length > 32) return null;
  // Must contain at least one digit to be an invoice/receipt number
  if (!/\d/.test(cleaned)) return null;
  if (INVALID_DOC_TOKENS.has(cleaned.toUpperCase())) return null;
  // Avoid matching pure dates like 21.12.2026 as invoice numbers
  if (/^\d{2}[.-]\d{2}[.-]20\d{2}$/.test(cleaned)) return null;
  if (/^20\d{2}[.-]\d{2}[.-]\d{2}$/.test(cleaned)) return null;
  return cleaned;
}

function extractDocumentNumber(text: string): string | null {
  // 1. Explicit Polish invoice/receipt label (same line)
  const labeledPatterns = [
    /(?:Faktura(?:[ \t]+VAT)?|Faktura[ \t]+uproszczona|Nr[ \t]+faktury|Numer[ \t]+faktury|Nr[ \t]+FV|Nr[ \t]+dokumentu)[ \t]*(?:nr|numer|no\.?)?[:.#\- \t]*([A-Z0-9][A-Z0-9/\\\-_.]{2,28})/gi,
    /(?:Nr[ \t]+wydruku|Nr[ \t]+paragonu|Par\.?[ \t]*nr|Paragon(?:[ \t]+fiskalny)?[ \t]+(?:nr|numer))[:.#\- \t]*([A-Z0-9][A-Z0-9/\\\-_.]{2,24})/gi,
  ];

  for (const regex of labeledPatterns) {
    for (const match of text.matchAll(regex)) {
      const candidate = cleanDocCandidate(match[1] ?? '');
      if (candidate) return candidate;
    }
  }

  // 2. Standalone Polish invoice prefixes (FV/..., FA/..., FVS/..., FS/..., PAR/...)
  const prefixRegex = /\b((?:FV|FA|FVS|FS|FVT|FMP|PAR|PF)[/\-][A-Z0-9/\-]{2,24})\b/gi;
  for (const match of text.matchAll(prefixRegex)) {
    const candidate = cleanDocCandidate(match[1] ?? '');
    if (candidate) return candidate.toUpperCase();
  }

  // 3. Slash-formatted invoice numbers containing a year (e.g. 124/12/2026 or 2026/12/0045)
  const slashYearRegex = /\b(\d{1,6}\/\d{1,4}\/20\d{2}|20\d{2}\/\d{1,2}\/\d{1,6})\b/g;
  for (const match of text.matchAll(slashYearRegex)) {
    const candidate = cleanDocCandidate(match[1] ?? '');
    if (candidate) return candidate;
  }

  return null;
}

function extractLabeledAmount(text: string, regexes: RegExp[]): number | null {
  const candidates: number[] = [];
  for (const regex of regexes) {
    for (const match of text.matchAll(regex)) {
      const val = parseMoneyString(match[1] ?? '');
      if (val !== null) candidates.push(val);
    }
  }
  if (candidates.length === 0) return null;
  // On invoices, the final summary total is typically the largest labeled match
  return Math.max(...candidates);
}

function extractDate(text: string): string | null {
  // DD.MM.YYYY or DD-MM-YYYY
  const dmy = text.match(/\b(0?[1-9]|[12]\d|3[01])[.\-/](0?[1-9]|1[0-2])[.\-/](20[2-3]\d)\b/);
  if (dmy) {
    const d = dmy[1].padStart(2, '0');
    const m = dmy[2].padStart(2, '0');
    const y = dmy[3];
    return `${y}-${m}-${d}`;
  }
  // YYYY-MM-DD
  const ymd = text.match(/\b(20[2-3]\d)[.\-/](0?[1-9]|1[0-2])[.\-/](0?[1-9]|[12]\d|3[01])\b/);
  if (ymd) {
    const y = ymd[1];
    const m = ymd[2].padStart(2, '0');
    const d = ymd[3].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return null;
}

const KNOWN_STORES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /castorama/i, label: 'Zakup — Castorama' },
  { pattern: /leroy\s*merlin/i, label: 'Zakup — Leroy Merlin' },
  { pattern: /\bobi\b/i, label: 'Zakup — OBI' },
  { pattern: /bricomarch[eé]/i, label: 'Zakup — Bricomarché' },
  { pattern: /mr[óo]wka|psb/i, label: 'Zakup — PSB Mrówka' },
  { pattern: /orlen/i, label: 'Paliwo / zakup — Orlen' },
  { pattern: /circle\s*k/i, label: 'Paliwo / zakup — Circle K' },
  { pattern: /\bshell\b/i, label: 'Paliwo / zakup — Shell' },
  { pattern: /\bbp\b/i, label: 'Paliwo / zakup — BP' },
  { pattern: /\bmoya\b/i, label: 'Paliwo / zakup — Moya' },
  { pattern: /w[üu]rth/i, label: 'Materiały — Würth' },
  { pattern: /hilti/i, label: 'Narzędzia / materiały — Hilti' },
  { pattern: /action/i, label: 'Zakup — Action' },
  { pattern: /biedronka/i, label: 'Zakup — Biedronka' },
  { pattern: /lidl/i, label: 'Zakup — Lidl' },
];

function extractSuggestedItem(text: string): string | null {
  for (const store of KNOWN_STORES) {
    if (store.pattern.test(text)) return store.label;
  }
  return null;
}

export function parsePolishInvoiceText(rawText: string): ParsedInvoiceData {
  const normalizedText = rawText.replace(/\r/g, '\n');

  const documentNumber = extractDocumentNumber(normalizedText);

  const moneyNum = '(\\d{1,3}(?:[\\s\\u00A0.]\\d{3})*[.,]\\d{2}|\\d+[.,]\\d{2})';

  const grossRegexes = [
    new RegExp(`(?:Do\\s*zap[łl]aty|Pozosta[łl]o\\s*do\\s*zap[łl]aty)[^\\d\\n]{0,28}${moneyNum}`, 'gi'),
    new RegExp(`(?:Razem\\s*brutto|Warto[śs][ćc]\\s*brutto|Kwota\\s*brutto|Suma\\s*brutto)[^\\d\\n]{0,28}${moneyNum}`, 'gi'),
    new RegExp(`(?:SUMA\\s*PLN|RAZEM\\s*PLN|SUMA|RAZEM)[^\\d\\n]{0,20}${moneyNum}`, 'gi'),
    new RegExp(`(?:Zap[łl]acono|Got[óo]wka|Karta\\s*p[łl]atnicza|Przelew)[^\\d\\n]{0,20}${moneyNum}`, 'gi'),
  ];

  const netRegexes = [
    new RegExp(`(?:Razem\\s*netto|Warto[śs][ćc]\\s*netto|Kwota\\s*netto|Suma\\s*netto)[^\\d\\n]{0,28}${moneyNum}`, 'gi'),
    new RegExp(`\\bNetto\\b[^\\d\\n]{0,18}${moneyNum}`, 'gi'),
  ];

  let priceGross = extractLabeledAmount(normalizedText, grossRegexes);
  let priceNet = extractLabeledAmount(normalizedText, netRegexes);

  // Fallback for gross: find the largest money-like number in the document
  if (priceGross === null) {
    const allMoneyRegex = /\b(\d{1,3}(?:[\s\u00A0]\d{3})*[.,]\d{2}|\d+[.,]\d{2})\b/g;
    const allAmounts: number[] = [];
    for (const match of normalizedText.matchAll(allMoneyRegex)) {
      const val = parseMoneyString(match[1] ?? '');
      if (val !== null) allAmounts.push(val);
    }
    if (allAmounts.length > 0) {
      priceGross = Math.max(...allAmounts);
    }
  }

  // Sanity check: net should not exceed gross
  if (priceNet !== null && priceGross !== null && priceNet > priceGross) {
    priceNet = null;
  }

  let netEstimatedFromVat23 = false;
  if (priceGross !== null && priceNet === null) {
    priceNet = Math.round((priceGross / 1.23) * 100) / 100;
    netEstimatedFromVat23 = true;
  }

  return {
    documentNumber,
    priceGross,
    priceNet,
    netEstimatedFromVat23,
    detectedDate: extractDate(normalizedText),
    suggestedItem: extractSuggestedItem(normalizedText),
    rawText: normalizedText.trim(),
  };
}

export async function scanInvoiceImage(
  file: File,
  onProgress?: (percent: number, label: string) => void
): Promise<ParsedInvoiceData> {
  onProgress?.(5, 'Przygotowanie zdjęcia...');
  const processed = await preprocessImageForOcr(file);

  onProgress?.(15, 'Uruchamianie OCR (język polski)...');
  const { createWorker } = await import('tesseract.js');

  const worker = await createWorker('pol', 1, {
    logger: (m) => {
      if (m.status === 'loading language traineddata') {
        onProgress?.(
          20 + Math.round((m.progress ?? 0) * 30),
          'Pobieranie słownika PL (tylko za 1. razem)...'
        );
      } else if (m.status === 'recognizing text') {
        onProgress?.(
          50 + Math.round((m.progress ?? 0) * 48),
          'Odczytywanie numeru FV i kwoty...'
        );
      }
    },
  });

  try {
    const result = await worker.recognize(processed);
    onProgress?.(100, 'Gotowe');
    return parsePolishInvoiceText(result.data.text || '');
  } finally {
    await worker.terminate();
  }
}
