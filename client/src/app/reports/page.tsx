import { ReportsView } from "@/features/reports/reports-view";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ symbol?: string; name?: string }> }) {
  const { symbol, name } = await searchParams;
  return <ReportsView symbol={symbol?.match(/^[0-9]{6}$/) ? symbol : undefined} stockName={name} />;
}
