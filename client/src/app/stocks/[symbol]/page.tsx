import { StockDetailView } from "@/features/stocks/stock-detail-view";

export default async function StockPage({ params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  return <StockDetailView symbol={symbol} />;
}
