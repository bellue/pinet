"use client";

import { useQuery } from "@tanstack/react-query";
import { getLiveQuotes, getSystemStatus } from "@/lib/api/market";

export function useLiveQuotes(symbols: string[]) {
  const symbolKey = symbols.join(",");
  const quotesQuery = useQuery({
    queryKey: ["live-quotes", symbolKey],
    queryFn: () => getLiveQuotes(symbols),
    refetchInterval: 2_000,
    staleTime: 1_000,
    retry: 1,
  });
  const statusQuery = useQuery({
    queryKey: ["market-system-status"],
    queryFn: getSystemStatus,
    refetchInterval: 30_000,
    staleTime: 20_000,
    retry: 1,
  });

  return {
    quotes: quotesQuery.data ?? [],
    status: statusQuery.data,
    isConnected: !quotesQuery.isError && quotesQuery.data !== undefined,
    updatedAt: quotesQuery.dataUpdatedAt ? new Date(quotesQuery.dataUpdatedAt) : undefined,
  };
}
