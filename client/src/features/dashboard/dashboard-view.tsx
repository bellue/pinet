"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarClock, CircleAlert, RefreshCw, Star } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MiniSparkline } from "@/components/mini-sparkline";
import { PageHeading, SectionHeading } from "@/components/page-heading";
import { getDashboard } from "@/lib/api/market";
import { changeClass, formatPrice, formatVolume } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLiveQuotes } from "@/hooks/use-live-quotes";

const WATCHLIST_SYMBOLS = ["005930", "000660", "035420", "005380", "247540"];

const reportTone = {
  매수: "border-emerald-200 bg-emerald-50 text-emerald-700",
  중립: "border-amber-200 bg-amber-50 text-amber-700",
  주의: "border-rose-200 bg-rose-50 text-rose-700",
};

function DashboardSkeleton() {
  return <div className="space-y-4">{[1, 2, 3].map((row) => <Skeleton key={row} className={cn("w-full rounded-md", row === 1 ? "h-28" : "h-72")} />)}</div>;
}

export function DashboardView() {
  const query = useQuery({ queryKey: ["dashboard"], queryFn: getDashboard });
  const live = useLiveQuotes(WATCHLIST_SYMBOLS);

  if (query.isLoading) return <DashboardSkeleton />;
  if (query.isError || !query.data) {
    return (
      <div className="grid min-h-[420px] place-items-center rounded-md border border-zinc-200 bg-white p-6 text-center">
        <div><CircleAlert className="mx-auto size-8 text-rose-500" /><h1 className="mt-3 font-bold">데이터를 불러오지 못했습니다.</h1><Button className="mt-4" onClick={() => query.refetch()}><RefreshCw className="size-4" /> 다시 시도</Button></div>
      </div>
    );
  }

  const { quotes: staticQuotes, reports, news, events } = query.data;
  const liveBySymbol = new Map(live.quotes.map((quote) => [quote.symbol, quote]));
  const quotes = staticQuotes.map((quote) => ({ ...quote, ...liveBySymbol.get(quote.symbol) }));
  const risingReports = reports.filter((report) => report.targetPrice > report.previousTargetPrice).length;
  const updateTime = live.updatedAt?.toLocaleTimeString("ko-KR", { hour12: false }) ?? "연결 중";
  const liveMode = live.status?.mode === "LIVE";

  return (
    <>
      <PageHeading title="시장 대시보드" description="관심 종목과 리포트 변화를 빠르게 확인하세요." action={<div className="flex items-center gap-2 text-xs text-zinc-500"><span className={cn("size-2 rounded-full", live.isConnected ? "bg-emerald-500" : "bg-rose-500")} /> {liveMode ? "KIS 실시간" : "데모 시세"} · {updateTime}</div>} />

      <section className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["관심 종목", `${quotes.length}개`, "오늘 3개 상승", Star, "text-amber-600 bg-amber-50"],
          ["목표가 상향", `${risingReports}건`, "최근 7일", ArrowUpRight, "text-emerald-600 bg-emerald-50"],
          ["다가오는 실적", `${events.filter((event) => event.type === "실적").length}건`, "30일 이내", CalendarClock, "text-blue-600 bg-blue-50"],
          ["주의 신호", "1건", "관심 종목 기준", CircleAlert, "text-rose-600 bg-rose-50"],
        ].map(([label, value, caption, Icon, tone]) => (
          <div key={String(label)} className="flex min-h-24 items-center justify-between rounded-md border border-zinc-200 bg-white p-4">
            <div><p className="text-xs font-medium text-zinc-500">{String(label)}</p><p className="mt-1 text-xl font-bold">{String(value)}</p><p className="mt-1 text-xs text-zinc-400">{String(caption)}</p></div>
            <span className={cn("grid size-9 place-items-center rounded-md", tone as string)}><Icon className="size-4" /></span>
          </div>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,.7fr)]">
        <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
          <SectionHeading title="관심 종목" meta="데모 데이터" action={<Link href="/watchlist" className="flex items-center text-xs font-semibold text-zinc-500 hover:text-zinc-900">전체 보기 <ArrowRight className="size-3" /></Link>} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-sm">
              <thead className="bg-zinc-50 text-xs text-zinc-500"><tr><th className="px-4 py-2.5 text-left font-medium">종목</th><th className="px-4 py-2.5 text-right font-medium">현재가</th><th className="px-4 py-2.5 text-right font-medium">등락률</th><th className="px-4 py-2.5 text-right font-medium">거래량</th><th className="px-4 py-2.5 text-center font-medium">최근 흐름</th></tr></thead>
              <tbody>{quotes.map((quote) => (
                <tr key={quote.symbol} className="border-t border-zinc-100 hover:bg-zinc-50/70">
                  <td className="px-4 py-3"><Link href={`/stocks/${quote.symbol}`} className="font-semibold hover:underline">{quote.name}</Link><span className="ml-2 text-xs text-zinc-400">{quote.symbol}</span></td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatPrice(quote.price)}원</td>
                  <td className={cn("px-4 py-3 text-right font-semibold tabular-nums", changeClass(quote.changeRate))}>{quote.changeRate > 0 ? "+" : ""}{quote.changeRate.toFixed(2)}%</td>
                  <td className="px-4 py-3 text-right text-zinc-500 tabular-nums">{formatVolume(quote.volume)}</td>
                  <td className="px-4 py-3"><div className="mx-auto w-fit"><MiniSparkline data={quote.sparkline} positive={quote.changeRate >= 0} /></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>

        <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
          <SectionHeading title="다가오는 일정" meta="30일" action={<Link href="/news" className="text-xs font-semibold text-zinc-500 hover:text-zinc-900">캘린더</Link>} />
          <div className="divide-y divide-zinc-100">{events.map((event) => (
            <div key={event.id} className="flex gap-3 p-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-md bg-zinc-100 text-center"><span className="text-[10px] font-semibold text-zinc-500">{event.date.slice(5, 7)}월</span><strong className="-mt-1 text-sm">{event.date.slice(8, 10)}</strong></div>
              <div className="min-w-0"><div className="flex items-center gap-2"><Badge variant="outline" className="rounded-sm px-1.5 py-0 text-[10px]">{event.type}</Badge><span className="text-xs text-zinc-500">{event.stockName}</span></div><p className="mt-1 truncate text-sm font-semibold">{event.title}</p>{event.time && <p className="mt-0.5 text-xs text-zinc-400">{event.time}</p>}</div>
            </div>
          ))}</div>
        </section>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
          <SectionHeading title="최근 리포트" meta="목표가 변경 중심" action={<Link href="/reports" className="flex items-center text-xs font-semibold text-zinc-500 hover:text-zinc-900">전체 보기 <ArrowRight className="size-3" /></Link>} />
          <div className="divide-y divide-zinc-100">{reports.slice(0, 4).map((report) => {
            const diff = ((report.targetPrice - report.previousTargetPrice) / report.previousTargetPrice) * 100;
            return <Link href={`/stocks/${report.symbol}`} key={report.id} className="grid gap-2 p-4 hover:bg-zinc-50 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0"><div className="flex items-center gap-2"><Badge variant="outline" className={cn("rounded-sm", reportTone[report.opinion])}>{report.opinion}</Badge><span className="text-xs font-medium text-zinc-500">{report.broker} · {report.publishedAt}</span></div><p className="mt-2 truncate text-sm font-semibold">{report.stockName} · {report.title}</p></div>
              <div className="flex items-center gap-3 sm:text-right"><div><p className="text-sm font-bold tabular-nums">{formatPrice(report.targetPrice)}원</p><p className={cn("text-xs font-semibold", changeClass(diff))}>{diff > 0 ? "+" : ""}{diff.toFixed(1)}%</p></div>{diff >= 0 ? <ArrowUpRight className="size-4 text-emerald-600" /> : <ArrowDownRight className="size-4 text-rose-600" />}</div>
            </Link>;
          })}</div>
        </section>

        <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
          <SectionHeading title="주요 뉴스" meta="관심 종목 기준" action={<Link href="/news" className="flex items-center text-xs font-semibold text-zinc-500 hover:text-zinc-900">전체 보기 <ArrowRight className="size-3" /></Link>} />
          <div className="divide-y divide-zinc-100">{news.map((item) => (
            <article key={item.id} className="p-4"><div className="flex items-center gap-2 text-xs text-zinc-500"><span className={cn("size-1.5 rounded-full", item.sentiment === "positive" ? "bg-emerald-500" : item.sentiment === "caution" ? "bg-rose-500" : "bg-amber-500")} /><span>{item.stockName}</span><span>·</span><span>{item.source}</span><span>·</span><span>{item.publishedAt}</span></div><h3 className="mt-1.5 text-sm font-semibold">{item.title}</h3><p className="mt-1 line-clamp-1 text-xs leading-5 text-zinc-500">{item.summary}</p></article>
          ))}</div>
        </section>
      </div>
    </>
  );
}
