"use client";

import {
  Area,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPrice, groupReportOpinion } from "@/lib/format";
import type { BrokerReport, CandlePoint, Consensus, StockQuote, TechnicalSignal } from "@/types/market";

const CHART_COLORS = {
  price: "#2563eb",
  average: "#94a3b8",
  target: "#dc2626",
  consensus: "#7c3aed",
  buy: "#0f9f6e",
  neutral: "#94a3b8",
  sell: "#e11d48",
};

const THREE_MONTH_TRADING_DAYS = 66;

export function PriceTargetChart({
  stock,
  candles,
  reports,
  consensus,
}: {
  stock: StockQuote;
  candles: CandlePoint[];
  reports: BrokerReport[];
  consensus?: Consensus;
}) {
  const data = buildPriceChartData(candles, reports);
  const target = consensus?.targetPriceMean ?? undefined;
  const closes = data.map((item) => item.close).filter((value) => Number.isFinite(value));
  const values = [...closes, ...(target ? [target] : []), ...data.map((item) => item.reportTarget ?? 0).filter(Boolean)];
  const minimum = values.length ? Math.min(...values) : 0;
  const maximum = values.length ? Math.max(...values) : 1;
  const padding = Math.max((maximum - minimum) * 0.14, maximum * 0.04, 1);
  const insight = pricePositionInsight(stock, candles, target);
  const targetUpside = target && stock.price > 0 ? ((target - stock.price) / stock.price) * 100 : undefined;

  return (
    <figure className="report-visual overflow-hidden rounded-xl border border-slate-200 bg-white">
      <figcaption className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div>
          <p className="text-sm font-black text-slate-900">주가 흐름과 리포트 목표가</p>
          <p className="mt-1 text-[10px] text-slate-500">최근 3개월 일봉 · 리포트 목표가와 평균 컨센서스 표시</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="flex items-center gap-3 text-[10px] text-slate-500">
            <LegendDot color={CHART_COLORS.price} label="종가" />
            <LegendDot color={CHART_COLORS.target} label="리포트 목표가" dashed />
            <LegendDot color={CHART_COLORS.consensus} label="평균 컨센서스" />
          </div>
          {target ? (
            <div className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-right">
              <p className="text-[9px] font-bold text-violet-600">평균 컨센서스</p>
              <p className="text-xs font-black tabular-nums text-violet-900">
                {formatPrice(target)}원
                {targetUpside !== undefined ? (
                  <span className={`ml-1.5 text-[10px] ${targetUpside >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {targetUpside >= 0 ? "+" : ""}{targetUpside.toFixed(1)}%
                  </span>
                ) : null}
              </p>
            </div>
          ) : null}
        </div>
      </figcaption>
      {data.length > 1 ? (
        <div className="h-[270px] px-1 pt-3">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 10, right: 16, bottom: 8, left: 2 }}>
              <defs>
                <linearGradient id={`price-fill-${stock.symbol}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART_COLORS.price} stopOpacity={0.2} />
                  <stop offset="100%" stopColor={CHART_COLORS.price} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#e2e8f0" strokeDasharray="2 4" vertical={false} />
              <XAxis dataKey="date" tickFormatter={formatMonthTick} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} minTickGap={30} />
              <YAxis domain={[Math.max(0, minimum - padding), maximum + padding]} tickFormatter={compactPrice} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} width={52} />
              <Tooltip content={<PriceTooltip />} />
              <Area type="monotone" dataKey="close" stroke="none" fill={`url(#price-fill-${stock.symbol})`} isAnimationActive={false} />
              <Line type="monotone" dataKey="movingAverage" stroke={CHART_COLORS.average} strokeWidth={1.5} dot={false} connectNulls isAnimationActive={false} />
              <Line type="monotone" dataKey="close" stroke={CHART_COLORS.price} strokeWidth={2.4} dot={false} isAnimationActive={false} />
              <Line type="stepAfter" dataKey="reportTarget" stroke={CHART_COLORS.target} strokeWidth={2} strokeDasharray="5 4" connectNulls dot={false} isAnimationActive={false} />
              <Line dataKey="reportMarker" stroke="none" connectNulls={false} dot={{ r: 4, fill: CHART_COLORS.target, stroke: "#ffffff", strokeWidth: 1.5 }} activeDot={{ r: 5 }} isAnimationActive={false} />
              {target ? (
                <ReferenceLine
                  y={target}
                  stroke={CHART_COLORS.consensus}
                  strokeWidth={3}
                  label={{ value: `평균 컨센서스 ${formatPrice(target)}원`, position: "insideTopLeft", fill: "#6d28d9", fontSize: 11, fontWeight: 800 }}
                />
              ) : null}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="grid h-[270px] place-items-center text-xs text-slate-400">표시할 일봉 데이터가 없습니다.</div>
      )}
      <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-3 text-[11px] leading-5 text-slate-700">
        <strong className="text-blue-800">차트 해석</strong> · {insight}
      </div>
      <p className="px-4 py-2 text-[9px] text-slate-400">자료: 네이버 증권 시세, 연결된 증권사 리포트</p>
    </figure>
  );
}

export function OpinionDonut({ reports }: { reports: BrokerReport[] }) {
  const counts = { buy: 0, neutral: 0, sell: 0 };
  reports.forEach((report) => {
    const group = groupReportOpinion(report.opinion);
    if (group) counts[group] += 1;
  });
  const total = counts.buy + counts.neutral + counts.sell;
  const data = [
    { name: "매수", value: counts.buy, color: CHART_COLORS.buy },
    { name: "보유", value: counts.neutral, color: CHART_COLORS.neutral },
    { name: "매도", value: counts.sell, color: CHART_COLORS.sell },
  ].filter((item) => item.value > 0);
  const dominant = [...data].sort((left, right) => right.value - left.value)[0];

  return (
    <figure className="report-visual rounded-xl border border-slate-200 bg-white p-4">
      <figcaption>
        <p className="text-sm font-black text-slate-900">리포트 의견 온도</p>
        <p className="mt-1 text-[10px] text-slate-500">최근 15일 발간 리포트 기준</p>
      </figcaption>
      <div className="relative mx-auto mt-2 h-40 max-w-[220px]">
        {total ? (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="value" nameKey="name" innerRadius={48} outerRadius={70} paddingAngle={3} strokeWidth={0} isAnimationActive={false}>
                  {data.map((item) => <Cell key={item.name} fill={item.color} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div><strong className="text-xl text-slate-900">{dominant?.name}</strong><p className="text-[10px] text-slate-500">우세 · {total}건</p></div>
            </div>
          </>
        ) : <div className="grid h-full place-items-center text-xs text-slate-400">집계 가능한 의견이 없습니다.</div>}
      </div>
      <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3">
        {[
          ["매수", counts.buy, CHART_COLORS.buy],
          ["보유", counts.neutral, CHART_COLORS.neutral],
          ["매도", counts.sell, CHART_COLORS.sell],
        ].map(([label, value, color]) => (
          <div key={String(label)} className="text-center text-[10px] text-slate-500">
            <span className="mx-auto mb-1 block size-2 rounded-full" style={{ backgroundColor: String(color) }} />
            {label} <strong className="text-slate-800">{value}</strong>
          </div>
        ))}
      </div>
    </figure>
  );
}

export function SignalMap({ signal }: { signal?: TechnicalSignal }) {
  const factors = signal?.factors.slice(0, 4) ?? [];
  const toneStyle = {
    positive: { bar: "bg-emerald-500", text: "text-emerald-700", label: "긍정" },
    neutral: { bar: "bg-slate-400", text: "text-slate-600", label: "중립" },
    caution: { bar: "bg-rose-500", text: "text-rose-700", label: "주의" },
  } as const;

  return (
    <figure className="report-visual rounded-xl border border-slate-200 bg-white p-4">
      <figcaption className="flex items-start justify-between gap-3">
        <div><p className="text-sm font-black text-slate-900">기술 신호 지도</p><p className="mt-1 text-[10px] text-slate-500">방향 예측보다 현재 상태를 요약합니다.</p></div>
        {signal ? <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-black text-blue-700">{signal.label} {signal.score}</span> : null}
      </figcaption>
      {signal?.support || signal?.resistance ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {signal.support ? (
            <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3">
              <p className="text-[9px] font-black text-blue-700">주요 지지선</p>
              <strong className="mt-1 block text-sm tabular-nums text-slate-950">{formatPrice(signal.support.price)}원</strong>
              <p className="mt-1 text-[9px] leading-4 text-slate-500">{signal.support.basis} · {signal.support.distanceRate.toFixed(1)}%</p>
            </div>
          ) : null}
          {signal.resistance ? (
            <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-3">
              <p className="text-[9px] font-black text-rose-700">주요 저항선</p>
              <strong className="mt-1 block text-sm tabular-nums text-slate-950">{formatPrice(signal.resistance.price)}원</strong>
              <p className="mt-1 text-[9px] leading-4 text-slate-500">{signal.resistance.basis} · +{signal.resistance.distanceRate.toFixed(1)}%</p>
            </div>
          ) : null}
        </div>
      ) : null}
      <div className="mt-4 space-y-3">
        {factors.length ? factors.map((factor) => {
          const style = toneStyle[factor.tone];
          return (
            <div key={factor.label}>
              <div className="flex items-center justify-between gap-3 text-[10px]"><span className="font-bold text-slate-700">{factor.label}</span><span className={style.text}>{style.label}</span></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full w-full rounded-full ${style.bar}`} /></div>
              <p className="mt-1 line-clamp-2 text-[9px] leading-4 text-slate-500">{factor.detail}</p>
            </div>
          );
        }) : <p className="py-10 text-center text-xs text-slate-400">연결된 기술 신호가 없습니다.</p>}
      </div>
    </figure>
  );
}

export function ComparativeUpsideChart({ rows }: { rows: { name: string; upside?: number; tone: string }[] }) {
  const values = rows.map((row) => Math.abs(row.upside ?? 0));
  const maximum = Math.max(...values, 10);
  return (
    <figure className="report-visual rounded-xl border border-slate-200 bg-white p-5">
      <figcaption><p className="text-sm font-black text-slate-900">선택 기업 기대 구간</p><p className="mt-1 text-[10px] text-slate-500">현재가와 평균 목표가의 간격을 같은 기준으로 비교합니다.</p></figcaption>
      <div className="mt-5 space-y-4">
        {rows.map((row) => {
          const value = row.upside;
          const width = value === undefined ? 0 : Math.max(4, Math.min((Math.abs(value) / maximum) * 100, 100));
          return (
            <div key={row.name} className="grid grid-cols-[72px_1fr_58px] items-center gap-3 text-[11px]">
              <strong className="truncate text-slate-800">{row.name}</strong>
              <div className="relative h-3 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${value !== undefined && value < 0 ? "bg-rose-500" : "bg-blue-500"}`} style={{ width: `${width}%` }} /></div>
              <span className={`text-right font-black tabular-nums ${value !== undefined && value < 0 ? "text-rose-600" : "text-blue-700"}`}>{value === undefined ? "미제공" : `${value > 0 ? "+" : ""}${value.toFixed(1)}%`}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-5 border-t border-slate-100 pt-3 text-[10px] leading-5 text-slate-500">목표가 간격은 기대 수준을 보여줄 뿐 실현 가능성을 보장하지 않습니다. 리포트의 이익 가정과 일정별 확인 항목을 함께 보셔야 합니다.</p>
    </figure>
  );
}

function buildPriceChartData(candles: CandlePoint[], reports: BrokerReport[]) {
  const recent = candles.filter((item) => typeof item.time === "string").slice(-THREE_MONTH_TRADING_DAYS);
  const reportTargets = [...reports]
    .filter((report) => report.targetPrice && report.targetPrice > 0)
    .sort((left, right) => left.publishedAt.localeCompare(right.publishedAt));
  const closes: number[] = [];
  return recent.map((candle) => {
    closes.push(candle.close);
    if (closes.length > 20) closes.shift();
    const date = String(candle.time).slice(0, 10);
    const effectiveReport = reportTargets.findLast((report) => report.publishedAt.slice(0, 10) <= date);
    const publishedReport = reportTargets.findLast((report) => report.publishedAt.slice(0, 10) === date);
    return {
      date,
      close: candle.close,
      movingAverage: closes.reduce((sum, value) => sum + value, 0) / closes.length,
      reportTarget: effectiveReport?.targetPrice ?? null,
      reportMarker: publishedReport?.targetPrice ?? null,
      broker: effectiveReport?.broker,
    };
  });
}

function pricePositionInsight(stock: StockQuote, candles: CandlePoint[], target?: number) {
  const recent = candles.slice(-THREE_MONTH_TRADING_DAYS);
  const closes = recent.map((item) => item.close).filter((value) => value > 0);
  if (!closes.length) return "시세 데이터가 연결되면 최근 3개월 가격 범위와 리포트 목표가 변화를 함께 보여드립니다.";
  const current = stock.price > 0 ? stock.price : closes.at(-1) ?? 0;
  const low = Math.min(...closes);
  const high = Math.max(...closes);
  const position = high === low ? 50 : ((current - low) / (high - low)) * 100;
  const zone = position >= 75 ? "최근 3개월 가격 범위의 상단" : position <= 25 ? "최근 3개월 가격 범위의 하단" : "최근 3개월 가격 범위의 중간";
  const targetText = target && current > 0
    ? ` 평균 목표가는 현재가보다 ${Math.abs(((target - current) / current) * 100).toFixed(1)}% ${target >= current ? "높지만" : "낮아"}, 목표가를 만든 실적 가정의 유지 여부가 중요합니다.`
    : " 목표가보다 가격 추세와 리포트 전제의 변화를 먼저 확인하셔야 합니다.";
  return `${stock.name}은 ${zone}에 있습니다.${targetText}`;
}

function formatMonthTick(value: string) {
  const [, month] = value.split("-");
  return `${Number(month)}월`;
}

function compactPrice(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}백만`;
  if (value >= 10_000) return `${Math.round(value / 10_000)}만`;
  return String(Math.round(value));
}

function PriceTooltip({ active, payload, label }: { active?: boolean; payload?: { payload?: { close?: number; movingAverage?: number; reportTarget?: number; broker?: string } }[]; label?: string }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return <div className="rounded-lg border border-slate-200 bg-white/95 p-3 text-[10px] shadow-lg"><p className="font-bold text-slate-800">{label}</p><p className="mt-1 text-blue-700">종가 {point.close ? formatPrice(point.close) + "원" : "-"}</p>{point.reportTarget ? <p className="mt-1 text-rose-600">목표가 {formatPrice(point.reportTarget)}원{point.broker ? ` · ${point.broker}` : ""}</p> : null}</div>;
}

function LegendDot({ color, label, dashed = false }: { color: string; label: string; dashed?: boolean }) {
  return <span className="inline-flex items-center gap-1.5"><span className={`block h-0 w-4 border-t-2 ${dashed ? "border-dashed" : ""}`} style={{ borderColor: color }} />{label}</span>;
}
