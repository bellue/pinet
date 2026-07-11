"use client";

import { BellPlus, BellRing, ChevronDown, ChevronUp, ExternalLink, Star } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CompanyCalendar } from "@/components/company-calendar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReportOpinionChart } from "@/features/reports/report-opinion-chart";
import { AiSignalPanel } from "@/features/stocks/ai-signal-panel";
import { ConsensusPanel } from "@/features/stocks/consensus-panel";
import { PriceChart } from "@/features/stocks/price-chart";
import { useLiveQuotes } from "@/hooks/use-live-quotes";
import { useInvestorPreferences } from "@/hooks/use-investor-preferences";
import { getCandles, getConsensus, getNews, getReports, getStock, getTechnicalSignal } from "@/lib/api/market";
import { changeClass, formatMarketSource, formatPrice, formatPublishedAt, formatReportOpinion, formatVolume } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CandleTimeframe, StockQuote } from "@/types/market";

const longTimeframes: { label: string; value: CandleTimeframe }[] = [
  { label: "일봉", value: "day" },
  { label: "주봉", value: "week" },
  { label: "월봉", value: "month" },
];
const intradayTimeframes: { label: string; value: CandleTimeframe }[] = [
  { label: "1분", value: "minute1" },
  { label: "5분", value: "minute5" },
  { label: "15분", value: "minute15" },
  { label: "30분", value: "minute30" },
  { label: "1시간", value: "hour1" },
];
const ranges = ["1년", "5년", "전체"] as const;

function emptyStock(symbol: string): StockQuote {
  return { symbol, name: symbol, market: "-", price: 0, change: 0, changeRate: 0, volume: 0, marketCap: "-", sparkline: [] };
}

export function StockDetailView({ symbol }: { symbol: string }) {
  const [timeframe, setTimeframe] = useState<CandleTimeframe>("day");
  const [showIntraday, setShowIntraday] = useState(false);
  const [range, setRange] = useState<(typeof ranges)[number]>("전체");
  const [chartViewMode, setChartViewMode] = useState<"recent" | "fit">("recent");
  const stockQuery = useQuery({ queryKey: ["stock", symbol], queryFn: () => getStock(symbol) });
  const live = useLiveQuotes([symbol]);
  const candleQuery = useQuery({ queryKey: ["candles", symbol, timeframe], queryFn: () => getCandles(symbol, timeframe) });
  const reportsQuery = useQuery({ queryKey: ["reports", [symbol]], queryFn: () => getReports([symbol]) });
  const consensusQuery = useQuery({ queryKey: ["consensus", symbol], queryFn: () => getConsensus(symbol) });
  const signalQuery = useQuery({ queryKey: ["technical-signal", symbol], queryFn: () => getTechnicalSignal(symbol) });
  const newsQuery = useQuery({ queryKey: ["news", symbol], queryFn: () => getNews([symbol], 8) });
  const preferences = useInvestorPreferences();

  const baseQuote = stockQuery.data ?? emptyStock(symbol);
  const liveQuote = live.quotes.find((item) => item.symbol === symbol);
  const quote = { ...baseQuote, ...liveQuote };
  const marketSource = liveQuote?.source ?? live.status?.marketDataSource;
  const hasActualPrice = marketSource === "KIS" || marketSource === "NAVER" || marketSource === "NAVER_NXT";
  const isIntraday = timeframe.startsWith("minute") || timeframe === "hour1";
  const candleData = useMemo(() => {
    const data = candleQuery.data ?? [];
    if (isIntraday || range === "전체" || data.length === 0) return data;
    const cutoff = new Date(`${data.at(-1)?.time}T00:00:00`);
    cutoff.setFullYear(cutoff.getFullYear() - (range === "1년" ? 1 : 5));
    return data.filter((item) => new Date(`${item.time}T00:00:00`) >= cutoff);
  }, [candleQuery.data, isIntraday, range]);
  const reports = reportsQuery.data ?? [];
  const news = newsQuery.data ?? [];
  const watched = preferences.isWatched(symbol);
  const alertEnabled = preferences.hasAlert(symbol);

  return (
    <>
      <section className="mb-5 flex flex-col gap-4 border-b border-zinc-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{stockQuery.isLoading ? "종목 정보 불러오는 중" : quote.name}</h1>
            <Badge variant="outline" className="rounded-sm">{quote.market}</Badge>
            <span className="text-sm text-zinc-400">{quote.symbol}</span>
            <Badge variant="outline" className={cn("rounded-sm", hasActualPrice ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-zinc-200 bg-zinc-100 text-zinc-500")}>{formatMarketSource(marketSource)}</Badge>
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2">
            <strong className="text-3xl tabular-nums">{quote.price > 0 ? `${formatPrice(quote.price)}원` : "-"}</strong>
            {quote.price > 0 && <span className={cn("pb-1 text-sm font-bold", changeClass(quote.change))}>{quote.change > 0 ? "+" : ""}{formatPrice(quote.change)} ({quote.changeRate > 0 ? "+" : ""}{quote.changeRate.toFixed(2)}%)</span>}
            <span className="pb-1 text-xs text-zinc-500">거래량 {quote.volume > 0 ? formatVolume(quote.volume) : "-"} · 시총 {quote.marketCap}</span>
            {liveQuote?.nxtPrice && liveQuote.krxPrice && <span className="pb-1 text-xs font-medium text-blue-600">NXT {formatPrice(liveQuote.nxtPrice)}원 · KRX {formatPrice(liveQuote.krxPrice)}원 · 통합 거래량</span>}
          </div>
        </div>
        <div className="flex gap-2"><Button variant="outline" className={cn(watched && "border-amber-300 bg-amber-50 text-amber-700")} onClick={() => preferences.toggleWatchlist(symbol)} aria-pressed={watched}><Star className={cn("size-4", watched && "fill-current")} />{watched ? "관심 해제" : "관심 추가"}</Button><Button variant="outline" className={cn(alertEnabled && "border-emerald-300 bg-emerald-50 text-emerald-700")} onClick={() => preferences.toggleAlert(symbol)} aria-pressed={alertEnabled}>{alertEnabled ? <BellRing className="size-4" /> : <BellPlus className="size-4" />}{alertEnabled ? "알림 해제" : "알림 설정"}</Button></div>
      </section>

      <Tabs defaultValue="overview">
        <TabsList className="mb-5 h-10 rounded-md bg-zinc-200/70 p-1"><TabsTrigger value="overview">개요</TabsTrigger><TabsTrigger value="reports">리포트</TabsTrigger><TabsTrigger value="analysis">차트 분석</TabsTrigger><TabsTrigger value="news">뉴스·일정</TabsTrigger></TabsList>
        <TabsContent value="overview" className="space-y-5">
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(340px,.72fr)]">
            <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
              <div className="flex flex-col gap-3 border-b border-zinc-200 p-3 lg:flex-row lg:items-center lg:justify-between">
                <div><h2 className="text-sm font-bold">주가 차트</h2><p className="text-xs text-zinc-500">{isIntraday ? "네이버 실제 최근 분봉 · 거래량 · 2초 현재가 갱신" : "네이버 실제 장기 시세 · 거래량 · 2초 현재가 갱신"}</p></div>
                <div className="flex flex-col items-end gap-2">
                  <div className="flex flex-wrap justify-end gap-2">
                    <div className="flex rounded-md bg-blue-50 p-1">{longTimeframes.map((item) => <button key={item.value} type="button" onClick={() => { setTimeframe(item.value); setChartViewMode("recent"); }} className={cn("h-7 rounded px-2.5 text-xs font-semibold", timeframe === item.value ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-blue-700")}>{item.label}</button>)}<button type="button" onClick={() => setShowIntraday((current) => !current)} className="ml-1 flex h-7 items-center gap-1 rounded px-2.5 text-xs font-semibold text-blue-600 hover:bg-white">분봉·시간봉 {showIntraday ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}</button></div>
                    {!isIntraday && <div className="flex rounded-md bg-zinc-100 p-1">{ranges.map((item) => <button key={item} type="button" onClick={() => { setRange(item); setChartViewMode("fit"); }} className={cn("h-7 rounded px-2.5 text-xs font-semibold", range === item ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-900")}>{item}</button>)}</div>}
                  </div>
                  {showIntraday && <div className="flex rounded-md border border-blue-100 bg-blue-50/70 p-1">{intradayTimeframes.map((item) => <button key={item.value} type="button" onClick={() => { setTimeframe(item.value); setChartViewMode("recent"); }} className={cn("h-7 rounded px-3 text-xs font-semibold", timeframe === item.value ? "bg-[var(--pinet-brand)] text-white shadow-sm" : "text-blue-700 hover:bg-white")}>{item.label}</button>)}</div>}
                </div>
              </div>
              {candleQuery.isError ? <p className="p-8 text-center text-sm text-zinc-500">실제 차트 데이터를 불러오지 못했습니다.</p> : <PriceChart data={candleData} currentPrice={quote.price} reports={reports} viewMode={chartViewMode} />}
            </section>
            <AiSignalPanel signal={signalQuery.data} isLoading={signalQuery.isLoading} />
          </div>

          <div className="grid items-stretch gap-5 xl:grid-cols-2"><ConsensusPanel consensus={consensusQuery.data} quote={quote} isLoading={consensusQuery.isLoading} /><ReportOpinionChart reports={reports} isLoading={reportsQuery.isLoading} compact /></div>

          <ReportList reports={reports} isLoading={reportsQuery.isLoading} symbol={symbol} stockName={quote.name} />
        </TabsContent>
        <TabsContent value="reports" className="space-y-5"><div className="grid items-stretch gap-5 xl:grid-cols-2"><ConsensusPanel consensus={consensusQuery.data} quote={quote} isLoading={consensusQuery.isLoading} /><ReportOpinionChart reports={reports} isLoading={reportsQuery.isLoading} compact /></div><ReportList reports={reports} isLoading={reportsQuery.isLoading} symbol={symbol} stockName={quote.name} /></TabsContent>
        <TabsContent value="analysis"><div className="grid gap-5 xl:grid-cols-[1.5fr_.7fr]"><section className="overflow-hidden rounded-md border border-zinc-200 bg-white"><PriceChart data={candleData} currentPrice={quote.price} reports={reports} viewMode={chartViewMode} /></section><AiSignalPanel signal={signalQuery.data} isLoading={signalQuery.isLoading} /></div></TabsContent>
        <TabsContent value="news">
          <div className="space-y-5">
            <CompanyCalendar symbol={symbol} stockName={quote.name} />
            <section className="rounded-md border border-zinc-200 bg-white p-4"><h2 className="font-bold">관련 뉴스</h2>{newsQuery.isLoading ? <p className="py-8 text-center text-sm text-zinc-500">실제 뉴스를 불러오는 중입니다.</p> : news.length ? news.map((item) => <a href={item.sourceUrl} target="_blank" rel="noreferrer" key={item.id} className="interactive-surface block border border-transparent border-b-zinc-100 p-4 last:border-b-transparent"><p className="text-xs text-zinc-500">{item.source} · {formatPublishedAt(item.publishedAt)}</p><h3 className="mt-1 text-sm font-semibold">{item.title}</h3><p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">{item.summary}</p></a>) : <p className="py-8 text-center text-sm text-zinc-500">등록된 최신 뉴스가 없습니다.</p>}</section>
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}

function ReportList({ reports, isLoading, symbol, stockName }: { reports: Awaited<ReturnType<typeof getReports>>; isLoading: boolean; symbol: string; stockName: string }) {
  return (
    <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3"><div><h2 className="text-sm font-bold">실제 증권사 리포트</h2><p className="mt-0.5 text-xs text-zinc-500">최근 15일 전체 발간 자료와 상세 목표가·투자의견을 제공합니다.</p></div><Button asChild variant="ghost" size="sm"><Link href={`/reports?symbol=${symbol}&name=${encodeURIComponent(stockName)}`}>전체 리포트</Link></Button></div>
      <div className="divide-y divide-zinc-100">{isLoading ? <p className="p-6 text-center text-sm text-zinc-500">실제 리포트를 불러오는 중입니다.</p> : reports.length ? reports.map((report) => <article key={report.id} className="grid gap-4 p-4 transition-colors hover:bg-zinc-50/60 lg:grid-cols-[170px_minmax(0,1fr)_150px] lg:items-center"><div><div className="flex items-center gap-2"><Badge variant="outline" className="rounded-sm border-blue-200 bg-blue-50 text-blue-700">리서치</Badge><span className="text-xs font-semibold">{report.broker}</span></div><p className="mt-2 text-xs text-zinc-500">{report.publishedAt}</p></div><div className="min-w-0"><h3 className="truncate text-sm font-bold">{report.title}</h3><p className="mt-1 text-xs text-zinc-500">투자의견 {formatReportOpinion(report.opinion)}{report.targetPrice ? ` · 목표가 ${formatPrice(report.targetPrice)}원` : " · 목표가 미제공"}</p>{report.summary[0] && <p className="mt-1 truncate text-xs text-zinc-500">{report.summary[0]}</p>}</div><div className="lg:text-right"><a href={report.sourceUrl} target="_blank" rel="noreferrer" className="interactive-link inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs font-semibold text-blue-600">원문 PDF <ExternalLink className="size-3" /></a></div></article>) : <p className="p-6 text-center text-sm text-zinc-500">등록된 최신 리포트가 없습니다.</p>}</div>
    </section>
  );
}
