import { CalendarDays, ChevronRight, Newspaper } from "lucide-react";
import { PageHeading, SectionHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { events, news } from "@/lib/mock/market-data";
import { cn } from "@/lib/utils";

export function NewsView() {
  return (
    <>
      <PageHeading title="뉴스·일정" description="실적 발표와 주요 이슈를 종목 흐름과 함께 확인하세요." />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(330px,.7fr)]">
        <section className="overflow-hidden rounded-md border border-zinc-200 bg-white"><SectionHeading title="주요 뉴스" meta="관심 종목 우선" /><div className="divide-y divide-zinc-100">{news.concat(news.slice(0, 2).map((item) => ({ ...item, id: `${item.id}-extra`, publishedAt: "어제" }))).map((item) => <article key={item.id} className="group grid gap-3 p-4 hover:bg-zinc-50 sm:grid-cols-[110px_1fr_auto] sm:items-start"><div className="flex items-center gap-2"><span className={cn("size-2 rounded-full", item.sentiment === "positive" ? "bg-emerald-500" : item.sentiment === "caution" ? "bg-rose-500" : "bg-amber-500")} /><span className="text-xs font-semibold">{item.stockName}</span></div><div><div className="flex items-center gap-2 text-xs text-zinc-400"><Newspaper className="size-3" />{item.source} · {item.publishedAt}</div><h2 className="mt-1.5 text-sm font-bold">{item.title}</h2><p className="mt-1 text-xs leading-5 text-zinc-500">{item.summary}</p></div><ChevronRight className="hidden size-4 text-zinc-300 group-hover:text-zinc-600 sm:block" /></article>)}</div></section>
        <section className="overflow-hidden rounded-md border border-zinc-200 bg-white"><SectionHeading title="투자 일정" meta="예정" /><div className="p-4"><div className="relative space-y-5 before:absolute before:bottom-3 before:left-[18px] before:top-3 before:w-px before:bg-zinc-200">{events.concat([{ id: "e5", symbol: "005930", stockName: "삼성전자", type: "배당" as const, title: "분기 배당 지급 예정", date: "2026-08-20" }]).map((event) => <div key={event.id} className="relative flex gap-4"><span className="z-10 grid size-9 shrink-0 place-items-center rounded-full border border-zinc-200 bg-white"><CalendarDays className="size-4 text-blue-600" /></span><div className="pb-2"><div className="flex items-center gap-2"><Badge variant="outline" className="rounded-sm px-1.5 py-0 text-[10px]">{event.type}</Badge><span className="text-xs text-zinc-500">{event.date} {event.time}</span></div><p className="mt-1.5 text-sm font-semibold">{event.stockName}</p><p className="text-xs text-zinc-500">{event.title}</p></div></div>)}</div></div></section>
      </div>
    </>
  );
}
