import React, { useEffect, useRef } from 'react';
import { createChart, ColorType, IChartApi, ISeriesApi } from 'lightweight-charts';

interface MiniChartProps {
  data: number[];
  color: string;
  isUp: boolean;
  width?: number;
}

export const MiniChart: React.FC<MiniChartProps> = ({ data, color, isUp, width = 80 }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Line"> | null>(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        attributionLogo: false,
      },
      width: width,
      height: 32,
      rightPriceScale: { visible: false },
      leftPriceScale: { visible: false },
      timeScale: { visible: false },
      grid: {
        vertLines: { visible: false },
        horzLines: { visible: false },
      },
      handleScroll: false,
      handleScale: false,
      crosshair: {
        vertLine: { visible: false },
        horzLine: { visible: false },
      },
    });

    const lineSeries = chart.addLineSeries({
      color: color,
      lineWidth: 2,
      crosshairMarkerVisible: false,
      priceLineVisible: false,
    });

    const chartData = data.map((val, idx) => ({ time: idx as any, value: val }));
    lineSeries.setData(chartData);
    chart.timeScale().fitContent();

    chartRef.current = chart;
    seriesRef.current = lineSeries;

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, [width]); 

  // Efficiently update data without destroying chart
  useEffect(() => {
    if (seriesRef.current && chartRef.current) {
        const chartData = data.map((val, idx) => ({ time: idx as any, value: val }));
        seriesRef.current.setData(chartData);
        seriesRef.current.applyOptions({ color });
        // Optional: fit content again if range changes drastically
        // chartRef.current.timeScale().fitContent();
    }
  }, [data, color]);

  return <div ref={chartContainerRef} className="opacity-90" />;
};