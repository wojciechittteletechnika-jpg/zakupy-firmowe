import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Check,
  Trash2,
  Pencil,
  Receipt,
  CheckCircle2,
  Clock,
  Camera,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { Purchase } from '../types';
import {
  formatDateLongPL,
  formatDateShortPL,
  formatPLN,
  parseDecimalInput,
} from '../utils/format';
import { scanInvoiceImage, type ParsedInvoiceData } from '../utils/invoiceOcr';

interface DayModalProps {
  dateKey: string;
  purchases: Purchase[];
  autoScanOnOpen?: boolean;
  onChangeDate?: (newDateKey: string) => void;
  onClose: () => void;
  onAddPurchase: (data: {
    date: string;
    documentNumber: string;
    item: string;
    priceGross: number;
  }) => void;
  onUpdatePurchase: (
    id: string,
    data: {
      documentNumber: string;
      item: string;
      priceGross: number;
    }
  ) => void;
  onDeletePurchase: (id: string) => void;
}

export const DayModal: React.FC<DayModalProps> = ({
  dateKey,
  purchases,
  autoScanOnOpen = false,
  onChangeDate,
  onClose,
  onAddPurchase,
  onUpdatePurchase,
  onDeletePurchase,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [documentNumber, setDocumentNumber] = useState('');
  const [item, setItem] = useState('');
  const [priceGross, setPriceGross] = useState('');
  const [error, setError] = useState<string | null>(null);

  // OCR state
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanLabel, setScanLabel] = useState('');
  const [scanResult, setScanResult] = useState<ParsedInvoiceData | null>(null);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [showRawText, setShowRawText] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const autoScanTriggeredRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (scanPreviewUrl) URL.revokeObjectURL(scanPreviewUrl);
    };
  }, [scanPreviewUrl]);

  useEffect(() => {
    if (autoScanOnOpen && !autoScanTriggeredRef.current) {
      autoScanTriggeredRef.current = true;
      const timer = window.setTimeout(() => {
        cameraInputRef.current?.click();
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [autoScanOnOpen]);

  const resetForm = () => {
    setEditingId(null);
    setDocumentNumber('');
    setItem('');
    setPriceGross('');
    setError(null);
    setScanResult(null);
    setShowRawText(false);
    if (scanPreviewUrl) {
      URL.revokeObjectURL(scanPreviewUrl);
      setScanPreviewUrl(null);
    }
  };

  const handlePhotoSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (scanPreviewUrl) URL.revokeObjectURL(scanPreviewUrl);
    setScanPreviewUrl(URL.createObjectURL(file));
    setIsScanning(true);
    setScanProgress(5);
    setScanLabel('Przygotowanie zdjęcia...');
    setScanResult(null);
    setError(null);

    try {
      const parsed = await scanInvoiceImage(file, (pct, label) => {
        setScanProgress(pct);
        setScanLabel(label);
      });
      setScanResult(parsed);

      if (parsed.documentNumber) {
        setDocumentNumber(parsed.documentNumber);
      }
      if (parsed.priceGross !== null) {
        setPriceGross(parsed.priceGross.toFixed(2).replace('.', ','));
      }
      if (parsed.suggestedItem && !item.trim()) {
        setItem(parsed.suggestedItem);
      }
    } catch (err) {
      console.error('Błąd skanowania OCR:', err);
      setError(
        'Nie udało się odczytać zdjęcia. Spróbuj zrobić wyraźniejsze zdjęcie lub wpisz dane ręcznie.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  const startEdit = (p: Purchase) => {
    setEditingId(p.id);
    setDocumentNumber(p.documentNumber);
    setItem(p.item);
    setPriceGross(p.priceGross.toFixed(2).replace('.', ','));
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const docTrim = documentNumber.trim();
    const itemTrim = item.trim() || 'Zakup firmowy';
    const grossVal = parseDecimalInput(priceGross);

    if (!docTrim) {
      setError('Wpisz numer FV, WZ lub paragonu.');
      return;
    }
    if (Number.isNaN(grossVal) || grossVal <= 0) {
      setError('Podaj poprawną kwotę końcową brutto.');
      return;
    }

    if (editingId) {
      onUpdatePurchase(editingId, {
        documentNumber: docTrim,
        item: itemTrim,
        priceGross: grossVal,
      });
    } else {
      onAddPurchase({
        date: dateKey,
        documentNumber: docTrim,
        item: itemTrim,
        priceGross: grossVal,
      });
    }
    resetForm();
  };

  const dayTotalGross = purchases.reduce((sum, p) => sum + p.priceGross, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Zakupy z dnia ${formatDateLongPL(dateKey)}`}
      >
        <div className="modal-handle" />
        <div className="modal-header">
          <div>
            <h2 className="modal-title">{formatDateLongPL(dateKey)}</h2>
            <p className="modal-subtitle">
              {purchases.length === 0
                ? 'Brak zapisanych zakupów w tym dniu'
                : `${purchases.length} ${
                    purchases.length === 1
                      ? 'zakup'
                      : purchases.length <= 4
                      ? 'zakupy'
                      : 'zakupów'
                  } · Razem: ${formatPLN(dayTotalGross)}`}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Zamknij"
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* Purchase Form */}
          <form className="purchase-form" onSubmit={handleSubmit}>
            <div className="form-header-row">
              <h3 className="section-heading">
                {editingId ? 'Edytuj zakup' : 'Nowy zakup'}
              </h3>
              {editingId && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={resetForm}
                >
                  Anuluj edycję
                </button>
              )}
            </div>

            {/* OCR Photo Scanner Box */}
            {!editingId && (
              <div className="scan-box">
                <div className="scan-box-top">
                  <div className="scan-box-title">
                    <Sparkles size={15} />
                    <span>Skanuj FV, WZ lub paragon ze zdjęcia</span>
                  </div>
                  <div className="scan-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isScanning}
                      onClick={() => cameraInputRef.current?.click()}
                    >
                      <Camera size={15} />
                      Zrób zdjęcie
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      disabled={isScanning}
                      onClick={() => galleryInputRef.current?.click()}
                    >
                      <ImageIcon size={15} />
                      Z galerii
                    </button>
                  </div>
                </div>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoSelected}
                  style={{ display: 'none' }}
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelected}
                  style={{ display: 'none' }}
                />

                {isScanning && (
                  <div className="scan-progress">
                    <div className="scan-progress-row">
                      <Loader2 size={15} className="spin" />
                      <span>
                        {scanLabel} ({scanProgress}%)
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{ width: `${scanProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {!isScanning && scanResult && (
                  <div className="scan-result">
                    <div className="scan-result-row">
                      {scanPreviewUrl && (
                        <img
                          src={scanPreviewUrl}
                          alt="Podgląd zeskanowanego dokumentu"
                          className="scan-thumb"
                        />
                      )}
                      <div className="scan-result-info">
                        <strong>
                          {scanResult.documentNumber ||
                          scanResult.priceGross !== null
                            ? 'Odczytano dane ze zdjęcia:'
                            : 'Nie wykryto numeru ani kwoty'}
                        </strong>
                        <ul>
                          <li>
                            Nr dokumentu:{' '}
                            <strong>
                              {scanResult.documentNumber ?? 'nie znaleziono'}
                            </strong>
                          </li>
                          <li>
                            Kwota brutto:{' '}
                            <strong>
                              {scanResult.priceGross !== null
                                ? formatPLN(scanResult.priceGross)
                                : 'nie znaleziono'}
                            </strong>
                          </li>
                        </ul>
                      </div>
                    </div>

                    {scanResult.detectedDate &&
                      scanResult.detectedDate !== dateKey &&
                      onChangeDate && (
                        <button
                          type="button"
                          className="vat-chip scan-date-chip"
                          onClick={() => onChangeDate(scanResult.detectedDate!)}
                        >
                          Wykryto datę {formatDateShortPL(scanResult.detectedDate)}{' '}
                          — przełącz na ten dzień
                        </button>
                      )}

                    {scanResult.rawText && (
                      <div className="scan-raw-wrap">
                        <button
                          type="button"
                          className="text-btn scan-raw-toggle"
                          onClick={() => setShowRawText((v) => !v)}
                        >
                          {showRawText ? (
                            <>
                              <ChevronUp size={14} /> Ukryj odczytany tekst
                            </>
                          ) : (
                            <>
                              <ChevronDown size={14} /> Podgląd odczytanego
                              tekstu
                            </>
                          )}
                        </button>
                        {showRawText && (
                          <pre className="scan-raw-text">
                            {scanResult.rawText}
                          </pre>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {error && <div className="form-error">{error}</div>}

            <div className="field">
              <label htmlFor="doc-num">Nr FV / WZ / paragonu</label>
              <input
                id="doc-num"
                type="text"
                placeholder="np. FV/2026/12/04, WZ/12/2026 lub Paragon 128"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                autoComplete="off"
              />
            </div>

            <div className="field">
              <label htmlFor="item-name">Co kupiono (krótki opis)</label>
              <input
                id="item-name"
                type="text"
                placeholder="np. Wkręty, silikon, paliwo (opcjonalnie)"
                value={item}
                onChange={(e) => setItem(e.target.value)}
                autoComplete="off"
              />
            </div>

            <div className="field">
              <label htmlFor="price-gross">Kwota końcowa brutto (zł)</label>
              <input
                id="price-gross"
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={priceGross}
                onChange={(e) => setPriceGross(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full">
              <Check size={18} />
              {editingId ? 'Zapisz zmiany' : 'Zaakceptuj zakup'}
            </button>
          </form>

          {/* Existing purchases for this day */}
          {purchases.length > 0 && (
            <div className="day-list-section">
              <h3 className="section-heading">Zakupy w tym dniu</h3>
              <div className="purchase-list">
                {purchases.map((p) => {
                  const isSettled = Boolean(p.settlementId);
                  return (
                    <div
                      key={p.id}
                      className={`purchase-item ${
                        isSettled ? 'purchase-item-settled' : ''
                      }`}
                    >
                      <div className="purchase-item-top">
                        <div className="purchase-doc">
                          <Receipt size={15} />
                          <span>{p.documentNumber}</span>
                        </div>
                        <span
                          className={`badge ${
                            isSettled ? 'badge-green' : 'badge-amber'
                          }`}
                        >
                          {isSettled ? (
                            <>
                              <CheckCircle2 size={12} /> Rozliczone
                            </>
                          ) : (
                            <>
                              <Clock size={12} /> Do zwrotu
                            </>
                          )}
                        </span>
                      </div>

                      <div className="purchase-desc">
                        <strong>{p.item}</strong>
                      </div>

                      <div className="purchase-item-bottom">
                        <div className="purchase-prices">
                          <span className="price-gross">
                            {formatPLN(p.priceGross)}
                          </span>
                        </div>

                        {!isSettled && (
                          <div className="purchase-actions">
                            <button
                              type="button"
                              className="icon-btn-sm"
                              onClick={() => startEdit(p)}
                              aria-label="Edytuj zakup"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn-sm icon-btn-danger"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Usunąć zakup "${p.item}" (${p.documentNumber})?`
                                  )
                                ) {
                                  if (editingId === p.id) resetForm();
                                  onDeletePurchase(p.id);
                                }
                              }}
                              aria-label="Usuń zakup"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
