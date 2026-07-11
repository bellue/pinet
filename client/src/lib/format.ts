export function formatPrice(value: number) {
  return new Intl.NumberFormat("ko-KR").format(value);
}

export function formatVolume(value: number) {
  if (value >= 10_000_000) return `${(value / 10_000_000).toFixed(1)}천만`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(0)}만`;
  return formatPrice(value);
}

export function changeClass(value: number) {
  if (value > 0) return "text-emerald-600";
  if (value < 0) return "text-rose-600";
  return "text-zinc-500";
}

export function formatMarketSource(source?: string) {
  if (source === "KIS") return "KIS 실시간";
  if (source === "NAVER_NXT") return "네이버 NXT 시세";
  if (source === "NAVER") return "네이버 현재가";
  if (source === "DEMO") return "데모 시세";
  return "시세 연결 중";
}

export function formatPublishedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export type ReportOpinionGroup = "buy" | "neutral" | "sell";

export function groupReportOpinion(opinion?: string): ReportOpinionGroup | null {
  const normalized = opinion?.toLowerCase().replace(/[\s._-]/g, "") ?? "";
  if (!normalized) return null;
  if (/(적극매수|매수|strongbuy|buy|outperform|overweight)/.test(normalized)) return "buy";
  if (/(매도|strongsell|sell|underperform|underweight|reduce)/.test(normalized)) return "sell";
  if (/(중립|보유|neutral|hold|marketperform|equalweight)/.test(normalized)) return "neutral";
  return null;
}

export function formatReportOpinion(opinion?: string) {
  const group = groupReportOpinion(opinion);
  if (group === "buy") return "매수";
  if (group === "sell") return "매도";
  if (group === "neutral") return "중립";
  return opinion?.trim() || "미제공";
}
