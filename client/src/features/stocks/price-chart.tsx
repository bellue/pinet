"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  HistogramSeries,
  type CandlestickData,
  type HistogramData,
  type ISeriesApi,
  type SeriesMarker,
  type Time,
} from "lightweight-charts";
import type { BrokerReport, CandlePoint } from "@/types/market";

const KOREA_OFFSET_SECONDS = 9 * 60 * 60;

export function PriceChart({
  data,
  currentPrice,
  reports = [],
  viewMode = "recent",
}: {
  data: CandlePoint[];
  currentPrice: number;
  reports?: BrokerReport[];
  viewMode?: "recent" | "fit";
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const lastCandleRef = useRef<CandlePoint | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const chart = createChart(container, {
      autoSize: true,
      height: 430,
      layout: { background: { type: ColorType.Solid, color: "#ffffff" }, textColor: "#71717a", fontFamily: "var(--font-geist-sans)" },
      localization: { locale: "ko-KR", timeFormatter: formatKoreanChartTime },
      grid: { vertLines: { color: "#f4f4f5" }, horzLines: { color: "#f4f4f5" } },
      rightPriceScale: { borderColor: "#e4e4e7", scaleMargins: { top: 0.08, bottom: 0.25 } },
      timeScale: { borderColor: "#e4e4e7", timeVisible: true, rightOffset: 4, minBarSpacing: 0.05 },
      crosshair: { vertLine: { color: "#a1a1aa", labelBackgroundColor: "#27272a" }, horzLine: { color: "#a1a1aa", labelBackgroundColor: "#27272a" } },
    });

    const candles = chart.addSeries(CandlestickSeries, {
      upColor: "#059669", downColor: "#e11d48", wickUpColor: "#059669", wickDownColor: "#e11d48", borderVisible: false, priceLineVisible: false, lastValueVisible: true,
    });
    candleSeriesRef.current = candles;
    lastCandleRef.current = data.at(-1) ?? null;
    const volume = chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "volume", priceLineVisible: false, lastValueVisible: false });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    candles.setData(data.map((item) => ({ time: toKoreanChartTime(item.time), open: item.open, high: item.high, low: item.low, close: item.close })) as CandlestickData[]);
    volume.setData(data.map((item) => ({ time: toKoreanChartTime(item.time), value: item.volume, color: item.close >= item.open ? "rgba(5,150,105,.28)" : "rgba(225,29,72,.25)" })) as HistogramData[]);

    const candleTimes = data.map((item) => item.time).filter((time): time is string => typeof time === "string");
    const reportMarkers = new Map<string, SeriesMarker<Time>>();
    reports.slice(0, 5).forEach((report) => {
      const candleTime = candleTimes.findLast((time) => time <= report.publishedAt);
      if (!candleTime || reportMarkers.has(candleTime)) return;
      reportMarkers.set(candleTime, {
        time: candleTime as Time,
        position: "aboveBar",
        color: "#2563eb",
        shape: "arrowDown",
        text: "리포트",
        id: `report:${report.id}`,
      });
    });
    const markers = [...reportMarkers.values()].sort((left, right) => String(left.time).localeCompare(String(right.time)));
    createSeriesMarkers(candles, markers);
    if (viewMode === "recent" && data.length > 100) {
      chart.timeScale().setVisibleLogicalRange({ from: data.length - 100, to: data.length + 3 });
    } else {
      chart.timeScale().fitContent();
    }

    const reportById = new Map(reports.map((report) => [report.id, report]));
    const getMarkerRoute = (objectId: unknown) => {
      if (typeof objectId !== "string" || !objectId.startsWith("report:")) return undefined;
      const report = reportById.get(objectId.slice("report:".length));
      return report ? `/reports?symbol=${report.symbol}&name=${encodeURIComponent(report.stockName)}` : undefined;
    };
    const handleClick = (event: { hoveredInfo?: { objectId?: unknown } }) => {
      const route = getMarkerRoute(event.hoveredInfo?.objectId);
      if (route) router.push(route);
    };
    const handleHover = (event: { hoveredInfo?: { objectId?: unknown } }) => {
      container.style.cursor = getMarkerRoute(event.hoveredInfo?.objectId) ? "pointer" : "crosshair";
    };
    chart.subscribeClick(handleClick);
    chart.subscribeCrosshairMove(handleHover);

    return () => {
      chart.unsubscribeClick(handleClick);
      chart.unsubscribeCrosshairMove(handleHover);
      candleSeriesRef.current = null;
      lastCandleRef.current = null;
      chart.remove();
    };
  }, [data, reports, router, viewMode]);

  useEffect(() => {
    const series = candleSeriesRef.current;
    const lastCandle = lastCandleRef.current;
    if (!series || !lastCandle || currentPrice <= 0) return;
    series.update({
      time: toKoreanChartTime(lastCandle.time),
      open: lastCandle.open,
      high: Math.max(lastCandle.high, currentPrice),
      low: Math.min(lastCandle.low, currentPrice),
      close: currentPrice,
    });
  }, [currentPrice]);

  return <div ref={containerRef} className="h-[430px] w-full" aria-label="주가 캔들 및 거래량 차트" />;
}

function toKoreanChartTime(time: CandlePoint["time"]): Time {
  return typeof time === "number" ? (time + KOREA_OFFSET_SECONDS) as Time : time as Time;
}

function formatKoreanChartTime(time: Time) {
  if (typeof time === "number") {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).format(new Date(time * 1000));
  }
  if (typeof time === "string") {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(time + "T00:00:00Z"));
  }
  return [time.year, String(time.month).padStart(2, "0"), String(time.day).padStart(2, "0")].join(".");
}
