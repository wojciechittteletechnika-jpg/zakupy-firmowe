export interface Purchase {
  id: string;
  /** Date in YYYY-MM-DD format */
  date: string;
  /** Invoice or receipt number (nr FV lub paragonu) */
  documentNumber: string;
  /** What was purchased (co kupowałeś) */
  item: string;
  /** Quantity (ile), e.g. "2 szt.", "10 m", "1" */
  quantity: string;
  /** Net price in PLN */
  priceNet: number;
  /** Gross price in PLN */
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
  /** Snapshot totals */
  totalNet: number;
  totalGross: number;
  count: number;
}

export type TabView = 'calendar' | 'settle' | 'history';
