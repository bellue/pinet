"use client";

import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Loader2, MoonStar, Radio, SunMedium } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getCandles, getNightFuturesCandles } from "@/lib/api/market";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CandlePoint } from "@/types/market";

type MarketDisplayMode = "KRX" | "NXT" | "NIGHT_FUTURES";

const SESSION_COPY = {
  KRX: { title: "KRX 정규장 지수", meta: "09:00–15:30 · KOSPI·KOSDAQ", icon: SunMedium, tone: "bg-sky-50 text-sky-700" },
  NXT: { title: "NXT 주요 종목", meta: "08:00–09:00 · 15:30–20:00", icon: Radio, tone: "bg-emerald-50 text-emerald-700" },
  NIGHT_FUTURES: { title: "KOSPI 200 야간선물", meta: "NXT 미운영 시간 · 연속선물", icon: MoonStar, tone: "bg-indigo-50 text-indigo-700" },
} satisfies Record<MarketDisplayMode, { title: string; meta: string; icon: typeof SunMedium; tone: string }>;

export function SessionMarketCharts() {
  const mode = useMarketDisplayMode();
  if (!mode) return <section className="h-[420px] animate-pulse rounded-md border border-zinc-200 bg-white" />;

  const session = SESSION_COPY[mode];
  const Icon = session.icon;
  return (
    <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-md", session.tone)}><Icon className="size-4" /></span>
          <div className="min-w-0"><h2 className="text-sm font-bold">{session.title}</h2><p className="mt-0.5 truncate text-xs text-zinc-500">{session.meta}</p></div>
        </div>
        <span className="shrink-0 rounded-full border border-zinc-200 bg-zinc-50 px-2 py-1 text-[10px] font-semibold text-zinc-500">한국시간 자동 전환</span>
      </div>

      {mode === "KRX" && (
        <div className="grid gap-3 p-3 sm:grid-cols-2">
          <TradingViewChart symbol="KRX:KOSPI" title="KOSPI" interval="5" />
          <TradingViewChart symbol="KRX:KOSDAQ" title="KOSDAQ" interval="5" />
        </div>
      )}
      {mode === "NXT" && (
        <div className="grid gap-3 p-3 sm:grid-cols-2">
          <NxtStockChart symbol="005930" stockName="삼성전자" />
          <NxtStockChart symbol="000660" stockName="SK하이닉스" />
        </div>
      )}
      {mode === "NIGHT_FUTURES" && (
        <div className="p-3">
          <NightFuturesChart />
        </div>
      )}
      <div className="border-t border-zinc-100 bg-slate-50/70 px-4 py-2 text-[10px] leading-4 text-zinc-500">
        정규장에는 국내 지수, NXT 구간에는 NXT 포함 종목 5분봉, 그 외 시간에는 최근 KOSPI 200 선물 흐름을 표시합니다. 휴장일에는 최근 체결 데이터가 유지될 수 있습니다.
      </div>
    </section>
  );
}

function NightFuturesChart() {
  const query = useQuery({
    queryKey: ["dashboard-night-futures"],
    queryFn: getNightFuturesCandles,
    staleTime: 20_000,
    refetchInterval: 30_000,
  });
  const chartData = useMemo(() => latestNightSessionData(query.data ?? []), [query.data]);
  const first = chartData.at(0)?.close ?? 0;
  const last = chartData.at(-1)?.close ?? 0;
  const changeRate = first > 0 ? ((last - first) / first) * 100 : 0;
  const color = changeRate >= 0 ? "#4f46e5" : "#e11d48";

  return (
    <div className="overflow-hidden rounded-md border border-slate-200 bg-slate-50/50">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-3 py-2.5">
        <div><p className="text-xs font-bold text-slate-800">KOSPI 200 야간선물</p><p className="mt-0.5 text-[10px] text-zinc-500">18:00–익일 05:00 · KIS 기반 5분봉</p></div>
        <div className="flex items-start gap-3">
          <div className="text-right"><p className="text-sm font-bold tabular-nums">{last > 0 ? formatPrice(last) : "-"}</p><p className={cn("text-[10px] font-semibold tabular-nums", changeRate >= 0 ? "text-indigo-600" : "text-rose-600")}>{changeRate > 0 ? "+" : ""}{changeRate.toFixed(2)}%</p></div>
          <a href="https://sonmul.co.kr/futures/KOSPI200_NIGHT" target="_blank" rel="noreferrer" className="interactive-link flex items-center gap-1 pt-0.5 text-[10px] font-semibold text-blue-600">원천 <ExternalLink className="size-2.5" /></a>
        </div>
      </div>
      <div className="h-[330px] px-2 pb-2 pt-1">
        {query.isLoading ? <div className="grid h-full place-items-center"><Loader2 className="size-5 animate-spin text-indigo-500" /></div> : query.isError || !chartData.length ? <div className="grid h-full place-items-center text-center text-xs leading-5 text-zinc-500">야간선물 5분봉을 불러오지 못했습니다.<br />원천 페이지에서 직접 확인해 주세요.</div> : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 14, right: 12, bottom: 0, left: 0 }}>
              <defs><linearGradient id="night-futures" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={color} stopOpacity={0.24} /><stop offset="95%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} tickFormatter={formatChartTime} tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} minTickGap={36} />
              <YAxis domain={["dataMin", "dataMax"]} tickFormatter={(value) => Number(value).toFixed(1)} tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={52} />
              <Tooltip labelFormatter={(value) => formatTooltipTime(Number(value))} formatter={(value) => [Number(value).toFixed(2), "선물"]} contentStyle={{ borderRadius: 8, borderColor: "#cbd5e1", fontSize: 11 }} />
              <Area type="monotone" dataKey="close" stroke={color} strokeWidth={2} fill="url(#night-futures)" isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

function NxtStockChart({ symbol, stockName }: { symbol: string; stockName: string }) {
  const query = useQuery({
    queryKey: ["dashboard-nxt-chart", symbol],
    queryFn: () => getCandles(symbol, "minute5"),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const chartData = useMemo(() => latestSessionData(query.data ?? []), [query.data]);
  const first = chartData.at(0)?.close ?? 0;
  const last = chartData.at(-1)?.close ?? 0;
  const changeRate = first > 0 ? ((last - first) / first) * 100 : 0;
  const color = changeRate >= 0 ? "#2563eb" : "#e11d48";

  return (
    <Link href={`/stocks/${symbol}`} className="interactive-surface block overflow-hidden rounded-md border border-slate-200 bg-slate-50/40">
      <div className="flex items-start justify-between gap-3 px-3 pt-3">
        <div><p className="text-xs font-bold text-slate-800">{stockName}</p><p className="mt-0.5 text-[10px] text-zinc-500">{symbol} · NXT 포함 5분봉</p></div>
        <div className="text-right"><p className="text-sm font-bold tabular-nums">{last > 0 ? `${formatPrice(last)}원` : "-"}</p><p className={cn("text-[10px] font-semibold tabular-nums", changeRate >= 0 ? "text-blue-600" : "text-rose-600")}>{changeRate > 0 ? "+" : ""}{changeRate.toFixed(2)}%</p></div>
      </div>
      <div className="h-48 px-1 pb-2 pt-1">
        {query.isLoading ? <div className="grid h-full place-items-center"><Loader2 className="size-5 animate-spin text-blue-500" /></div> : query.isError || !chartData.length ? <div className="grid h-full place-items-center text-xs text-zinc-500">분봉 데이터를 불러오지 못했습니다.</div> : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
              <defs><linearGradient id={`nxt-${symbol}`} x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={color} stopOpacity={0.22} /><stop offset="95%" stopColor={color} stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="time" type="number" domain={["dataMin", "dataMax"]} tickFormatter={formatChartTime} tick={{ fontSize: 9, fill: "#94a3b8" }} axisLine={false} tickLine={false} minTickGap={30} />
              <YAxis domain={["dataMin", "dataMax"]} tickFormatter={compactPrice} tick={{ fontSize: 9, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={44} />
              <Tooltip labelFormatter={(value) => formatTooltipTime(Number(value))} formatter={(value) => [`${formatPrice(Number(value))}원`, "현재가"]} contentStyle={{ borderRadius: 8, borderColor: "#cbd5e1", fontSize: 11 }} />
              <Area type="monotone" dataKey="close" stroke={color} strokeWidth={2} fill={`url(#nxt-${symbol})`} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Link>
  );
}

function TradingViewChart({ symbol, title, interval }: { symbol: string; title: string; interval: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.replaceChildren();
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget h-full w-full";
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.type = "text/javascript";
    script.async = true;
    script.textContent = JSON.stringify({
      autosize: true,
      symbol,
      interval,
      timezone: "Asia/Seoul",
      theme: "light",
      style: "2",
      locale: "kr",
      backgroundColor: "#f8fafc",
      gridColor: "rgba(148, 163, 184, 0.18)",
      allow_symbol_change: false,
      calendar: false,
      details: false,
      hide_side_toolbar: true,
      hide_top_toolbar: true,
      hide_legend: false,
      hide_volume: false,
      save_image: false,
      withdateranges: false,
      support_host: "https://www.tradingview.com",
    });
    container.append(widget, script);
    return () => container.replaceChildren();
  }, [interval, symbol]);

  const tradingViewPath = symbol.replace(":", "-").replace("!", "%21");
  return (
    <div className="overflow-hidden rounded-md border border-slate-200 bg-slate-50/50">
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2"><span className="text-xs font-bold text-slate-800">{title}</span><a href={`https://kr.tradingview.com/symbols/${tradingViewPath}/`} target="_blank" rel="noreferrer" className="interactive-link flex items-center gap-1 text-[10px] font-semibold text-blue-600">전체 차트 <ExternalLink className="size-2.5" /></a></div>
      <div ref={containerRef} className="h-[260px] w-full" />
    </div>
  );
}

function useMarketDisplayMode() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now ? marketDisplayModeAt(now) : null;
}

function marketDisplayModeAt(now: Date): MarketDisplayMode {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  const minutes = Number(part("hour")) * 60 + Number(part("minute"));
  const weekday = !["Sat", "Sun"].includes(part("weekday"));
  if (weekday && minutes >= 9 * 60 && minutes <= 15 * 60 + 30) return "KRX";
  if (weekday && ((minutes >= 8 * 60 && minutes < 9 * 60) || (minutes > 15 * 60 + 30 && minutes <= 20 * 60))) return "NXT";
  return "NIGHT_FUTURES";
}

function latestSessionData(data: CandlePoint[]) {
  const numeric = data.filter((item): item is CandlePoint & { time: number } => typeof item.time === "number");
  const last = numeric.at(-1);
  if (!last) return [];
  const sessionDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(last.time * 1000));
  return numeric.filter((item) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date(item.time * 1000)) === sessionDate).slice(-100);
}

function latestNightSessionData(data: CandlePoint[]) {
  const numeric = data.filter((item): item is CandlePoint & { time: number } => typeof item.time === "number");
  const last = numeric.at(-1);
  if (!last) return [];
  const session = nightSessionKey(last.time);
  return numeric.filter((item) => nightSessionKey(item.time) === session).slice(-160);
}

function nightSessionKey(epochSeconds: number) {
  const date = new Date(epochSeconds * 1000);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((item) => item.type === type)?.value ?? 0);
  const sessionDate = new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
  if (part("hour") < 6) sessionDate.setUTCDate(sessionDate.getUTCDate() - 1);
  return sessionDate.toISOString().slice(0, 10);
}

function formatChartTime(value: number) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value * 1000));
}

function formatTooltipTime(value: number) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value * 1000));
}

function compactPrice(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}백만`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}천`;
  return String(Math.round(value));
}
