import { Activity, CircleAlert, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { AiSignal, SignalTone } from "@/types/market";

const toneStyles: Record<SignalTone, { dot: string; text: string; bg: string }> = {
  positive: { dot: "bg-emerald-500", text: "text-emerald-700", bg: "bg-emerald-50" },
  neutral: { dot: "bg-amber-500", text: "text-amber-700", bg: "bg-amber-50" },
  caution: { dot: "bg-rose-500", text: "text-rose-700", bg: "bg-rose-50" },
};

export function AiSignalPanel({ signal }: { signal: AiSignal }) {
  const style = toneStyles[signal.tone];
  return (
    <section className="rounded-md border border-zinc-200 bg-white">
      <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3"><div className="flex items-center gap-2"><Activity className="size-4 text-blue-600" /><h2 className="text-sm font-bold">AI 시장 신호</h2><Tooltip><TooltipTrigger aria-label="AI 신호 안내"><Info className="size-3.5 text-zinc-400" /></TooltipTrigger><TooltipContent>기술 지표를 설명하는 참고 정보입니다.</TooltipContent></Tooltip></div><span className="text-[11px] text-zinc-400">{signal.updatedAt}</span></div>
      <div className="p-4">
        <div className={cn("flex items-center justify-between rounded-md p-4", style.bg)}><div><p className="text-xs text-zinc-500">종합 참고 점수</p><p className={cn("mt-1 text-lg font-bold", style.text)}>{signal.label}</p></div><div className="text-right"><strong className={cn("text-3xl tabular-nums", style.text)}>{signal.score}</strong><span className="text-sm text-zinc-500"> / 100</span><p className="mt-1 text-xs text-zinc-500">신뢰도 {signal.confidence}%</p></div></div>
        <div className="mt-3 divide-y divide-zinc-100">{signal.factors.map((factor) => (
          <div key={factor.label} className="grid grid-cols-[92px_1fr] gap-3 py-3"><div className="flex items-center gap-2"><span className={cn("size-2 rounded-full", toneStyles[factor.tone].dot)} /><span className="text-xs font-semibold">{factor.label}</span></div><div><p className="text-xs font-semibold text-zinc-800">{factor.value}</p><p className="mt-0.5 text-xs leading-5 text-zinc-500">{factor.detail}</p></div></div>
        ))}</div>
        <div className="mt-2 flex gap-2 border-t border-zinc-100 pt-3 text-[11px] leading-5 text-zinc-500"><CircleAlert className="mt-0.5 size-3.5 shrink-0" /><p>투자 판단을 대신하지 않는 참고 정보이며 수익을 보장하지 않습니다.</p></div>
      </div>
    </section>
  );
}
