import type { Purchase, Settlement } from '../types';

const PURCHASES_KEY = 'zakupy_firmowe_purchases_v1';
const SETTLEMENTS_KEY = 'zakupy_firmowe_settlements_v1';

export function loadPurchases(): Purchase[] {
  try {
    const raw = localStorage.getItem(PURCHASES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePurchases(purchases: Purchase[]): void {
  try {
    localStorage.setItem(PURCHASES_KEY, JSON.stringify(purchases));
  } catch (err) {
    console.error('Błąd zapisu zakupów:', err);
  }
}

export function loadSettlements(): Settlement[] {
  try {
    const raw = localStorage.getItem(SETTLEMENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSettlements(settlements: Settlement[]): void {
  try {
    localStorage.setItem(SETTLEMENTS_KEY, JSON.stringify(settlements));
  } catch (err) {
    console.error('Błąd zapisu rozliczeń:', err);
  }
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export interface BackupPayload {
  version: 1;
  exportedAt: string;
  purchases: Purchase[];
  settlements: Settlement[];
}

export function exportBackupJSON(purchases: Purchase[], settlements: Settlement[]): void {
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    purchases,
    settlements,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `zakupy-firmowe-kopia-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
