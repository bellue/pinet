"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatPrice } from "@/lib/format";
import type { PositionValuation } from "@/features/paper-trading/paper-account";

const COLORS = ["#2878e5", "#7c3aed", "#0f9f6e", "#f59e0b", "#e11d48", "#0891b2"];

export function AllocationChart({ cash, positions, totalEquity }: { cash: number; positions: PositionValuation[]; totalEquity: number }) {
  const data = [
    { name: "예수금", value: cash, color: "#cbd5e1" },
    ...positions.map((position, index) => ({ name: position.name, value: position.marketValue, color: COLORS[index % COLORS.length] })),
  ].filter((item) => item.value > 0);

  return (
    <section className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3"><div><h2 className="text-sm font-black text-slate-900">자산 구성</h2><p className="mt-1 text-[11px] text-slate-500">현재가 기준 평가 비중입니다.</p></div><span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">{positions.length}종목</span></div>
      <div className="relative mt-2 h-52">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={84} paddingAngle={2} strokeWidth={0} isAnimationActive={false}>
              {data.map((item) => <Cell key={item.name} fill={item.color} />)}
            </Pie>
            <Tooltip formatter={(value) => `${formatPrice(Number(value ?? 0))}원`} contentStyle={{ borderRadius: 10, borderColor: "#dbeafe", fontSize: 11 }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><p className="text-[10px] text-slate-500">총 자산</p><strong className="mt-1 block text-lg font-black text-slate-900">{formatCompactWon(totalEquity)}</strong></div></div>
      </div>
      <div className="space-y-2 border-t border-slate-100 pt-3">
        {data.slice(0, 5).map((item) => <div key={item.name} className="grid grid-cols-[10px_minmax(0,1fr)_54px] items-center gap-2 text-[10px]"><span className="size-2 rounded-full" style={{ backgroundColor: item.color }} /><span className="truncate text-slate-600">{item.name}</span><span className="text-right font-bold tabular-nums text-slate-800">{totalEquity > 0 ? ((item.value / totalEquity) * 100).toFixed(1) : "0.0"}%</span></div>)}
        {data.length > 5 ? <p className="text-right text-[9px] text-slate-400">외 {data.length - 5}개 자산</p> : null}
      </div>
    </section>
  );
}

function formatCompactWon(value: number) {
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(2)}억원`;
  if (value >= 10_000) return `${Math.round(value / 10_000).toLocaleString("ko-KR")}만원`;
  return `${formatPrice(value)}원`;
}
