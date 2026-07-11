"use client";

import { BellPlus, MoreHorizontal, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { MiniSparkline } from "@/components/mini-sparkline";
import { PageHeading } from "@/components/page-heading";
import { Button } from "@/components/ui/button";
import { quotes } from "@/lib/mock/market-data";
import { changeClass, formatPrice, formatVolume } from "@/lib/format";
import { cn } from "@/lib/utils";

export function WatchlistView() {
  const [items, setItems] = useState(quotes);
  return (
    <>
      <PageHeading title="관심 종목" description="가격과 리포트 변화를 추적하고 알림을 관리하세요." action={<Button variant="outline"><BellPlus className="size-4" />일괄 알림 설정</Button>} />
      <section className="overflow-x-auto rounded-md border border-zinc-200 bg-white"><table className="w-full min-w-[820px] text-sm"><thead className="bg-zinc-50 text-xs text-zinc-500"><tr><th className="w-12 px-4 py-3" /><th className="px-4 py-3 text-left font-medium">종목</th><th className="px-4 py-3 text-right font-medium">현재가</th><th className="px-4 py-3 text-right font-medium">등락률</th><th className="px-4 py-3 text-right font-medium">거래량</th><th className="px-4 py-3 text-right font-medium">시가총액</th><th className="px-4 py-3 text-center font-medium">최근 흐름</th><th className="w-16 px-4 py-3" /></tr></thead><tbody>{items.map((quote) => <tr key={quote.symbol} className="border-t border-zinc-100 hover:bg-zinc-50"><td className="px-4 py-3"><button type="button" onClick={() => setItems((current) => current.filter((item) => item.symbol !== quote.symbol))} aria-label={`${quote.name} 관심 종목에서 제거`}><Star className="size-4 fill-amber-400 text-amber-500" /></button></td><td className="px-4 py-3"><Link href={`/stocks/${quote.symbol}`} className="font-bold hover:underline">{quote.name}</Link><span className="ml-2 text-xs text-zinc-400">{quote.symbol}</span></td><td className="px-4 py-3 text-right font-bold tabular-nums">{formatPrice(quote.price)}원</td><td className={cn("px-4 py-3 text-right font-bold tabular-nums", changeClass(quote.changeRate))}>{quote.changeRate > 0 ? "+" : ""}{quote.changeRate.toFixed(2)}%</td><td className="px-4 py-3 text-right text-zinc-500">{formatVolume(quote.volume)}</td><td className="px-4 py-3 text-right text-zinc-500">{quote.marketCap}</td><td className="px-4 py-3"><div className="mx-auto w-fit"><MiniSparkline data={quote.sparkline} positive={quote.changeRate >= 0} /></div></td><td className="px-4 py-3"><Button variant="ghost" size="icon-sm" aria-label="추가 메뉴"><MoreHorizontal className="size-4" /></Button></td></tr>)}</tbody></table>{items.length === 0 && <div className="py-16 text-center"><Star className="mx-auto size-7 text-zinc-300" /><p className="mt-3 text-sm font-semibold">관심 종목이 없습니다.</p><p className="mt-1 text-xs text-zinc-500">종목 상세 화면에서 별 아이콘을 눌러 추가하세요.</p></div>}</section>
    </>
  );
}
