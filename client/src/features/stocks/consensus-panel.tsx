"use client";

import { CircleAlert } from "lucide-react";
import { formatPrice } from "@/lib/format";
import type { Consensus, StockQuote } from "@/types/market";

export function ConsensusPanel({
  consensus,
  quote,
  isLoading = false,
}: {
  consensus?: Consensus;
  quote: StockQuote;
  isLoading?: boolean;
}) {
  if (isLoading) {
    return <section className="rounded-md border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500">실제 컨센서스를 불러오는 중입니다.</section>;
  }

  const target = consensus?.targetPriceMean ?? undefined;
  const recommendationMean = consensus?.recommendationMean ?? undefined;
  const upside = target && quote.price > 0 ? ((target - quote.price) / quote.price) * 100 : undefined;
  const hasConsensus = target !== undefined || recommendationMean !== undefined;

  return (
    <section className="rounded-md border border-zinc-200 bg-white">
      <div className="border-b border-zinc-200 px-4 py-3">
        <h2 className="text-sm font-bold">리포트 컨센서스</h2>
        <p className="mt-0.5 text-xs text-zinc-500">
          네이버 증권 제공{consensus?.asOf ? ` · ${consensus.asOf} 기준` : ""}
        </p>
      </div>
      {hasConsensus ? (
        <div className="grid grid-cols-2 gap-4 p-4 text-sm">
          <div className="col-span-2 rounded-md bg-zinc-50 p-4">
            <p className="text-xs text-zinc-500">평균 목표가</p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <strong className="text-xl tabular-nums">{target ? `${formatPrice(target)}원` : "미제공"}</strong>
              {upside !== undefined && <span className={upside >= 0 ? "font-bold text-emerald-600" : "font-bold text-rose-600"}>{upside > 0 ? "+" : ""}{upside.toFixed(1)}%</span>}
            </div>
          </div>
          <div><p className="text-xs text-zinc-500">추천 평균</p><strong className="mt-1 block text-lg tabular-nums">{recommendationMean !== undefined ? `${recommendationMean.toFixed(2)} / 5` : "미제공"}</strong></div>
          <div><p className="text-xs text-zinc-500">현재가</p><strong className="mt-1 block text-lg tabular-nums">{quote.price > 0 ? `${formatPrice(quote.price)}원` : "연결 중"}</strong></div>
          <div className="col-span-2 flex gap-2 border-t border-zinc-100 pt-3 text-[11px] leading-5 text-zinc-500"><CircleAlert className="mt-0.5 size-3.5 shrink-0" /><p>추천 평균은 원천 데이터의 5점 척도 값입니다. 매수 비율·최고/최저 목표가·분산은 제공되지 않아 표시하지 않습니다.</p></div>
        </div>
      ) : (
        <p className="p-6 text-center text-sm text-zinc-500">이 종목에 제공된 컨센서스가 없습니다.</p>
      )}
    </section>
  );
}
