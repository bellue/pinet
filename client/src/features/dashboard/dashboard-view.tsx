"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, CircleAlert, Newspaper, RefreshCw, Star, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeading, SectionHeading } from "@/components/page-heading";
import { SessionMarketCharts } from "@/features/dashboard/session-market-charts";
import { useLiveQuotes } from "@/hooks/use-live-quotes";
import { useInvestorPreferences } from "@/hooks/use-investor-preferences";
import { getDashboard, getReports, getTopMarketCapStocks } from "@/lib/api/market";
import { changeClass, formatMarketSource, formatPrice, formatPublishedAt, formatVolume } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MarketNews, StockQuote } from "@/types/market";

function DashboardSkeleton() {
  return <div className="space-y-4">{[1, 2, 3].map((row) => <Skeleton key={row} className={cn("w-full rounded-md", row === 1 ? "h-28" : "h-72")} />)}</div>;
}

export function DashboardView() {
  const preferences = useInvestorPreferences();
  const symbols = preferences.watchlist;
  const query = useQuery({ queryKey: ["dashboard", symbols], queryFn: () => getDashboard(symbols) });
  const reportsQuery = useQuery({ queryKey: ["reports", symbols], queryFn: () => getReports(symbols) });
  const topStocksQuery = useQuery({ queryKey: ["top-market-cap", 50], queryFn: () => getTopMarketCapStocks(50), staleTime: 10 * 60_000 });
  const live = useLiveQuotes(symbols);

  if (query.isLoading) return <DashboardSkeleton />;
  if (query.isError || !query.data) {
    return <div className="grid min-h-[420px] place-items-center rounded-md border border-zinc-200 bg-white p-6 text-center"><div><CircleAlert className="mx-auto size-8 text-rose-500" /><h1 className="mt-3 font-bold">실제 시장 데이터를 불러오지 못했습니다.</h1><p className="mt-1 text-sm text-zinc-500">백엔드와 네이버 금융 연결 상태를 확인해 주세요.</p><Button className="mt-4" onClick={() => query.refetch()}><RefreshCw className="size-4" /> 다시 시도</Button></div></div>;
  }

  const reports = reportsQuery.data ?? [];
  const liveBySymbol = new Map(live.quotes.map((quote) => [quote.symbol, quote]));
  const watchlist = query.data.quotes.map((quote) => ({ ...quote, ...liveBySymbol.get(quote.symbol) }));
  const news = deduplicateDashboardNews(query.data.news);
  const risingCount = watchlist.filter((quote) => quote.changeRate > 0).length;
  const updateTime = live.updatedAt?.toLocaleTimeString("ko-KR", { hour12: false }) ?? "연결 중";
  const marketSource = live.quotes[0]?.source ?? live.status?.marketDataSource;
  const cards = [
    { label: "관심 종목", value: `${watchlist.length}개`, caption: "관심종목 목록", icon: Star, tone: "text-amber-600 bg-amber-50", href: "/watchlist" },
    { label: "상승 종목", value: `${risingCount}개`, caption: "실제 당일 등락", icon: TrendingUp, tone: "text-blue-600 bg-blue-50", href: "#tracked-stocks" },
    { label: "최신 리포트", value: `${reports.length}건`, caption: "최근 15일 발간", icon: ArrowUpRight, tone: "text-emerald-600 bg-emerald-50", href: "/reports" },
    { label: "최신 뉴스", value: `${news.length}건`, caption: "네이버 종목 뉴스", icon: Newspaper, tone: "text-violet-600 bg-violet-50", href: "/news" },
  ];

  return (
    <>
      <PageHeading title="시장 대시보드" description="KRX·NXT 현재가, 종목 뉴스와 증권사 리포트를 빠르게 확인하세요." action={<div className="flex items-center gap-2 text-xs text-zinc-500"><span className={cn("size-2 rounded-full", live.isConnected ? "bg-emerald-500" : "bg-rose-500")} /> {formatMarketSource(marketSource)} · {updateTime}</div>} />

      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({ label, value, caption, icon: Icon, tone, href }) => <Link key={label} href={href} className="interactive-surface group flex min-h-24 items-center justify-between rounded-md border border-zinc-200 bg-white p-4"><div><p className="text-xs font-medium text-zinc-500">{label}</p><p className="mt-1 text-xl font-bold">{value}</p><p className="mt-1 text-xs text-zinc-400">{caption}</p></div><span className={cn("grid size-9 place-items-center rounded-md transition-transform group-hover:scale-105", tone)}><Icon className="size-4" /></span></Link>)}
      </section>

      <section id="tracked-stocks" className="scroll-mt-20 overflow-hidden rounded-md border border-zinc-200 bg-white">
        <Tabs defaultValue="watchlist">
          <div className="flex flex-col gap-3 border-b border-zinc-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="text-sm font-bold">관심 종목</h2><p className="mt-0.5 text-xs text-zinc-500">NXT 시세가 있으면 NXT 가격을 우선 반영합니다.</p></div>
            <TabsList className="h-9 rounded-md"><TabsTrigger value="watchlist">관심종목</TabsTrigger><TabsTrigger value="market-cap">시총 상위 50</TabsTrigger></TabsList>
          </div>
          <TabsContent value="watchlist" className="mt-0"><StockTable stocks={watchlist} /></TabsContent>
          <TabsContent value="market-cap" className="mt-0">{topStocksQuery.isLoading ? <p className="p-10 text-center text-sm text-zinc-500">시가총액 상위 종목을 불러오는 중입니다.</p> : topStocksQuery.isError ? <p className="p-10 text-center text-sm text-rose-600">시가총액 순위를 불러오지 못했습니다.</p> : <StockTable stocks={topStocksQuery.data ?? []} ranked scrollable />}</TabsContent>
        </Tabs>
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <SessionMarketCharts />

        <section className="overflow-hidden rounded-md border border-zinc-200 bg-white"><SectionHeading title="주요 뉴스" meta="중복 제거된 실제 종목 뉴스" action={<Link href="/news" className="interactive-link flex items-center rounded px-1 py-0.5 text-xs font-semibold text-zinc-500">전체 보기 <ArrowRight className="size-3" /></Link>} /><div className="divide-y divide-zinc-100">{news.length ? news.slice(0, 6).map((item) => <a href={item.sourceUrl} target="_blank" rel="noreferrer" key={item.deduplicationKey} className="interactive-surface block border border-transparent p-4"><div className="flex items-center gap-2 text-xs text-zinc-500"><span>{item.stockNames.join(" · ")}</span><span>·</span><span>{item.source}</span><span>·</span><span>{formatPublishedAt(item.publishedAt)}</span></div><h3 className="mt-1.5 truncate text-sm font-semibold">{item.title}</h3><p className="mt-1 line-clamp-1 text-xs leading-5 text-zinc-500">{item.summary}</p></a>) : <p className="p-8 text-center text-sm text-zinc-500">등록된 최신 뉴스가 없습니다.</p>}</div></section>
      </div>
    </>
  );
}

type DashboardNews = MarketNews & { stockNames: string[]; deduplicationKey: string };

function deduplicateDashboardNews(items: MarketNews[]): DashboardNews[] {
  const unique = new Map<string, DashboardNews>();
  items.forEach((item) => {
    const deduplicationKey = newsDeduplicationKey(item);
    const current = unique.get(deduplicationKey);
    if (current) {
      if (!current.stockNames.includes(item.stockName)) current.stockNames.push(item.stockName);
      return;
    }
    unique.set(deduplicationKey, { ...item, stockNames: [item.stockName], deduplicationKey });
  });
  return [...unique.values()];
}

function newsDeduplicationKey(item: MarketNews) {
  try {
    const url = new URL(item.sourceUrl);
    return `url:${url.origin}${url.pathname.replace(/\/$/, "")}`;
  } catch {
    if (item.id) return `id:${item.id}`;
    return `title:${item.source}:${item.title.replace(/[^0-9A-Za-z가-힣]/g, "").toLowerCase()}`;
  }
}

function StockTable({ stocks, ranked = false, scrollable = false }: { stocks: StockQuote[]; ranked?: boolean; scrollable?: boolean }) {
  const router = useRouter();
  const openStock = (symbol: string) => router.push(`/stocks/${symbol}`);
  return (
    <div className={cn("overflow-x-auto", scrollable && "max-h-[560px] overflow-y-auto")}>
      <table className="w-full min-w-[720px] text-sm">
        <thead className="sticky top-0 z-10 bg-zinc-50 text-xs text-zinc-500"><tr>{ranked && <th className="w-14 px-4 py-2.5 text-center font-medium">순위</th>}<th className="px-4 py-2.5 text-left font-medium">종목</th><th className="px-4 py-2.5 text-right font-medium">현재가</th><th className="px-4 py-2.5 text-right font-medium">등락률</th><th className="px-4 py-2.5 text-right font-medium">거래량</th><th className="px-4 py-2.5 text-right font-medium">시가총액</th></tr></thead>
        <tbody>{stocks.map((stock, index) => <tr key={stock.symbol} role="link" tabIndex={0} aria-label={`${stock.name} 상세 페이지 열기`} onClick={() => openStock(stock.symbol)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openStock(stock.symbol); } }} className="cursor-pointer border-t border-zinc-100 transition-[transform,box-shadow,background-color] duration-150 hover:relative hover:z-10 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_8px_24px_rgba(24,24,27,0.12)] active:translate-y-px active:bg-zinc-50 active:shadow-inner focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-emerald-500 focus-visible:outline-offset-[-2px]">{ranked && <td className="px-4 py-3 text-center text-xs font-semibold text-zinc-400">{index + 1}</td>}<td className="px-4 py-3"><div className="flex items-center gap-2"><span className="font-semibold">{stock.name}</span>{(stock.source === "NAVER_NXT" || stock.priceSource === "NAVER_NXT") && <Badge variant="outline" className="rounded-sm border-blue-200 bg-blue-50 px-1.5 py-0 text-[10px] text-blue-700">NXT</Badge>}</div><span className="text-xs text-zinc-400">{stock.symbol} · {stock.market}</span></td><td className="px-4 py-3 text-right font-semibold tabular-nums">{stock.price > 0 ? `${formatPrice(stock.price)}원` : "-"}</td><td className={cn("px-4 py-3 text-right font-semibold tabular-nums", changeClass(stock.changeRate))}>{stock.changeRate > 0 ? "+" : ""}{stock.changeRate.toFixed(2)}%</td><td className="px-4 py-3 text-right text-zinc-500 tabular-nums">{stock.volume > 0 ? formatVolume(stock.volume) : "-"}</td><td className="px-4 py-3 text-right text-zinc-500">{stock.marketCap}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
