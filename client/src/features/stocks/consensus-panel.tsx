"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RechartsTooltip } from "recharts";
import { formatPrice } from "@/lib/format";
import type { Consensus, StockQuote } from "@/types/market";

export function ConsensusPanel({ consensus, quote }: { consensus: Consensus; quote: StockQuote }) {
  const upside = ((consensus.averageTarget - quote.price) / quote.price) * 100;
  const data = [
    { name: "매수", value: consensus.buy, color: "#059669" },
    { name: "중립", value: consensus.hold, color: "#d97706" },
    { name: "주의", value: consensus.caution, color: "#e11d48" },
  ];
  return (
    <section className="rounded-md border border-zinc-200 bg-white">
      <div className="border-b border-zinc-200 px-4 py-3"><h2 className="text-sm font-bold">리포트 컨센서스</h2><p className="mt-0.5 text-xs text-zinc-500">최근 90일 · {consensus.coverage}개 증권사</p></div>
      <div className="grid gap-4 p-4 sm:grid-cols-[150px_1fr]">
        <div className="relative h-[140px]">
          <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey="value" innerRadius={42} outerRadius={60} strokeWidth={0}>{data.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><RechartsTooltip formatter={(value) => `${value}%`} /></PieChart></ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><strong className="block text-xl text-emerald-600">{consensus.buy}%</strong><span className="text-[10px] text-zinc-500">매수 의견</span></div></div>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <div className="col-span-2 border-b border-zinc-100 pb-3"><p className="text-xs text-zinc-500">평균 목표가</p><div className="mt-1 flex items-baseline justify-between gap-2"><strong className="whitespace-nowrap text-lg tabular-nums">{formatPrice(consensus.averageTarget)}원</strong><span className="whitespace-nowrap text-sm font-bold text-emerald-600">+{upside.toFixed(1)}%</span></div></div>
          <div><p className="text-xs text-zinc-500">최고</p><strong className="mt-1 block tabular-nums">{formatPrice(consensus.highTarget)}원</strong></div>
          <div><p className="text-xs text-zinc-500">최저</p><strong className="mt-1 block tabular-nums">{formatPrice(consensus.lowTarget)}원</strong></div>
          <div><p className="text-xs text-zinc-500">목표가 분산</p><strong className="mt-1 block">{consensus.dispersion}%</strong></div>
          <div><p className="text-xs text-zinc-500">현재가</p><strong className="mt-1 block tabular-nums">{formatPrice(quote.price)}원</strong></div>
        </div>
      </div>
    </section>
  );
}
