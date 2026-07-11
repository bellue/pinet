"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { getMarketEvents } from "@/lib/api/market";
import { cn } from "@/lib/utils";
import type { MarketEvent } from "@/types/market";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function CompanyCalendar({ symbol, stockName }: { symbol: string; stockName: string }) {
  const [month, setMonth] = useState(() => new Date());
  const [expandedDays, setExpandedDays] = useState<Set<string>>(() => new Set());
  const year = month.getFullYear();
  const monthNumber = month.getMonth() + 1;
  const query = useQuery({
    queryKey: ["company-events", symbol, stockName, year, monthNumber],
    queryFn: () => getMarketEvents(year, monthNumber, symbol, stockName),
    staleTime: 30 * 60_000,
  });
  const events = useMemo(() => query.data ?? [], [query.data]);
  const estimatedCount = useMemo(() => events.filter(isNewsDerived).length, [events]);
  const eventsByDay = useMemo(() => {
    const grouped = new Map<number, MarketEvent[]>();
    events.forEach((event) => {
      const day = Number(event.date.slice(-2));
      grouped.set(day, [...(grouped.get(day) ?? []), event]);
    });
    return grouped;
  }, [events]);
  const offset = new Date(year, monthNumber - 1, 1).getDay();
  const dayCount = new Date(year, monthNumber, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: dayCount }, (_, index) => index + 1),
  ];
  while (cells.length % 7) cells.push(null);
  const today = new Date();

  const moveMonth = (amount: number) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
    setExpandedDays(new Set());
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
    <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-zinc-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2"><CalendarDays className="size-4 text-cyan-600" /><h2 className="text-sm font-bold">{stockName} 종목 일정</h2></div>
          <p className="mt-1 text-xs text-zinc-500">공식 IR·공시 일정을 우선하고, 부족한 실적·임상·상장 일정은 관련 뉴스의 날짜를 분석해 보강합니다.</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" onClick={() => moveMonth(-1)} aria-label="이전 달"><ChevronLeft className="size-4" /></Button>
          <Button variant="outline" size="sm" className="min-w-28" onClick={() => setMonth(new Date())}>{year}년 {monthNumber}월</Button>
          <Button variant="outline" size="icon-sm" onClick={() => moveMonth(1)} aria-label="다음 달"><ChevronRight className="size-4" /></Button>
        </div>
      </div>
      {query.isError ? (
        <p className="p-10 text-center text-sm text-rose-600">{stockName} 관련 일정을 불러오지 못했습니다.</p>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[980px]">
            <div className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50">
              {WEEKDAYS.map((weekday, index) => <div key={weekday} className={cn("px-2 py-2 text-center text-xs font-semibold text-zinc-500", index === 0 && "text-rose-500", index === 6 && "text-blue-500")}>{weekday}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {cells.map((day, index) => {
                const dayEvents = day ? eventsByDay.get(day) ?? [] : [];
                const dayKey = [year, monthNumber, day].join("-");
                const expanded = expandedDays.has(dayKey);
                const visibleEvents = expanded ? dayEvents : dayEvents.slice(0, 3);
                const hiddenCount = Math.max(dayEvents.length - 3, 0);
                const isToday = day === today.getDate() && year === today.getFullYear() && monthNumber === today.getMonth() + 1;
                return (
                  <div key={index + "-" + (day ?? "empty")} className={cn("min-h-32 border-b border-r border-zinc-100 p-2", index % 7 === 6 && "border-r-0", !day && "bg-zinc-50/50")}>
                    {day && <span className={cn("inline-grid size-6 place-items-center rounded-full text-xs font-semibold", isToday && "bg-blue-600 text-white", index % 7 === 0 && !isToday && "text-rose-500", index % 7 === 6 && !isToday && "text-blue-500")}>{day}</span>}
                    <div className="mt-1 space-y-1">
                      {visibleEvents.map((event) => (
                        <a key={event.id} href={event.sourceUrl} target="_blank" rel="noreferrer" className={cn("interactive-surface group block rounded border px-2 py-2 text-left", eventTone(event.eventType))}>
                          <div className="flex items-center justify-between gap-1">
                            <span className="flex items-center gap-1 text-[10px] font-bold">
                              {eventTypeLabel(event.eventType)}
                              {isNewsDerived(event) && <span className="rounded bg-white/80 px-1 py-0.5 text-[9px] text-violet-700">예상</span>}
                            </span>
                            <ExternalLink className="size-2.5 shrink-0 text-zinc-400" />
                          </div>
                          <p className="mt-1 text-[10px] font-semibold leading-4 text-zinc-800">{event.time ? event.time + " · " : ""}{event.title}</p>
                          <p className="mt-1 text-[9px] text-zinc-500">{event.source}</p>
                        </a>
                      ))}
                      {hiddenCount > 0 && <button type="button" onClick={() => toggleDay(dayKey)} className="interactive-surface flex w-full items-center justify-center gap-1 rounded border border-zinc-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-zinc-600">{expanded ? <><ChevronUp className="size-3" />접기</> : <><ChevronDown className="size-3" />{hiddenCount}개 더보기</>}</button>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {!query.isLoading && !query.isError && events.length === 0 && <p className="border-t border-zinc-100 p-4 text-center text-xs text-zinc-500">공식 공시와 최근 관련 뉴스에서 이 달의 {stockName} 일정을 찾지 못했습니다.</p>}
      <div className="border-t border-zinc-200 bg-cyan-50/40 px-4 py-2 text-[11px] text-zinc-500">
        {query.isLoading ? "공식 공시와 관련 뉴스에서 종목 일정 찾는 중" : `해당 종목 일정 ${events.length}개 · 공식 ${events.length - estimatedCount}개 · 뉴스 기반 예상 ${estimatedCount}개 · 시장 거시 일정은 뉴스·일정 메뉴에서 확인할 수 있습니다.`}
      </div>
    </section>
  );
}

function isNewsDerived(event: MarketEvent) {
  return event.source.startsWith("관련 뉴스 기반 예상");
}

function eventTypeLabel(type: MarketEvent["eventType"]) {
  return { IR: "IR", EARNINGS: "실적", DIVIDEND: "배당", SHAREHOLDER_MEETING: "주주총회", CORPORATE_ACTION: "주요 경영", CLINICAL: "임상·허가", LISTING: "상장" }[type];
}

function eventTone(type: MarketEvent["eventType"]) {
  if (type === "EARNINGS") return "border-blue-200 bg-blue-50 text-blue-800";
  if (type === "CLINICAL") return "border-violet-200 bg-violet-50 text-violet-800";
  if (type === "DIVIDEND" || type === "SHAREHOLDER_MEETING") return "border-amber-200 bg-amber-50 text-amber-800";
  return "border-cyan-200 bg-cyan-50 text-cyan-800";
}
