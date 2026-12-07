import type { Purchase } from '../types';
import { formatDateShortPL, formatNumberPL, formatPLN } from './format';

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  if (/[;"\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports purchases to a Polish Excel-friendly CSV (UTF-8 BOM + semicolon separator).
 */
export function exportPurchasesToCSV(
  purchases: Purchase[],
  filenamePrefix: string
): void {
  const sorted = [...purchases].sort((a, b) => a.date.localeCompare(b.date));
  const totalNet = sorted.reduce((acc, p) => acc + p.priceNet, 0);
  const totalGross = sorted.reduce((acc, p) => acc + p.priceGross, 0);

  const header = [
    'Lp.',
    'Data zakupu',
    'Nr FV / paragonu',
    'Co kupiono',
    'Ilość',
    'Cena netto (PLN)',
    'Cena brutto (PLN)',
    'Status',
  ];

  const rows = sorted.map((p, idx) => [
    String(idx + 1),
    formatDateShortPL(p.date),
    p.documentNumber,
    p.item,
    p.quantity,
    formatNumberPL(p.priceNet),
    formatNumberPL(p.priceGross),
    p.settlementId ? 'Rozliczone' : 'Do zwrotu',
  ]);

  const summaryRow = [
    '',
    '',
    '',
    'RAZEM',
    String(sorted.length),
    formatNumberPL(totalNet),
    formatNumberPL(totalGross),
    '',
  ];

  const lines = [header, ...rows, summaryRow]
    .map((row) => row.map(escapeCsvCell).join(';'))
    .join('\r\n');

  // UTF-8 BOM so Excel displays Polish diacritics correctly
  const blob = new Blob(['\uFEFF' + lines], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Opens a clean print/PDF view of the selected purchases in a new window (or prints via hidden iframe)
 * so the user can save directly as PDF on mobile or desktop.
 */
export function exportPurchasesToPDF(
  purchases: Purchase[],
  title: string,
  subtitle?: string
): void {
  const sorted = [...purchases].sort((a, b) => a.date.localeCompare(b.date));
  const totalNet = sorted.reduce((acc, p) => acc + p.priceNet, 0);
  const totalGross = sorted.reduce((acc, p) => acc + p.priceGross, 0);

  const escapeHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const rowsHtml = sorted
    .map(
      (p, idx) => `
      <tr>
        <td class="num">${idx + 1}</td>
        <td>${escapeHtml(formatDateShortPL(p.date))}</td>
        <td class="mono">${escapeHtml(p.documentNumber)}</td>
        <td>${escapeHtml(p.item)}</td>
        <td>${escapeHtml(p.quantity)}</td>
        <td class="num">${escapeHtml(formatPLN(p.priceNet))}</td>
        <td class="num bold">${escapeHtml(formatPLN(p.priceGross))}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html lang="pl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      margin: 24px;
      font-size: 13px;
      line-height: 1.45;
    }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .meta { color: #475569; margin-bottom: 18px; font-size: 12px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; font-size: 12px; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    td.mono { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12px; }
    td.bold { font-weight: 600; }
    tfoot td { background: #f8fafc; font-weight: 700; font-size: 14px; }
    .signatures {
      display: flex;
      justify-content: space-between;
      margin-top: 48px;
      gap: 32px;
    }
    .sig-box {
      flex: 1;
      border-top: 1px solid #64748b;
      padding-top: 6px;
      font-size: 11px;
      color: #475569;
      text-align: center;
    }
    @media print {
      body { margin: 12mm; }
    }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">
    ${subtitle ? escapeHtml(subtitle) + ' · ' : ''}Wygenerowano: ${escapeHtml(
      new Date().toLocaleDateString('pl-PL')
    )} · Liczba dokumentów: ${sorted.length}
  </div>
  <table>
    <thead>
      <tr>
        <th class="num">Lp.</th>
        <th>Data</th>
        <th>Nr FV / paragonu</th>
        <th>Zakup</th>
        <th>Ilość</th>
        <th class="num">Netto</th>
        <th class="num">Brutto</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
    <tfoot>
      <tr>
        <td colspan="5">RAZEM DO ROZLICZENIA</td>
        <td class="num">${escapeHtml(formatPLN(totalNet))}</td>
        <td class="num">${escapeHtml(formatPLN(totalGross))}</td>
      </tr>
    </tfoot>
  </table>
  <div class="signatures">
    <div class="sig-box">Podpis pracownika / kierownika</div>
    <div class="sig-box">Zatwierdził / wydał gotówkę</div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const printWin = window.open('', '_blank');
  if (printWin) {
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  } else {
    // Fallback when popups are blocked: download as printable HTML
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zestawienie-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
