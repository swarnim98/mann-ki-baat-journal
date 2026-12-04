export type ScanWindow = "30d" | "90d" | "1y";

export interface JournalEntry {
  id: string;
  user_id: string;
  content: string; // encrypted at rest; decrypt before display
  language_code: string | null;
  audio_url: string | null;
  is_voice: boolean;
  crisis_flagged: boolean;
  created_at: string;
}

export interface CreditLedgerRow {
  id: string;
  user_id: string;
  delta: number;
  reason: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ScanResult {
  id: string;
  user_id: string;
  scan_window: ScanWindow;
  content: string;
  entry_count: number;
  created_at: string;
}

export interface StripeCheckoutSessionRow {
  id: string;
  user_id: string;
  price_id: string;
  credits: number;
  amount_subunits: number;
  currency: string;
  status: string;
  created_at: string;
}

export const SCAN_WINDOW_DAYS: Record<ScanWindow, number> = {
  "30d": 30,
  "90d": 90,
  "1y": 365,
};

export const SCAN_WINDOW_CREDIT_COST: Record<ScanWindow, number> = {
  "30d": 10,
  "90d": 20,
  "1y": 40,
};

export const SCAN_WINDOW_LABEL: Record<ScanWindow, string> = {
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "1y": "Last year",
};
