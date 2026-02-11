export interface Ticker {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  price: number;
  priceChangePercent: number;
  volume: number;
  history: number[]; // Simple array for sparkline
}

export interface Candle {
  time: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
}

export type SortField = 'symbol' | 'price' | 'change' | 'volume';
export type SortOrder = 'asc' | 'desc';
