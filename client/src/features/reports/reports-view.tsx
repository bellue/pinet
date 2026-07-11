"use client";

import { ArrowDownRight, ArrowUpRight, ExternalLink, Filter, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/page-heading";
import { reports } from "@/lib/mock/market-data";
import { changeClass, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

const opinions = ["전체", "매수", "중립", "주의"];

export function ReportsView() {
  const [opinion, setOpinion] = useState("전체");
  const [keyword, setKeyword] = useState("");
  const filtered = useMemo(() => reports.filter((report) => (opinion === "전체" || report.opinion === opinion) && `${report.stockName}${report.broker}${report.title}`.toLowerCase().includes(keyword.toLowerCase())), [keyword, opinion]);
  return (
    <>
      <PageHeading title="증권사 리포트" description="목표가 변화와 핵심 근거를 같은 기준으로 비교하세요." />
      <section className="mb-4 flex flex-col gap-3 rounded-md border border-zinc-200 bg-white p-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" /><Input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="종목, 증권사, 리포트 제목 검색" className="pl-9" /></div>
        <div className="flex items-center gap-1 overflow-x-auto"><Filter className="mr-1 size-4 shrink-0 text-zinc-400" />{opinions.map((item) => <button key={item} type="button" onClick={() => setOpinion(item)} className={cn("h-9 shrink-0 rounded-md px-3 text-xs font-semibold", opinion === item ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200")}>{item}</button>)}</div>
      </section>
      <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
        <div className="grid grid-cols-[1fr_auto] border-b border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-500"><span>{filtered.length}개 리포트</span><span>최근 90일</span></div>
        <div className="divide-y divide-zinc-100">{filtered.map((report) => {
          const diff = ((report.targetPrice - report.previousTargetPrice) / report.previousTargetPrice) * 100;
          return <article key={report.id} className="grid gap-4 p-4 hover:bg-zinc-50/60 md:grid-cols-[190px_minmax(0,1fr)_180px] md:items-center"><div><div className="flex items-center gap-2"><Badge variant="outline" className={cn("rounded-sm", report.opinion === "매수" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : report.opinion === "주의" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-amber-200 bg-amber-50 text-amber-700")}>{report.opinion}</Badge><strong className="text-sm">{report.stockName}</strong></div><p className="mt-2 text-xs text-zinc-500">{report.broker} · {report.analyst}</p><p className="mt-0.5 text-xs text-zinc-400">{report.publishedAt}</p></div><div><h2 className="text-sm font-bold">{report.title}</h2><ul className="mt-2 space-y-1 text-xs leading-5 text-zinc-500">{report.summary.map((item) => <li key={item}>· {item}</li>)}</ul></div><div className="md:text-right"><p className="text-xs text-zinc-500">목표가</p><p className="mt-1 text-lg font-bold tabular-nums">{formatPrice(report.targetPrice)}원</p><p className={cn("flex items-center gap-1 text-xs font-bold md:justify-end", changeClass(diff))}>{diff >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{diff > 0 ? "+" : ""}{diff.toFixed(1)}%</p><a href={report.sourceUrl} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-600">원문 보기 <ExternalLink className="size-3" /></a></div></article>;
        })}</div>
      </section>
    </>
  );
}
