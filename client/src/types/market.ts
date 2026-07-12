export type SignalTone = "positive" | "neutral" | "caution";

export interface StockQuote {
  symbol: string;
  name: string;
  market: string;
  price: number;
  change: number;
  changeRate: number;
  volume: number;
  marketCap: string;
  marketCapValue?: number;
  sparkline: number[];
  priceSource?: string;
  priceUpdatedAt?: string;
  source?: string;
  securityType?: string;
}

export interface BrokerReport {
  id: string;
  symbol: string;
  stockName: string;
  broker: string;
  analyst?: string;
  title: string;
  opinion?: string;
  targetPrice?: number;
  previousTargetPrice?: number;
  publishedAt: string;
  summary: string[];
  sourceUrl: string;
}

export interface MarketReport {
  id: string;
  market: "KOSPI" | "KOSDAQ" | "KOSPI·KOSDAQ";
  broker: string;
  title: string;
  publishedAt: string;
  summary: string[];
  sourceUrl: string;
}

export interface MarketNews {
  id: string;
  symbol: string;
  stockName: string;
  title: string;
  source: string;
  publishedAt: string;
  summary: string;
  sourceUrl: string;
}

export interface MarketEvent {
  id: string;
  symbol?: string | null;
  stockName: string;
  market: string;
  eventType: "IR" | "EARNINGS" | "DIVIDEND" | "SHAREHOLDER_MEETING" | "CORPORATE_ACTION" | "CLINICAL" | "LISTING";
  title: string;
  location?: string | null;
  date: string;
  time?: string | null;
  source: string;
  sourceUrl: string;
}

export interface MacroEvent {
  id: string;
  country: "한국" | "미국";
  importance: 3 | 5;
  title: string;
  originalTitle: string;
  date: string;
  time: string;
  actual?: string | null;
  forecast?: string | null;
  previous?: string | null;
  investmentPoint: string;
  source: string;
  sourceUrl: string;
}

export interface SignalFactor {
  label: string;
  value: string;
  tone: SignalTone;
  detail: string;
}

export interface TechnicalPriceLevel {
  type: "support" | "resistance";
  price: number;
  distanceRate: number;
  basis: string;
  detail: string;
}

export interface TechnicalSignal {
  symbol: string;
  score: number;
  tone: SignalTone;
  label: "긍정" | "중립" | "주의";
  updatedAt: string;
  support?: TechnicalPriceLevel;
  resistance?: TechnicalPriceLevel;
  factors: SignalFactor[];
  methodology: string;
}

export interface Consensus {
  symbol: string;
  asOf?: string | null;
  recommendationMean?: number | null;
  targetPriceMean?: number | null;
  source: string;
}

export interface CandlePoint {
  time: string | number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface DashboardData {
  quotes: StockQuote[];
  reports: BrokerReport[];
  news: MarketNews[];
}

export interface LiveStockQuote {
  symbol: string;
  price: number;
  change: number;
  changeRate: number;
  volume: number;
  source: "KIS" | "DEMO" | string;
  updatedAt: string;
  session?: string;
  marketStatus?: string;
  krxPrice?: number;
  nxtPrice?: number;
}

export interface SystemStatus {
  mode: "LIVE" | "DEMO";
  marketDataSource: string;
  pollingIntervalMs: number;
  serverTime: string;
}

export type CandleTimeframe = "minute1" | "minute5" | "minute15" | "minute30" | "hour1" | "day" | "week" | "month";
