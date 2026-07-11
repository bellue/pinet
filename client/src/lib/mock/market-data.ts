import type {
  AiSignal,
  BrokerReport,
  CandlePoint,
  Consensus,
  DashboardData,
  MarketEvent,
  MarketNews,
  StockQuote,
} from "@/types/market";

export const quotes: StockQuote[] = [
  { symbol: "005930", name: "삼성전자", market: "KOSPI", price: 84200, change: 1300, changeRate: 1.57, volume: 18642031, marketCap: "502.7조", sparkline: [79, 80, 79.6, 81, 80.8, 82.4, 84.2] },
  { symbol: "000660", name: "SK하이닉스", market: "KOSPI", price: 238500, change: 5500, changeRate: 2.36, volume: 4952811, marketCap: "173.6조", sparkline: [224, 228, 226, 231, 234, 232, 238.5] },
  { symbol: "035420", name: "NAVER", market: "KOSPI", price: 214000, change: -3500, changeRate: -1.61, volume: 801340, marketCap: "34.2조", sparkline: [221, 219, 220, 218, 216, 217, 214] },
  { symbol: "005380", name: "현대차", market: "KOSPI", price: 286000, change: 2500, changeRate: 0.88, volume: 694221, marketCap: "59.9조", sparkline: [278, 281, 280, 284, 283, 285, 286] },
  { symbol: "247540", name: "에코프로비엠", market: "KOSDAQ", price: 188400, change: -4200, changeRate: -2.18, volume: 1324110, marketCap: "18.4조", sparkline: [199, 197, 194, 196, 192, 190, 188.4] },
];

export const reports: BrokerReport[] = [
  { id: "r1", symbol: "005930", stockName: "삼성전자", broker: "미래에셋증권", analyst: "김도현", title: "메모리 업사이클과 HBM 공급 확대", opinion: "매수", targetPrice: 105000, previousTargetPrice: 98000, publishedAt: "2026-07-11", summary: ["HBM 출하량 증가로 하반기 수익성 개선 전망", "범용 DRAM 가격 상승세 유지", "목표주가 7.1% 상향"], sourceUrl: "#" },
  { id: "r2", symbol: "000660", stockName: "SK하이닉스", broker: "NH투자증권", analyst: "박준호", title: "AI 메모리 리더십의 가치", opinion: "매수", targetPrice: 290000, previousTargetPrice: 275000, publishedAt: "2026-07-10", summary: ["차세대 HBM 선점 효과 지속", "서버 DRAM 믹스 개선", "밸류에이션 부담보다 실적 모멘텀 우위"], sourceUrl: "#" },
  { id: "r3", symbol: "035420", stockName: "NAVER", broker: "키움증권", analyst: "이서연", title: "광고 회복과 AI 비용의 교차점", opinion: "중립", targetPrice: 235000, previousTargetPrice: 245000, publishedAt: "2026-07-09", summary: ["검색 광고 매출은 안정적", "AI 인프라 비용 증가 반영", "단기 이익 눈높이 조정"], sourceUrl: "#" },
  { id: "r4", symbol: "005380", stockName: "현대차", broker: "한국투자증권", analyst: "최민석", title: "북미 믹스 개선은 현재진행형", opinion: "매수", targetPrice: 340000, previousTargetPrice: 330000, publishedAt: "2026-07-08", summary: ["고부가 차종 판매 비중 확대", "환율 환경 우호적", "주주환원 정책 가시성 강화"], sourceUrl: "#" },
  { id: "r5", symbol: "247540", stockName: "에코프로비엠", broker: "신한투자증권", analyst: "정하린", title: "수요 회복 확인이 먼저", opinion: "주의", targetPrice: 175000, previousTargetPrice: 205000, publishedAt: "2026-07-08", summary: ["유럽 전기차 수요 회복 지연", "가동률 개선 시점 불확실", "실적 추정치 하향"], sourceUrl: "#" },
];

export const news: MarketNews[] = [
  { id: "n1", symbol: "005930", stockName: "삼성전자", title: "차세대 HBM 품질 테스트 막바지", source: "연합뉴스", publishedAt: "20분 전", sentiment: "positive", summary: "주요 고객사 대상 차세대 제품 검증이 최종 단계에 진입했습니다." },
  { id: "n2", symbol: "000660", stockName: "SK하이닉스", title: "청주 신규 팹 장비 반입 일정 확정", source: "전자신문", publishedAt: "1시간 전", sentiment: "positive", summary: "AI 메모리 수요 대응을 위한 생산능력 확대가 계획대로 진행 중입니다." },
  { id: "n3", symbol: "035420", stockName: "NAVER", title: "AI 검색 서비스 적용 범위 확대", source: "서울경제", publishedAt: "2시간 전", sentiment: "neutral", summary: "통합검색 일부 영역에 생성형 AI 요약 기능을 확대 적용합니다." },
  { id: "n4", symbol: "247540", stockName: "에코프로비엠", title: "2분기 출하량 시장 기대 하회", source: "매일경제", publishedAt: "3시간 전", sentiment: "caution", summary: "유럽 고객사의 재고 조정 영향이 예상보다 길어지고 있습니다." },
];

export const events: MarketEvent[] = [
  { id: "e1", symbol: "005930", stockName: "삼성전자", type: "실적", title: "2분기 실적 발표", date: "2026-07-28", time: "08:30" },
  { id: "e2", symbol: "000660", stockName: "SK하이닉스", type: "실적", title: "2분기 컨퍼런스콜", date: "2026-07-30", time: "09:00" },
  { id: "e3", symbol: "005380", stockName: "현대차", type: "배당", title: "분기 배당 기준일", date: "2026-08-05" },
  { id: "e4", symbol: "035420", stockName: "NAVER", type: "실적", title: "2분기 실적 발표", date: "2026-08-07", time: "09:00" },
];

export const consensusBySymbol: Record<string, Consensus> = {
  "005930": { symbol: "005930", buy: 78, hold: 18, caution: 4, averageTarget: 102500, highTarget: 120000, lowTarget: 88000, coverage: 24, dispersion: 8.7 },
  "000660": { symbol: "000660", buy: 84, hold: 13, caution: 3, averageTarget: 284000, highTarget: 320000, lowTarget: 245000, coverage: 21, dispersion: 7.9 },
  "035420": { symbol: "035420", buy: 61, hold: 32, caution: 7, averageTarget: 248000, highTarget: 290000, lowTarget: 210000, coverage: 19, dispersion: 11.4 },
  "005380": { symbol: "005380", buy: 74, hold: 23, caution: 3, averageTarget: 338000, highTarget: 380000, lowTarget: 290000, coverage: 18, dispersion: 9.2 },
};

export const signalBySymbol: Record<string, AiSignal> = {
  "005930": { symbol: "005930", score: 72, confidence: 68, tone: "positive", label: "긍정적", updatedAt: "2026-07-12 15:32", factors: [
    { label: "이동평균", value: "20일선 상향 돌파", tone: "positive", detail: "단기 추세가 중기 추세 위로 전환했습니다." },
    { label: "RSI", value: "61.4", tone: "neutral", detail: "과매수 구간 전으로 상승 여력이 남아 있습니다." },
    { label: "거래량", value: "20일 평균 대비 1.3배", tone: "positive", detail: "상승 구간에서 거래량이 동반됐습니다." },
    { label: "변동성", value: "보통", tone: "neutral", detail: "최근 변동성은 1년 평균 범위입니다." },
  ] },
};

function makeCandles(base: number, count = 92): CandlePoint[] {
  const rows: CandlePoint[] = [];
  const start = new Date("2026-03-02T00:00:00Z");
  let previous = base * 0.84;
  for (let index = 0; index < count; index += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const wave = Math.sin(index / 5) * base * 0.015;
    const trend = base * 0.0017;
    const open = Math.round(previous + Math.sin(index * 1.7) * base * 0.004);
    const close = Math.round(open + wave * 0.32 + trend);
    rows.push({ time: date.toISOString().slice(0, 10), open, high: Math.round(Math.max(open, close) + base * 0.008), low: Math.round(Math.min(open, close) - base * 0.007), close, volume: 9000000 + ((index * 7919) % 8500000) });
    previous = close;
  }
  return rows;
}

export const candlesBySymbol: Record<string, CandlePoint[]> = Object.fromEntries(
  quotes.map((quote) => [quote.symbol, makeCandles(quote.price)]),
);

export const dashboardData: DashboardData = { quotes, reports, news, events };
