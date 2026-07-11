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
import type { CandlePoint } from "@/types/market";

export function PriceChart({ data, currentPrice }: { data: CandlePoint[]; currentPrice: number }) {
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
      grid: { vertLines: { color: "#f4f4f5" }, horzLines: { color: "#f4f4f5" } },
      rightPriceScale: { borderColor: "#e4e4e7", scaleMargins: { top: 0.08, bottom: 0.25 } },
      timeScale: { borderColor: "#e4e4e7", timeVisible: true, rightOffset: 4 },
      crosshair: { vertLine: { color: "#a1a1aa", labelBackgroundColor: "#27272a" }, horzLine: { color: "#a1a1aa", labelBackgroundColor: "#27272a" } },
    });

    const candles = chart.addSeries(CandlestickSeries, {
      upColor: "#059669", downColor: "#e11d48", wickUpColor: "#059669", wickDownColor: "#e11d48", borderVisible: false, priceLineVisible: false, lastValueVisible: true,
    });
    candleSeriesRef.current = candles;
    lastCandleRef.current = data.at(-1) ?? null;
    const volume = chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "volume", priceLineVisible: false, lastValueVisible: false });
    chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });

    candles.setData(data.map((item) => ({ time: item.time as Time, open: item.open, high: item.high, low: item.low, close: item.close })) as CandlestickData[]);
    volume.setData(data.map((item) => ({ time: item.time as Time, value: item.volume, color: item.close >= item.open ? "rgba(5,150,105,.28)" : "rgba(225,29,72,.25)" })) as HistogramData[]);

    const markerIndexes = [Math.max(5, data.length - 52), Math.max(10, data.length - 24), Math.max(15, data.length - 8)];
    const labels = ["실적", "목표가↑", "공시"];
    const markerIds = ["event:earnings", "event:target-price", "event:disclosure"];
    const markers: SeriesMarker<Time>[] = markerIndexes.map((index, markerIndex) => ({
      time: data[index].time as Time,
      position: markerIndex === 1 ? "aboveBar" : "belowBar",
      color: markerIndex === 1 ? "#2563eb" : "#d97706",
      shape: markerIndex === 1 ? "arrowDown" : "circle",
      text: labels[markerIndex],
      id: markerIds[markerIndex],
    }));
    createSeriesMarkers(candles, markers);
    chart.timeScale().fitContent();

    const routeByMarker: Record<string, string> = {
      "event:earnings": "/news",
      "event:target-price": "/reports",
      "event:disclosure": "/news",
    };
    const getMarkerRoute = (objectId: unknown) => typeof objectId === "string" ? routeByMarker[objectId] : undefined;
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
  }, [data, router]);

  useEffect(() => {
    const series = candleSeriesRef.current;
    const lastCandle = lastCandleRef.current;
    if (!series || !lastCandle || currentPrice <= 0) return;
    series.update({
      time: lastCandle.time as Time,
      open: lastCandle.open,
      high: Math.max(lastCandle.high, currentPrice),
      low: Math.min(lastCandle.low, currentPrice),
      close: currentPrice,
    });
  }, [currentPrice]);

  return <div ref={containerRef} className="h-[430px] w-full" aria-label="주가 캔들 및 거래량 차트" />;
}
