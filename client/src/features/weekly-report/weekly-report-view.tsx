"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { Check, ExternalLink, FileDown, Loader2, Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/page-heading";
import { buildNewsBriefs, buildPortfolioBrief, buildReportSynthesis, getReportSummaryPoints } from "@/features/weekly-report/report-analysis";
import { getConsensus, getMacroEvents, getMarketEvents, getNews, getReports, getStocks, getTechnicalSignal, searchStocks } from "@/lib/api/market";
import { formatPrice, formatPublishedAt, formatReportOpinion, groupReportOpinion } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BrokerReport, Consensus, MarketEvent, MarketNews, StockQuote, TechnicalSignal } from "@/types/market";

const MAX_STOCKS = 4;
const DEFAULT_REPORT_STOCKS: StockQuote[] = [
  { symbol: "005930", name: "삼성전자", market: "KOSPI", price: 0, change: 0, changeRate: 0, volume: 0, marketCap: "-", sparkline: [] },
  { symbol: "000660", name: "SK하이닉스", market: "KOSPI", price: 0, change: 0, changeRate: 0, volume: 0, marketCap: "-", sparkline: [] },
];

export function WeeklyReportView() {
  const [selectedStocks, setSelectedStocks] = useState<StockQuote[]>(DEFAULT_REPORT_STOCKS);
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<StockQuote[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const now = useMemo(() => new Date(), []);
  const selected = useMemo(() => selectedStocks.map((stock) => stock.symbol), [selectedStocks]);
  const currentMonth = now.getMonth() + 1;
  const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  useEffect(() => {
    const query = keyword.trim();
    if (!query) return;
    const timer = window.setTimeout(() => {
      searchStocks(query)
        .then((stocks) => { setResults(stocks.slice(0, 8)); setSearchFailed(false); })
        .catch(() => { setResults([]); setSearchFailed(true); })
        .finally(() => setSearching(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [keyword, selected]);

  const stocksQuery = useQuery({ queryKey: ["weekly-report-stocks", selected], queryFn: () => getStocks(selected), enabled: selected.length > 0 });
  const reportsQuery = useQuery({ queryKey: ["weekly-report-reports", selected], queryFn: () => getReports(selected), enabled: selected.length > 0 });
  const newsQuery = useQuery({ queryKey: ["weekly-report-news", selected], queryFn: () => getNews(selected, 8), enabled: selected.length > 0 });
  const consensusQueries = useQueries({ queries: selected.map((symbol) => ({ queryKey: ["weekly-report-consensus", symbol], queryFn: () => getConsensus(symbol) })) });
  const signalQueries = useQueries({ queries: selected.map((symbol) => ({ queryKey: ["weekly-report-signal", symbol], queryFn: () => getTechnicalSignal(symbol) })) });
  const macroCurrentQuery = useQuery({ queryKey: ["weekly-report-macro", now.getFullYear(), currentMonth], queryFn: () => getMacroEvents(now.getFullYear(), currentMonth), staleTime: 30 * 60_000 });
  const macroNextQuery = useQuery({ queryKey: ["weekly-report-macro", nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1], queryFn: () => getMacroEvents(nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1), staleTime: 30 * 60_000 });
  const companyEventsQuery = useQuery({ queryKey: ["weekly-report-company-events", now.getFullYear(), currentMonth], queryFn: () => getMarketEvents(now.getFullYear(), currentMonth), staleTime: 30 * 60_000, enabled: selected.length > 0 });

  const stocks = selected.map((symbol) => (stocksQuery.data ?? []).find((stock) => stock.symbol === symbol) ?? selectedStocks.find((stock) => stock.symbol === symbol)).filter((stock): stock is StockQuote => Boolean(stock));
  const reports = reportsQuery.data ?? [];
  const news = newsQuery.data ?? [];
  const companyEvents = companyEventsQuery.data ?? [];
  const consensusBySymbol = new Map<string, Consensus>();
  const signalBySymbol = new Map<string, TechnicalSignal>();
  selected.forEach((symbol, index) => {
    const consensus = consensusQueries[index]?.data;
    const signal = signalQueries[index]?.data;
    if (consensus) consensusBySymbol.set(symbol, consensus);
    if (signal) signalBySymbol.set(symbol, signal);
  });
  const upcomingEvents = [...(macroCurrentQuery.data ?? []), ...(macroNextQuery.data ?? [])]
    .filter((event) => new Date(`${event.date}T23:59:59+09:00`) >= now)
    .sort((left, right) => left.date.localeCompare(right.date) || right.importance - left.importance)
    .slice(0, 12);
  const loading = stocksQuery.isLoading || reportsQuery.isLoading || newsQuery.isLoading || consensusQueries.some((query) => query.isLoading) || signalQueries.some((query) => query.isLoading);

  const addStock = (stock: StockQuote) => {
    if (selected.length >= MAX_STOCKS || selected.includes(stock.symbol)) return;
    setSelectedStocks((current) => [...current, stock]);
    setKeyword("");
    setResults([]);
  };

  const updateKeyword = (value: string) => {
    setKeyword(value);
    setSearching(Boolean(value.trim()));
    setSearchFailed(false);
    if (!value.trim()) setResults([]);
  };

  return (
    <>
      <div className="report-controls">
        <PageHeading title="주간 종목 분석 PDF" description="최대 4개 기업의 리포트·뉴스·컨센서스·기술 신호를 종합해 주간 분석 보고서로 정리합니다." />
        <section className="mb-5 rounded-md border border-zinc-200 bg-white p-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between"><p className="text-xs font-bold text-zinc-700">분석 기업 {selected.length}/{MAX_STOCKS}</p><p className="text-[11px] text-zinc-400">포트폴리오 비중과 개인 관점은 포함하지 않습니다.</p></div>
              <div className="mt-3 flex min-h-9 flex-wrap gap-2">{selectedStocks.map((stock) => <span key={stock.symbol} className="interactive-surface inline-flex h-9 items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800">{stock.name}<span className="text-[10px] font-normal text-blue-600">{stock.symbol}</span><button type="button" onClick={() => setSelectedStocks((current) => current.filter((item) => item.symbol !== stock.symbol))} aria-label={`${stock.name} 제거`} className="rounded-full p-0.5 hover:bg-blue-100"><X className="size-3.5" /></button></span>)}</div>
              <div className="relative mt-3 max-w-xl"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" /><Input value={keyword} onChange={(event) => updateKeyword(event.target.value)} disabled={selected.length >= MAX_STOCKS} placeholder={selected.length >= MAX_STOCKS ? "최대 4개 기업을 선택했습니다." : "기업명 또는 종목코드 검색"} className="pl-9" />{keyword && <div className="absolute left-0 right-0 top-11 z-20 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-xl">{searching ? <p className="p-4 text-center text-xs text-zinc-500">기업을 검색하는 중입니다.</p> : searchFailed ? <p className="p-4 text-center text-xs text-rose-600">검색 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.</p> : results.length ? results.map((stock) => { const active = selected.includes(stock.symbol); return <button key={stock.symbol} type="button" onClick={() => addStock(stock)} disabled={active} className={cn("interactive-surface flex w-full items-center justify-between border-b border-zinc-100 px-4 py-3 text-left last:border-b-0", active && "bg-blue-50") }><span><strong className="text-sm">{stock.name}</strong><span className="ml-2 text-xs text-zinc-400">{stock.symbol} · {stock.market}</span></span>{active ? <span className="flex items-center gap-1 text-xs font-semibold text-blue-700"><Check className="size-4" />선택됨</span> : <Plus className="size-4 text-zinc-400" />}</button>; }) : <p className="p-4 text-center text-xs text-zinc-500">검색 결과가 없습니다. 기업명 전체 또는 6자리 종목코드로 검색해 주세요.</p>}</div>}</div>
            </div>
            <Button onClick={() => window.print()} disabled={!selected.length || loading} className="h-10 shrink-0 bg-[var(--pinet-brand)] hover:bg-[var(--pinet-brand-strong)]"><FileDown className="size-4" />PDF 저장</Button>
          </div>
          <p className="mt-3 text-[11px] text-zinc-500">버튼을 누른 뒤 인쇄 창의 대상을 ‘PDF로 저장’으로 선택해 주세요. 모든 문장은 존댓말로 출력됩니다.</p>
        </section>
      </div>

      {selected.length === 0 ? <section className="rounded-md border border-dashed border-zinc-300 bg-white p-12 text-center text-sm text-zinc-500">분석할 기업을 한 곳 이상 선택해 주세요.</section> : loading ? <section className="grid min-h-80 place-items-center rounded-md border border-zinc-200 bg-white"><div className="text-center"><Loader2 className="mx-auto size-6 animate-spin text-blue-600" /><p className="mt-3 text-sm text-zinc-500">보고서에 필요한 실제 데이터를 모으고 있습니다.</p></div></section> : <WeeklyReportDocument stocks={stocks} reports={reports} news={news} companyEvents={companyEvents} consensusBySymbol={consensusBySymbol} signalBySymbol={signalBySymbol} upcomingEvents={upcomingEvents} generatedAt={now} />}
    </>
  );
}

function WeeklyReportDocument({ stocks, reports, news, companyEvents, consensusBySymbol, signalBySymbol, upcomingEvents, generatedAt }: { stocks: StockQuote[]; reports: BrokerReport[]; news: MarketNews[]; companyEvents: MarketEvent[]; consensusBySymbol: Map<string, Consensus>; signalBySymbol: Map<string, TechnicalSignal>; upcomingEvents: Awaited<ReturnType<typeof getMacroEvents>>; generatedAt: Date }) {
  const week = weekRange(generatedAt);
  const brief = buildPortfolioBrief({ stocks, reports, news, consensusBySymbol, signalBySymbol, upcomingEvents });

  return (
    <article className="weekly-report space-y-5 rounded-md border border-zinc-200 bg-white p-6 shadow-sm print:border-0 print:p-0 print:shadow-none">
      <header className="border-b-2 border-zinc-900 pb-5">
        <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Pinet Weekly Research</p><h1 className="mt-2 text-3xl font-black">주간 기업 분석 보고서</h1><p className="mt-2 text-sm text-zinc-500">{week} · {stocks.map((stock) => stock.name).join(" · ")}</p></div><Badge variant="outline" className="rounded-sm border-blue-200 bg-blue-50 text-blue-700">실제 원천 데이터 기반</Badge></div>
      </header>

      <ReportSection title="이번 주 핵심 판단" tone="highlight">
        <p className="font-bold text-slate-900">{brief.headline}</p>
        <div className="mt-4 space-y-3">
          {brief.stockViews.map((view) => (
            <div key={view.stockName} className="rounded-md border border-amber-200/70 bg-white/70 p-4">
              <h3 className="text-sm font-black text-amber-950">{view.stockName}</h3>
              <p className="mt-1 text-xs leading-6 text-slate-700">{view.thesis}</p>
              <p className="mt-2 border-t border-amber-100 pt-2 text-xs leading-6 text-slate-600"><strong className="text-amber-900">확인할 것</strong> · {view.confirmation}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 rounded-md bg-amber-100/70 px-4 py-3 text-xs font-semibold leading-6 text-amber-950">대응 관점 · {brief.positioning}</p>
      </ReportSection>

      <div className="grid gap-5 md:grid-cols-2">
        <ReportSection title="증권사 리포트에서 확인한 핵심" tone="report">
          <ol className="space-y-3">{brief.reportPoints.map((point, index) => <li key={point} className="flex gap-3"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-violet-100 text-[10px] font-black text-violet-700">{index + 1}</span><span>{point}</span></li>)}</ol>
        </ReportSection>
        <ReportSection title="뉴스·일정으로 검증할 항목" tone="news">
          <ul className="space-y-3">{(brief.confirmationPoints.length ? brief.confirmationPoints : ["연결된 핵심 뉴스와 일정이 추가되는 대로 리포트의 전제와 대조해 주세요."]).map((point) => <li key={point}>• {point}</li>)}</ul>
        </ReportSection>
      </div>

      <ReportSection title="하방 리스크와 무효화 조건" tone="caution">
        <ul className="grid gap-3 md:grid-cols-2">{brief.riskPoints.map((point) => <li key={point} className="rounded-md border border-rose-100 bg-white/70 p-3">• {point}</li>)}</ul>
      </ReportSection>

      <section className="report-page-break space-y-6">
        <h2 className="border-b border-zinc-300 pb-2 text-xl font-black">기업별 상세 분석</h2>
        {stocks.map((stock) => <StockAnalysis key={stock.symbol} stock={stock} reports={reports.filter((report) => report.symbol === stock.symbol)} news={news.filter((item) => item.symbol === stock.symbol)} events={companyEvents.filter((event) => event.symbol === stock.symbol || event.stockName === stock.name)} consensus={consensusBySymbol.get(stock.symbol)} signal={signalBySymbol.get(stock.symbol)} />)}
      </section>

      <ReportSection title="차주 국내·미국 핵심 일정">
        {upcomingEvents.length ? <div className="overflow-hidden rounded-md border border-zinc-200"><table className="w-full text-left text-xs"><thead className="bg-zinc-100"><tr><th className="px-3 py-2">날짜</th><th className="px-3 py-2">중요도</th><th className="px-3 py-2">이벤트</th><th className="px-3 py-2">투자 포인트</th></tr></thead><tbody>{upcomingEvents.map((event) => <tr key={event.id} className="border-t border-zinc-100 align-top"><td className="whitespace-nowrap px-3 py-3 font-semibold">{event.date}<br />{event.time}</td><td className="whitespace-nowrap px-3 py-3">{"★".repeat(event.importance)}</td><td className="px-3 py-3 font-semibold">{event.title}</td><td className="px-3 py-3 leading-5 text-zinc-600">{event.investmentPoint}</td></tr>)}</tbody></table></div> : <p className="text-sm text-zinc-500">현재 연결된 원천에서 확인되는 차주 핵심 일정이 없습니다.</p>}
      </ReportSection>

      <footer className="border-t border-zinc-200 pt-4 text-[10px] leading-5 text-zinc-500">
        <p>본 보고서는 네이버 증권, 실제 시세 원천, TradingView 경제 캘린더 등 연결된 데이터로 자동 정리한 참고 자료입니다. 사실과 추정이 바뀔 수 있으므로 원문과 최신 공시를 함께 확인해 주세요.</p>
        <p>투자 판단을 대신하지 않으며 특정 종목의 매수·매도를 권유하지 않습니다. 생성 시각: {generatedAt.toLocaleString("ko-KR", { hour12: false })}</p>
      </footer>
    </article>
  );
}

function StockAnalysis({ stock, reports, news, events, consensus, signal }: { stock: StockQuote; reports: BrokerReport[]; news: MarketNews[]; events: MarketEvent[]; consensus?: Consensus; signal?: TechnicalSignal }) {
  const target = consensus?.targetPriceMean;
  const upside = target && stock.price > 0 ? ((target - stock.price) / stock.price) * 100 : undefined;
  const counts = { buy: 0, neutral: 0, sell: 0 };
  reports.forEach((report) => {
    const group = groupReportOpinion(report.opinion);
    if (group) counts[group] += 1;
  });
  const positives = signal?.factors.filter((factor) => factor.tone === "positive") ?? [];
  const cautions = signal?.factors.filter((factor) => factor.tone === "caution") ?? [];
  const featuredReports = [...reports].sort((left, right) => right.publishedAt.localeCompare(left.publishedAt)).slice(0, 2);
  const reportSynthesis = buildReportSynthesis(featuredReports, stock.name);
  const newsBriefs = buildNewsBriefs(news, stock.name, 3);

  return (
    <section className="report-stock-analysis rounded-lg border border-blue-100 bg-gradient-to-br from-white to-blue-50/30 p-5 shadow-[0_8px_24px_rgba(49,130,246,0.06)]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <h3 className="text-xl font-black">{stock.name}</h3>
          <p className="mt-1 text-xs text-zinc-500">{stock.symbol} · {stock.market} · 시가총액 {stock.marketCap}</p>
        </div>
        <div className="text-right">
          <strong className="text-xl tabular-nums">{stock.price > 0 ? formatPrice(stock.price) + "원" : "현재가 미제공"}</strong>
          <p className={cn("mt-1 text-xs font-bold", stock.changeRate >= 0 ? "text-emerald-600" : "text-rose-600")}>{stock.changeRate > 0 ? "+" : ""}{stock.changeRate.toFixed(2)}%</p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <Metric label="기술 신호" value={signal ? signal.label + " " + signal.score + "점" : "미제공"} tone="blue" />
        <Metric label="평균 목표가" value={target ? formatPrice(target) + "원" : "미제공"} tone="violet" />
        <Metric label="상승 여력" value={upside !== undefined ? (upside > 0 ? "+" : "") + upside.toFixed(1) + "%" : "미제공"} tone={upside !== undefined && upside >= 0 ? "green" : "rose"} />
        <Metric label="의견 분포" value={"매수 " + counts.buy + " · 보유 " + counts.neutral + " · 매도 " + counts.sell} tone="amber" />
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <TargetPriceComparison currentPrice={stock.price} targetPrice={target} />
        <OpinionDistribution counts={counts} />
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="rounded-md border border-emerald-100 bg-emerald-50/60 p-4">
          <h4 className="text-sm font-bold text-emerald-900">상승 논거와 모멘텀</h4>
          <ul className="mt-2 space-y-2 text-xs leading-5 text-zinc-600">
            {upside !== undefined && upside > 0 && <li>• 컨센서스 평균 목표가는 현재가 대비 {upside.toFixed(1)}% 높은 수준입니다.</li>}
            {positives.slice(0, 3).map((factor) => <li key={factor.label}>• {factor.label}: {factor.detail}</li>)}
            {!positives.length && upside === undefined && <li>• 최신 공시와 증권사 실적 추정치의 상향 여부를 추가로 확인해 주세요.</li>}
          </ul>
        </div>
        <div className="rounded-md border border-rose-100 bg-rose-50/60 p-4">
          <h4 className="text-sm font-bold text-rose-900">리스크와 확인 항목</h4>
          <ul className="mt-2 space-y-2 text-xs leading-5 text-zinc-600">
            {cautions.slice(0, 3).map((factor) => <li key={factor.label}>• {factor.label}: {factor.detail}</li>)}
            {upside !== undefined && upside <= 0 && <li>• 평균 목표가가 현재가보다 낮아 컨센서스 하향 또는 주가 선반영 가능성을 확인하셔야 합니다.</li>}
            {!cautions.length && upside === undefined && <li>• 거래량, 변동성, 추정치 하향 여부를 계속 점검해 주세요.</li>}
          </ul>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h4 className="text-sm font-black">주요 증권사 리포트 2선</h4>
            <p className="mt-1 text-[11px] leading-5 text-zinc-500">{reportSynthesis.lead}</p>
          </div>
          {reportSynthesis.themes.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {reportSynthesis.themes.slice(0, 3).map((theme) => <span key={theme} className="rounded-full bg-violet-100 px-2 py-1 text-[10px] font-semibold text-violet-700">{theme}</span>)}
            </div>
          )}
        </div>
        {featuredReports.length ? (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {featuredReports.map((report) => (
              <article key={report.broker + "-" + report.id} className="rounded-md border border-violet-200 bg-violet-50/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs text-violet-900">{report.broker}</strong>
                  <span className="text-[10px] text-zinc-500">{report.publishedAt}</span>
                </div>
                <h5 className="mt-2 text-sm font-black leading-5">{report.title}</h5>
                <p className="mt-2 text-xs font-semibold text-violet-700">투자의견 {formatReportOpinion(report.opinion)}{report.targetPrice ? " · 목표가 " + formatPrice(report.targetPrice) + "원" : " · 목표가 미제공"}</p>
                {report.previousTargetPrice && report.targetPrice && <p className="mt-1 text-[10px] text-violet-600">직전 목표가 {formatPrice(report.previousTargetPrice)}원 대비 {report.targetPrice >= report.previousTargetPrice ? "상향" : "하향"}</p>}
                <div className="mt-3 rounded-md border border-violet-100 bg-white/80 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-violet-700">핵심 논지와 근거</p>
                  <ul className="mt-2 space-y-2 text-xs leading-5 text-zinc-700">
                    {getReportSummaryPoints(report, 4).map((summary, index) => <li key={report.id + "-point-" + index} className="flex gap-2"><span className="text-violet-500">•</span><span>{summary}</span></li>)}
                  </ul>
                </div>
                <a href={report.sourceUrl} target="_blank" rel="noreferrer" className="interactive-link mt-3 inline-flex items-center gap-1 rounded text-[11px] font-semibold text-violet-700">증권사 원문 확인 <ExternalLink className="size-3" /></a>
              </article>
            ))}
          </div>
        ) : <p className="mt-2 rounded-md bg-zinc-50 p-4 text-xs text-zinc-500">최근 15일 내 요약 가능한 증권사 리포트가 없습니다.</p>}
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div>
          <h4 className="text-sm font-black">핵심 뉴스 브리핑</h4>
          <div className="mt-2 space-y-3">
            {newsBriefs.length ? newsBriefs.map((item) => (
              <article key={item.id} className="rounded-md border border-blue-200 bg-blue-50/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">{item.category}</span>
                  <span className="text-[10px] text-zinc-500">{item.source} · {formatPublishedAt(item.publishedAt)}</span>
                </div>
                <h5 className="mt-2 text-xs font-black leading-5 text-slate-900">{item.headline}</h5>
                <p className="mt-2 text-[11px] leading-5 text-zinc-700"><strong className="text-blue-800">핵심 요약</strong> · {item.summary}</p>
                <p className="mt-2 rounded bg-white/80 px-3 py-2 text-[11px] leading-5 text-slate-600"><strong className="text-blue-800">투자 확인점</strong> · {item.investmentPoint}</p>
                <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="interactive-link mt-2 inline-flex items-center gap-1 rounded text-[10px] font-semibold text-blue-700">뉴스 원문 <ExternalLink className="size-3" /></a>
              </article>
            )) : <p className="rounded-md bg-zinc-50 p-4 text-xs text-zinc-500">연결된 최신 뉴스가 없습니다.</p>}
          </div>
        </div>
        <div>
          <h4 className="text-sm font-black">종목별 주요 일정</h4>
          <div className="mt-2 space-y-2">
            {events.length ? events.slice(0, 6).map((event) => (
              <article key={event.id} className="rounded-md border border-cyan-100 bg-cyan-50/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold text-cyan-800">{eventTypeLabel(event.eventType)}</span>
                  <span className="text-[10px] text-zinc-500">{event.date}{event.time ? " · " + event.time : ""}</span>
                </div>
                <p className="mt-1 text-xs font-semibold">{event.title}</p>
                <p className="mt-1 text-[10px] text-zinc-500">출처: {event.source}</p>
              </article>
            )) : <p className="rounded-md bg-zinc-50 p-4 text-xs text-zinc-500">이번 달에 연결된 해당 기업 일정이 없습니다.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
function TargetPriceComparison({ currentPrice, targetPrice }: { currentPrice: number; targetPrice?: number | null }) {
  const maximum = Math.max(currentPrice, targetPrice ?? 0, 1);
  return <div className="rounded-md border border-blue-100 bg-white p-4"><div className="flex items-center justify-between"><h4 className="text-xs font-bold">현재가 vs 평균 목표가</h4><span className="text-[10px] text-zinc-400">컨센서스 비교</span></div><div className="mt-4 space-y-3"><PriceBar label="현재가" value={currentPrice} width={(currentPrice / maximum) * 100} className="bg-blue-500" /><PriceBar label="목표가" value={targetPrice ?? 0} width={targetPrice ? (targetPrice / maximum) * 100 : 0} className="bg-violet-500" /></div></div>;
}

function PriceBar({ label, value, width, className }: { label: string; value: number; width: number; className: string }) {
  return <div><div className="mb-1 flex items-center justify-between text-[10px]"><span className="font-semibold text-zinc-600">{label}</span><span className="tabular-nums text-zinc-500">{value > 0 ? `${formatPrice(value)}원` : "미제공"}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={cn("h-full rounded-full", className)} style={{ width: `${Math.max(0, Math.min(width, 100))}%` }} /></div></div>;
}

function OpinionDistribution({ counts }: { counts: { buy: number; neutral: number; sell: number } }) {
  const total = counts.buy + counts.neutral + counts.sell;
  const rows = [
    { label: "매수", value: counts.buy, className: "bg-emerald-500" },
    { label: "보유", value: counts.neutral, className: "bg-zinc-400" },
    { label: "매도", value: counts.sell, className: "bg-rose-500" },
  ];
  return <div className="rounded-md border border-amber-100 bg-white p-4"><div className="flex items-center justify-between"><h4 className="text-xs font-bold">최근 15일 리포트 의견</h4><span className="text-[10px] text-zinc-400">총 {total}건</span></div><div className="mt-4 space-y-2">{rows.map((row) => <div key={row.label} className="grid grid-cols-[34px_1fr_28px] items-center gap-2 text-[10px]"><span className="font-semibold text-zinc-600">{row.label}</span><div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={cn("h-full rounded-full", row.className)} style={{ width: `${total ? (row.value / total) * 100 : 0}%` }} /></div><span className="text-right tabular-nums text-zinc-500">{row.value}</span></div>)}</div></div>;
}

function ReportSection({ title, tone = "default", children }: { title: string; tone?: "default" | "highlight" | "positive" | "caution" | "report" | "news"; children: React.ReactNode }) {
  return <section className={cn("break-inside-avoid rounded-md border p-5 text-sm leading-7", tone === "highlight" && "border-amber-200 bg-amber-50/70", tone === "positive" && "border-emerald-200 bg-emerald-50/60", tone === "caution" && "border-rose-200 bg-rose-50/60", tone === "report" && "border-violet-200 bg-violet-50/60", tone === "news" && "border-blue-200 bg-blue-50/60", tone === "default" && "border-zinc-200")}><h2 className="mb-3 text-lg font-black">{title}</h2>{children}</section>;
}

function Metric({ label, value, tone = "blue" }: { label: string; value: string; tone?: "blue" | "violet" | "green" | "rose" | "amber" }) {
  const styles = { blue: "border-blue-100 bg-blue-50 text-blue-900", violet: "border-violet-100 bg-violet-50 text-violet-900", green: "border-emerald-100 bg-emerald-50 text-emerald-900", rose: "border-rose-100 bg-rose-50 text-rose-900", amber: "border-amber-100 bg-amber-50 text-amber-900" };
  return <div className={cn("rounded-md border p-3", styles[tone])}><p className="text-[10px] opacity-65">{label}</p><strong className="mt-1 block text-xs tabular-nums">{value}</strong></div>;
}

function eventTypeLabel(type: MarketEvent["eventType"]) {
  return { IR: "IR", EARNINGS: "실적", DIVIDEND: "배당", SHAREHOLDER_MEETING: "주주총회", CORPORATE_ACTION: "주요 경영", CLINICAL: "임상·허가", LISTING: "상장" }[type];
}

function weekRange(date: Date) {
  const start = new Date(date);
  const day = start.getDay() || 7;
  start.setDate(start.getDate() - day + 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const format = (value: Date) => value.toLocaleDateString("ko-KR", { month: "2-digit", day: "2-digit", weekday: "short" });
  return `${format(start)} ~ ${format(end)}`;
}
