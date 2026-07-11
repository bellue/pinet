"use client";

import { BellPlus, ExternalLink, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AiSignalPanel } from "@/features/stocks/ai-signal-panel";
import { ConsensusPanel } from "@/features/stocks/consensus-panel";
import { PriceChart } from "@/features/stocks/price-chart";
import { candlesBySymbol, consensusBySymbol, events, news, quotes, reports, signalBySymbol } from "@/lib/mock/market-data";
import { changeClass, formatPrice, formatVolume } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLiveQuotes } from "@/hooks/use-live-quotes";

const periods = ["1일", "1주", "1개월", "3개월", "1년"];

export function StockDetailView({ symbol }: { symbol: string }) {
  const staticQuote = quotes.find((item) => item.symbol === symbol) ?? quotes[0];
  const live = useLiveQuotes([staticQuote.symbol]);
  const liveQuote = live.quotes.find((item) => item.symbol === staticQuote.symbol);
  const quote = { ...staticQuote, ...liveQuote };
  const consensus = consensusBySymbol[quote.symbol] ?? consensusBySymbol["005930"];
  const signal = signalBySymbol[quote.symbol] ?? signalBySymbol["005930"];
  const [period, setPeriod] = useState("3개월");
  const [watching, setWatching] = useState(false);
  const candleData = useMemo(() => {
    const data = candlesBySymbol[quote.symbol] ?? candlesBySymbol["005930"];
    const sizes: Record<string, number> = { "1일": 18, "1주": 30, "1개월": 46, "3개월": 72, "1년": data.length };
    return data.slice(-sizes[period]);
  }, [period, quote.symbol]);
  const stockReports = reports.filter((item) => item.symbol === quote.symbol);
  const visibleReports = stockReports.length ? stockReports : reports.slice(0, 3).map((report) => ({ ...report, symbol: quote.symbol, stockName: quote.name }));

  return (
    <>
      <section className="mb-5 flex flex-col gap-4 border-b border-zinc-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div><div className="flex items-center gap-2"><h1 className="text-2xl font-bold">{quote.name}</h1><Badge variant="outline" className="rounded-sm">{quote.market}</Badge><span className="text-sm text-zinc-400">{quote.symbol}</span><Badge variant="outline" className={cn("rounded-sm", live.status?.mode === "LIVE" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-zinc-200 bg-zinc-100 text-zinc-500")}>{live.status?.mode === "LIVE" ? "KIS 실시간" : "데모 시세"}</Badge></div><div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2"><strong className="text-3xl tabular-nums">{formatPrice(quote.price)}원</strong><span className={cn("pb-1 text-sm font-bold", changeClass(quote.change))}>{quote.change > 0 ? "+" : ""}{formatPrice(quote.change)} ({quote.changeRate > 0 ? "+" : ""}{quote.changeRate.toFixed(2)}%)</span><span className="pb-1 text-xs text-zinc-500">거래량 {formatVolume(quote.volume)} · 시총 {quote.marketCap}</span></div></div>
        <div className="flex gap-2"><Button variant="outline" onClick={() => setWatching((value) => !value)}><Star className={cn("size-4", watching && "fill-amber-400 text-amber-500")} />{watching ? "관심 종목" : "관심 추가"}</Button><Button variant="outline"><BellPlus className="size-4" />알림 설정</Button></div>
      </section>

      <Tabs defaultValue="overview">
        <TabsList className="mb-5 h-10 rounded-md bg-zinc-200/70 p-1"><TabsTrigger value="overview">개요</TabsTrigger><TabsTrigger value="reports">리포트</TabsTrigger><TabsTrigger value="analysis">차트 분석</TabsTrigger><TabsTrigger value="news">뉴스·일정</TabsTrigger></TabsList>
        <TabsContent value="overview" className="space-y-5">
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(340px,.72fr)]">
            <section className="overflow-hidden rounded-md border border-zinc-200 bg-white"><div className="flex flex-col gap-3 border-b border-zinc-200 p-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-bold">주가 차트</h2><p className="text-xs text-zinc-500">캔들 · 거래량 · 주요 이벤트 · 2초 갱신</p></div><div className="flex rounded-md bg-zinc-100 p-1">{periods.map((item) => <button key={item} type="button" onClick={() => setPeriod(item)} className={cn("h-7 rounded px-2.5 text-xs font-semibold", period === item ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-900")}>{item}</button>)}</div></div><PriceChart data={candleData} currentPrice={quote.price} /></section>
            <div className="space-y-5"><AiSignalPanel signal={signal} /><ConsensusPanel consensus={consensus} quote={quote} /></div>
          </div>

          <section className="overflow-hidden rounded-md border border-zinc-200 bg-white"><div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3"><div><h2 className="text-sm font-bold">증권사별 최신 의견</h2><p className="mt-0.5 text-xs text-zinc-500">목표가 변경과 핵심 근거를 비교하세요.</p></div><Button variant="ghost" size="sm">전체 리포트</Button></div><div className="divide-y divide-zinc-100">{visibleReports.map((report) => {
            const diff = ((report.targetPrice - report.previousTargetPrice) / report.previousTargetPrice) * 100;
            return <article key={report.id} className="grid gap-4 p-4 lg:grid-cols-[170px_minmax(0,1fr)_150px] lg:items-center"><div><div className="flex items-center gap-2"><Badge variant="outline" className="rounded-sm border-emerald-200 bg-emerald-50 text-emerald-700">{report.opinion}</Badge><span className="text-xs font-semibold">{report.broker}</span></div><p className="mt-2 text-xs text-zinc-500">{report.analyst} · {report.publishedAt}</p></div><div className="min-w-0"><h3 className="truncate text-sm font-bold">{report.title}</h3><ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">{report.summary.map((summary) => <li key={summary}>· {summary}</li>)}</ul></div><div className="lg:text-right"><p className="text-xs text-zinc-500">목표가</p><strong className="text-base tabular-nums">{formatPrice(report.targetPrice)}원</strong><p className={cn("text-xs font-bold", changeClass(diff))}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}%</p><a href={report.sourceUrl} className="mt-1 inline-flex items-center gap-1 text-xs text-blue-600">원문 <ExternalLink className="size-3" /></a></div></article>;
          })}</div></section>
        </TabsContent>
        <TabsContent value="reports"><ConsensusPanel consensus={consensus} quote={quote} /></TabsContent>
        <TabsContent value="analysis"><div className="grid gap-5 xl:grid-cols-[1.5fr_.7fr]"><section className="overflow-hidden rounded-md border border-zinc-200 bg-white"><PriceChart data={candleData} currentPrice={quote.price} /></section><AiSignalPanel signal={signal} /></div></TabsContent>
        <TabsContent value="news"><div className="grid gap-5 lg:grid-cols-2"><section className="rounded-md border border-zinc-200 bg-white p-4"><h2 className="font-bold">관련 뉴스</h2>{news.map((item) => <article key={item.id} className="border-b border-zinc-100 py-4 last:border-0"><p className="text-xs text-zinc-500">{item.source} · {item.publishedAt}</p><h3 className="mt-1 text-sm font-semibold">{item.title}</h3><p className="mt-1 text-xs leading-5 text-zinc-500">{item.summary}</p></article>)}</section><section className="rounded-md border border-zinc-200 bg-white p-4"><h2 className="font-bold">주요 일정</h2>{events.map((event) => <div key={event.id} className="border-b border-zinc-100 py-4 last:border-0"><p className="text-xs text-zinc-500">{event.date} {event.time}</p><p className="mt-1 text-sm font-semibold">{event.stockName} · {event.title}</p></div>)}</section></div></TabsContent>
      </Tabs>
    </>
  );
}
