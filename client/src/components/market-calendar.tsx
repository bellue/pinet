"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { getMacroEvents } from "@/lib/api/market";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function MarketCalendar() {
  const [month, setMonth] = useState(() => new Date());
  const [expandedDays, setExpandedDays] = useState<Set<string>>(() => new Set());
  const year = month.getFullYear();
  const monthNumber = month.getMonth() + 1;
  const query = useQuery({
    queryKey: ["macro-events", year, monthNumber],
    queryFn: () => getMacroEvents(year, monthNumber),
    staleTime: 30 * 60_000,
  });
  const events = useMemo(() => query.data ?? [], [query.data]);
  const eventsByDay = useMemo(() => {
    const grouped = new Map<number, typeof events>();
    events.forEach((event) => {
      const day = Number(event.date.slice(-2));
      grouped.set(day, [...(grouped.get(day) ?? []), event]);
    });
    return grouped;
  }, [events]);
  const offset = new Date(year, monthNumber - 1, 1).getDay();
  const dayCount = new Date(year, monthNumber, 0).getDate();
  const cells = [...Array.from({ length: offset }, () => null), ...Array.from({ length: dayCount }, (_, index) => index + 1)];
  while (cells.length % 7) cells.push(null);
  const today = new Date();

  const moveMonth = (amount: number) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };

  const toggleDay = (key: string) => {
    setExpandedDays((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <section id="calendar" className="scroll-mt-20 overflow-hidden rounded-md border border-zinc-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-zinc-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2"><CalendarDays className="size-4 text-blue-600" /><h2 className="text-sm font-bold">국내·미국 증시 핵심 일정</h2></div>
          <p className="mt-1 text-xs text-zinc-500">고용·물가·금리·PMI·수출입 등 중·고중요도 거시 일정을 한국시간과 투자 포인트로 제공합니다.</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" onClick={() => moveMonth(-1)} aria-label="이전 달"><ChevronLeft className="size-4" /></Button>
          <Button variant="outline" size="sm" className="min-w-28" onClick={() => setMonth(new Date())}>{year}년 {monthNumber}월</Button>
          <Button variant="outline" size="icon-sm" onClick={() => moveMonth(1)} aria-label="다음 달"><ChevronRight className="size-4" /></Button>
        </div>
      </div>
      {query.isError ? (
        <p className="p-10 text-center text-sm text-rose-600">국내·미국 핵심 일정 데이터를 불러오지 못했습니다.</p>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[980px]">
            <div className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50">
              {WEEKDAYS.map((weekday, index) => <div key={weekday} className={cn("px-2 py-2 text-center text-xs font-semibold text-zinc-500", index === 0 && "text-rose-500", index === 6 && "text-blue-500")}>{weekday}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {cells.map((day, index) => {
                const dayEvents = day ? eventsByDay.get(day) ?? [] : [];
                const dayKey = `${year}-${monthNumber}-${day}`;
                const expanded = expandedDays.has(dayKey);
                const visibleEvents = expanded ? dayEvents : dayEvents.slice(0, 3);
                const hiddenCount = Math.max(dayEvents.length - 3, 0);
                const isToday = day === today.getDate() && year === today.getFullYear() && monthNumber === today.getMonth() + 1;
                return (
                  <div key={`${index}-${day ?? "empty"}`} className={cn("min-h-36 border-b border-r border-zinc-100 p-2", index % 7 === 6 && "border-r-0", !day && "bg-zinc-50/50")}>
                    {day && <span className={cn("inline-grid size-6 place-items-center rounded-full text-xs font-semibold", isToday && "bg-blue-600 text-white", index % 7 === 0 && !isToday && "text-rose-500", index % 7 === 6 && !isToday && "text-blue-500")}>{day}</span>}
                    <div className="mt-1 space-y-1">
                      {visibleEvents.map((event) => <a key={event.id} href={event.sourceUrl} target="_blank" rel="noreferrer" title={`${event.title} · ${event.investmentPoint}`} className={cn("interactive-surface group block rounded border px-2 py-1.5 text-left", event.country === "한국" ? "border-blue-100 bg-blue-50/70" : "border-violet-100 bg-violet-50/70")}><div className="flex items-center justify-between gap-1"><span className={cn("truncate text-[11px] font-bold", event.country === "한국" ? "text-blue-800" : "text-violet-800")}>{event.country} · {"★".repeat(event.importance)}</span><ExternalLink className="size-2.5 shrink-0 text-zinc-400" /></div><p className="mt-0.5 line-clamp-2 text-[10px] font-semibold leading-4 text-zinc-700">{event.time} · {event.title}</p><p className="mt-0.5 line-clamp-2 text-[10px] leading-4 text-zinc-500">{event.investmentPoint}</p>{(event.forecast || event.previous) && <p className="mt-1 truncate text-[9px] text-zinc-400">예상 {event.forecast ?? "-"} · 이전 {event.previous ?? "-"}</p>}</a>)}
                      {hiddenCount > 0 && <button type="button" onClick={() => toggleDay(dayKey)} className="interactive-surface flex w-full items-center justify-center gap-1 rounded border border-zinc-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-zinc-600">{expanded ? <><ChevronUp className="size-3" />접기</> : <><ChevronDown className="size-3" />{hiddenCount}개 더보기</>}</button>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {!query.isLoading && !query.isError && events.length === 0 && <p className="border-t border-zinc-100 p-4 text-center text-xs text-zinc-500">이 달에 등록된 중·고중요도 거시 일정이 없습니다.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50 px-4 py-2 text-[11px] text-zinc-500"><span>{query.isLoading ? "일정 불러오는 중" : `전체 ${events.length}개 핵심 일정 · 날짜별 3개 우선 표시`}</span><a href="https://www.tradingview.com/markets/stocks-usa/economic-calendar/" target="_blank" rel="noreferrer" className="interactive-link rounded font-semibold">TradingView 경제 캘린더 원문</a></div>
    </section>
  );
}
