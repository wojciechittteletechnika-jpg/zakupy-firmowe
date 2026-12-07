import React, { useMemo, useState, useEffect } from 'react';
import {
  CheckSquare,
  Square,
  Banknote,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  Receipt,
} from 'lucide-react';
import type { Purchase } from '../types';
import { formatDateShortPL, formatPLN } from '../utils/format';
import { exportPurchasesToCSV, exportPurchasesToPDF } from '../utils/export';

interface SettleViewProps {
  purchases: Purchase[];
  onConfirmSettlement: (purchaseIds: string[], note: string) => void;
  onGoToCalendar: () => void;
}

export const SettleView: React.FC<SettleViewProps> = ({
  purchases,
  onConfirmSettlement,
  onGoToCalendar,
}) => {
  const unsettled = useMemo(
    () =>
      purchases
        .filter((p) => !p.settlementId)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [purchases]
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(unsettled.map((p) => p.id))
  );
  const [note, setNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Sync selection when unsettled list changes (e.g. new purchase added or settled)
  useEffect(() => {
    setSelectedIds((prev) => {
      const validIds = new Set(unsettled.map((p) => p.id));
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) next.add(id);
      }
      // If nothing was selected previously and list just loaded, select all
      if (next.size === 0 && unsettled.length > 0 && prev.size === 0) {
        for (const p of unsettled) next.add(p.id);
      }
      return next;
    });
  }, [unsettled]);

  const allSelected =
    unsettled.length > 0 && selectedIds.size === unsettled.length;

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(unsettled.map((p) => p.id)));
    }
  };

  const selectedPurchases = useMemo(
    () => unsettled.filter((p) => selectedIds.has(p.id)),
    [unsettled, selectedIds]
  );

  const totals = useMemo(() => {
    let net = 0;
    let gross = 0;
    for (const p of selectedPurchases) {
      net += p.priceNet;
      gross += p.priceGross;
    }
    return { net, gross };
  }, [selectedPurchases]);

  const handleConfirm = () => {
    if (selectedPurchases.length === 0) return;
    onConfirmSettlement(
      selectedPurchases.map((p) => p.id),
      note.trim() || 'Zwrot gotówki'
    );
    setNote('');
    setConfirmOpen(false);
  };

  if (unsettled.length === 0) {
    return (
      <div className="view-stack">
        <div className="card empty-state">
          <div className="empty-icon empty-icon-green">
            <CheckCircle2 size={32} />
          </div>
          <h2>Wszystko rozliczone!</h2>
          <p>
            Nie masz obecnie żadnych nierozliczonych faktur ani paragonów.
            Dodaj nowe zakupy w kalendarzu.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onGoToCalendar}
          >
            Wróć do kalendarza
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="view-stack">
      <div className="card settle-header-card">
        <div className="settle-header-top">
          <div>
            <h2 className="card-title">Rozlicz nierozliczone</h2>
            <p className="muted-label">
              Zaznacz faktury i paragony, z których się rozliczasz
            </p>
          </div>
          <button
            type="button"
            className="text-btn"
            onClick={toggleAll}
          >
            {allSelected ? 'Odznacz wszystkie' : 'Zaznacz wszystkie'}
          </button>
        </div>

        <div className="export-row">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={selectedPurchases.length === 0}
            onClick={() =>
              exportPurchasesToCSV(
                selectedPurchases,
                'zakupy-do-rozliczenia'
              )
            }
          >
            <FileSpreadsheet size={15} />
            Eksport CSV
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={selectedPurchases.length === 0}
            onClick={() =>
              exportPurchasesToPDF(
                selectedPurchases,
                'Zestawienie zakupów do zwrotu',
                'Dokumenty nierozliczone'
              )
            }
          >
            <FileText size={15} />
            Drukuj / PDF
          </button>
        </div>
      </div>

      {/* Checklist of unsettled invoices */}
      <div className="settle-list">
        {unsettled.map((p) => {
          const checked = selectedIds.has(p.id);
          return (
            <button
              key={p.id}
              type="button"
              className={`settle-item ${checked ? 'settle-item-checked' : ''}`}
              onClick={() => toggleItem(p.id)}
            >
              <div className="settle-check">
                {checked ? (
                  <CheckSquare size={22} className="check-on" />
                ) : (
                  <Square size={22} className="check-off" />
                )}
              </div>
              <div className="settle-item-body">
                <div className="settle-item-top">
                  <span className="purchase-doc">
                    <Receipt size={14} />
                    {p.documentNumber}
                  </span>
                  <span className="settle-date">
                    {formatDateShortPL(p.date)}
                  </span>
                </div>
                <div className="settle-item-desc">
                  <span>{p.item}</span>
                  <span className="settle-qty">({p.quantity})</span>
                </div>
                <div className="settle-item-prices">
                  <strong>{formatPLN(p.priceGross)}</strong>
                  <span className="price-net">
                    netto {formatPLN(p.priceNet)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Summary & confirmation card */}
      <div className="card settle-summary-card">
        <div className="field">
          <label htmlFor="settle-note">Opis rozliczenia (opcjonalnie)</label>
          <input
            id="settle-note"
            type="text"
            placeholder="np. Gotówka od szefa — grudzień"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div className="settle-totals">
          <div>
            <span className="muted-label">
              Zaznaczono: {selectedPurchases.length} z {unsettled.length}
            </span>
            <div className="price-net">Netto: {formatPLN(totals.net)}</div>
          </div>
          <div className="settle-total-gross">
            <span className="muted-label">Do wypłaty brutto</span>
            <strong>{formatPLN(totals.gross)}</strong>
          </div>
        </div>

        {!confirmOpen ? (
          <button
            type="button"
            className="btn btn-success btn-full"
            disabled={selectedPurchases.length === 0}
            onClick={() => setConfirmOpen(true)}
          >
            <Banknote size={19} />
            Potwierdzam, że otrzymałem gotówkę
          </button>
        ) : (
          <div className="confirm-box">
            <p>
              Czy na pewno otrzymałeś{' '}
              <strong>{formatPLN(totals.gross)}</strong> za{' '}
              <strong>{selectedPurchases.length}</strong>{' '}
              {selectedPurchases.length === 1 ? 'dokument' : 'dokumenty'}?
              Zaznaczone faktury trafią do historii i nie będą już liczone do
              zwrotu.
            </p>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmOpen(false)}
              >
                Anuluj
              </button>
              <button
                type="button"
                className="btn btn-success"
                onClick={handleConfirm}
              >
                Tak, otrzymałem gotówkę
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
