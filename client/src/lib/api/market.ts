import type {
  BrokerReport,
  CandlePoint,
  CandleTimeframe,
  Consensus,
  DashboardData,
  LiveStockQuote,
  MacroEvent,
  MarketEvent,
  MarketNews,
  MarketReport,
  StockQuote,
  SystemStatus,
  TechnicalSignal,
} from "@/types/market";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;
export const DEFAULT_SYMBOLS = ["005930", "000660", "035420", "005380", "247540"];

async function fetchJson<T>(path: string): Promise<T> {
  if (!API_BASE_URL) throw new Error("백엔드 API 주소가 설정되지 않았습니다.");
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) throw new Error("데이터를 불러오지 못했습니다.");
  return response.json() as Promise<T>;
}

export async function getDashboard(symbols = DEFAULT_SYMBOLS): Promise<DashboardData> {
  const [quotes, news] = await Promise.all([
    getStocks(symbols),
    getNews(symbols, 2),
  ]);
  return { quotes, reports: [], news: news.slice(0, 8) };
}

export async function getStocks(symbols: string[]): Promise<StockQuote[]> {
  if (!symbols.length) return [];
  return fetchJson<StockQuote[]>(`/api/v1/stocks?symbols=${encodeURIComponent(symbols.join(","))}`);
}

export async function getTopMarketCapStocks(limit = 50): Promise<StockQuote[]> {
  return fetchJson<StockQuote[]>(`/api/v1/stocks/top-market-cap?limit=${limit}`);
}

export async function searchStocks(keyword: string): Promise<StockQuote[]> {
  if (!keyword.trim()) return [];
  return fetchJson<StockQuote[]>(`/api/v1/stocks/search?q=${encodeURIComponent(keyword.trim())}`);
}

export async function getStock(symbol: string): Promise<StockQuote> {
  return fetchJson<StockQuote>(`/api/v1/stocks/${encodeURIComponent(symbol)}`);
}

export async function getCandles(symbol: string, timeframe: CandleTimeframe, from = "2000-01-01"): Promise<CandlePoint[]> {
  return fetchJson<CandlePoint[]>(`/api/v1/market/candles/${encodeURIComponent(symbol)}?timeframe=${timeframe}&from=${encodeURIComponent(from)}`);
}

export async function getNightFuturesCandles(): Promise<CandlePoint[]> {
  return fetchJson<CandlePoint[]>("/api/v1/market/night-futures/candles");
}

export async function getReports(symbols: string[]): Promise<BrokerReport[]> {
  if (!symbols.length) return [];
  const reports = await fetchJson<BrokerReport[]>(`/api/v1/reports?symbols=${encodeURIComponent(symbols.join(","))}`);
  return reports.map((report) => ({
    ...report,
    sourceUrl: report.sourceUrl.startsWith("/") ? `${API_BASE_URL}${report.sourceUrl}` : report.sourceUrl,
  }));
}

export async function getMarketReports(): Promise<MarketReport[]> {
  return fetchJson<MarketReport[]>("/api/v1/reports/market");
}

export async function getNews(symbols: string[], limit = 5): Promise<MarketNews[]> {
  if (!symbols.length) return [];
  return fetchJson<MarketNews[]>(`/api/v1/news?symbols=${encodeURIComponent(symbols.join(","))}&limit=${limit}`);
}

export async function getMarketEvents(year: number, month: number, symbol?: string, stockName?: string): Promise<MarketEvent[]> {
  const search = new URLSearchParams({ year: String(year), month: String(month) });
  if (symbol) search.set("symbol", symbol);
  if (stockName) search.set("stockName", stockName);
  return fetchJson<MarketEvent[]>(`/api/v1/calendar/events?${search.toString()}`);
}

export async function getMacroEvents(year: number, month: number): Promise<MacroEvent[]> {
  return fetchJson<MacroEvent[]>(`/api/v1/calendar/macro-events?year=${year}&month=${month}`);
}

export async function getConsensus(symbol: string): Promise<Consensus> {
  return fetchJson<Consensus>(`/api/v1/market/consensus/${encodeURIComponent(symbol)}`);
}

export async function getTechnicalSignal(symbol: string): Promise<TechnicalSignal> {
  return fetchJson<TechnicalSignal>(`/api/v1/market/signals/${encodeURIComponent(symbol)}`);
}

export async function getLiveQuotes(symbols: string[]): Promise<LiveStockQuote[]> {
  if (!symbols.length) return [];
  return fetchJson<LiveStockQuote[]>(`/api/v1/market/quotes?symbols=${encodeURIComponent(symbols.join(","))}`);
}

export async function getSystemStatus(): Promise<SystemStatus> {
  return fetchJson<SystemStatus>("/api/v1/system/status");
}
