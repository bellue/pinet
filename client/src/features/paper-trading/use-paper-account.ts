"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createPaperAccount,
  cancelLimitOrder,
  executePaperOrder,
  parsePaperAccount,
  placeLimitOrder,
  processLimitOrders,
  type LimitOrderRequest,
  type PaperAccount,
  type PaperOrderRequest,
  type PendingExecutionQuote,
} from "@/features/paper-trading/paper-account";

const STORAGE_KEY = "pinet:paper-account:v1";
const CHANGE_EVENT = "pinet:paper-account-change";
export const PAPER_EXECUTION_EVENT = "pinet:paper-account-executed";
const HYDRATION_ACCOUNT = createPaperAccount("1970-01-01T00:00:00.000Z");

function readAccount() {
  if (typeof window === "undefined") return HYDRATION_ACCOUNT;
  const account = parsePaperAccount(window.localStorage.getItem(STORAGE_KEY));
  if (!window.localStorage.getItem(STORAGE_KEY)) writeAccount(account);
  return account;
}

function writeAccount(account: PaperAccount) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function usePaperAccount() {
  const [account, setAccount] = useState<PaperAccount>(HYDRATION_ACCOUNT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setAccount(readAccount());
      setReady(true);
    };
    sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const placeOrder = useCallback((request: PaperOrderRequest) => {
    const result = executePaperOrder(readAccount(), request);
    writeAccount(result.account);
    setAccount(result.account);
    return result.trade;
  }, []);

  const reserveLimitOrder = useCallback((request: LimitOrderRequest) => {
    const result = placeLimitOrder(readAccount(), request);
    writeAccount(result.account);
    setAccount(result.account);
    return result.order;
  }, []);

  const cancelPendingOrder = useCallback((orderId: string) => {
    const next = cancelLimitOrder(readAccount(), orderId);
    writeAccount(next);
    setAccount(next);
  }, []);

  const executeTriggeredOrders = useCallback((quotes: Map<string, PendingExecutionQuote>) => {
    const result = processLimitOrders(readAccount(), quotes);
    if (!result.trades.length) return [];
    writeAccount(result.account);
    setAccount(result.account);
    window.dispatchEvent(new CustomEvent(PAPER_EXECUTION_EVENT, { detail: result.trades }));
    return result.trades;
  }, []);

  const resetAccount = useCallback(() => {
    const next = createPaperAccount();
    writeAccount(next);
    setAccount(next);
  }, []);

  return { account, ready, placeOrder, reserveLimitOrder, cancelPendingOrder, executeTriggeredOrders, resetAccount };
}
