import { dashboardData, quotes } from "@/lib/mock/market-data";
import type { DashboardData, StockQuote } from "@/types/market";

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
