import { useState, useEffect, useMemo } from 'react';
import { CalendarDays, CheckCircle2, History, Receipt } from 'lucide-react';
import type { Purchase, Settlement, TabView } from './types';
import {
  generateId,
  loadPurchases,
  loadSettlements,
  savePurchases,
  saveSettlements,
} from './utils/storage';
import { formatPLN } from './utils/format';
import { CalendarView } from './components/CalendarView';
import { DayModal } from './components/DayModal';
import { SettleView } from './components/SettleView';
import { HistoryView } from './components/HistoryView';

export function App() {
  const now = new Date();
  const [activeTab, setActiveTab] = useState<TabView>('calendar');
  const [year, setYear] = useState(now.getFullYear());
  const [monthIndex, setMonthIndex] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [autoScanOnOpen, setAutoScanOnOpen] = useState(false);

  const [purchases, setPurchases] = useState<Purchase[]>(() => loadPurchases());
  const [settlements, setSettlements] = useState<Settlement[]>(() =>
    loadSettlements()
  );
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    savePurchases(purchases);
  }, [purchases]);

  useEffect(() => {
    saveSettlements(settlements);
  }, [settlements]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const unsettledCount = useMemo(
    () => purchases.filter((p) => !p.settlementId).length,
    [purchases]
  );

  const selectedDayPurchases = useMemo(() => {
    if (!selectedDay) return [];
    return purchases
      .filter((p) => p.date === selectedDay)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [purchases, selectedDay]);

  const handleAddPurchase = (data: {
    date: string;
    documentNumber: string;
    item: string;
    quantity: string;
    priceNet: number;
    priceGross: number;
  }) => {
    const newPurchase: Purchase = {
      id: generateId('zak'),
      ...data,
      createdAt: new Date().toISOString(),
      settlementId: null,
    };
    setPurchases((prev) => [newPurchase, ...prev]);
    showToast(`Dodano zakup: ${data.documentNumber} (${formatPLN(data.priceGross)})`);
  };

  const handleUpdatePurchase = (
    id: string,
    data: {
      documentNumber: string;
      item: string;
      quantity: string;
      priceNet: number;
      priceGross: number;
    }
  ) => {
    setPurchases((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...data } : p))
    );
    showToast('Zapisano zmiany zakupu');
  };

  const handleDeletePurchase = (id: string) => {
    setPurchases((prev) => prev.filter((p) => p.id !== id));
    showToast('Usunięto zakup');
  };

  const handleConfirmSettlement = (purchaseIds: string[], note: string) => {
    const idSet = new Set(purchaseIds);
    const items = purchases.filter((p) => idSet.has(p.id) && !p.settlementId);
    if (items.length === 0) return;

    const settlementId = generateId('roz');
    const totalNet =
      Math.round(items.reduce((sum, p) => sum + p.priceNet, 0) * 100) / 100;
    const totalGross =
      Math.round(items.reduce((sum, p) => sum + p.priceGross, 0) * 100) / 100;

    const newSettlement: Settlement = {
      id: settlementId,
      settledAt: new Date().toISOString(),
      note,
      purchaseIds: items.map((p) => p.id),
      totalNet,
      totalGross,
      count: items.length,
    };

    setPurchases((prev) =>
      prev.map((p) => (idSet.has(p.id) ? { ...p, settlementId } : p))
    );
    setSettlements((prev) => [newSettlement, ...prev]);
    showToast(`Rozliczono ${items.length} dok. (${formatPLN(totalGross)})`);
    setActiveTab('history');
  };

  const handleImportBackup = (
    importedPurchases: Purchase[],
    importedSettlements: Settlement[]
  ) => {
    setPurchases(importedPurchases);
    setSettlements(importedSettlements);
    showToast('Przywrócono kopię zapasową');
  };

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="brand">
            <div className="brand-icon">
              <Receipt size={18} />
            </div>
            <div>
              <h1 className="brand-title">Zakupy Firmowe</h1>
              <span className="brand-sub">Zwroty z prywatnych środków</span>
            </div>
          </div>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'calendar' && (
          <CalendarView
            year={year}
            monthIndex={monthIndex}
            onChangeMonth={(y, m) => {
              setYear(y);
              setMonthIndex(m);
            }}
            purchases={purchases}
            onSelectDay={(dateKey, autoScan = false) => {
              setAutoScanOnOpen(autoScan);
              setSelectedDay(dateKey);
            }}
            onOpenSettle={() => setActiveTab('settle')}
          />
        )}

        {activeTab === 'settle' && (
          <SettleView
            purchases={purchases}
            onConfirmSettlement={handleConfirmSettlement}
            onGoToCalendar={() => setActiveTab('calendar')}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            purchases={purchases}
            settlements={settlements}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      {/* Bottom Mobile Navigation */}
      <nav className="bottom-nav" aria-label="Nawigacja główna">
        <button
          type="button"
          className={`nav-item ${activeTab === 'calendar' ? 'nav-active' : ''}`}
          onClick={() => setActiveTab('calendar')}
        >
          <CalendarDays size={21} />
          <span>Kalendarz</span>
        </button>

        <button
          type="button"
          className={`nav-item ${activeTab === 'settle' ? 'nav-active' : ''}`}
          onClick={() => setActiveTab('settle')}
        >
          <div className="nav-icon-wrap">
            <CheckCircle2 size={21} />
            {unsettledCount > 0 && (
              <span className="nav-badge">{unsettledCount}</span>
            )}
          </div>
          <span>Rozlicz</span>
        </button>

        <button
          type="button"
          className={`nav-item ${activeTab === 'history' ? 'nav-active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={21} />
          <span>Historia</span>
        </button>
      </nav>

      {/* Day Purchase Modal */}
      {selectedDay && (
        <DayModal
          dateKey={selectedDay}
          purchases={selectedDayPurchases}
          autoScanOnOpen={autoScanOnOpen}
          onChangeDate={(newDateKey) => {
            setSelectedDay(newDateKey);
            const [y, m] = newDateKey.split('-').map(Number);
            if (y && m) {
              setYear(y);
              setMonthIndex(m - 1);
            }
          }}
          onClose={() => {
            setSelectedDay(null);
            setAutoScanOnOpen(false);
          }}
          onAddPurchase={handleAddPurchase}
          onUpdatePurchase={handleUpdatePurchase}
          onDeletePurchase={handleDeletePurchase}
        />
      )}

      {/* Toast feedback */}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
