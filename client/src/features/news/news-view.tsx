"use client";

import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Newspaper } from "lucide-react";
import { MarketCalendar } from "@/components/market-calendar";
import { PageHeading, SectionHeading } from "@/components/page-heading";
import { DEFAULT_SYMBOLS, getNews } from "@/lib/api/market";
import { formatPublishedAt } from "@/lib/format";

export function NewsView() {
  const query = useQuery({ queryKey: ["news", DEFAULT_SYMBOLS], queryFn: () => getNews(DEFAULT_SYMBOLS, 8) });
  const news = query.data ?? [];
  return (
    <>
      <PageHeading title="뉴스·일정" description="실제 종목 뉴스와 국내·미국 증시에 영향을 주는 핵심 거시 일정을 확인하세요." />
      <div className="space-y-5">
        <MarketCalendar />
        <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
          <SectionHeading title="주요 뉴스" meta="기본 관심 종목" />
          <div className="divide-y divide-zinc-100">{query.isLoading ? <p className="p-10 text-center text-sm text-zinc-500">실제 뉴스를 불러오는 중입니다.</p> : query.isError ? <p className="p-10 text-center text-sm text-rose-600">뉴스 API에 연결하지 못했습니다.</p> : news.length ? news.map((item) => <a href={item.sourceUrl} target="_blank" rel="noreferrer" key={`${item.symbol}-${item.id}`} className="interactive-surface group grid gap-3 border border-transparent p-4 sm:grid-cols-[110px_1fr_auto] sm:items-start"><div className="text-xs font-semibold">{item.stockName}</div><div><div className="flex items-center gap-2 text-xs text-zinc-400"><Newspaper className="size-3" />{item.source} · {formatPublishedAt(item.publishedAt)}</div><h2 className="mt-1.5 text-sm font-bold">{item.title}</h2><p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">{item.summary}</p></div><ExternalLink className="hidden size-4 text-zinc-300 group-hover:text-zinc-600 sm:block" /></a>) : <p className="p-10 text-center text-sm text-zinc-500">등록된 최신 뉴스가 없습니다.</p>}</div>
        </section>
      </div>
    </>
  );
}
