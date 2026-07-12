import type {
  BrokerReport,
  Consensus,
  MacroEvent,
  MarketNews,
  StockQuote,
  TechnicalSignal,
} from "@/types/market";

const THEME_RULES = [
  { label: "실적과 이익 추정치", pattern: /실적|매출|영업이익|순이익|EPS|이익/iu },
  { label: "메모리 가격과 출하", pattern: /메모리|DRAM|NAND|HBM|가격|출하/iu },
  { label: "AI·데이터센터 수요", pattern: /AI|인공지능|데이터센터|가속기|컴퓨팅/iu },
  { label: "설비투자와 공급", pattern: /CAPEX|설비투자|증설|공급|생산능력|Capa/iu },
  { label: "수급과 밸류에이션", pattern: /수급|외국인|기관|밸류에이션|PER|PBR|목표주가/iu },
  { label: "정책·규제 변수", pattern: /규제|정책|관세|조사|소송|상장폐지|공모/iu },
  { label: "신사업과 제품 경쟁력", pattern: /신사업|신제품|점유율|고객사|수주|기술 경쟁력/iu },
] as const;

const RISK_PATTERN = /부담|우려|부진|하락|둔화|적자|리스크|변동성|제약|하향|과잉/iu;

export interface NewsBrief {
  id: string;
  category: string;
  headline: string;
  summary: string;
  investmentPoint: string;
  source: string;
  publishedAt: string;
  sourceUrl: string;
}

export interface ReportSynthesis {
  lead: string;
  points: string[];
  themes: string[];
}

export interface PortfolioBrief {
  headline: string;
  stockViews: {
    stockName: string;
    thesis: string;
    confirmation: string;
  }[];
  reportPoints: string[];
  confirmationPoints: string[];
  riskPoints: string[];
  positioning: string;
}

export function getReportSummaryPoints(report: BrokerReport, limit = 4) {
  const unique = new Set<string>();
  report.summary
    .map(cleanText)
    .filter((value) => value.length >= 8)
    .forEach((value) => unique.add(toPoliteSentence(value)));
  if (!unique.size) unique.add("리포트 제목에서 제시한 핵심 논점은 ‘" + cleanHeadline(report.title) + "’입니다.");
  return [...unique].slice(0, limit);
}

export function buildReportSynthesis(reports: BrokerReport[], stockName: string): ReportSynthesis {
  const sorted = [...reports].sort((left, right) => right.publishedAt.localeCompare(left.publishedAt)).slice(0, 2);
  if (!sorted.length) {
    return {
      lead: stockName + "의 최근 증권사 상세 논지는 현재 연결된 원천에서 확인되지 않습니다.",
      points: [],
      themes: [],
    };
  }
  const points = unique(sorted.flatMap((report) => getReportSummaryPoints(report, 4))).slice(0, 6);
  const themes = inferThemes(sorted.flatMap((report) => [report.title, ...report.summary]).join(" "));
  const brokers = unique(sorted.map((report) => report.broker)).join("·");
  const themeText = themes.length ? themes.slice(0, 3).join(", ") : "실적 가정과 목표가 근거";
  return {
    lead: brokers + "의 최근 리포트를 함께 보면 " + themeText + "가 핵심 판단축입니다.",
    points,
    themes,
  };
}

export function buildNewsBriefs(news: MarketNews[], stockName: string, limit = 3): NewsBrief[] {
  const seen = new Set<string>();
  return news
    .map((item, index) => {
      const headline = cleanHeadline(item.title);
      const normalizedHeadline = headline.replace(/\s+/g, "").toLowerCase();
      const sourceText = headline + " " + item.summary;
      return {
        item,
        index,
        headline,
        normalizedHeadline,
        summary: summarizeNews(item.summary, headline, stockName),
        investmentPoint: newsInvestmentPoint(sourceText),
        category: newsCategory(sourceText),
        score: newsScore(sourceText),
      };
    })
    .filter((brief) => {
      if (!brief.normalizedHeadline || seen.has(brief.normalizedHeadline)) return false;
      seen.add(brief.normalizedHeadline);
      return true;
    })
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .slice(0, limit)
    .map(({ item, headline, summary, investmentPoint, category }) => ({
      id: item.id,
      category,
      headline,
      summary,
      investmentPoint,
      source: item.source,
      publishedAt: item.publishedAt,
      sourceUrl: item.sourceUrl,
    }));
}

export function buildPortfolioBrief({
  stocks,
  reports,
  news,
  consensusBySymbol,
  signalBySymbol,
  upcomingEvents,
}: {
  stocks: StockQuote[];
  reports: BrokerReport[];
  news: MarketNews[];
  consensusBySymbol: Map<string, Consensus>;
  signalBySymbol: Map<string, TechnicalSignal>;
  upcomingEvents: MacroEvent[];
}): PortfolioBrief {
  const stockViews = stocks.map((stock) => {
    const stockReports = reports.filter((report) => report.symbol === stock.symbol);
    const synthesis = buildReportSynthesis(stockReports, stock.name);
    const latestReport = [...stockReports].sort((left, right) => right.publishedAt.localeCompare(left.publishedAt))[0];
    const thesisParts = [
      latestReport ? latestReport.broker + "의 ‘" + cleanHeadline(latestReport.title) + "’ 리포트가 최근 판단의 출발점입니다." : "",
      synthesis.points.slice(0, 2).join(" "),
    ].filter(Boolean);
    const confirmations: string[] = [];
    const target = consensusBySymbol.get(stock.symbol)?.targetPriceMean;
    if (target && stock.price > 0) {
      const upside = ((target - stock.price) / stock.price) * 100;
      confirmations.push("평균 목표가와 현재가의 차이는 " + signedPercent(upside) + "이므로 추정치 변화가 실제 이익 개선으로 이어지는지 확인하셔야 합니다.");
    }
    const signal = signalBySymbol.get(stock.symbol);
    const factor = signal?.factors.find((item) => item.tone !== "neutral");
    if (factor) confirmations.push(factor.label + " 지표는 " + factor.value + "이며, " + toPoliteSentence(factor.detail));
    if (signal?.support && signal.resistance) {
      confirmations.push(
        "기술 가격 구간은 " + signal.support.basis + " 기준 지지 " + formatWon(signal.support.price)
        + ", " + signal.resistance.basis + " 기준 저항 " + formatWon(signal.resistance.price)
        + "입니다. 지지 이탈과 거래량을 동반한 저항 돌파 여부를 함께 확인해 주세요."
      );
    }
    const newsBrief = buildNewsBriefs(news.filter((item) => item.symbol === stock.symbol), stock.name, 1)[0];
    if (newsBrief) confirmations.push(newsBrief.investmentPoint);
    return {
      stockName: stock.name,
      thesis: thesisParts.join(" ") || stock.name + "은 최신 실적 추정치와 신규 리포트를 추가로 확인하셔야 합니다.",
      confirmation: confirmations.join(" ") || "리포트의 전제가 다음 실적과 공시에서 유지되는지 확인하셔야 합니다.",
      synthesis,
      signal,
      stock,
      stockReports,
    };
  });

  const themes = inferThemes(reports.flatMap((report) => [report.title, ...report.summary]).join(" "));
  const headline = themes.length
    ? "최근 증권사 리포트의 공통 축은 " + themes.slice(0, 4).join(", ") + "입니다. 단순 의견 개수보다 각 리포트가 전제로 둔 실적·수요 가정이 실제 데이터로 확인되는지가 중요합니다."
    : "최근 자료만으로 공통 방향을 단정하기보다 종목별 실적 가정과 뉴스의 사실관계를 순서대로 확인하셔야 합니다.";

  const reportPoints = stockViews.map((view) => (
    view.stockName + " — " + view.synthesis.lead + (view.synthesis.points[0] ? " " + view.synthesis.points[0] : "")
  ));
  const newsPoints = stocks.flatMap((stock) => {
    const brief = buildNewsBriefs(news.filter((item) => item.symbol === stock.symbol), stock.name, 1)[0];
    return brief ? [stock.name + " — " + brief.summary + " " + brief.investmentPoint] : [];
  });
  const eventPoints = upcomingEvents.slice(0, 3).map((event) => (
    event.date + " " + event.title + " 발표 전후로 " + event.investmentPoint
  ));
  const riskPoints = unique(stockViews.flatMap((view) => {
    const risks: string[] = [];
    const caution = view.signal?.factors.find((factor) => factor.tone === "caution");
    if (caution) risks.push(view.stockName + " — " + caution.label + ": " + toPoliteSentence(caution.detail));
    const reportRisk = view.stockReports.flatMap((report) => getReportSummaryPoints(report, 4)).find((point) => RISK_PATTERN.test(point));
    if (reportRisk) risks.push(view.stockName + " — 증권사 리포트의 확인 필요 항목: " + reportRisk);
    const target = consensusBySymbol.get(view.stock.symbol)?.targetPriceMean;
    if (target && view.stock.price > 0 && target <= view.stock.price) {
      risks.push(view.stockName + " — 현재가가 평균 목표가 이상이므로 기대가 선반영됐는지 점검하셔야 합니다.");
    }
    return risks;
  }));

  return {
    headline,
    stockViews: stockViews.map(({ stockName, thesis, confirmation }) => ({ stockName, thesis, confirmation })),
    reportPoints: reportPoints.length ? reportPoints : ["연결된 최신 증권사 리포트의 상세 논지를 추가로 확인해 주세요."],
    confirmationPoints: [...newsPoints, ...eventPoints].slice(0, 8),
    riskPoints: riskPoints.length ? riskPoints.slice(0, 8) : ["명시적인 경고 문구는 제한적이지만 실적 추정치 하향, 거래량 이탈, 변동성 확대 여부를 계속 확인해 주세요."],
    positioning: "리포트의 목표가 자체보다 목표가를 만든 매출·이익·수요 가정을 먼저 확인하시고, 가격은 이평선·추세선 기반 지지와 저항 구간에서 거래량이 어떻게 반응하는지 확인한 뒤 비중 판단에 반영하시는 편이 적절합니다.",
  };
}

function summarizeNews(value: string, headline: string, stockName: string) {
  const cleaned = cleanText(value)
    .replace(/\[[^\]]*(기자|정리)[^\]]*\]/giu, " ")
    .replace(/(?:\.{2,}|…+)/gu, ". ")
    .replace(/\s+/g, " ")
    .trim();
  const sentences = (cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/gu) ?? [])
    .map((sentence) => toPoliteSentence(cleanText(sentence)))
    .filter((sentence) => sentence.length >= 24 && sentence.length <= 220)
    .filter((sentence) => !sentence.replace(/\s+/g, "").includes(headline.replace(/\s+/g, "")));
  if (!sentences.length) return stockName + " 관련 보도에서는 ‘" + headline + "’ 이슈가 핵심으로 부각됐습니다.";
  const first = sentences[0];
  const second = sentences.find((sentence) => sentence !== first && first.length + sentence.length <= 320);
  return second ? first + " " + second : first;
}

function newsCategory(value: string) {
  if (/실적|매출|영업이익|순이익|가이던스/iu.test(value)) return "실적";
  if (/규제|조사|소송|상장폐지|ETF|공매도/iu.test(value)) return "정책·수급";
  if (/투자|증설|CAPEX|공장|생산/iu.test(value)) return "투자·공급";
  if (/AI|반도체|메모리|HBM|DRAM|NAND|수요|가격/iu.test(value)) return "산업·수요";
  return "사업·시장";
}

function newsInvestmentPoint(value: string) {
  if (/실적|매출|영업이익|순이익|가이던스/iu.test(value)) return "다음 실적 발표에서 해당 흐름이 매출과 이익 수치로 확인되는지가 핵심입니다.";
  if (/규제|조사|소송|상장폐지|ETF|공매도/iu.test(value)) return "규제와 수급 불확실성이 밸류에이션과 거래량에 미치는 영향을 확인하셔야 합니다.";
  if (/투자|증설|CAPEX|공장|생산/iu.test(value)) return "투자 규모와 가동 시점뿐 아니라 감가상각과 수익성 훼손 여부를 함께 확인하셔야 합니다.";
  if (/AI|반도체|메모리|HBM|DRAM|NAND|수요|가격/iu.test(value)) return "제품 가격과 출하량 변화가 증권사의 이익 추정치에 반영되는지 확인하셔야 합니다.";
  return "보도의 사실관계가 실적이나 수급에 실제 영향을 주는지 후속 공시와 함께 확인하셔야 합니다.";
}

function newsScore(value: string) {
  let score = 0;
  if (/실적|매출|영업이익|가이던스/iu.test(value)) score += 5;
  if (/규제|소송|조사|상장폐지|공모/iu.test(value)) score += 4;
  if (/AI|반도체|메모리|HBM|수요|가격/iu.test(value)) score += 3;
  if (/투자|증설|CAPEX|수주/iu.test(value)) score += 2;
  return score;
}

function inferThemes(value: string) {
  return THEME_RULES.filter((rule) => rule.pattern.test(value)).map((rule) => rule.label);
}

function cleanHeadline(value: string) {
  return cleanText(value).replace(/(?:\.{2,}|…)+$/u, "").replace(/[.!?]+$/u, "").trim();
}

function cleanText(value: string) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function toPoliteSentence(value: string) {
  let sentence = cleanText(value);
  const replacements: [RegExp, string][] = [
    [/했다\.$/u, "했습니다."],
    [/됐다\.$/u, "됐습니다."],
    [/보인다\.$/u, "보입니다."],
    [/예상한다\.$/u, "예상합니다."],
    [/전망한다\.$/u, "전망합니다."],
    [/판단한다\.$/u, "판단합니다."],
    [/유지한다\.$/u, "유지합니다."],
    [/필요하다\.$/u, "필요합니다."],
    [/있다\.$/u, "있습니다."],
    [/없다\.$/u, "없습니다."],
    [/된다\.$/u, "됩니다."],
    [/이다\.$/u, "입니다."],
  ];
  for (const [pattern, replacement] of replacements) sentence = sentence.replace(pattern, replacement);
  return sentence;
}

function signedPercent(value: number) {
  return (value > 0 ? "+" : "") + value.toFixed(1) + "%";
}

function formatWon(value: number) {
  return Math.round(value).toLocaleString("ko-KR") + "원";
}

function unique<T>(values: T[]) {
  return [...new Set(values)];
}
