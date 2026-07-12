import { Activity, CircleAlert, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SignalTone, TechnicalPriceLevel, TechnicalSignal } from "@/types/market";

const toneStyles: Record<SignalTone, { dot: string; text: string; bg: string }> = {
  positive: { dot: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50" },
  neutral: { dot: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-50" },
  caution: { dot: "bg-rose-500", text: "text-rose-700", bg: "bg-rose-50" },
};

export function AiSignalPanel({ signal, isLoading = false }: { signal?: TechnicalSignal; isLoading?: boolean }) {
  if (isLoading) {
    return <section className="rounded-md border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500">실제 일봉으로 기술 지표를 계산하는 중입니다.</section>;
  }
  if (!signal) {
    return <section className="rounded-md border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500">기술 신호를 계산할 수 없습니다.</section>;
  }
  const style = toneStyles[signal.tone];
  return (
    <section className="rounded-md border border-zinc-200 bg-white">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3"><div className="flex items-center gap-2"><Activity className="size-4 text-blue-600" /><h2 className="text-sm font-bold">기술적 시장 신호</h2><Tooltip><TooltipTrigger aria-label="기술 신호 안내"><Info className="size-3.5 text-zinc-400" /></TooltipTrigger><TooltipContent>실제 일봉 지표를 규칙 기반으로 계산한 참고 정보입니다.</TooltipContent></Tooltip></div><span className="text-[11px] text-zinc-400">{new Date(signal.updatedAt).toLocaleString("ko-KR", { hour12: false })}</span></div>
      <div className="p-4">
        <div className={cn("flex items-center justify-between rounded-md p-4", style.bg)}><div><p className="text-xs text-zinc-500">규칙 기반 종합 점수</p><p className={cn("mt-1 text-lg font-bold", style.text)}>{signal.label}</p></div><div className="text-right"><strong className={cn("text-3xl tabular-nums", style.text)}>{signal.score}</strong><span className="text-sm text-zinc-500"> / 100</span></div></div>
        {signal.support || signal.resistance ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {signal.support ? <PriceLevelCard level={signal.support} label="주요 지지선" tone="support" /> : null}
            {signal.resistance ? <PriceLevelCard level={signal.resistance} label="주요 저항선" tone="resistance" /> : null}
          </div>
        ) : null}
        <div className="mt-3 divide-y divide-zinc-100">{signal.factors.map((factor) => (
          <div key={factor.label} className="grid grid-cols-[92px_1fr] gap-3 py-3"><div className="flex items-center gap-2"><span className={cn("size-2 rounded-full", toneStyles[factor.tone].dot)} /><span className="text-xs font-semibold">{factor.label}</span></div><div><p className="text-xs font-semibold text-zinc-800">{factor.value}</p><p className="mt-0.5 text-xs leading-5 text-zinc-500">{factor.detail}</p></div></div>
        ))}</div>
        <p className="mt-2 border-t border-zinc-100 pt-3 text-[11px] leading-5 text-zinc-500">{signal.methodology}</p>
        <div className="mt-2 flex gap-2 text-[11px] leading-5 text-zinc-500"><CircleAlert className="mt-0.5 size-3.5 shrink-0" /><p>투자 판단을 대신하지 않는 참고 정보이며 수익을 보장하지 않습니다.</p></div>
      </div>
    </section>
  );
}

function PriceLevelCard({ level, label, tone }: { level: TechnicalPriceLevel; label: string; tone: "support" | "resistance" }) {
  const positiveDistance = level.distanceRate > 0 ? "+" : "";
  return (
    <div className={cn("rounded-md border p-3", tone === "support" ? "border-blue-200 bg-blue-50/70" : "border-rose-200 bg-rose-50/70")}>
      <div className="flex items-center justify-between gap-2">
        <p className={cn("text-[11px] font-bold", tone === "support" ? "text-blue-700" : "text-rose-700")}>{label}</p>
        <span className="text-[10px] tabular-nums text-zinc-500">{positiveDistance}{level.distanceRate.toFixed(1)}%</span>
      </div>
      <strong className="mt-1 block text-lg tabular-nums text-zinc-900">{formatPrice(level.price)}원</strong>
      <p className="mt-1 text-[10px] font-semibold text-zinc-600">{level.basis}</p>
      <p className="mt-1 text-[10px] leading-4 text-zinc-500">{level.detail}</p>
    </div>
  );
}
