export interface Purchase {
  id: string;
  /** Date in YYYY-MM-DD format */
  date: string;
  /** Invoice, WZ, or receipt number (nr FV / WZ / paragonu) */
  documentNumber: string;
  /** Short description of what was bought (co kupiono) */
  item: string;
  /** Final gross amount in PLN */
  priceGross: number;
  /** Timestamp when added */
  createdAt: string;
  /** If settled, ID of the settlement record; otherwise null */
  settlementId: string | null;
}

export interface Settlement {
  id: string;
  /** ISO timestamp when user confirmed receiving cash */
  settledAt: string;
  /** Optional note (e.g. "Gotówka - grudzień", "Przelew") */
  note: string;
  /** IDs of purchases included in this settlement */
  purchaseIds: string[];
  /** Snapshot total gross amount */
  totalGross: number;
  count: number;
}

export type TabView = 'calendar' | 'settle' | 'history';
