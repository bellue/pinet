"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { CalendarDays, Check, ExternalLink, FileDown, Loader2, Plus, Search, ShieldAlert, X } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/page-heading";
import {
  buildNewsBriefs,
  buildPortfolioBrief,
  buildReportSynthesis,
  getReportSummaryPoints,
} from "@/features/weekly-report/report-analysis";
import {
  ComparativeUpsideChart,
  OpinionDonut,
  PriceTargetChart,
  SignalMap,
} from "@/features/weekly-report/weekly-report-charts";
import {
  getCandles,
  getConsensus,
  getMacroEvents,
  getMarketEvents,
  getNews,
  getReports,
  getStocks,
  getTechnicalSignal,
  searchStocks,
} from "@/lib/api/market";
import { formatPrice, formatPublishedAt, formatReportOpinion } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  BrokerReport,
  CandlePoint,
  Consensus,
  MacroEvent,
  MarketEvent,
  MarketNews,
  StockQuote,
  TechnicalSignal,
} from "@/types/market";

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
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const nextMonthDate = useMemo(() => new Date(currentYear, currentMonth, 1), [currentMonth, currentYear]);
  const candleFrom = useMemo(() => {
    const date = new Date(now);
    date.setMonth(date.getMonth() - 3);
    return toDateString(date);
  }, [now]);
  const companyEventRequests = useMemo(() => selectedStocks.flatMap((stock) => [
    { symbol: stock.symbol, name: stock.name, year: currentYear, month: currentMonth },
    { symbol: stock.symbol, name: stock.name, year: nextMonthDate.getFullYear(), month: nextMonthDate.getMonth() + 1 },
  ]), [currentMonth, currentYear, nextMonthDate, selectedStocks]);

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
  const newsQuery = useQuery({ queryKey: ["weekly-report-news", selected], queryFn: () => getNews(selected, 12), enabled: selected.length > 0 });
  const consensusQueries = useQueries({ queries: selected.map((symbol) => ({ queryKey: ["weekly-report-consensus", symbol], queryFn: () => getConsensus(symbol) })) });
  const signalQueries = useQueries({ queries: selected.map((symbol) => ({ queryKey: ["weekly-report-signal", symbol], queryFn: () => getTechnicalSignal(symbol) })) });
  const candleQueries = useQueries({ queries: selected.map((symbol) => ({ queryKey: ["weekly-report-candles", symbol, candleFrom], queryFn: () => getCandles(symbol, "day", candleFrom), staleTime: 10 * 60_000 })) });
  const companyEventQueries = useQueries({ queries: companyEventRequests.map((request) => ({
    queryKey: ["weekly-report-company-events", request.symbol, request.year, request.month],
    queryFn: () => getMarketEvents(request.year, request.month, request.symbol, request.name),
    staleTime: 30 * 60_000,
  })) });
  const macroCurrentQuery = useQuery({ queryKey: ["weekly-report-macro", currentYear, currentMonth], queryFn: () => getMacroEvents(currentYear, currentMonth), staleTime: 30 * 60_000 });
  const macroNextQuery = useQuery({ queryKey: ["weekly-report-macro", nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1], queryFn: () => getMacroEvents(nextMonthDate.getFullYear(), nextMonthDate.getMonth() + 1), staleTime: 30 * 60_000 });

  const stocks = selected
    .map((symbol) => (stocksQuery.data ?? []).find((stock) => stock.symbol === symbol) ?? selectedStocks.find((stock) => stock.symbol === symbol))
    .filter((stock): stock is StockQuote => Boolean(stock));
  const reports = reportsQuery.data ?? [];
  const news = newsQuery.data ?? [];
  const companyEvents = uniqueBy(companyEventQueries.flatMap((query) => query.data ?? []), (event) => event.id);
  const consensusBySymbol = new Map<string, Consensus>();
  const signalBySymbol = new Map<string, TechnicalSignal>();
  const candlesBySymbol = new Map<string, CandlePoint[]>();
  selected.forEach((symbol, index) => {
    const consensus = consensusQueries[index]?.data;
    const signal = signalQueries[index]?.data;
    const candles = candleQueries[index]?.data;
    if (consensus) consensusBySymbol.set(symbol, consensus);
    if (signal) signalBySymbol.set(symbol, signal);
    if (candles) candlesBySymbol.set(symbol, candles);
  });
  const horizon = new Date(now);
  horizon.setDate(horizon.getDate() + 45);
  const upcomingEvents = [...(macroCurrentQuery.data ?? []), ...(macroNextQuery.data ?? [])]
    .filter((event) => event.date >= toDateString(now) && event.date <= toDateString(horizon))
    .sort((left, right) => left.date.localeCompare(right.date) || right.importance - left.importance)
    .slice(0, 10);
  const loading = stocksQuery.isLoading
    || reportsQuery.isLoading
    || newsQuery.isLoading
    || consensusQueries.some((query) => query.isLoading)
    || signalQueries.some((query) => query.isLoading)
    || candleQueries.some((query) => query.isLoading)
    || companyEventQueries.some((query) => query.isLoading);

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
        <PageHeading title="주간 종목 분석 PDF" description="선택 기업의 가격 흐름, 증권사 리포트, 뉴스와 일정을 한 흐름으로 정리합니다." />
        <section className="mb-5 rounded-xl border border-blue-100 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between"><p className="text-xs font-bold text-slate-700">분석 기업 {selected.length}/{MAX_STOCKS}</p><p className="text-[11px] text-slate-400">개인 포트폴리오와 투자 비중은 포함하지 않습니다.</p></div>
              <div className="mt-3 flex min-h-9 flex-wrap gap-2">
                {selectedStocks.map((stock) => (
                  <span key={stock.symbol} className="interactive-surface inline-flex h-9 items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800">
                    {stock.name}<span className="text-[10px] font-normal text-blue-600">{stock.symbol}</span>
                    <button type="button" onClick={() => setSelectedStocks((current) => current.filter((item) => item.symbol !== stock.symbol))} aria-label={`${stock.name} 제거`} className="rounded-full p-0.5 hover:bg-blue-100"><X className="size-3.5" /></button>
                  </span>
                ))}
              </div>
              <div className="relative mt-3 max-w-xl">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input value={keyword} onChange={(event) => updateKeyword(event.target.value)} disabled={selected.length >= MAX_STOCKS} placeholder={selected.length >= MAX_STOCKS ? "최대 4개 기업을 선택했습니다." : "기업명 또는 종목코드 검색"} className="pl-9" />
                {keyword && (
                  <div className="absolute left-0 right-0 top-11 z-20 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                    {searching ? <p className="p-4 text-center text-xs text-slate-500">기업을 검색하는 중입니다.</p> : searchFailed ? <p className="p-4 text-center text-xs text-rose-600">검색 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.</p> : results.length ? results.map((stock) => {
                      const active = selected.includes(stock.symbol);
                      return <button key={stock.symbol} type="button" onClick={() => addStock(stock)} disabled={active} className={cn("interactive-surface flex w-full items-center justify-between border-b border-slate-100 px-4 py-3 text-left last:border-b-0", active && "bg-blue-50")}><span><strong className="text-sm">{stock.name}</strong><span className="ml-2 text-xs text-slate-400">{stock.symbol} · {stock.market}</span></span>{active ? <span className="flex items-center gap-1 text-xs font-semibold text-blue-700"><Check className="size-4" />선택됨</span> : <Plus className="size-4 text-slate-400" />}</button>;
                    }) : <p className="p-4 text-center text-xs text-slate-500">검색 결과가 없습니다. 기업명 전체 또는 6자리 종목코드로 검색해 주세요.</p>}
                  </div>
                )}
              </div>
            </div>
            <Button onClick={() => window.print()} disabled={!selected.length || loading} className="h-10 shrink-0 bg-[var(--pinet-brand)] hover:bg-[var(--pinet-brand-strong)]"><FileDown className="size-4" />PDF 저장</Button>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">인쇄 창에서 대상을 ‘PDF로 저장’으로 선택해 주세요. 차트와 원문 링크도 함께 저장됩니다.</p>
        </section>
      </div>

      {selected.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">분석할 기업을 한 곳 이상 선택해 주세요.</section>
      ) : loading ? (
        <section className="grid min-h-80 place-items-center rounded-xl border border-slate-200 bg-white"><div className="text-center"><Loader2 className="mx-auto size-6 animate-spin text-blue-600" /><p className="mt-3 text-sm text-slate-500">가격·리포트·뉴스·일정을 연결하고 있습니다.</p></div></section>
      ) : (
        <WeeklyReportDocument stocks={stocks} reports={reports} news={news} companyEvents={companyEvents} consensusBySymbol={consensusBySymbol} signalBySymbol={signalBySymbol} candlesBySymbol={candlesBySymbol} upcomingEvents={upcomingEvents} generatedAt={now} />
      )}
    </>
  );
}

function WeeklyReportDocument({
  stocks,
  reports,
  news,
  companyEvents,
  consensusBySymbol,
  signalBySymbol,
  candlesBySymbol,
  upcomingEvents,
  generatedAt,
}: {
  stocks: StockQuote[];
  reports: BrokerReport[];
  news: MarketNews[];
  companyEvents: MarketEvent[];
  consensusBySymbol: Map<string, Consensus>;
  signalBySymbol: Map<string, TechnicalSignal>;
  candlesBySymbol: Map<string, CandlePoint[]>;
  upcomingEvents: MacroEvent[];
  generatedAt: Date;
}) {
  const week = weekRange(generatedAt);
  const brief = buildPortfolioBrief({ stocks, reports, news, consensusBySymbol, signalBySymbol, upcomingEvents });
  const comparisonRows = stocks.map((stock) => {
    const target = consensusBySymbol.get(stock.symbol)?.targetPriceMean;
    return {
      name: stock.name,
      upside: target && stock.price > 0 ? ((target - stock.price) / stock.price) * 100 : undefined,
      tone: signalBySymbol.get(stock.symbol)?.tone ?? "neutral",
    };
  });

  return (
    <article className="weekly-report rounded-xl border border-slate-200 bg-white p-7 shadow-sm print:border-0 print:p-0 print:shadow-none">
      <header className="report-cover-header border-b-[3px] border-slate-300 pb-6">
        <div className="h-1.5 w-24 rounded-full bg-blue-600" />
        <div className="mt-5 flex items-start justify-between gap-4">
          <div><p className="text-xs font-black uppercase tracking-[0.2em] text-blue-700">Pinet Weekly Research</p><h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950">주간 기업 리서치</h1><p className="mt-3 text-sm text-slate-500">{week} · {stocks.map((stock) => stock.name).join(" · ")}</p></div>
          <Badge variant="outline" className="rounded-full border-blue-200 bg-blue-50 px-3 py-1 text-blue-700">실제 원천 데이터 기반</Badge>
        </div>
      </header>

      <section className="report-print-cover-grid mt-6 grid gap-5 md:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)]">
        <ComparativeUpsideChart rows={comparisonRows} />
        <div className="report-visual rounded-xl border border-slate-200 bg-slate-950 p-5 text-white">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-black">기업별 핵심 판단</h2><p className="mt-1 text-[10px] text-slate-400">리포트 제목이 아닌 핵심 전제를 읽습니다.</p></div><span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px]">{stocks.length}개 기업</span></div>
          <div className="mt-4 space-y-3">
            {brief.stockViews.map((view, index) => {
              const stock = stocks[index];
              const signal = stock ? signalBySymbol.get(stock.symbol) : undefined;
              return (
                <div key={view.stockName} className="rounded-lg border border-white/10 bg-white/[0.06] p-3">
                  <div className="flex items-center justify-between gap-3"><strong className="text-xs">{view.stockName}</strong><SignalBadge signal={signal} dark /></div>
                  <p className="mt-2 text-[11px] leading-5 text-slate-200">{view.thesis}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="report-visual mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-5">
        <div className="flex items-center gap-2"><CalendarDays className="size-4 text-blue-700" /><h2 className="text-sm font-black text-slate-900">앞으로 45일, 먼저 확인할 시장 촉매</h2></div>
        <MacroEventStrip events={upcomingEvents.slice(0, 5)} />
        <p className="mt-4 border-t border-blue-100 pt-3 text-[11px] leading-5 text-slate-600"><strong className="text-blue-800">보고서 읽는 순서</strong> · {brief.positioning}</p>
      </section>

      {stocks.map((stock, index) => (
        <StockDossier
          key={stock.symbol}
          index={index + 1}
          stock={stock}
          reports={reports.filter((report) => report.symbol === stock.symbol)}
          news={news.filter((item) => item.symbol === stock.symbol)}
          events={companyEvents.filter((event) => event.symbol === stock.symbol || event.stockName === stock.name)}
          consensus={consensusBySymbol.get(stock.symbol)}
          signal={signalBySymbol.get(stock.symbol)}
          candles={candlesBySymbol.get(stock.symbol) ?? []}
        />
      ))}

      <section className="report-page-break pt-1">
        <SectionTitle eyebrow="Market Calendar" title="국내·미국 핵심 일정" description="선택 기업에 공통으로 영향을 줄 수 있는 거시 이벤트만 정리했습니다." />
        <MacroTimeline events={upcomingEvents} />
      </section>

      <footer className="report-footer mt-8 border-t border-slate-200 pt-4 text-[9px] leading-5 text-slate-500">
        <p>본 보고서는 네이버 증권 시세·뉴스·리포트, KRX KIND, OpenDART, TradingView 경제 캘린더 등 연결된 원천을 재구성한 참고 자료입니다. 제공되지 않은 재무 수치나 전망치는 임의로 생성하지 않습니다.</p>
        <p>투자 판단을 대신하거나 특정 종목의 매수·매도를 권유하지 않습니다. 생성 시각: {generatedAt.toLocaleString("ko-KR", { hour12: false, timeZone: "Asia/Seoul" })}</p>
      </footer>
    </article>
  );
}

function StockDossier({
  index,
  stock,
  reports,
  news,
  events,
  consensus,
  signal,
  candles,
}: {
  index: number;
  stock: StockQuote;
  reports: BrokerReport[];
  news: MarketNews[];
  events: MarketEvent[];
  consensus?: Consensus;
  signal?: TechnicalSignal;
  candles: CandlePoint[];
}) {
  const target = consensus?.targetPriceMean;
  const upside = target && stock.price > 0 ? ((target - stock.price) / stock.price) * 100 : undefined;
  const featuredReports = [...reports].sort((left, right) => right.publishedAt.localeCompare(left.publishedAt)).slice(0, 2);
  const reportSynthesis = buildReportSynthesis(featuredReports, stock.name);
  const newsBriefs = buildNewsBriefs(news, stock.name, 3);
  const risks = buildRiskPoints(stock, featuredReports, signal, target);
  const baseThesisPoints = reportSynthesis.points.length
    ? reportSynthesis.points.slice(0, 4)
    : signal?.factors.slice(0, 3).map((factor) => `${factor.label}: ${factor.detail}`) ?? ["연결된 최신 증권사 리포트의 상세 논지를 추가로 확인해 주세요."];
  const technicalLevelPoint = signal?.support && signal.resistance
    ? `기술 가격 구간은 ${signal.support.basis} 기준 지지 ${formatPrice(signal.support.price)}원, ${signal.resistance.basis} 기준 저항 ${formatPrice(signal.resistance.price)}원입니다. 지지 이탈 또는 거래량을 동반한 저항 돌파 여부를 확인해 주세요.`
    : undefined;
  const thesisPoints = technicalLevelPoint
    ? [...baseThesisPoints.slice(0, 3), technicalLevelPoint]
    : baseThesisPoints.slice(0, 4);
  const technicalCaption = signal?.support && signal.resistance
    ? `지지 ${formatPrice(signal.support.price)}원 · 저항 ${formatPrice(signal.resistance.price)}원`
    : signal ? `${signal.score}점 · ${signal.updatedAt.slice(0, 10)}` : "신호 데이터 없음";

  return (
    <section className="report-stock-dossier report-page-break pt-1">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
        <div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-700">Company {String(index).padStart(2, "0")}</p><h2 className="mt-2 text-3xl font-black text-slate-950">{stock.name}</h2><p className="mt-1 text-xs text-slate-500">{stock.symbol} · {stock.market} · 시가총액 {stock.marketCap}</p></div>
        <div className="text-right"><strong className="text-2xl font-black tabular-nums text-slate-950">{stock.price > 0 ? `${formatPrice(stock.price)}원` : "현재가 미제공"}</strong><p className={cn("mt-1 text-xs font-black", stock.changeRate >= 0 ? "text-emerald-600" : "text-rose-600")}>{stock.changeRate > 0 ? "+" : ""}{stock.changeRate.toFixed(2)}%</p></div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <ReportMetric label="평균 목표가" value={target ? `${formatPrice(target)}원` : "미제공"} caption={upside === undefined ? "연결된 컨센서스 없음" : `현재가 대비 ${upside > 0 ? "+" : ""}${upside.toFixed(1)}%`} />
        <ReportMetric label="기술 신호" value={signal ? signal.label : "미제공"} caption={technicalCaption} tone={signal?.tone} />
        <ReportMetric label="핵심 관찰축" value={reportSynthesis.themes[0] ?? "실적 전제"} caption={reportSynthesis.themes.slice(1, 3).join(" · ") || "리포트 근거를 확인해 주세요."} />
      </div>

      <div className="report-print-stock-main mt-5 grid gap-5 md:grid-cols-[minmax(0,1.65fr)_minmax(230px,.85fr)]">
        <PriceTargetChart stock={stock} candles={candles} reports={reports} consensus={consensus} />
        <section className="report-visual rounded-xl border border-slate-200 bg-amber-50/60 p-5">
          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-amber-700">Investment Thesis</p>
          <h3 className="mt-2 text-lg font-black text-slate-950">핵심 투자 논점</h3>
          {reportSynthesis.themes.length ? <div className="mt-3 flex flex-wrap gap-1.5">{reportSynthesis.themes.slice(0, 4).map((theme) => <span key={theme} className="rounded-full border border-amber-200 bg-white px-2 py-1 text-[9px] font-bold text-amber-800">{theme}</span>)}</div> : null}
          <ol className="mt-4 space-y-3">
            {thesisPoints.map((point, pointIndex) => <li key={point} className="flex gap-2.5 text-[11px] leading-5 text-slate-700"><span className="shrink-0 font-black text-amber-800">{pointIndex + 1}.</span><span>{point}</span></li>)}
          </ol>
        </section>
      </div>

      <div className="report-print-opinion-grid mt-5 grid gap-5 md:grid-cols-2">
        <OpinionDonut reports={reports} />
        <SignalMap signal={signal} />
      </div>

      <section className="report-subsection mt-7">
        <SectionTitle eyebrow="Broker Research" title="주요 증권사 리포트 2선" description={reportSynthesis.lead} compact />
        {featuredReports.length ? <div className="report-print-broker-grid mt-4 grid gap-4 md:grid-cols-2">{featuredReports.map((report) => <BrokerReportCard key={`${report.broker}-${report.id}`} report={report} />)}</div> : <EmptyState>최근 15일 내 요약 가능한 증권사 리포트가 없습니다.</EmptyState>}
      </section>

      <section className="report-subsection mt-7">
        <SectionTitle eyebrow="Evidence & Catalysts" title="뉴스 근거와 종목 일정" description="최근 이슈가 어떤 가정을 확인하거나 훼손하는지 연결해서 읽습니다." compact />
        <div className="report-print-evidence-grid mt-4 grid gap-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)]">
          <NewsEvidence briefs={newsBriefs} />
          <CompanyEventTimeline events={events} />
        </div>
      </section>

      <section className="report-visual mt-6 rounded-xl border border-rose-200 bg-rose-50/70 p-5">
        <div className="flex items-center gap-2"><ShieldAlert className="size-4 text-rose-700" /><h3 className="text-sm font-black text-slate-900">무효화 조건과 하방 확인점</h3></div>
        <div className="report-print-risk-grid mt-3 grid gap-3 md:grid-cols-2">{risks.map((risk) => <p key={risk} className="rounded-lg border border-rose-100 bg-white/80 p-3 text-[11px] leading-5 text-slate-700">{risk}</p>)}</div>
      </section>
    </section>
  );
}

function BrokerReportCard({ report }: { report: BrokerReport }) {
  return (
    <article className="report-visual rounded-xl border border-violet-200 bg-violet-50/50 p-5">
      <div className="flex items-center justify-between gap-3"><div><strong className="text-xs text-violet-900">{report.broker}</strong>{report.analyst ? <span className="ml-2 text-[10px] text-violet-500">{report.analyst}</span> : null}</div><span className="text-[10px] text-slate-500">{report.publishedAt}</span></div>
      <h4 className="mt-3 text-base font-black leading-6 text-slate-950">{report.title}</h4>
      <div className="mt-3 flex flex-wrap items-center gap-2"><span className="rounded-full bg-violet-600 px-2.5 py-1 text-[10px] font-bold text-white">{formatReportOpinion(report.opinion)}</span><span className="text-[10px] font-semibold text-violet-700">{report.targetPrice ? `목표가 ${formatPrice(report.targetPrice)}원` : "목표가 미제공"}</span></div>
      <TargetRevision report={report} />
      <ul className="mt-4 space-y-2.5">{getReportSummaryPoints(report, 3).map((point, index) => <li key={`${report.id}-${index}`} className="flex gap-2 text-[11px] leading-5 text-slate-700"><span className="text-violet-500">•</span><span>{point}</span></li>)}</ul>
      <a href={report.sourceUrl} target="_blank" rel="noreferrer" className="interactive-link mt-4 inline-flex items-center gap-1 rounded text-[10px] font-bold text-violet-700">증권사 원문 <ExternalLink className="size-3" /></a>
    </article>
  );
}

function TargetRevision({ report }: { report: BrokerReport }) {
  if (!report.targetPrice) return null;
  const previous = report.previousTargetPrice;
  const direction = previous ? (report.targetPrice > previous ? "상향" : report.targetPrice < previous ? "하향" : "유지") : "신규 제시";
  const positive = !previous || report.targetPrice >= previous;
  return (
    <div className="mt-4 rounded-lg border border-violet-100 bg-white/90 px-3 py-3">
      <div className="flex items-center justify-between text-[9px]"><span className="font-bold text-slate-500">목표가 변화</span><span className={positive ? "text-emerald-700" : "text-rose-700"}>{direction}</span></div>
      <div className="relative mt-3 h-8"><div className="absolute left-2 right-2 top-3.5 h-px bg-violet-200" />{previous ? <span className="absolute left-0 top-0 rounded-full border border-violet-200 bg-white px-2 py-1 text-[9px] text-slate-500">{formatPrice(previous)}원</span> : null}<span className="absolute right-0 top-0 rounded-full bg-violet-600 px-2 py-1 text-[9px] font-bold text-white">{formatPrice(report.targetPrice)}원</span></div>
    </div>
  );
}

function NewsEvidence({ briefs }: { briefs: ReturnType<typeof buildNewsBriefs> }) {
  return (
    <div className="space-y-3">
      {briefs.length ? briefs.map((item) => (
        <article key={item.id} className="report-visual rounded-xl border border-blue-200 bg-blue-50/50 p-4">
          <div className="flex items-center justify-between gap-3"><span className="rounded-full bg-blue-100 px-2 py-1 text-[9px] font-black text-blue-700">{item.category}</span><span className="text-[9px] text-slate-500">{item.source} · {formatPublishedAt(item.publishedAt)}</span></div>
          <h4 className="mt-2 text-xs font-black leading-5 text-slate-950">{item.headline}</h4>
          <p className="mt-2 text-[11px] leading-5 text-slate-700"><strong className="text-blue-800">핵심 사실</strong> · {item.summary}</p>
          <p className="mt-2 rounded-lg border border-blue-100 bg-white/80 px-3 py-2 text-[10px] leading-5 text-slate-600"><strong className="text-blue-800">확인할 것</strong> · {item.investmentPoint}</p>
          <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="interactive-link mt-2 inline-flex items-center gap-1 rounded text-[9px] font-bold text-blue-700">뉴스 원문 <ExternalLink className="size-3" /></a>
        </article>
      )) : <EmptyState>연결된 최신 핵심 뉴스가 없습니다.</EmptyState>}
    </div>
  );
}

function CompanyEventTimeline({ events }: { events: MarketEvent[] }) {
  const sorted = [...events].sort((left, right) => left.date.localeCompare(right.date)).slice(0, 6);
  return (
    <div className="report-visual rounded-xl border border-cyan-200 bg-cyan-50/40 p-5">
      <div className="flex items-center gap-2"><CalendarDays className="size-4 text-cyan-700" /><h3 className="text-sm font-black text-slate-900">기업 촉매 타임라인</h3></div>
      {sorted.length ? <div className="relative mt-5 space-y-4 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-cyan-200">{sorted.map((event) => (
        <article key={event.id} className="relative pl-6"><span className="absolute left-0 top-1.5 size-[11px] rounded-full border-2 border-white bg-cyan-500 ring-1 ring-cyan-300" /><div className="flex items-center justify-between gap-3"><span className="text-[9px] font-black text-cyan-800">{eventTypeLabel(event.eventType)}</span><span className="text-[9px] text-slate-500">{event.date}{event.time ? ` · ${event.time}` : ""}</span></div><p className="mt-1 text-[11px] font-bold leading-5 text-slate-800">{event.title}</p><a href={event.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[9px] text-cyan-700">{event.source} <ExternalLink className="size-2.5" /></a></article>
      ))}</div> : <p className="py-12 text-center text-xs text-slate-400">현재 연결된 향후 기업 일정이 없습니다.</p>}
    </div>
  );
}

function MacroEventStrip({ events }: { events: MacroEvent[] }) {
  if (!events.length) return <p className="mt-4 text-xs text-slate-500">현재 연결된 향후 핵심 일정이 없습니다.</p>;
  return <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{events.map((event) => <div key={event.id} className="rounded-lg border border-blue-100 bg-white p-3"><div className="flex items-center justify-between gap-2"><span className="text-[9px] font-black text-blue-700">{event.date.slice(5)} · {event.country}</span><span className="text-[9px] text-amber-600">{"●".repeat(event.importance === 5 ? 3 : 2)}</span></div><p className="mt-2 text-[10px] font-bold leading-4 text-slate-800">{event.title}</p></div>)}</div>;
}

function MacroTimeline({ events }: { events: MacroEvent[] }) {
  if (!events.length) return <EmptyState>현재 연결된 향후 핵심 일정이 없습니다.</EmptyState>;
  return <div className="report-macro-timeline mt-6 overflow-hidden rounded-xl border border-slate-200">{events.map((event, index) => <article key={event.id} className={cn("report-timeline-item grid gap-3 px-5 py-4 md:grid-cols-[90px_90px_minmax(180px,.8fr)_minmax(0,1.4fr)]", index > 0 && "border-t border-slate-100")}><div><p className="text-xs font-black text-slate-900">{event.date.slice(5)}</p><p className="mt-1 text-[10px] text-slate-500">{event.time}</p></div><div><span className={cn("rounded-full px-2 py-1 text-[9px] font-black", event.country === "한국" ? "bg-blue-50 text-blue-700" : "bg-violet-50 text-violet-700")}>{event.country}</span><p className="mt-2 text-[9px] text-amber-600">{"★".repeat(event.importance)}</p></div><div><p className="text-xs font-black leading-5 text-slate-900">{event.title}</p>{event.forecast || event.previous ? <p className="mt-1 text-[9px] text-slate-500">예상 {event.forecast ?? "-"} · 이전 {event.previous ?? "-"}</p> : null}</div><p className="text-[11px] leading-5 text-slate-600">{event.investmentPoint}</p></article>)}</div>;
}

function ReportMetric({ label, value, caption, tone }: { label: string; value: string; caption: string; tone?: TechnicalSignal["tone"] }) {
  return <div className="report-visual rounded-xl border border-slate-200 bg-slate-50/70 p-4"><p className="text-[9px] font-bold uppercase tracking-wide text-slate-500">{label}</p><strong className={cn("mt-1 block text-lg text-slate-950", tone === "positive" && "text-emerald-700", tone === "caution" && "text-rose-700")}>{value}</strong><p className="mt-1 text-[10px] text-slate-500">{caption}</p></div>;
}

function SignalBadge({ signal, dark = false }: { signal?: TechnicalSignal; dark?: boolean }) {
  if (!signal) return <span className={cn("rounded-full px-2 py-1 text-[9px]", dark ? "bg-white/10 text-slate-300" : "bg-slate-100 text-slate-500")}>미제공</span>;
  return <span className={cn("rounded-full px-2 py-1 text-[9px] font-black", signal.tone === "positive" && (dark ? "bg-emerald-400/20 text-emerald-300" : "bg-emerald-50 text-emerald-700"), signal.tone === "neutral" && (dark ? "bg-white/10 text-slate-300" : "bg-slate-100 text-slate-600"), signal.tone === "caution" && (dark ? "bg-rose-400/20 text-rose-300" : "bg-rose-50 text-rose-700"))}>{signal.label} {signal.score}</span>;
}

function SectionTitle({ eyebrow, title, description, compact = false }: { eyebrow: string; title: string; description: string; compact?: boolean }) {
  return <div className={cn("report-section-title border-b border-slate-200", compact ? "pb-3" : "pb-4")}><p className="text-[9px] font-black uppercase tracking-[0.16em] text-blue-700">{eyebrow}</p><h2 className={cn("mt-1 font-black text-slate-950", compact ? "text-xl" : "text-2xl")}>{title}</h2><p className="mt-1 text-[10px] leading-5 text-slate-500">{description}</p></div>;
}

function EmptyState({ children }: { children: ReactNode }) {
  return <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-xs text-slate-400">{children}</div>;
}

function buildRiskPoints(stock: StockQuote, reports: BrokerReport[], signal?: TechnicalSignal, target?: number | null) {
  const points: string[] = [];
  signal?.factors.filter((factor) => factor.tone === "caution").slice(0, 2).forEach((factor) => points.push(`${factor.label} · ${factor.detail}`));
  const reportRisk = reports.flatMap((report) => getReportSummaryPoints(report, 4)).find((point) => /부담|우려|부진|하락|둔화|적자|리스크|변동성|제약|하향|과잉/iu.test(point));
  if (reportRisk) points.push(`리포트 전제 · ${reportRisk}`);
  if (target && stock.price > 0 && target <= stock.price) points.push("현재가가 평균 목표가 이상입니다. 기대가 선반영됐는지와 컨센서스 하향 가능성을 함께 확인해 주세요.");
  if (signal?.support && Math.abs(signal.support.distanceRate) <= 5) points.push(`주요 지지선 ${formatPrice(signal.support.price)}원과 가깝습니다. ${signal.support.basis} 이탈 시 하방 변동성이 커지는지 확인해 주세요.`);
  if (signal?.resistance && Math.abs(signal.resistance.distanceRate) <= 5) points.push(`주요 저항선 ${formatPrice(signal.resistance.price)}원과 가깝습니다. 거래량을 동반해 ${signal.resistance.basis}을 돌파하는지 확인해 주세요.`);
  if (!points.length) points.push("명시적인 경고 신호는 제한적입니다. 다음 실적에서 리포트의 매출·이익 가정이 유지되는지 확인해 주세요.");
  if (points.length < 2) points.push("가격이 상승하더라도 거래량과 실적 추정치가 동행하지 않으면 추세의 신뢰도가 낮아질 수 있습니다.");
  return [...new Set(points)].slice(0, 4);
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

function toDateString(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function uniqueBy<T>(values: T[], key: (value: T) => string) {
  return [...new Map(values.map((value) => [key(value), value])).values()];
}
