"use client";

import { useQueries, useQuery } from "@tanstack/react-query";
import { Check, Plus, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeading } from "@/components/page-heading";
import { useLiveQuotes } from "@/hooks/use-live-quotes";
import { getConsensus, getStocks, searchStocks } from "@/lib/api/market";
import { changeClass, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Consensus, StockQuote } from "@/types/market";

const MAX_COMPARE_STOCKS = 3;
const DEFAULT_COMPARE_STOCKS: StockQuote[] = [
  { symbol: "005930", name: "삼성전자", market: "KOSPI", price: 0, change: 0, changeRate: 0, volume: 0, marketCap: "-", sparkline: [] },
  { symbol: "000660", name: "SK하이닉스", market: "KOSPI", price: 0, change: 0, changeRate: 0, volume: 0, marketCap: "-", sparkline: [] },
];

export function CompareView() {
  const [selectedStocks, setSelectedStocks] = useState<StockQuote[]>(DEFAULT_COMPARE_STOCKS);
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<StockQuote[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const selected = useMemo(() => selectedStocks.map((stock) => stock.symbol), [selectedStocks]);
  const stocksQuery = useQuery({
    queryKey: ["compare-stocks", selected],
    queryFn: () => getStocks(selected),
    enabled: selected.length > 0,
  });
  const live = useLiveQuotes(selected);
  const consensusQueries = useQueries({
    queries: selected.map((symbol) => ({
      queryKey: ["compare-consensus", symbol],
      queryFn: () => getConsensus(symbol),
    })),
  });

  useEffect(() => {
    const query = keyword.trim();
    if (!query) return;
    const timer = window.setTimeout(() => {
      searchStocks(query)
        .then((stocks) => {
          setResults(stocks.slice(0, 8));
          setSearchFailed(false);
        })
        .catch(() => {
          setResults([]);
          setSearchFailed(true);
        })
        .finally(() => setSearching(false));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  const quoteBySymbol = new Map((stocksQuery.data ?? []).map((stock) => [stock.symbol, stock]));
  const liveBySymbol = new Map(live.quotes.map((quote) => [quote.symbol, quote]));
  const stocks = selected.map((symbol) => ({
    ...(quoteBySymbol.get(symbol) ?? selectedStocks.find((stock) => stock.symbol === symbol)!),
    ...liveBySymbol.get(symbol),
  }));
  const stockBySymbol = new Map(stocks.map((stock) => [stock.symbol, stock]));
  const consensusBySymbol = new Map<string, Consensus>();
  selected.forEach((symbol, index) => {
    const value = consensusQueries[index]?.data;
    if (value) consensusBySymbol.set(symbol, value);
  });

  const addStock = (stock: StockQuote) => {
    if (selected.length >= MAX_COMPARE_STOCKS || selected.includes(stock.symbol)) return;
    setSelectedStocks((current) => [...current, stock]);
    setKeyword("");
    setResults([]);
  };

  const removeStock = (symbol: string) => {
    setSelectedStocks((current) => current.filter((stock) => stock.symbol !== symbol));
  };

  const updateKeyword = (value: string) => {
    setKeyword(value);
    setSearching(Boolean(value.trim()));
    setSearchFailed(false);
    if (!value.trim()) setResults([]);
  };

  const rows = [
    ["현재가", (symbol: string) => { const stock = stockBySymbol.get(symbol); return stock?.price ? formatPrice(stock.price) + "원" : "-"; }],
    ["당일 수익률", (symbol: string) => { const stock = stockBySymbol.get(symbol); return stock ? (stock.changeRate > 0 ? "+" : "") + stock.changeRate.toFixed(2) + "%" : "-"; }],
    ["시가총액", (symbol: string) => stockBySymbol.get(symbol)?.marketCap ?? "-"],
    ["평균 목표가", (symbol: string) => { const value = consensusBySymbol.get(symbol)?.targetPriceMean; return value ? formatPrice(value) + "원" : "미제공"; }],
    ["목표가 대비", (symbol: string) => { const stock = stockBySymbol.get(symbol); const target = consensusBySymbol.get(symbol)?.targetPriceMean; return stock?.price && target ? ((target - stock.price) / stock.price * 100).toFixed(1) + "%" : "-"; }],
    ["추천 평균", (symbol: string) => { const value = consensusBySymbol.get(symbol)?.recommendationMean; return value != null ? value.toFixed(2) + " / 5" : "미제공"; }],
    ["컨센서스 기준일", (symbol: string) => consensusBySymbol.get(symbol)?.asOf ?? "미제공"],
  ] as const;

  return (
    <>
      <PageHeading title="종목 비교" description="최대 3개 종목의 실제 현재가와 네이버 컨센서스를 같은 기준으로 비교하세요." />
      <section className="mb-5 rounded-md border border-zinc-200 bg-white p-4">
        <div className="flex items-center justify-between gap-4">
          <p className="text-xs font-bold text-zinc-700">비교 기업 {selected.length}/{MAX_COMPARE_STOCKS}</p>
          <p className="text-[11px] text-zinc-400">기업명 또는 6자리 종목코드로 검색할 수 있습니다.</p>
        </div>
        <div className="mt-3 flex min-h-9 flex-wrap gap-2">
          {selectedStocks.map((stock) => (
            <span key={stock.symbol} className="interactive-surface inline-flex h-9 items-center gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-800">
              {stock.name}<span className="text-[10px] font-normal text-blue-600">{stock.symbol}</span>
              <button type="button" onClick={() => removeStock(stock.symbol)} aria-label={stock.name + " 비교에서 제거"} className="rounded-full p-0.5 hover:bg-blue-100"><X className="size-3.5" /></button>
            </span>
          ))}
          {!selected.length && <span className="self-center text-xs text-zinc-400">비교할 기업을 검색해 추가해 주세요.</span>}
        </div>
        <div className="relative mt-3 max-w-xl">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
          <Input
            value={keyword}
            onChange={(event) => updateKeyword(event.target.value)}
            disabled={selected.length >= MAX_COMPARE_STOCKS}
            placeholder={selected.length >= MAX_COMPARE_STOCKS ? "최대 3개 기업을 선택했습니다." : "기업명 또는 종목코드 검색"}
            className="pl-9"
          />
          {keyword && (
            <div className="absolute left-0 right-0 top-11 z-20 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-xl">
              {searching ? <p className="p-4 text-center text-xs text-zinc-500">기업을 검색하는 중입니다.</p>
                : searchFailed ? <p className="p-4 text-center text-xs text-rose-600">검색 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.</p>
                  : results.length ? results.map((stock) => {
                    const active = selected.includes(stock.symbol);
                    return (
                      <button key={stock.symbol} type="button" onClick={() => addStock(stock)} disabled={active} className={cn("interactive-surface flex w-full items-center justify-between border-b border-zinc-100 px-4 py-3 text-left last:border-b-0", active && "bg-blue-50")}>
                        <span><strong className="text-sm">{stock.name}</strong><span className="ml-2 text-xs text-zinc-400">{stock.symbol} · {stock.market}</span></span>
                        {active ? <span className="flex items-center gap-1 text-xs font-semibold text-blue-700"><Check className="size-4" />선택됨</span> : <Plus className="size-4 text-zinc-400" />}
                      </button>
                    );
                  }) : <p className="p-4 text-center text-xs text-zinc-500">검색 결과가 없습니다. 기업명 전체 또는 6자리 종목코드로 검색해 주세요.</p>}
            </div>
          )}
        </div>
      </section>

      {selected.length ? (
        <section className="overflow-x-auto rounded-md border border-zinc-200 bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50">
                <th className="w-44 px-4 py-4 text-left text-xs font-medium text-zinc-500">비교 항목</th>
                {stocks.map((stock) => (
                  <th key={stock.symbol} className="min-w-48 px-4 py-4 text-left">
                    <div className="flex items-center justify-between">
                      <div><strong>{stock.name}</strong><p className="mt-0.5 text-xs font-normal text-zinc-400">{stock.symbol} · {stock.market}</p></div>
                      <Button variant="ghost" size="icon-sm" onClick={() => removeStock(stock.symbol)} aria-label={stock.name + " 비교에서 제거"}><X className="size-4" /></Button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, getValue]) => (
                <tr key={label} className="border-b border-zinc-100 last:border-0">
                  <th className="bg-zinc-50/70 px-4 py-4 text-left text-xs font-medium text-zinc-500">{label}</th>
                  {stocks.map((stock) => <td key={stock.symbol} className={cn("px-4 py-4 font-semibold tabular-nums", label === "당일 수익률" && changeClass(stock.changeRate), label === "목표가 대비" && "text-emerald-600")}>{getValue(stock.symbol)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : <section className="rounded-md border border-dashed border-zinc-300 bg-white p-12 text-center text-sm text-zinc-500">비교할 기업을 한 곳 이상 선택해 주세요.</section>}
      <p className="mt-3 text-xs text-zinc-500">추천 평균은 원천 API가 제공하는 5점 척도 값입니다. 제공되지 않는 매수 비율·커버리지 수치는 표시하지 않습니다.</p>
    </>
  );
}
