"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { searchStocks } from "@/lib/api/market";
import type { StockQuote } from "@/types/market";
import { formatPrice } from "@/lib/format";

export function StockSearch() {
  const [keyword, setKeyword] = useState("");
  const [results, setResults] = useState<StockQuote[]>([]);
  const [focused, setFocused] = useState(false);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!keyword.trim()) {
        if (active) {
          setResults([]);
          setSearching(false);
        }
        return;
      }
      if (active) setSearching(true);
      searchStocks(keyword)
        .then((next) => active && setResults(next))
        .catch(() => active && setResults([]))
        .finally(() => active && setSearching(false));
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [keyword]);

  const visible = focused && keyword.trim().length > 0;

  return (
    <div className="relative min-w-0 w-full max-w-xl flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
      <Input
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 140)}
        placeholder="종목명 또는 종목코드 검색"
        aria-label="종목 검색"
        className="h-10 rounded-md border-zinc-200 bg-zinc-50 pl-9 pr-9 focus-visible:bg-white"
      />
      {keyword && (
        <button type="button" onClick={() => setKeyword("")} aria-label="검색어 지우기" className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700">
          <X className="size-4" />
        </button>
      )}
      {visible && (
        <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-xl">
          {searching ? <p className="px-4 py-5 text-center text-sm text-zinc-500">상장종목을 검색하는 중입니다.</p> : results.length ? results.map((stock) => (
            <Link key={stock.symbol} href={`/stocks/${stock.symbol}`} className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 last:border-0 hover:bg-zinc-50">
              <span>
                <strong className="block text-sm font-semibold text-zinc-900">{stock.name}</strong>
                <span className="text-xs text-zinc-500">{stock.symbol} · {stock.market}</span>
              </span>
              <span className="text-right text-sm font-medium">{formatPrice(stock.price)}원</span>
            </Link>
          )) : <p className="px-4 py-5 text-center text-sm text-zinc-500">검색 결과가 없습니다.</p>}
        </div>
      )}
    </div>
  );
}
