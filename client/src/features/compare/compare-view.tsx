"use client";

import { Check, Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PageHeading } from "@/components/page-heading";
import { consensusBySymbol, quotes } from "@/lib/mock/market-data";
import { changeClass, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

export function CompareView() {
  const [selected, setSelected] = useState(["005930", "000660"]);
  const toggle = (symbol: string) => setSelected((current) => current.includes(symbol) ? current.filter((item) => item !== symbol) : current.length < 3 ? [...current, symbol] : current);
  const stocks = quotes.filter((quote) => selected.includes(quote.symbol));
  const rows = [
    ["현재가", (symbol: string) => `${formatPrice(quotes.find((item) => item.symbol === symbol)?.price ?? 0)}원`],
    ["당일 수익률", (symbol: string) => `${(quotes.find((item) => item.symbol === symbol)?.changeRate ?? 0).toFixed(2)}%`],
    ["시가총액", (symbol: string) => quotes.find((item) => item.symbol === symbol)?.marketCap ?? "-"],
    ["평균 목표가", (symbol: string) => `${formatPrice(consensusBySymbol[symbol]?.averageTarget ?? 0)}원`],
    ["목표가 상승 여력", (symbol: string) => { const quote = quotes.find((item) => item.symbol === symbol); const consensus = consensusBySymbol[symbol]; return quote && consensus ? `${(((consensus.averageTarget - quote.price) / quote.price) * 100).toFixed(1)}%` : "-"; }],
    ["매수 의견", (symbol: string) => `${consensusBySymbol[symbol]?.buy ?? 0}%`],
    ["리포트 커버리지", (symbol: string) => `${consensusBySymbol[symbol]?.coverage ?? 0}개`],
  ] as const;
  return (
    <>
      <PageHeading title="종목 비교" description="최대 3개 종목의 가격과 리포트 컨센서스를 같은 기준으로 비교하세요." />
      <section className="mb-5 rounded-md border border-zinc-200 bg-white p-4"><p className="mb-3 text-xs font-semibold text-zinc-500">비교 종목 {selected.length}/3</p><div className="flex flex-wrap gap-2">{quotes.map((quote) => { const active = selected.includes(quote.symbol); return <button key={quote.symbol} type="button" onClick={() => toggle(quote.symbol)} className={cn("flex h-9 items-center gap-2 rounded-md border px-3 text-xs font-semibold", active ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50", !active && selected.length === 3 && "cursor-not-allowed opacity-45")} disabled={!active && selected.length === 3}>{active ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}{quote.name}</button>; })}</div></section>
      <section className="overflow-x-auto rounded-md border border-zinc-200 bg-white"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b border-zinc-200 bg-zinc-50"><th className="w-44 px-4 py-4 text-left text-xs font-medium text-zinc-500">비교 항목</th>{stocks.map((stock) => <th key={stock.symbol} className="min-w-48 px-4 py-4 text-left"><div className="flex items-center justify-between"><div><strong>{stock.name}</strong><p className="mt-0.5 text-xs font-normal text-zinc-400">{stock.symbol} · {stock.market}</p></div><Button variant="ghost" size="icon-sm" onClick={() => toggle(stock.symbol)} aria-label={`${stock.name} 비교에서 제거`}><X className="size-4" /></Button></div></th>)}</tr></thead><tbody>{rows.map(([label, getValue]) => <tr key={label} className="border-b border-zinc-100 last:border-0"><th className="bg-zinc-50/70 px-4 py-4 text-left text-xs font-medium text-zinc-500">{label}</th>{stocks.map((stock) => <td key={stock.symbol} className={cn("px-4 py-4 font-semibold tabular-nums", label === "당일 수익률" && changeClass(stock.changeRate), label === "목표가 상승 여력" && "text-emerald-600")}>{getValue(stock.symbol)}</td>)}</tr>)}</tbody></table></section>
    </>
  );
}
