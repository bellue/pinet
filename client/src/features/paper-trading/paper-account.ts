export const INITIAL_CAPITAL = 50_000_000;

export type PaperOrderSide = "BUY" | "SELL";

export interface PaperPosition {
  symbol: string;
  name: string;
  market: string;
  quantity: number;
  averagePrice: number;
  lastTradePrice: number;
  updatedAt: string;
}

export interface PaperTrade {
  id: string;
  side: PaperOrderSide;
  symbol: string;
  name: string;
  market: string;
  quantity: number;
  price: number;
  amount: number;
  realizedPnl: number;
  quoteSource: string;
  session?: string;
  executedAt: string;
}

export interface PendingPaperOrder {
  id: string;
  side: PaperOrderSide;
  symbol: string;
  name: string;
  market: string;
  quantity: number;
  limitPrice: number;
  createdAt: string;
}

export interface PaperAccount {
  version: 1;
  initialCapital: number;
  cash: number;
  realizedPnl: number;
  positions: PaperPosition[];
  trades: PaperTrade[];
  pendingOrders: PendingPaperOrder[];
  createdAt: string;
  updatedAt: string;
}

export interface PaperOrderRequest {
  side: PaperOrderSide;
  symbol: string;
  name: string;
  market: string;
  quantity: number;
  price: number;
  quoteSource: string;
  session?: string;
  executedAt?: string;
}

export interface LimitOrderRequest {
  side: PaperOrderSide;
  symbol: string;
  name: string;
  market: string;
  quantity: number;
  limitPrice: number;
  createdAt?: string;
}

export interface PendingExecutionQuote {
  price: number;
  source: string;
  session?: string;
}

export interface PositionValuation extends PaperPosition {
  currentPrice: number;
  marketValue: number;
  costBasis: number;
  unrealizedPnl: number;
  returnRate: number;
}

export interface AccountValuation {
  positions: PositionValuation[];
  marketValue: number;
  totalEquity: number;
  unrealizedPnl: number;
  realizedPnl: number;
  totalPnl: number;
  totalReturnRate: number;
}

export function createPaperAccount(now = new Date().toISOString()): PaperAccount {
  return {
    version: 1,
    initialCapital: INITIAL_CAPITAL,
    cash: INITIAL_CAPITAL,
    realizedPnl: 0,
    positions: [],
    trades: [],
    pendingOrders: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function parsePaperAccount(value: string | null): PaperAccount {
  if (!value) return createPaperAccount();
  try {
    const parsed = JSON.parse(value) as Partial<PaperAccount>;
    if (parsed.version !== 1 || !isFiniteNumber(parsed.cash) || !Array.isArray(parsed.positions) || !Array.isArray(parsed.trades)) {
      return createPaperAccount();
    }
    return {
      version: 1,
      initialCapital: isFiniteNumber(parsed.initialCapital) ? parsed.initialCapital : INITIAL_CAPITAL,
      cash: Math.max(0, parsed.cash),
      realizedPnl: isFiniteNumber(parsed.realizedPnl) ? parsed.realizedPnl : 0,
      positions: parsed.positions.filter(isPaperPosition),
      trades: parsed.trades.filter(isPaperTrade).slice(0, 500),
      pendingOrders: Array.isArray(parsed.pendingOrders) ? parsed.pendingOrders.filter(isPendingPaperOrder).slice(0, 100) : [],
      createdAt: typeof parsed.createdAt === "string" ? parsed.createdAt : new Date().toISOString(),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return createPaperAccount();
  }
}

export function executePaperOrder(account: PaperAccount, request: PaperOrderRequest) {
  const quantity = Math.floor(request.quantity);
  const price = Math.round(request.price);
  if (!/^[0-9]{6}$/.test(request.symbol)) throw new Error("유효한 6자리 종목코드가 아닙니다.");
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error("주문 수량은 1주 이상 입력해 주세요.");
  if (!Number.isFinite(price) || price <= 0) throw new Error("현재가를 확인한 뒤 다시 주문해 주세요.");

  const executedAt = request.executedAt ?? new Date().toISOString();
  const amount = price * quantity;
  const existing = account.positions.find((position) => position.symbol === request.symbol);
  let cash = account.cash;
  let realizedPnl = account.realizedPnl;
  let positions = [...account.positions];
  let tradeRealizedPnl = 0;

  if (request.side === "BUY") {
    if (amount > getAvailableCash(account)) throw new Error("예약 주문을 제외한 주문 가능 금액을 초과했습니다.");
    const previousQuantity = existing?.quantity ?? 0;
    const previousCost = (existing?.averagePrice ?? 0) * previousQuantity;
    const nextQuantity = previousQuantity + quantity;
    const nextPosition: PaperPosition = {
      symbol: request.symbol,
      name: request.name,
      market: request.market,
      quantity: nextQuantity,
      averagePrice: Math.round((previousCost + amount) / nextQuantity),
      lastTradePrice: price,
      updatedAt: executedAt,
    };
    positions = existing
      ? positions.map((position) => position.symbol === request.symbol ? nextPosition : position)
      : [...positions, nextPosition];
    cash -= amount;
  } else {
    const availableQuantity = (existing?.quantity ?? 0) - getReservedSellQuantity(account, request.symbol);
    if (!existing || availableQuantity < quantity) throw new Error("예약 매도 수량을 제외한 보유 수량을 초과했습니다.");
    tradeRealizedPnl = Math.round((price - existing.averagePrice) * quantity);
    realizedPnl += tradeRealizedPnl;
    cash += amount;
    const remainingQuantity = existing.quantity - quantity;
    positions = remainingQuantity === 0
      ? positions.filter((position) => position.symbol !== request.symbol)
      : positions.map((position) => position.symbol === request.symbol ? {
        ...position,
        quantity: remainingQuantity,
        lastTradePrice: price,
        updatedAt: executedAt,
      } : position);
  }

  const trade: PaperTrade = {
    id: createId(),
    side: request.side,
    symbol: request.symbol,
    name: request.name,
    market: request.market,
    quantity,
    price,
    amount,
    realizedPnl: tradeRealizedPnl,
    quoteSource: request.quoteSource,
    session: request.session,
    executedAt,
  };
  const nextAccount: PaperAccount = {
    ...account,
    cash,
    realizedPnl,
    positions,
    trades: [trade, ...account.trades].slice(0, 500),
    updatedAt: executedAt,
  };
  return { account: nextAccount, trade };
}

export function placeLimitOrder(account: PaperAccount, request: LimitOrderRequest) {
  const quantity = Math.floor(request.quantity);
  const limitPrice = Math.round(request.limitPrice);
  if (!/^[0-9]{6}$/.test(request.symbol)) throw new Error("유효한 6자리 종목코드가 아닙니다.");
  if (!Number.isFinite(quantity) || quantity <= 0) throw new Error("예약 수량은 1주 이상 입력해 주세요.");
  if (!Number.isFinite(limitPrice) || limitPrice <= 0) throw new Error("유효한 지정가를 입력해 주세요.");
  if (account.pendingOrders.length >= 100) throw new Error("대기 주문은 최대 100건까지 등록할 수 있습니다.");

  if (request.side === "BUY") {
    if (quantity * limitPrice > getAvailableCash(account)) throw new Error("예약 주문을 제외한 주문 가능 금액을 초과했습니다.");
  } else {
    const position = account.positions.find((item) => item.symbol === request.symbol);
    const availableQuantity = (position?.quantity ?? 0) - getReservedSellQuantity(account, request.symbol);
    if (availableQuantity < quantity) throw new Error("다른 예약 매도를 제외한 보유 수량을 초과했습니다.");
  }

  const createdAt = request.createdAt ?? new Date().toISOString();
  const order: PendingPaperOrder = {
    id: createId(),
    side: request.side,
    symbol: request.symbol,
    name: request.name,
    market: request.market,
    quantity,
    limitPrice,
    createdAt,
  };
  return {
    account: {
      ...account,
      pendingOrders: [...account.pendingOrders, order],
      updatedAt: createdAt,
    },
    order,
  };
}

export function cancelLimitOrder(account: PaperAccount, orderId: string) {
  if (!account.pendingOrders.some((order) => order.id === orderId)) throw new Error("취소할 대기 주문을 찾지 못했습니다.");
  const updatedAt = new Date().toISOString();
  return {
    ...account,
    pendingOrders: account.pendingOrders.filter((order) => order.id !== orderId),
    updatedAt,
  };
}

export function processLimitOrders(account: PaperAccount, quotes: Map<string, PendingExecutionQuote>) {
  let nextAccount = account;
  const trades: PaperTrade[] = [];
  const ordered = [...account.pendingOrders].sort((left, right) => left.createdAt.localeCompare(right.createdAt));
  for (const order of ordered) {
    const quote = quotes.get(order.symbol);
    if (!quote || quote.price <= 0) continue;
    const shouldExecute = order.side === "BUY" ? quote.price <= order.limitPrice : quote.price >= order.limitPrice;
    if (!shouldExecute) continue;
    const withoutCurrentOrder = {
      ...nextAccount,
      pendingOrders: nextAccount.pendingOrders.filter((item) => item.id !== order.id),
    };
    try {
      const result = executePaperOrder(withoutCurrentOrder, {
        side: order.side,
        symbol: order.symbol,
        name: order.name,
        market: order.market,
        quantity: order.quantity,
        price: quote.price,
        quoteSource: quote.source,
        session: quote.session,
      });
      nextAccount = result.account;
      trades.push(result.trade);
    } catch {
      nextAccount = withoutCurrentOrder;
    }
  }
  return { account: nextAccount, trades };
}

export function getReservedCash(account: PaperAccount) {
  return account.pendingOrders
    .filter((order) => order.side === "BUY")
    .reduce((sum, order) => sum + order.limitPrice * order.quantity, 0);
}

export function getAvailableCash(account: PaperAccount) {
  return Math.max(0, account.cash - getReservedCash(account));
}

export function getReservedSellQuantity(account: PaperAccount, symbol: string) {
  return account.pendingOrders
    .filter((order) => order.side === "SELL" && order.symbol === symbol)
    .reduce((sum, order) => sum + order.quantity, 0);
}

export function calculateAccountValuation(account: PaperAccount, prices: Map<string, number>): AccountValuation {
  const positions = account.positions.map((position) => {
    const currentPrice = prices.get(position.symbol) ?? position.lastTradePrice ?? position.averagePrice;
    const marketValue = currentPrice * position.quantity;
    const costBasis = position.averagePrice * position.quantity;
    const unrealizedPnl = marketValue - costBasis;
    return {
      ...position,
      currentPrice,
      marketValue,
      costBasis,
      unrealizedPnl,
      returnRate: costBasis > 0 ? (unrealizedPnl / costBasis) * 100 : 0,
    };
  });
  const marketValue = positions.reduce((sum, position) => sum + position.marketValue, 0);
  const unrealizedPnl = positions.reduce((sum, position) => sum + position.unrealizedPnl, 0);
  const totalEquity = account.cash + marketValue;
  const totalPnl = totalEquity - account.initialCapital;
  return {
    positions,
    marketValue,
    totalEquity,
    unrealizedPnl,
    realizedPnl: account.realizedPnl,
    totalPnl,
    totalReturnRate: account.initialCapital > 0 ? (totalPnl / account.initialCapital) * 100 : 0,
  };
}

function isPaperPosition(value: unknown): value is PaperPosition {
  if (!value || typeof value !== "object") return false;
  const position = value as Partial<PaperPosition>;
  return typeof position.symbol === "string"
    && typeof position.name === "string"
    && isFiniteNumber(position.quantity)
    && position.quantity > 0
    && isFiniteNumber(position.averagePrice)
    && position.averagePrice > 0;
}

function isPaperTrade(value: unknown): value is PaperTrade {
  if (!value || typeof value !== "object") return false;
  const trade = value as Partial<PaperTrade>;
  return typeof trade.id === "string"
    && (trade.side === "BUY" || trade.side === "SELL")
    && typeof trade.symbol === "string"
    && isFiniteNumber(trade.quantity)
    && isFiniteNumber(trade.price);
}

function isPendingPaperOrder(value: unknown): value is PendingPaperOrder {
  if (!value || typeof value !== "object") return false;
  const order = value as Partial<PendingPaperOrder>;
  return typeof order.id === "string"
    && (order.side === "BUY" || order.side === "SELL")
    && typeof order.symbol === "string"
    && typeof order.name === "string"
    && isFiniteNumber(order.quantity)
    && order.quantity > 0
    && isFiniteNumber(order.limitPrice)
    && order.limitPrice > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
