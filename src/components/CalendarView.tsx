import React, { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Wallet,
  CheckCircle2,
  Plus,
  Camera,
} from 'lucide-react';
import type { Purchase } from '../types';
import {
  MONTH_NAMES_PL,
  WEEKDAYS_SHORT_PL,
  buildCalendarGrid,
  formatPLN,
  getTodayKey,
} from '../utils/format';

interface CalendarViewProps {
  year: number;
  monthIndex: number;
  onChangeMonth: (year: number, monthIndex: number) => void;
  purchases: Purchase[];
  onSelectDay: (dateKey: string, autoScan?: boolean) => void;
  onOpenSettle: () => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  year,
  monthIndex,
  onChangeMonth,
  purchases,
  onSelectDay,
  onOpenSettle,
}) => {
  const todayKey = getTodayKey();

  const cells = useMemo(
    () => buildCalendarGrid(year, monthIndex),
    [year, monthIndex]
  );

  // Group purchases by dateKey
  const byDate = useMemo(() => {
    const map = new Map<
      string,
      { unsettled: Purchase[]; settled: Purchase[]; totalGross: number }
    >();
    for (const p of purchases) {
      let entry = map.get(p.date);
      if (!entry) {
        entry = { unsettled: [], settled: [], totalGross: 0 };
        map.set(p.date, entry);
      }
      if (p.settlementId) {
        entry.settled.push(p);
      } else {
        entry.unsettled.push(p);
      }
      entry.totalGross += p.priceGross;
    }
    return map;
  }, [purchases]);

  // Global unsettled summary (all time)
  const unsettledSummary = useMemo(() => {
    let gross = 0;
    let net = 0;
    let count = 0;
    for (const p of purchases) {
      if (!p.settlementId) {
        gross += p.priceGross;
        net += p.priceNet;
        count += 1;
      }
    }
    return { gross, net, count };
  }, [purchases]);

  // Current visible month summary
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  const monthSummary = useMemo(() => {
    let unsettledGross = 0;
    let settledGross = 0;
    for (const p of purchases) {
      if (p.date.startsWith(monthPrefix)) {
        if (p.settlementId) settledGross += p.priceGross;
        else unsettledGross += p.priceGross;
      }
    }
    return { unsettledGross, settledGross };
  }, [purchases, monthPrefix]);

  const handlePrevMonth = () => {
    if (monthIndex === 0) onChangeMonth(year - 1, 11);
    else onChangeMonth(year, monthIndex - 1);
  };

  const handleNextMonth = () => {
    if (monthIndex === 11) onChangeMonth(year + 1, 0);
    else onChangeMonth(year, monthIndex + 1);
  };

  const handleToday = () => {
    const now = new Date();
    onChangeMonth(now.getFullYear(), now.getMonth());
  };

  return (
    <div className="view-stack">
      {/* Main reimbursement balance card */}
      <section className="hero-card">
        <div className="hero-top">
          <div>
            <span className="hero-label">Do zwrotu z firmy (nierozliczone)</span>
            <div className="hero-amount">{formatPLN(unsettledSummary.gross)}</div>
            <div className="hero-sub">
              Netto: {formatPLN(unsettledSummary.net)} ·{' '}
              {unsettledSummary.count}{' '}
              {unsettledSummary.count === 1
                ? 'dokument'
                : unsettledSummary.count >= 2 && unsettledSummary.count <= 4
                ? 'dokumenty'
                : 'dokumentów'}
            </div>
          </div>
          <div className="hero-icon">
            <Wallet size={24} />
          </div>
        </div>

        <div className="hero-actions">
          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={onOpenSettle}
            disabled={unsettledSummary.count === 0}
          >
            <CheckCircle2 size={18} />
            {unsettledSummary.count > 0
              ? `Rozlicz nierozliczone (${unsettledSummary.count})`
              : 'Wszystko rozliczone'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-icon-text"
            onClick={() => onSelectDay(todayKey, true)}
            title="Zrób zdjęcie faktury lub paragonu"
          >
            <Camera size={18} />
            Skanuj
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-icon-text"
            onClick={() => onSelectDay(todayKey, false)}
            title="Dodaj zakup na dziś"
          >
            <Plus size={18} />
            Dziś
          </button>
        </div>
      </section>

      {/* Calendar Card */}
      <section className="card calendar-card">
        <div className="calendar-header">
          <button
            type="button"
            className="icon-btn"
            onClick={handlePrevMonth}
            aria-label="Poprzedni miesiąc"
          >
            <ChevronLeft size={20} />
          </button>

          <div className="calendar-title-group">
            <h2 className="calendar-title">
              {MONTH_NAMES_PL[monthIndex]} {year}
            </h2>
            <button
              type="button"
              className="today-pill"
              onClick={handleToday}
            >
              Dziś
            </button>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={handleNextMonth}
            aria-label="Następny miesiąc"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="calendar-weekdays">
          {WEEKDAYS_SHORT_PL.map((wd) => (
            <div key={wd} className="weekday-label">
              {wd}
            </div>
          ))}
        </div>

        <div className="calendar-grid">
          {cells.map((cell) => {
            const info = byDate.get(cell.dateKey);
            const isToday = cell.dateKey === todayKey;
            const hasUnsettled = (info?.unsettled.length ?? 0) > 0;
            const hasSettled = (info?.settled.length ?? 0) > 0;

            return (
              <button
                key={cell.dateKey}
                type="button"
                className={[
                  'cal-day',
                  !cell.inCurrentMonth ? 'cal-day-muted' : '',
                  isToday ? 'cal-day-today' : '',
                  hasUnsettled ? 'cal-day-has-unsettled' : '',
                  !hasUnsettled && hasSettled ? 'cal-day-has-settled' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => onSelectDay(cell.dateKey)}
              >
                <span className="cal-day-num">{cell.day}</span>
                <div className="cal-dots">
                  {hasUnsettled && (
                    <span
                      className="dot dot-amber"
                      title="Zakupy nierozliczone"
                    />
                  )}
                  {hasSettled && (
                    <span
                      className="dot dot-green"
                      title="Zakupy rozliczone"
                    />
                  )}
                </div>
                {info && info.totalGross > 0 && (
                  <span className="cal-day-sum">
                    {Math.round(info.totalGross)} zł
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="calendar-footer">
          <div className="legend">
            <span className="legend-item">
              <span className="dot dot-amber" /> Nierozliczone
            </span>
            <span className="legend-item">
              <span className="dot dot-green" /> Rozliczone
            </span>
          </div>
          <p className="calendar-hint">
            Kliknij dowolny dzień, aby dopisać fakturę lub paragon.
          </p>
        </div>
      </section>

      {/* Current month quick strip */}
      <section className="card month-strip">
        <div className="month-strip-item">
          <span className="muted-label">
            {MONTH_NAMES_PL[monthIndex]} — do zwrotu
          </span>
          <strong className="text-amber">
            {formatPLN(monthSummary.unsettledGross)}
          </strong>
        </div>
        <div className="month-strip-divider" />
        <div className="month-strip-item">
          <span className="muted-label">
            {MONTH_NAMES_PL[monthIndex]} — rozliczone
          </span>
          <strong className="text-green">
            {formatPLN(monthSummary.settledGross)}
          </strong>
        </div>
      </section>
    </div>
  );
};
