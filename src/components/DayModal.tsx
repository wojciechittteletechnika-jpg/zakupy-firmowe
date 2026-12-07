import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  Trash2,
  Pencil,
  Receipt,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import type { Purchase } from '../types';
import {
  formatDateLongPL,
  formatPLN,
  parseDecimalInput,
} from '../utils/format';

interface DayModalProps {
  dateKey: string;
  purchases: Purchase[];
  onClose: () => void;
  onAddPurchase: (data: {
    date: string;
    documentNumber: string;
    item: string;
    quantity: string;
    priceNet: number;
    priceGross: number;
  }) => void;
  onUpdatePurchase: (
    id: string,
    data: {
      documentNumber: string;
      item: string;
      quantity: string;
      priceNet: number;
      priceGross: number;
    }
  ) => void;
  onDeletePurchase: (id: string) => void;
}

export const DayModal: React.FC<DayModalProps> = ({
  dateKey,
  purchases,
  onClose,
  onAddPurchase,
  onUpdatePurchase,
  onDeletePurchase,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [documentNumber, setDocumentNumber] = useState('');
  const [item, setItem] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [priceNet, setPriceNet] = useState('');
  const [priceGross, setPriceGross] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Close on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const resetForm = () => {
    setEditingId(null);
    setDocumentNumber('');
    setItem('');
    setQuantity('1');
    setPriceNet('');
    setPriceGross('');
    setError(null);
  };

  const startEdit = (p: Purchase) => {
    setEditingId(p.id);
    setDocumentNumber(p.documentNumber);
    setItem(p.item);
    setQuantity(p.quantity);
    setPriceNet(p.priceNet.toFixed(2).replace('.', ','));
    setPriceGross(p.priceGross.toFixed(2).replace('.', ','));
    setError(null);
  };

  const applyVatRate = (rate: number) => {
    const netVal = parseDecimalInput(priceNet);
    const grossVal = parseDecimalInput(priceGross);
    if (!Number.isNaN(netVal) && netVal > 0) {
      const calcGross = Math.round(netVal * (1 + rate) * 100) / 100;
      setPriceGross(calcGross.toFixed(2).replace('.', ','));
      setError(null);
    } else if (!Number.isNaN(grossVal) && grossVal > 0) {
      const calcNet = Math.round((grossVal / (1 + rate)) * 100) / 100;
      setPriceNet(calcNet.toFixed(2).replace('.', ','));
      setError(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const docTrim = documentNumber.trim();
    const itemTrim = item.trim();
    const qtyTrim = quantity.trim() || '1';
    const netVal = parseDecimalInput(priceNet);
    const grossVal = parseDecimalInput(priceGross);

    if (!docTrim) {
      setError('Wpisz numer faktury lub paragonu.');
      return;
    }
    if (!itemTrim) {
      setError('Wpisz, co zostało kupione.');
      return;
    }
    if (Number.isNaN(netVal) || Number.isNaN(grossVal)) {
      setError('Podaj poprawne kwoty netto i brutto.');
      return;
    }
    if (grossVal <= 0 && netVal <= 0) {
      setError('Kwota zakupu musi być większa od zera.');
      return;
    }

    if (editingId) {
      onUpdatePurchase(editingId, {
        documentNumber: docTrim,
        item: itemTrim,
        quantity: qtyTrim,
        priceNet: netVal,
        priceGross: grossVal,
      });
    } else {
      onAddPurchase({
        date: dateKey,
        documentNumber: docTrim,
        item: itemTrim,
        quantity: qtyTrim,
        priceNet: netVal,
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

            {error && <div className="form-error">{error}</div>}

            <div className="field">
              <label htmlFor="doc-num">Nr FV lub paragonu</label>
              <input
                id="doc-num"
                type="text"
                placeholder="np. FV/2026/12/04 lub Paragon 128"
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                autoComplete="off"
              />
            </div>

            <div className="field-row">
              <div className="field field-grow">
                <label htmlFor="item-name">Co kupowałeś</label>
                <input
                  id="item-name"
                  type="text"
                  placeholder="np. Wkręty, klej, paliwo"
                  value={item}
                  onChange={(e) => setItem(e.target.value)}
                  autoComplete="off"
                />
              </div>

              <div className="field field-qty">
                <label htmlFor="item-qty">Ile</label>
                <input
                  id="item-qty"
                  type="text"
                  placeholder="1 szt."
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="price-net">Cena netto (zł)</label>
                <input
                  id="price-net"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={priceNet}
                  onChange={(e) => setPriceNet(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="price-gross">Cena brutto (zł)</label>
                <input
                  id="price-gross"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={priceGross}
                  onChange={(e) => setPriceGross(e.target.value)}
                />
              </div>
            </div>

            <div className="vat-helper">
              <span className="vat-label">Przelicz VAT:</span>
              <button
                type="button"
                className="vat-chip"
                onClick={() => applyVatRate(0.23)}
              >
                23%
              </button>
              <button
                type="button"
                className="vat-chip"
                onClick={() => applyVatRate(0.08)}
              >
                8%
              </button>
              <button
                type="button"
                className="vat-chip"
                onClick={() => applyVatRate(0)}
              >
                0%
              </button>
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
                        <span className="purchase-qty">Ilość: {p.quantity}</span>
                      </div>

                      <div className="purchase-item-bottom">
                        <div className="purchase-prices">
                          <span className="price-gross">
                            {formatPLN(p.priceGross)}
                          </span>
                          <span className="price-net">
                            netto {formatPLN(p.priceNet)}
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
