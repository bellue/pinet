export type SignalTone = "positive" | "neutral" | "caution";

export interface StockQuote {
  symbol: string;
  name: string;
  market: "KOSPI" | "KOSDAQ";
  price: number;
  change: number;
  changeRate: number;
  volume: number;
  marketCap: string;
  sparkline: number[];
}

export interface BrokerReport {
  id: string;
  symbol: string;
  stockName: string;
  broker: string;
  analyst: string;
  title: string;
  opinion: "매수" | "중립" | "주의";
  targetPrice: number;
  previousTargetPrice: number;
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
  sentiment: SignalTone;
  summary: string;
}

export interface MarketEvent {
  id: string;
  symbol: string;
  stockName: string;
  type: "실적" | "배당" | "공시" | "목표가";
  title: string;
  date: string;
  time?: string;
}

export interface SignalFactor {
  label: string;
  value: string;
  tone: SignalTone;
  detail: string;
}

export interface AiSignal {
  symbol: string;
  score: number;
  confidence: number;
  tone: SignalTone;
  label: "긍정적" | "중립" | "주의";
  updatedAt: string;
  factors: SignalFactor[];
}

export interface Consensus {
  symbol: string;
  buy: number;
  hold: number;
  caution: number;
  averageTarget: number;
  highTarget: number;
  lowTarget: number;
  coverage: number;
  dispersion: number;
}

export interface CandlePoint {
  time: string;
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
  events: MarketEvent[];
}

export interface LiveStockQuote {
  symbol: string;
  price: number;
  change: number;
  changeRate: number;
  volume: number;
  source: "KIS" | "DEMO" | string;
  updatedAt: string;
}

export interface SystemStatus {
  mode: "LIVE" | "DEMO";
  marketDataSource: string;
  pollingIntervalMs: number;
  serverTime: string;
}
