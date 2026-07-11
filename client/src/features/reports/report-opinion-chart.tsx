"use client";

import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { groupReportOpinion } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BrokerReport } from "@/types/market";

const opinionMeta = {
  buy: { label: "매수", color: "#059669" },
  neutral: { label: "보유", color: "#71717a" },
  sell: { label: "매도", color: "#e11d48" },
} as const;

export function ReportOpinionChart({ reports, isLoading, compact = false, className }: { reports: BrokerReport[]; isLoading: boolean; compact?: boolean; className?: string }) {
  const counts = { buy: 0, neutral: 0, sell: 0 };
  let unclassified = 0;
  reports.forEach((report) => {
    const group = groupReportOpinion(report.opinion);
    if (group) counts[group] += 1;
    else unclassified += 1;
  });
  const chartData = (Object.keys(counts) as (keyof typeof counts)[]).map((key) => ({ key, value: counts[key], ...opinionMeta[key] }));
  const classified = chartData.reduce((sum, item) => sum + item.value, 0);

  return (
    <section className={cn("grid gap-4 rounded-md border border-zinc-200 bg-white p-4 lg:items-center", compact ? "md:grid-cols-[190px_minmax(0,1fr)]" : "lg:grid-cols-[280px_minmax(0,1fr)]", className)}>
      <div className={cn("relative", compact ? "h-44" : "h-52")}>
        {isLoading ? <div className="grid h-full place-items-center text-sm text-zinc-500">의견 집계 중입니다.</div> : classified ? <><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={chartData} dataKey="value" nameKey="label" innerRadius={compact ? 46 : 58} outerRadius={compact ? 68 : 84} paddingAngle={2} strokeWidth={0}>{chartData.map((item) => <Cell key={item.key} fill={item.color} />)}</Pie></PieChart></ResponsiveContainer><div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><strong className="text-2xl tabular-nums">{classified}</strong><p className="text-[11px] text-zinc-500">의견 제공</p></div></div></> : <div className="grid h-full place-items-center text-center text-sm text-zinc-500">집계할 의견이<br />없습니다.</div>}
      </div>
      <div>
        <h2 className="text-base font-bold">최근 15일 투자의견 분포</h2>
        <p className="mt-1 text-xs leading-5 text-zinc-500">증권사 표기를 매수·보유·매도로 통합해 집계했습니다.</p>
        <div className="mt-4 grid grid-cols-3 gap-2">{chartData.map((item) => <div key={item.key} className="rounded-md border border-zinc-200 p-3"><div className="flex items-center gap-2 text-xs text-zinc-500"><span className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />{item.label}</div><strong className="mt-2 block text-xl tabular-nums">{item.value}건</strong></div>)}</div>
        <p className="mt-3 text-[11px] text-zinc-400">전체 {reports.length}건 · 의견 미제공/기타 {unclassified}건</p>
      </div>
    </section>
  );
}
