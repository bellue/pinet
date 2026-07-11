"use client";

import { ExternalLink, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/page-heading";
import { ReportOpinionChart } from "@/features/reports/report-opinion-chart";
import { getMarketReports, getReports } from "@/lib/api/market";
import { formatPrice, formatReportOpinion } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MarketReport } from "@/types/market";

type MarketFilter = "전체" | "KOSPI" | "KOSDAQ";

export function ReportsView({ symbol, stockName }: { symbol?: string; stockName?: string }) {
  return symbol
    ? <CompanyReportsView symbol={symbol} stockName={stockName} />
    : <MarketReportsView />;
}

function MarketReportsView() {
  const [keyword, setKeyword] = useState("");
  const [marketFilter, setMarketFilter] = useState<MarketFilter>("전체");
  const query = useQuery({ queryKey: ["market-reports"], queryFn: getMarketReports });
  const reports = useMemo(() => query.data ?? [], [query.data]);
  const filtered = useMemo(() => reports.filter((report) => {
    const matchesKeyword = [report.market, report.broker, report.title, report.summary.join(" ")]
      .join("")
      .toLowerCase()
      .includes(keyword.trim().toLowerCase());
    const matchesMarket = marketFilter === "전체" || report.market.includes(marketFilter);
    return matchesKeyword && matchesMarket;
  }), [keyword, marketFilter, reports]);
  const counts = {
    KOSPI: reports.filter((report) => report.market.includes("KOSPI")).length,
    KOSDAQ: reports.filter((report) => report.market.includes("KOSDAQ")).length,
  };

  return (
    <>
      <PageHeading
        title="시장 리포트"
        description="증권사가 발간한 KOSPI·KOSDAQ 지수와 국내 증시 전망 자료입니다. 개별 기업 리포트와 별도로 제공합니다."
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <MarketReportStat label="전체 시장 자료" value={reports.length} tone="blue" />
        <MarketReportStat label="KOSPI 관련" value={counts.KOSPI} tone="indigo" />
        <MarketReportStat label="KOSDAQ 관련" value={counts.KOSDAQ} tone="cyan" />
      </div>
      <section className="mb-4 flex flex-col gap-3 rounded-md border border-zinc-200 bg-white p-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
          <Input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="증권사, 시장 전망, 리포트 핵심 내용 검색"
            className="pl-9"
          />
        </div>
        <div className="flex rounded-md bg-blue-50 p-1">
          {(["전체", "KOSPI", "KOSDAQ"] as const).map((market) => (
            <button
              key={market}
              type="button"
              onClick={() => setMarketFilter(market)}
              className={cn(
                "h-8 rounded px-3 text-xs font-semibold transition",
                marketFilter === market ? "bg-white text-blue-800 shadow-sm" : "text-slate-500 hover:text-blue-700",
              )}
            >
              {market}
            </button>
          ))}
        </div>
      </section>
      <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
        <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-500">
          <span>{filtered.length}개 시장 리포트</span>
          <span>최근 15일 · 네이버 증권 시황정보</span>
        </div>
        <div className="divide-y divide-zinc-100">
          {query.isLoading ? (
            <p className="p-10 text-center text-sm text-zinc-500">KOSPI·KOSDAQ 시장 리포트를 불러오는 중입니다.</p>
          ) : query.isError ? (
            <p className="p-10 text-center text-sm text-rose-600">시장 리포트 API에 연결하지 못했습니다.</p>
          ) : filtered.length ? (
            filtered.map((report) => <MarketReportRow key={report.id} report={report} />)
          ) : (
            <p className="p-10 text-center text-sm text-zinc-500">조건에 맞는 KOSPI·KOSDAQ 리포트가 없습니다.</p>
          )}
        </div>
      </section>
    </>
  );
}

function MarketReportRow({ report }: { report: MarketReport }) {
  return (
    <article className="grid gap-4 p-5 transition-colors hover:bg-blue-50/30 lg:grid-cols-[190px_minmax(0,1fr)_120px] lg:items-start">
      <div>
        <Badge variant="outline" className="rounded-sm border-blue-200 bg-blue-50 font-bold text-blue-700">{report.market}</Badge>
        <p className="mt-2 text-sm font-semibold text-slate-700">{report.broker}</p>
        <p className="mt-1 text-xs text-zinc-400">{report.publishedAt}</p>
      </div>
      <div className="min-w-0">
        <h2 className="text-base font-black text-slate-900">{report.title}</h2>
        {report.summary.length ? (
          <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-600">
            {report.summary.slice(0, 4).map((summary, index) => (
              <li key={report.id + "-" + index} className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-blue-500" />
                <span>{summary}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs text-zinc-500">상세 요약은 원문에서 확인해 주세요.</p>
        )}
      </div>
      <div className="lg:text-right">
        <a href={report.sourceUrl} target="_blank" rel="noreferrer" className="interactive-link inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs font-semibold text-blue-600">
          원문 보기 <ExternalLink className="size-3" />
        </a>
      </div>
    </article>
  );
}

function MarketReportStat({ label, value, tone }: { label: string; value: number; tone: "blue" | "indigo" | "cyan" }) {
  const styles = {
    blue: "border-blue-200 bg-blue-50 text-blue-900",
    indigo: "border-indigo-200 bg-indigo-50 text-indigo-900",
    cyan: "border-cyan-200 bg-cyan-50 text-cyan-900",
  };
  return (
    <div className={cn("rounded-md border px-4 py-3", styles[tone])}>
      <p className="text-xs font-semibold opacity-70">{label}</p>
      <strong className="mt-1 block text-xl tabular-nums">{value}건</strong>
    </div>
  );
}

function CompanyReportsView({ symbol, stockName }: { symbol: string; stockName?: string }) {
  const [keyword, setKeyword] = useState("");
  const query = useQuery({ queryKey: ["reports", [symbol]], queryFn: () => getReports([symbol]) });
  const filtered = useMemo(() => (query.data ?? []).filter((report) => (
    [report.stockName, report.broker, report.title, report.summary.join(" ")]
      .join("")
      .toLowerCase()
      .includes(keyword.toLowerCase())
  )), [keyword, query.data]);

  return (
    <>
      <PageHeading
        title={(stockName ?? symbol) + " 기업 리포트"}
        description={symbol + " 종목의 최근 15일 발간 자료입니다. KOSPI·KOSDAQ 시장 리포트와 별도로 제공합니다."}
      />
      <ReportOpinionChart reports={query.data ?? []} isLoading={query.isLoading} className="mb-4" />
      <section className="mb-4 flex flex-col gap-3 rounded-md border border-zinc-200 bg-white p-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
          <Input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="증권사, 리포트 제목, 핵심 내용 검색" className="pl-9" />
        </div>
        <span className="shrink-0 text-xs text-zinc-500">개별 기업 자료 · 네이버 증권</span>
      </section>
      <section className="overflow-hidden rounded-md border border-zinc-200 bg-white">
        <div className="grid grid-cols-[1fr_auto] border-b border-zinc-200 bg-zinc-50 px-4 py-3 text-xs text-zinc-500"><span>{filtered.length}개 기업 리포트</span><span>최근 15일 전체</span></div>
        <div className="divide-y divide-zinc-100">
          {query.isLoading ? <p className="p-8 text-center text-sm text-zinc-500">실제 리포트와 상세 정보를 불러오는 중입니다.</p>
            : query.isError ? <p className="p-8 text-center text-sm text-rose-600">리포트 API에 연결하지 못했습니다.</p>
              : filtered.length ? filtered.map((report) => (
                <article key={report.symbol + "-" + report.id} className="grid gap-4 p-4 transition-colors hover:bg-zinc-50/60 md:grid-cols-[190px_minmax(0,1fr)_140px] md:items-start">
                  <div><div className="flex items-center gap-2"><Badge variant="outline" className="rounded-sm border-blue-200 bg-blue-50 text-blue-700">기업 리서치</Badge><strong className="text-sm">{report.stockName}</strong></div><p className="mt-2 text-xs text-zinc-500">{report.broker}</p><p className="mt-0.5 text-xs text-zinc-400">{report.publishedAt}</p></div>
                  <div><h2 className="text-sm font-bold">{report.title}</h2><p className="mt-2 text-xs text-zinc-500">투자의견 {formatReportOpinion(report.opinion)}{report.targetPrice ? " · 목표가 " + formatPrice(report.targetPrice) + "원" : " · 목표가 미제공"}</p>{report.summary.slice(0, 3).map((summary, index) => <p key={report.id + "-summary-" + index} className="mt-2 text-xs leading-5 text-zinc-600">• {summary}</p>)}</div>
                  <div className="md:text-right"><a href={report.sourceUrl} target="_blank" rel="noreferrer" className="interactive-link inline-flex items-center gap-1 rounded px-1 py-0.5 text-xs font-semibold text-blue-600">원문 PDF <ExternalLink className="size-3" /></a></div>
                </article>
              )) : <p className="p-8 text-center text-sm text-zinc-500">조건에 맞는 실제 기업 리포트가 없습니다.</p>}
        </div>
      </section>
    </>
  );
}
