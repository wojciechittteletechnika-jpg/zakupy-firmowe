import React, { useMemo, useState, useRef } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  Clock,
  Receipt,
  Search,
  Download,
  Upload,
} from 'lucide-react';
import type { Purchase, Settlement } from '../types';
import {
  formatDateShortPL,
  formatDateTimePL,
  formatPLN,
} from '../utils/format';
import { exportPurchasesToCSV, exportPurchasesToPDF } from '../utils/export';
import { exportBackupJSON } from '../utils/storage';

interface HistoryViewProps {
  purchases: Purchase[];
  settlements: Settlement[];
  onImportBackup: (purchases: Purchase[], settlements: Settlement[]) => void;
}

type HistorySubTab = 'settlements' | 'all';
type StatusFilter = 'all' | 'unsettled' | 'settled';

export const HistoryView: React.FC<HistoryViewProps> = ({
  purchases,
  settlements,
  onImportBackup,
}) => {
  const [subTab, setSubTab] = useState<HistorySubTab>('settlements');
  const [expandedId, setExpandedId] = useState<string | null>(
    settlements[0]?.id ?? null
  );
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const purchaseMap = useMemo(() => {
    const map = new Map<string, Purchase>();
    for (const p of purchases) map.set(p.id, p);
    return map;
  }, [purchases]);

  const sortedSettlements = useMemo(
    () =>
      [...settlements].sort((a, b) =>
        b.settledAt.localeCompare(a.settledAt)
      ),
    [settlements]
  );

  const filteredPurchases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...purchases]
      .filter((p) => {
        if (statusFilter === 'unsettled' && p.settlementId) return false;
        if (statusFilter === 'settled' && !p.settlementId) return false;
        if (!q) return true;
        return (
          p.documentNumber.toLowerCase().includes(q) ||
          p.item.toLowerCase().includes(q) ||
          p.date.includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [purchases, statusFilter, searchQuery]);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (
          Array.isArray(parsed.purchases) &&
          Array.isArray(parsed.settlements)
        ) {
          if (
            window.confirm(
              `Przywrócić kopię (${parsed.purchases.length} zakupów, ${parsed.settlements.length} rozliczeń)? Zastąpi to obecne dane.`
            )
          ) {
            onImportBackup(parsed.purchases, parsed.settlements);
            setImportMessage('Kopia zapasowa została przywrócona.');
          }
        } else {
          setImportMessage('Nieprawidłowy format pliku kopii zapasowej.');
        }
      } catch {
        setImportMessage('Nie udało się odczytać pliku JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="view-stack">
      {/* Sub-tab switcher */}
      <div className="segmented-control">
        <button
          type="button"
          className={`seg-btn ${subTab === 'settlements' ? 'seg-active' : ''}`}
          onClick={() => setSubTab('settlements')}
        >
          Rozliczenia ({settlements.length})
        </button>
        <button
          type="button"
          className={`seg-btn ${subTab === 'all' ? 'seg-active' : ''}`}
          onClick={() => setSubTab('all')}
        >
          Wszystkie faktury ({purchases.length})
        </button>
      </div>

      {subTab === 'settlements' ? (
        sortedSettlements.length === 0 ? (
          <div className="card empty-state">
            <h2>Brak rozliczeń w historii</h2>
            <p>
              Gdy rozliczysz nierozliczone zakupy i potwierdzisz otrzymanie
              gotówki, każde rozliczenie pojawi się tutaj.
            </p>
          </div>
        ) : (
          <div className="settlement-list">
            {sortedSettlements.map((s) => {
              const isOpen = expandedId === s.id;
              const items = s.purchaseIds
                .map((id) => purchaseMap.get(id))
                .filter((p): p is Purchase => Boolean(p));

              return (
                <div key={s.id} className="card settlement-card">
                  <button
                    type="button"
                    className="settlement-card-header"
                    onClick={() => setExpandedId(isOpen ? null : s.id)}
                  >
                    <div className="settlement-card-left">
                      <div className="settlement-badge-row">
                        <span className="badge badge-green">
                          <CheckCircle2 size={12} /> Rozliczone
                        </span>
                        <span className="muted-label">
                          {formatDateTimePL(s.settledAt)}
                        </span>
                      </div>
                      <strong className="settlement-note">{s.note}</strong>
                      <span className="muted-label">
                        {s.count}{' '}
                        {s.count === 1
                          ? 'dokument'
                          : s.count <= 4
                          ? 'dokumenty'
                          : 'dokumentów'}{' '}
                        · netto {formatPLN(s.totalNet)}
                      </span>
                    </div>

                    <div className="settlement-card-right">
                      <strong className="settlement-amount">
                        {formatPLN(s.totalGross)}
                      </strong>
                      {isOpen ? (
                        <ChevronUp size={18} />
                      ) : (
                        <ChevronDown size={18} />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="settlement-details">
                      <div className="export-row">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() =>
                            exportPurchasesToCSV(
                              items,
                              `rozliczenie-${s.settledAt.slice(0, 10)}`
                            )
                          }
                        >
                          <FileSpreadsheet size={15} />
                          CSV
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() =>
                            exportPurchasesToPDF(
                              items,
                              `Rozliczenie: ${s.note}`,
                              `Rozliczono: ${formatDateTimePL(s.settledAt)}`
                            )
                          }
                        >
                          <FileText size={15} />
                          Drukuj / PDF
                        </button>
                      </div>

                      <div className="mini-purchase-list">
                        {items.map((p) => (
                          <div key={p.id} className="mini-purchase-row">
                            <div>
                              <div className="purchase-doc">
                                <Receipt size={13} />
                                <span>{p.documentNumber}</span>
                                <span className="muted-label">
                                  · {formatDateShortPL(p.date)}
                                </span>
                              </div>
                              <div className="mini-item-desc">
                                {p.item} ({p.quantity})
                              </div>
                            </div>
                            <div className="mini-prices">
                              <strong>{formatPLN(p.priceGross)}</strong>
                              <span className="price-net">
                                netto {formatPLN(p.priceNet)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="view-stack">
          <div className="card filter-card">
            <div className="search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Szukaj po nr FV, nazwie lub dacie..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="filter-pills">
              <button
                type="button"
                className={`pill ${statusFilter === 'all' ? 'pill-active' : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                Wszystkie
              </button>
              <button
                type="button"
                className={`pill ${
                  statusFilter === 'unsettled' ? 'pill-active' : ''
                }`}
                onClick={() => setStatusFilter('unsettled')}
              >
                Do zwrotu
              </button>
              <button
                type="button"
                className={`pill ${
                  statusFilter === 'settled' ? 'pill-active' : ''
                }`}
                onClick={() => setStatusFilter('settled')}
              >
                Rozliczone
              </button>
            </div>

            {filteredPurchases.length > 0 && (
              <div className="export-row">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    exportPurchasesToCSV(filteredPurchases, 'zakupy-historia')
                  }
                >
                  <FileSpreadsheet size={15} />
                  Eksport CSV ({filteredPurchases.length})
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    exportPurchasesToPDF(
                      filteredPurchases,
                      'Historia zakupów firmowych'
                    )
                  }
                >
                  <FileText size={15} />
                  Drukuj / PDF
                </button>
              </div>
            )}
          </div>

          {filteredPurchases.length === 0 ? (
            <div className="card empty-state">
              <p>Brak dokumentów spełniających kryteria.</p>
            </div>
          ) : (
            <div className="purchase-list">
              {filteredPurchases.map((p) => {
                const isSettled = Boolean(p.settlementId);
                return (
                  <div
                    key={p.id}
                    className={`card purchase-item ${
                      isSettled ? 'purchase-item-settled' : ''
                    }`}
                  >
                    <div className="purchase-item-top">
                      <div className="purchase-doc">
                        <Receipt size={15} />
                        <span>{p.documentNumber}</span>
                        <span className="muted-label">
                          · {formatDateShortPL(p.date)}
                        </span>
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
                    <div className="purchase-prices">
                      <span className="price-gross">
                        {formatPLN(p.priceGross)}
                      </span>
                      <span className="price-net">
                        netto {formatPLN(p.priceNet)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Local Backup Section */}
      <section className="card backup-card">
        <div className="backup-info">
          <h3 className="section-heading">Dane w pamięci telefonu</h3>
          <p className="muted-label">
            Wszystkie zakupy są zapisywane lokalnie na urządzeniu (działa
            offline). Możesz pobrać kopię zapasową JSON.
          </p>
        </div>
        {importMessage && <div className="toast-inline">{importMessage}</div>}
        <div className="export-row">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => exportBackupJSON(purchases, settlements)}
          >
            <Download size={15} />
            Zapisz kopię JSON
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} />
            Wczytaj kopię
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            style={{ display: 'none' }}
          />
        </div>
      </section>
    </div>
  );
};
