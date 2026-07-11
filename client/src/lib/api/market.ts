import { dashboardData, quotes } from "@/lib/mock/market-data";
import type { DashboardData, LiveStockQuote, StockQuote, SystemStatus } from "@/types/market";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

async function fetchJson<T>(path: string): Promise<T> {
  if (!API_BASE_URL) {
    await new Promise((resolve) => setTimeout(resolve, 320));
    throw new Error("Mock fallback must be handled by the caller");
  }

  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) throw new Error("데이터를 불러오지 못했습니다.");
  return response.json() as Promise<T>;
}

export async function getDashboard(): Promise<DashboardData> {
  if (!API_BASE_URL) {
    await new Promise((resolve) => setTimeout(resolve, 320));
    return dashboardData;
  }
  return fetchJson<DashboardData>("/api/v1/dashboard");
}

export async function searchStocks(keyword: string): Promise<StockQuote[]> {
  if (!keyword.trim()) return [];
  if (!API_BASE_URL) {
    const normalized = keyword.trim().toLowerCase();
    return quotes.filter((quote) => quote.name.toLowerCase().includes(normalized) || quote.symbol.includes(normalized));
  }
  return fetchJson<StockQuote[]>(`/api/v1/stocks/search?q=${encodeURIComponent(keyword)}`);
}

export async function getLiveQuotes(symbols: string[]): Promise<LiveStockQuote[]> {
  if (!API_BASE_URL) {
    return quotes.filter((quote) => symbols.includes(quote.symbol)).map((quote) => ({
      symbol: quote.symbol,
      price: quote.price,
      change: quote.change,
      changeRate: quote.changeRate,
      volume: quote.volume,
      source: "DEMO",
      updatedAt: new Date().toISOString(),
    }));
  }
  return fetchJson<LiveStockQuote[]>(`/api/v1/market/quotes?symbols=${encodeURIComponent(symbols.join(","))}`);
}

export async function getSystemStatus(): Promise<SystemStatus> {
  if (!API_BASE_URL) {
    return { mode: "DEMO", marketDataSource: "DEMO", pollingIntervalMs: 2_000, serverTime: new Date().toISOString() };
  }
  return fetchJson<SystemStatus>("/api/v1/system/status");
}
