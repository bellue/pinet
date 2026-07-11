"use client";

import { useQuery } from "@tanstack/react-query";
import { BellOff, BellPlus, BellRing, MoreHorizontal, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { PageHeading } from "@/components/page-heading";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useInvestorPreferences } from "@/hooks/use-investor-preferences";
import { useLiveQuotes } from "@/hooks/use-live-quotes";
import { getStocks } from "@/lib/api/market";
import { changeClass, formatPrice, formatVolume } from "@/lib/format";
import { cn } from "@/lib/utils";

export function WatchlistView() {
  const preferences = useInvestorPreferences();
  const symbols = preferences.watchlist;
  const query = useQuery({ queryKey: ["stocks", symbols], queryFn: () => getStocks(symbols) });
  const live = useLiveQuotes(symbols);
  const liveBySymbol = useMemo(() => new Map(live.quotes.map((quote) => [quote.symbol, quote])), [live.quotes]);
  const items = (query.data ?? []).filter((stock) => symbols.includes(stock.symbol)).map((stock) => ({ ...stock, ...liveBySymbol.get(stock.symbol) }));
  const allAlertsEnabled = symbols.length > 0 && symbols.every(preferences.hasAlert);
  return (
    <>
      <PageHeading title="관심 종목" description="선택한 종목과 알림 설정은 이 브라우저에 저장되어 새로고침 후에도 유지됩니다." action={<Button variant="outline" disabled={!symbols.length} onClick={() => preferences.setAlerts(symbols, !allAlertsEnabled)}>{allAlertsEnabled ? <BellOff className="size-4" /> : <BellPlus className="size-4" />}{allAlertsEnabled ? "일괄 알림 해제" : "일괄 알림 설정"}</Button>} />
      <section className="overflow-x-auto rounded-md border border-zinc-200 bg-white"><table className="w-full min-w-[860px] text-sm"><thead className="bg-zinc-50 text-xs text-zinc-500"><tr><th className="w-12 px-4 py-3" /><th className="px-4 py-3 text-left font-medium">종목</th><th className="px-4 py-3 text-right font-medium">현재가</th><th className="px-4 py-3 text-right font-medium">등락률</th><th className="px-4 py-3 text-right font-medium">거래량</th><th className="px-4 py-3 text-right font-medium">시가총액</th><th className="w-20 px-4 py-3 text-center font-medium">알림</th><th className="w-16 px-4 py-3" /></tr></thead><tbody>{items.map((stock) => { const alertEnabled = preferences.hasAlert(stock.symbol); return <tr key={stock.symbol} className="border-t border-zinc-100 transition-colors hover:bg-zinc-50"><td className="px-4 py-3"><button type="button" className="interactive-link rounded p-1" onClick={() => preferences.toggleWatchlist(stock.symbol)} aria-label={`${stock.name} 관심 종목에서 제거`}><Star className="size-4 fill-amber-400 text-amber-500" /></button></td><td className="px-4 py-3"><Link href={`/stocks/${stock.symbol}`} className="interactive-link rounded px-1 py-0.5 font-bold">{stock.name}</Link><span className="ml-2 text-xs text-zinc-400">{stock.symbol}</span></td><td className="px-4 py-3 text-right font-bold tabular-nums">{stock.price > 0 ? `${formatPrice(stock.price)}원` : "-"}</td><td className={cn("px-4 py-3 text-right font-bold tabular-nums", changeClass(stock.changeRate))}>{stock.changeRate > 0 ? "+" : ""}{stock.changeRate.toFixed(2)}%</td><td className="px-4 py-3 text-right text-zinc-500">{stock.volume > 0 ? formatVolume(stock.volume) : "-"}</td><td className="px-4 py-3 text-right text-zinc-500">{stock.marketCap}</td><td className="px-4 py-3 text-center"><button type="button" className={cn("interactive-link rounded p-1.5", alertEnabled ? "text-emerald-600" : "text-zinc-300")} onClick={() => preferences.toggleAlert(stock.symbol)} aria-pressed={alertEnabled} aria-label={`${stock.name} 알림 ${alertEnabled ? "해제" : "설정"}`}>{alertEnabled ? <BellRing className="size-4" /> : <BellPlus className="size-4" />}</button></td><td className="px-4 py-3"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`${stock.name} 추가 메뉴`}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => preferences.toggleAlert(stock.symbol)}>{alertEnabled ? <BellOff /> : <BellPlus />}{alertEnabled ? "알림 해제" : "알림 설정"}</DropdownMenuItem><DropdownMenuItem variant="destructive" onSelect={() => preferences.toggleWatchlist(stock.symbol)}><Trash2 />관심 종목 삭제</DropdownMenuItem></DropdownMenuContent></DropdownMenu></td></tr>; })}</tbody></table>{query.isLoading && <p className="py-12 text-center text-sm text-zinc-500">실제 종목 정보를 불러오는 중입니다.</p>}{!query.isLoading && items.length === 0 && <div className="py-16 text-center"><Star className="mx-auto size-7 text-zinc-300" /><p className="mt-3 text-sm font-semibold">관심 종목이 없습니다.</p><p className="mt-1 text-xs text-zinc-500">종목 상세 화면에서 관심 추가를 누르면 여기에 표시됩니다.</p></div>}</section>
    </>
  );
}
