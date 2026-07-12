"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Ban,
  Check,
  CircleDollarSign,
  Clock3,
  Info,
  Loader2,
  RotateCcw,
  Search,
  Target,
  WalletCards,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AllocationChart } from "@/features/paper-trading/allocation-chart";
import {
  calculateAccountValuation,
  getAvailableCash,
  getReservedCash,
  getReservedSellQuantity,
  INITIAL_CAPITAL,
  type PendingPaperOrder,
  type PaperTrade,
  type PaperOrderSide,
  type PositionValuation,
} from "@/features/paper-trading/paper-account";
import { PAPER_EXECUTION_EVENT, usePaperAccount } from "@/features/paper-trading/use-paper-account";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLiveQuotes } from "@/hooks/use-live-quotes";
import { getStocks, searchStocks } from "@/lib/api/market";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LiveStockQuote, StockQuote } from "@/types/market";

const DEFAULT_STOCK: StockQuote = {
  symbol: "005930",
  name: "삼성전자",
  market: "KOSPI",
  price: 0,
  change: 0,
  changeRate: 0,
  volume: 0,
  marketCap: "-",
  sparkline: [],
};

interface ResolvedQuote {
  price: number;
  change: number;
  changeRate: number;
  source: string;
  updatedAt?: string;
  session?: string;
  marketStatus?: string;
}

export function PaperTradingView() {
  const { account, ready, placeOrder, reserveLimitOrder, cancelPendingOrder, executeTriggeredOrders, resetAccount } = usePaperAccount();
  const [selectedStock, setSelectedStock] = useState<StockQuote>(DEFAULT_STOCK);
  const [side, setSide] = useState<PaperOrderSide>("BUY");
  const [orderType, setOrderType] = useState<"MARKET" | "LIMIT">("MARKET");
  const [quantity, setQuantity] = useState("");
  const [limitPrice, setLimitPrice] = useState("");
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<StockQuote[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string }>();
  const [resetArmed, setResetArmed] = useState(false);
  const symbols = useMemo(() => [...new Set([
    selectedStock.symbol,
    ...account.positions.map((position) => position.symbol),
    ...account.pendingOrders.map((order) => order.symbol),
  ])], [account.pendingOrders, account.positions, selectedStock.symbol]);
  const live = useLiveQuotes(symbols);
  const stocksQuery = useQuery({
    queryKey: ["paper-trading-stocks", symbols],
    queryFn: () => getStocks(symbols),
    enabled: symbols.length > 0,
    refetchInterval: 5_000,
    staleTime: 2_000,
  });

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
  }, [keyword]);

  const catalogBySymbol = useMemo(() => new Map((stocksQuery.data ?? []).map((stock) => [stock.symbol, stock])), [stocksQuery.data]);
  const liveBySymbol = useMemo(() => new Map(live.quotes.map((quote) => [quote.symbol, quote])), [live.quotes]);
  const quoteBySymbol = useMemo(() => new Map(symbols.map((symbol) => [symbol, resolveQuote(catalogBySymbol.get(symbol), liveBySymbol.get(symbol))])), [catalogBySymbol, liveBySymbol, symbols]);
  const selectedCatalog = catalogBySymbol.get(selectedStock.symbol) ?? selectedStock;
  const selectedQuote = quoteBySymbol.get(selectedStock.symbol) ?? resolveQuote(selectedStock);
  const priceBySymbol = new Map(account.positions.map((position) => [position.symbol, quoteBySymbol.get(position.symbol)?.price || position.lastTradePrice]));
  const valuation = calculateAccountValuation(account, priceBySymbol);
  const selectedPosition = valuation.positions.find((position) => position.symbol === selectedStock.symbol);
  const availableCash = getAvailableCash(account);
  const reservedCash = getReservedCash(account);
  const availableSellQuantity = Math.max(0, (selectedPosition?.quantity ?? 0) - getReservedSellQuantity(account, selectedStock.symbol));
  const parsedLimitPrice = Math.max(0, Math.round(Number(limitPrice) || 0));
  const orderPrice = orderType === "MARKET" ? selectedQuote.price : parsedLimitPrice;
  const orderQuantity = Math.max(0, Math.floor(Number(quantity) || 0));
  const maxQuantity = side === "BUY"
    ? orderPrice > 0 ? Math.floor(availableCash / orderPrice) : 0
    : availableSellQuantity;
  const estimatedAmount = orderQuantity * orderPrice;
  const canOrder = ready && orderPrice > 0 && orderQuantity > 0 && orderQuantity <= maxQuantity;

  useEffect(() => {
    if (!ready || !account.pendingOrders.length) return;
    const quotes = new Map(account.pendingOrders.flatMap((order) => {
      const quote = quoteBySymbol.get(order.symbol);
      return quote?.price ? [[order.symbol, { price: quote.price, source: quote.source, session: quote.session }] as const] : [];
    }));
    executeTriggeredOrders(quotes);
  }, [account.pendingOrders, executeTriggeredOrders, quoteBySymbol, ready]);

  useEffect(() => {
    const handleExecution = (event: Event) => {
      const trades = (event as CustomEvent<PaperTrade[]>).detail;
      const names = [...new Set(trades.map((trade) => trade.name))].join("·");
      setFeedback({ tone: "success", message: `${names} 지정가 주문 ${trades.length}건이 현재가 조건에 도달해 체결됐습니다.` });
    };
    window.addEventListener(PAPER_EXECUTION_EVENT, handleExecution);
    return () => window.removeEventListener(PAPER_EXECUTION_EVENT, handleExecution);
  }, []);

  const chooseStock = (stock: StockQuote, nextSide: PaperOrderSide = "BUY") => {
    setSelectedStock(stock);
    setSide(nextSide);
    setOrderType("MARKET");
    setQuantity("");
    setLimitPrice("");
    setKeyword("");
    setResults([]);
    setFeedback(undefined);
  };

  const updateKeyword = (value: string) => {
    setKeyword(value);
    setSearching(Boolean(value.trim()));
    setSearchFailed(false);
    if (!value.trim()) setResults([]);
  };

  const setFraction = (fraction: number) => {
    const next = Math.floor(maxQuantity * fraction);
    setQuantity(next > 0 ? String(next) : "");
  };

  const submitOrder = () => {
    try {
      if (orderType === "LIMIT") {
        const order = reserveLimitOrder({
          side,
          symbol: selectedCatalog.symbol,
          name: selectedCatalog.name,
          market: selectedCatalog.market,
          quantity: orderQuantity,
          limitPrice: parsedLimitPrice,
        });
        setFeedback({ tone: "success", message: `${order.name} ${order.quantity.toLocaleString("ko-KR")}주 ${side === "BUY" ? "매수" : "매도"} 예약을 ${formatPrice(order.limitPrice)}원에 등록했습니다.` });
      } else {
        const trade = placeOrder({
          side,
          symbol: selectedCatalog.symbol,
          name: selectedCatalog.name,
          market: selectedCatalog.market,
          quantity: orderQuantity,
          price: selectedQuote.price,
          quoteSource: selectedQuote.source,
          session: selectedQuote.session,
        });
        const realized = trade.realizedPnl ? ` · 실현손익 ${formatSignedWon(trade.realizedPnl)}` : "";
        setFeedback({ tone: "success", message: `${trade.name} ${trade.quantity.toLocaleString("ko-KR")}주 ${side === "BUY" ? "매수" : "매도"}가 체결됐습니다.${realized}` });
      }
      setQuantity("");
    } catch (error) {
      setFeedback({ tone: "error", message: error instanceof Error ? error.message : "주문을 처리하지 못했습니다." });
    }
  };

  const reset = () => {
    if (!resetArmed) {
      setResetArmed(true);
      setFeedback({ tone: "error", message: "계좌 초기화를 한 번 더 누르면 보유종목, 예약 주문, 거래내역이 모두 삭제됩니다." });
      return;
    }
    resetAccount();
    setResetArmed(false);
    setSide("BUY");
    setOrderType("MARKET");
    setFeedback({ tone: "success", message: "모의투자 계좌를 초기화했습니다." });
    setQuantity("");
    setLimitPrice("");
  };

  if (!ready) return <section className="grid min-h-96 place-items-center rounded-xl border border-blue-100 bg-white"><div className="text-center"><Loader2 className="mx-auto size-6 animate-spin text-blue-600" /><p className="mt-3 text-sm text-slate-500">모의투자 계좌를 불러오는 중입니다.</p></div></section>;

  return (
    <>
      <PageHeading
        title="모의투자"
        description="네이버 KRX·NXT 현재가로 즉시 체결하며 초기자금 5,000만원으로 투자 전략을 연습합니다."
        action={<Button variant={resetArmed ? "destructive" : "outline"} onClick={reset} className="gap-2"><RotateCcw className="size-4" />{resetArmed ? "정말 초기화" : "계좌 초기화"}</Button>}
      />

      <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard icon={WalletCards} label="총 자산" value={`${formatPrice(valuation.totalEquity)}원`} caption={`초기자금 ${formatPrice(INITIAL_CAPITAL)}원`} />
        <SummaryCard icon={CircleDollarSign} label="주문 가능 금액" value={`${formatPrice(availableCash)}원`} caption={reservedCash > 0 ? `지정가 매수 예약 ${formatPrice(reservedCash)}원` : `현금 비중 ${valuation.totalEquity > 0 ? ((account.cash / valuation.totalEquity) * 100).toFixed(1) : "0.0"}%`} />
        <SummaryCard icon={ArrowDownToLine} label="보유 평가금" value={`${formatPrice(valuation.marketValue)}원`} caption={`${valuation.positions.length}개 종목 보유`} />
        <SummaryCard icon={valuation.totalPnl >= 0 ? ArrowUpFromLine : ArrowDownToLine} label="총 손익" value={formatSignedWon(valuation.totalPnl)} caption={`${valuation.totalReturnRate >= 0 ? "+" : ""}${valuation.totalReturnRate.toFixed(2)}% · 실현 ${formatSignedWon(valuation.realizedPnl)}`} tone={valuation.totalPnl} />
      </section>

      <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-[11px] text-slate-600">
        <Info className="size-4 shrink-0 text-blue-700" />
        <strong className="text-blue-800">시장가 즉시 체결</strong>
        <span>호가 잔량·슬리피지·수수료·세금은 반영하지 않습니다.</span>
        <span className="ml-auto text-slate-400">계좌 데이터는 이 브라우저에만 저장됩니다.</span>
      </div>

      <div className="grid gap-5 xl:grid-cols-[410px_minmax(0,1fr)]">
        <OrderPanel
          selectedStock={selectedCatalog}
          selectedQuote={selectedQuote}
          keyword={keyword}
          results={results}
          searching={searching}
          searchFailed={searchFailed}
          side={side}
          orderType={orderType}
          quantity={quantity}
          limitPrice={limitPrice}
          maxQuantity={maxQuantity}
          estimatedAmount={estimatedAmount}
          accountCash={account.cash}
          availableCash={availableCash}
          selectedPosition={selectedPosition}
          feedback={feedback}
          connected={live.isConnected}
          onKeywordChange={updateKeyword}
          onChooseStock={chooseStock}
          onSideChange={(value) => { setSide(value); setQuantity(""); setFeedback(undefined); }}
          onOrderTypeChange={(value) => { setOrderType(value); setQuantity(""); setLimitPrice(value === "LIMIT" && selectedQuote.price > 0 ? String(selectedQuote.price) : ""); setFeedback(undefined); }}
          onQuantityChange={setQuantity}
          onLimitPriceChange={setLimitPrice}
          onLimitPreset={(rate) => setLimitPrice(selectedQuote.price > 0 ? String(Math.max(1, Math.round(selectedQuote.price * (1 + rate)))) : "")}
          onFraction={setFraction}
          onSubmit={submitOrder}
          canOrder={canOrder}
        />

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_300px]">
          <PositionsTable positions={valuation.positions} onTrade={(position) => chooseStock(positionToStock(position), "SELL")} />
          <AllocationChart cash={account.cash} positions={valuation.positions} totalEquity={valuation.totalEquity} />
        </div>
      </div>

      <PendingOrders
        orders={account.pendingOrders}
        quoteBySymbol={quoteBySymbol}
        onCancel={(order) => {
          cancelPendingOrder(order.id);
          setFeedback({ tone: "success", message: `${order.name} ${order.side === "BUY" ? "매수" : "매도"} 예약을 취소했습니다.` });
        }}
      />

      <TradeHistory trades={account.trades} />
    </>
  );
}

function OrderPanel({
  selectedStock,
  selectedQuote,
  keyword,
  results,
  searching,
  searchFailed,
  side,
  orderType,
  quantity,
  limitPrice,
  maxQuantity,
  estimatedAmount,
  accountCash,
  availableCash,
  selectedPosition,
  feedback,
  connected,
  onKeywordChange,
  onChooseStock,
  onSideChange,
  onOrderTypeChange,
  onQuantityChange,
  onLimitPriceChange,
  onLimitPreset,
  onFraction,
  onSubmit,
  canOrder,
}: {
  selectedStock: StockQuote;
  selectedQuote: ResolvedQuote;
  keyword: string;
  results: StockQuote[];
  searching: boolean;
  searchFailed: boolean;
  side: PaperOrderSide;
  orderType: "MARKET" | "LIMIT";
  quantity: string;
  limitPrice: string;
  maxQuantity: number;
  estimatedAmount: number;
  accountCash: number;
  availableCash: number;
  selectedPosition?: PositionValuation;
  feedback?: { tone: "success" | "error"; message: string };
  connected: boolean;
  onKeywordChange: (value: string) => void;
  onChooseStock: (stock: StockQuote) => void;
  onSideChange: (side: PaperOrderSide) => void;
  onOrderTypeChange: (orderType: "MARKET" | "LIMIT") => void;
  onQuantityChange: (value: string) => void;
  onLimitPriceChange: (value: string) => void;
  onLimitPreset: (rate: number) => void;
  onFraction: (fraction: number) => void;
  onSubmit: () => void;
  canOrder: boolean;
}) {
  return (
    <section className="rounded-xl border border-blue-100 bg-white shadow-sm xl:row-span-2">
      <div className="border-b border-slate-100 px-5 py-4"><div className="flex items-center justify-between"><h2 className="text-base font-black text-slate-900">주문</h2><Badge variant="outline" className={cn("gap-1 border-emerald-200 bg-emerald-50 text-emerald-700", !connected && "border-amber-200 bg-amber-50 text-amber-700")}><span className={cn("size-1.5 rounded-full bg-emerald-500", !connected && "bg-amber-500")} />{connected ? "현재가 연결" : "재연결 중"}</Badge></div></div>
      <div className="p-5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input value={keyword} onChange={(event) => onKeywordChange(event.target.value)} placeholder="기업명 또는 종목코드 검색" className="h-11 pl-9" />
          {keyword ? <button type="button" onClick={() => onKeywordChange("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100"><X className="size-3.5" /></button> : null}
          {keyword ? <div className="absolute left-0 right-0 top-12 z-20 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">{searching ? <p className="p-4 text-center text-xs text-slate-500">검색 중입니다.</p> : searchFailed ? <p className="p-4 text-center text-xs text-rose-600">검색 서버에 연결하지 못했습니다.</p> : results.length ? results.map((stock) => <button key={stock.symbol} type="button" onClick={() => onChooseStock(stock)} className="interactive-surface flex w-full items-center justify-between border-b border-slate-100 px-4 py-3 text-left last:border-0"><span><strong className="text-sm text-slate-900">{stock.name}</strong><span className="ml-2 text-xs text-slate-400">{stock.symbol} · {stock.market}</span></span>{stock.symbol === selectedStock.symbol ? <Check className="size-4 text-blue-600" /> : null}</button>) : <p className="p-4 text-center text-xs text-slate-500">검색 결과가 없습니다.</p>}</div> : null}
        </div>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-start justify-between gap-3"><div><strong className="text-lg text-slate-950">{selectedStock.name}</strong><p className="mt-1 text-[11px] text-slate-500">{selectedStock.symbol} · {selectedStock.market}</p></div><div className="text-right"><strong className="text-xl font-black tabular-nums text-slate-950">{selectedQuote.price > 0 ? `${formatPrice(selectedQuote.price)}원` : "조회 중"}</strong><p className={cn("mt-1 text-xs font-bold", selectedQuote.changeRate >= 0 ? "text-emerald-600" : "text-rose-600")}>{selectedQuote.price > 0 ? `${selectedQuote.changeRate > 0 ? "+" : ""}${selectedQuote.changeRate.toFixed(2)}%` : "-"}</p></div></div>
          <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-[10px] text-slate-500"><span>{quoteSourceLabel(selectedQuote.source, selectedQuote.session)}</span><span>{formatQuoteTime(selectedQuote.updatedAt)}</span></div>
        </div>

        <div className="mt-4 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
          <button type="button" onClick={() => onOrderTypeChange("MARKET")} className={cn("h-9 rounded-md text-xs font-black transition", orderType === "MARKET" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:bg-white/70")}>시장가</button>
          <button type="button" onClick={() => onOrderTypeChange("LIMIT")} className={cn("h-9 rounded-md text-xs font-black transition", orderType === "LIMIT" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:bg-white/70")}>지정가</button>
        </div>

        <div className="mt-3 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
          <button type="button" onClick={() => onSideChange("BUY")} className={cn("h-10 rounded-md text-sm font-black transition", side === "BUY" ? "bg-rose-500 text-white shadow-sm" : "text-slate-500 hover:bg-white")}>매수</button>
          <button type="button" onClick={() => onSideChange("SELL")} className={cn("h-10 rounded-md text-sm font-black transition", side === "SELL" ? "bg-blue-600 text-white shadow-sm" : "text-slate-500 hover:bg-white")}>매도</button>
        </div>

        {orderType === "LIMIT" ? <div className="mt-5"><div className="flex items-center justify-between"><label htmlFor="paper-limit-price" className="text-xs font-bold text-slate-700">지정가</label><span className="text-[10px] text-slate-500">현재가 {selectedQuote.price > 0 ? `${formatPrice(selectedQuote.price)}원` : "조회 중"}</span></div><div className="relative mt-2"><Input id="paper-limit-price" inputMode="numeric" value={limitPrice} onChange={(event) => onLimitPriceChange(event.target.value.replace(/[^0-9]/g, ""))} placeholder="희망 가격" className="h-12 pr-10 text-right text-lg font-black tabular-nums" /><span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-500">원</span></div><div className="mt-2 grid grid-cols-3 gap-2"><button type="button" onClick={() => onLimitPreset(0)} className="interactive-surface h-8 rounded-md border border-slate-200 bg-white text-[10px] font-bold text-slate-600">현재가</button>{side === "BUY" ? <><button type="button" onClick={() => onLimitPreset(-0.01)} className="interactive-surface h-8 rounded-md border border-slate-200 bg-white text-[10px] font-bold text-slate-600">현재가 -1%</button><button type="button" onClick={() => onLimitPreset(-0.03)} className="interactive-surface h-8 rounded-md border border-slate-200 bg-white text-[10px] font-bold text-slate-600">현재가 -3%</button></> : <><button type="button" onClick={() => onLimitPreset(0.01)} className="interactive-surface h-8 rounded-md border border-slate-200 bg-white text-[10px] font-bold text-slate-600">현재가 +1%</button><button type="button" onClick={() => onLimitPreset(0.03)} className="interactive-surface h-8 rounded-md border border-slate-200 bg-white text-[10px] font-bold text-slate-600">현재가 +3%</button></>}</div></div> : null}

        <div className="mt-5">
          <div className="flex items-center justify-between"><label htmlFor="paper-order-quantity" className="text-xs font-bold text-slate-700">주문 수량</label><span className="text-[10px] text-slate-500">가능 {maxQuantity.toLocaleString("ko-KR")}주</span></div>
          <div className="relative mt-2"><Input id="paper-order-quantity" inputMode="numeric" value={quantity} onChange={(event) => onQuantityChange(event.target.value.replace(/[^0-9]/g, ""))} placeholder="0" className="h-12 pr-10 text-right text-lg font-black tabular-nums" /><span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-slate-500">주</span></div>
          <div className="mt-2 grid grid-cols-4 gap-2">{[[0.1, "10%"], [0.25, "25%"], [0.5, "50%"], [1, "최대"]] .map(([fraction, label]) => <button key={String(label)} type="button" onClick={() => onFraction(Number(fraction))} className="interactive-surface h-8 rounded-md border border-slate-200 bg-white text-[10px] font-bold text-slate-600">{label}</button>)}</div>
        </div>

        <div className="mt-5 space-y-3 rounded-xl bg-slate-50 p-4 text-xs">
          <OrderLine label="예상 주문금액" value={`${formatPrice(estimatedAmount)}원`} strong />
          <OrderLine label={orderType === "LIMIT" ? "체결 조건" : "체결 가격"} value={orderType === "LIMIT" ? `현재가 ${side === "BUY" ? "≤" : "≥"} ${limitPrice ? `${formatPrice(Number(limitPrice))}원` : "-"}` : `${formatPrice(selectedQuote.price)}원`} />
          <OrderLine label={orderType === "LIMIT" ? (side === "BUY" ? "예약 후 주문 가능" : "예약 후 예수금") : (side === "BUY" ? "주문 후 예수금" : "매도 후 예상 예수금")} value={`${formatPrice(orderType === "LIMIT" ? (side === "BUY" ? Math.max(0, availableCash - estimatedAmount) : accountCash) : (side === "BUY" ? Math.max(0, accountCash - estimatedAmount) : accountCash + estimatedAmount))}원`} />
          <OrderLine label="현재 보유" value={selectedPosition ? `${selectedPosition.quantity.toLocaleString("ko-KR")}주 · 평균 ${formatPrice(selectedPosition.averagePrice)}원` : "없음"} />
        </div>

        {feedback ? <div className={cn("mt-4 rounded-lg border px-3 py-3 text-[11px] leading-5", feedback.tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800")}>{feedback.message}</div> : null}

        <Button type="button" onClick={onSubmit} disabled={!canOrder} className={cn("mt-4 h-12 w-full text-sm font-black", side === "BUY" ? "bg-rose-500 hover:bg-rose-600" : "bg-blue-600 hover:bg-blue-700")}>{orderType === "LIMIT" ? `지정가 ${side === "BUY" ? "매수" : "매도"} 예약` : `현재가로 ${side === "BUY" ? "매수" : "매도"}`}</Button>
      </div>
    </section>
  );
}

function PositionsTable({ positions, onTrade }: { positions: PositionValuation[]; onTrade: (position: PositionValuation) => void }) {
  return (
    <section className="overflow-hidden rounded-xl border border-blue-100 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-black text-slate-900">보유 종목</h2><p className="mt-1 text-[11px] text-slate-500">현재가 기준 평가손익입니다.</p></div><span className="text-xs font-bold text-blue-700">{positions.length}종목</span></div>
      {positions.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-xs"><thead className="bg-slate-50 text-[10px] text-slate-500"><tr><th className="px-4 py-3 text-left font-medium">종목</th><th className="px-4 py-3 text-right font-medium">보유/평균</th><th className="px-4 py-3 text-right font-medium">현재가</th><th className="px-4 py-3 text-right font-medium">평가금</th><th className="px-4 py-3 text-right font-medium">평가손익</th><th className="w-20 px-4 py-3" /></tr></thead><tbody>{positions.map((position) => <tr key={position.symbol} className="interactive-surface border-t border-slate-100"><td className="px-4 py-4"><strong className="text-sm text-slate-900">{position.name}</strong><p className="mt-1 text-[10px] text-slate-400">{position.symbol} · {position.market}</p></td><td className="px-4 py-4 text-right tabular-nums"><strong>{position.quantity.toLocaleString("ko-KR")}주</strong><p className="mt-1 text-[10px] text-slate-400">{formatPrice(position.averagePrice)}원</p></td><td className="px-4 py-4 text-right font-bold tabular-nums">{formatPrice(position.currentPrice)}원</td><td className="px-4 py-4 text-right font-bold tabular-nums">{formatPrice(position.marketValue)}원</td><td className={cn("px-4 py-4 text-right font-black tabular-nums", position.unrealizedPnl >= 0 ? "text-emerald-600" : "text-rose-600")}>{formatSignedWon(position.unrealizedPnl)}<p className="mt-1 text-[10px]">{position.returnRate >= 0 ? "+" : ""}{position.returnRate.toFixed(2)}%</p></td><td className="px-4 py-4 text-right"><Button type="button" size="sm" variant="outline" onClick={() => onTrade(position)}>매도</Button></td></tr>)}</tbody></table></div> : <div className="grid min-h-64 place-items-center p-8 text-center"><div><WalletCards className="mx-auto size-8 text-slate-300" /><p className="mt-3 text-sm font-bold text-slate-600">아직 보유한 종목이 없습니다.</p><p className="mt-1 text-xs text-slate-400">왼쪽 주문창에서 종목을 검색해 첫 매수를 진행해 보세요.</p></div></div>}
    </section>
  );
}

function PendingOrders({ orders, quoteBySymbol, onCancel }: { orders: PendingPaperOrder[]; quoteBySymbol: Map<string, ResolvedQuote>; onCancel: (order: PendingPaperOrder) => void }) {
  return (
    <section className="mt-5 overflow-hidden rounded-xl border border-amber-200 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-amber-100 px-5 py-4"><div><h2 className="text-sm font-black text-slate-900">예약 주문</h2><p className="mt-1 text-[11px] text-slate-500">모의투자 화면이 열려 있을 때 현재가를 2초마다 확인해 자동 체결합니다.</p></div><span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black text-amber-700"><Target className="size-3" />{orders.length}건 대기</span></div>
      {orders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-xs"><thead className="bg-amber-50/60 text-[10px] text-slate-500"><tr><th className="px-4 py-3 text-left font-medium">등록 시각</th><th className="px-4 py-3 text-left font-medium">구분</th><th className="px-4 py-3 text-left font-medium">종목</th><th className="px-4 py-3 text-right font-medium">예약 수량</th><th className="px-4 py-3 text-right font-medium">지정가</th><th className="px-4 py-3 text-right font-medium">예약 금액</th><th className="px-4 py-3 text-right font-medium">현재가/조건</th><th className="w-24 px-4 py-3" /></tr></thead><tbody>{orders.map((order) => {
        const quote = quoteBySymbol.get(order.symbol);
        const reached = Boolean(quote?.price && (order.side === "BUY" ? quote.price <= order.limitPrice : quote.price >= order.limitPrice));
        return <tr key={order.id} className="border-t border-slate-100"><td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatKoreanDateTime(order.createdAt)}</td><td className="px-4 py-3"><span className={cn("rounded-full px-2 py-1 text-[10px] font-black", order.side === "BUY" ? "bg-rose-50 text-rose-600" : "bg-blue-50 text-blue-700")}>{order.side === "BUY" ? "매수 예약" : "매도 예약"}</span></td><td className="px-4 py-3"><strong>{order.name}</strong><span className="ml-2 text-[10px] text-slate-400">{order.symbol}</span></td><td className="px-4 py-3 text-right font-bold tabular-nums">{order.quantity.toLocaleString("ko-KR")}주</td><td className="px-4 py-3 text-right font-black tabular-nums">{formatPrice(order.limitPrice)}원</td><td className="px-4 py-3 text-right tabular-nums">{formatPrice(order.limitPrice * order.quantity)}원</td><td className="px-4 py-3 text-right"><strong className="tabular-nums">{quote?.price ? `${formatPrice(quote.price)}원` : "조회 중"}</strong><p className={cn("mt-1 text-[9px]", reached ? "text-emerald-600" : "text-slate-400")}>{reached ? "체결 조건 확인 중" : `현재가 ${order.side === "BUY" ? "하락" : "상승"} 대기`}</p></td><td className="px-4 py-3 text-right"><Button type="button" size="sm" variant="outline" onClick={() => onCancel(order)} className="gap-1 border-slate-200"><Ban className="size-3" />취소</Button></td></tr>;
      })}</tbody></table></div> : <div className="p-8 text-center text-sm text-slate-400">대기 중인 지정가 주문이 없습니다.</div>}
    </section>
  );
}

function TradeHistory({ trades }: { trades: ReturnType<typeof usePaperAccount>["account"]["trades"] }) {
  return (
    <section className="mt-5 overflow-hidden rounded-xl border border-blue-100 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-black text-slate-900">거래 내역</h2><p className="mt-1 text-[11px] text-slate-500">최대 500건까지 브라우저에 보관합니다.</p></div><Clock3 className="size-4 text-blue-600" /></div>
      {trades.length ? <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-xs"><thead className="bg-slate-50 text-[10px] text-slate-500"><tr><th className="px-4 py-3 text-left font-medium">체결 시각</th><th className="px-4 py-3 text-left font-medium">구분</th><th className="px-4 py-3 text-left font-medium">종목</th><th className="px-4 py-3 text-right font-medium">수량</th><th className="px-4 py-3 text-right font-medium">체결가</th><th className="px-4 py-3 text-right font-medium">체결금액</th><th className="px-4 py-3 text-right font-medium">실현손익</th><th className="px-4 py-3 text-right font-medium">가격원천</th></tr></thead><tbody>{trades.map((trade) => <tr key={trade.id} className="border-t border-slate-100"><td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatKoreanDateTime(trade.executedAt)}</td><td className="px-4 py-3"><span className={cn("rounded-full px-2 py-1 text-[10px] font-black", trade.side === "BUY" ? "bg-rose-50 text-rose-600" : "bg-blue-50 text-blue-700")}>{trade.side === "BUY" ? "매수" : "매도"}</span></td><td className="px-4 py-3"><strong>{trade.name}</strong><span className="ml-2 text-[10px] text-slate-400">{trade.symbol}</span></td><td className="px-4 py-3 text-right tabular-nums">{trade.quantity.toLocaleString("ko-KR")}주</td><td className="px-4 py-3 text-right font-bold tabular-nums">{formatPrice(trade.price)}원</td><td className="px-4 py-3 text-right tabular-nums">{formatPrice(trade.amount)}원</td><td className={cn("px-4 py-3 text-right font-bold tabular-nums", trade.realizedPnl > 0 && "text-emerald-600", trade.realizedPnl < 0 && "text-rose-600")}>{trade.side === "SELL" ? formatSignedWon(trade.realizedPnl) : "-"}</td><td className="px-4 py-3 text-right text-[10px] text-slate-500">{quoteSourceLabel(trade.quoteSource, trade.session)}</td></tr>)}</tbody></table></div> : <div className="p-10 text-center text-sm text-slate-400">체결된 거래가 없습니다.</div>}
    </section>
  );
}

function SummaryCard({ icon: Icon, label, value, caption, tone }: { icon: typeof WalletCards; label: string; value: string; caption: string; tone?: number }) {
  return <section className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-slate-500">{label}</p><strong className={cn("mt-2 block text-xl font-black tabular-nums text-slate-950", tone !== undefined && tone > 0 && "text-emerald-600", tone !== undefined && tone < 0 && "text-rose-600")}>{value}</strong><p className="mt-1 text-[10px] text-slate-400">{caption}</p></div><span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-600"><Icon className="size-5" /></span></div></section>;
}

function OrderLine({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <div className="flex items-center justify-between gap-3"><span className="text-slate-500">{label}</span><span className={cn("text-right tabular-nums text-slate-800", strong && "text-sm font-black")}>{value}</span></div>;
}

function resolveQuote(catalog?: StockQuote, live?: LiveStockQuote): ResolvedQuote {
  const useLive = Boolean(live?.price && live.price > 0 && live.source !== "DEMO");
  if (useLive && live) return { price: live.price, change: live.change, changeRate: live.changeRate, source: live.source, updatedAt: live.updatedAt, session: live.session, marketStatus: live.marketStatus };
  if (catalog?.price && catalog.price > 0) return { price: catalog.price, change: catalog.change, changeRate: catalog.changeRate, source: catalog.priceSource ?? catalog.source ?? "NAVER", updatedAt: catalog.priceUpdatedAt, session: live?.session, marketStatus: live?.marketStatus };
  if (live?.price) return { price: live.price, change: live.change, changeRate: live.changeRate, source: live.source, updatedAt: live.updatedAt, session: live.session, marketStatus: live.marketStatus };
  return { price: 0, change: 0, changeRate: 0, source: "연결 중" };
}

function quoteSourceLabel(source: string, session?: string) {
  if (source.includes("NXT") || session?.toUpperCase().includes("NXT")) return "네이버 NXT 현재가";
  if (source.includes("NAVER")) return "네이버 KRX 현재가";
  if (source === "KIS") return "한국투자증권 현재가";
  if (source === "DEMO") return "데모 가격";
  return source || "가격원천 확인 중";
}

function formatQuoteTime(value?: string) {
  if (!value) return "갱신 시각 확인 중";
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(value));
}

function formatKoreanDateTime(value: string) {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(value));
}

function formatSignedWon(value: number) {
  if (value === 0) return "0원";
  return `${value > 0 ? "+" : "-"}${formatPrice(Math.abs(value))}원`;
}

function positionToStock(position: PositionValuation): StockQuote {
  return { symbol: position.symbol, name: position.name, market: position.market, price: position.currentPrice, change: 0, changeRate: 0, volume: 0, marketCap: "-", sparkline: [] };
}
