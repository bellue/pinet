"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_SYMBOLS } from "@/lib/api/market";

const STORAGE_KEY = "pinet:investor-preferences";
const CHANGE_EVENT = "pinet:investor-preferences-change";

interface InvestorPreferences {
  watchlist: string[];
  alerts: string[];
}

const initialPreferences: InvestorPreferences = { watchlist: DEFAULT_SYMBOLS, alerts: [] };

function normalizeSymbols(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) return fallback;
  return [...new Set(value.filter((item): item is string => typeof item === "string" && /^[0-9]{6}$/.test(item)))];
}

function readPreferences(): InvestorPreferences {
  if (typeof window === "undefined") return initialPreferences;
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
    return {
      watchlist: normalizeSymbols(stored.watchlist, DEFAULT_SYMBOLS),
      alerts: normalizeSymbols(stored.alerts, []),
    };
  } catch {
    return initialPreferences;
  }
}

function writePreferences(preferences: InvestorPreferences) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useInvestorPreferences() {
  const [preferences, setPreferences] = useState<InvestorPreferences>(initialPreferences);

  useEffect(() => {
    const sync = () => setPreferences(readPreferences());
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const update = useCallback((change: (current: InvestorPreferences) => InvestorPreferences) => {
    writePreferences(change(readPreferences()));
  }, []);

  const toggleWatchlist = useCallback((symbol: string) => update((current) => ({
    ...current,
    watchlist: current.watchlist.includes(symbol)
      ? current.watchlist.filter((item) => item !== symbol)
      : [...current.watchlist, symbol],
  })), [update]);

  const toggleAlert = useCallback((symbol: string) => update((current) => ({
    ...current,
    alerts: current.alerts.includes(symbol)
      ? current.alerts.filter((item) => item !== symbol)
      : [...current.alerts, symbol],
  })), [update]);

  const setAlerts = useCallback((symbols: string[], enabled: boolean) => update((current) => ({
    ...current,
    alerts: enabled
      ? [...new Set([...current.alerts, ...symbols])]
      : current.alerts.filter((item) => !symbols.includes(item)),
  })), [update]);

  return {
    ...preferences,
    toggleWatchlist,
    toggleAlert,
    setAlerts,
    isWatched: (symbol: string) => preferences.watchlist.includes(symbol),
    hasAlert: (symbol: string) => preferences.alerts.includes(symbol),
  };
}
