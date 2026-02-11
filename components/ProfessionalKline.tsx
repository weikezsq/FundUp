import React, { useEffect, useRef, useState } from 'react';
import { createChart, IChartApi, ISeriesApi, ColorType } from 'lightweight-charts';
import { getKline, KlineData } from '../services/marketApi';

interface ProfessionalKlineProps {
  ticker: string;
  initialType?: string;
}

const PERIOD_OPTIONS = [
  { label: '日线', value: 'd1' },
  { label: '周线', value: 'w1' },
  { label: '月线', value: 'mth1' },
  { label: '季线', value: 'mth3' },
  { label: '年线', value: 'y1' },
];

export const ProfessionalKline: React.FC<ProfessionalKlineProps> = ({ 
  ticker, 
  initialType = 'd1' 
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const [period, setPeriod] = useState(initialType);
  const [loading, setLoading] = useState(true);

  // 初始化图表
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 400,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#999',
      },
      grid: {
        vertLines: { color: 'rgba(42, 46, 57, 0.5)' },
        horzLines: { color: 'rgba(42, 46, 57, 0.5)' },
      },
      crosshair: {
        mode: 1,
      },
      rightPriceScale: {
        borderColor: 'rgba(197, 203, 206, 0.4)',
      },
      timeScale: {
        borderColor: 'rgba(197, 203, 206, 0.4)',
        timeVisible: true,
        secondsVisible: false,
      },
    });

    chartRef.current = chart;

    // 蜡烛图
    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00c853',
      downColor: '#ff1744',
      borderUpColor: '#00c853',
      borderDownColor: '#ff1744',
      wickUpColor: '#00c853',
      wickDownColor: '#ff1744',
    });
    candleSeriesRef.current = candleSeries;

    // 成交量
    const volumeSeries = chart.addHistogramSeries({
      color: '#26a69a',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: '',
    });
    volumeSeriesRef.current = volumeSeries;

    chart.priceScale('').applyOptions({
      scaleMargins: {
        top: 0.7,
        bottom: 0,
      },
    });

    // 响应式
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, []);

  // 加载K线数据
  useEffect(() => {
    const loadData = async () => {
      if (!candleSeriesRef.current || !volumeSeriesRef.current) return;

      setLoading(true);
      try {
        const result = await getKline(ticker, period, 800);

        if (result.data && result.data.length > 0) {
          // 转换为lightweight-charts格式
          const candleData = result.data.map((item: KlineData) => ({
            time: item.timestamp as any,
            open: item.open,
            high: item.high,
            low: item.low,
            close: item.close,
          }));

          const volumeData = result.data.map((item: KlineData) => ({
            time: item.timestamp as any,
            value: item.volume,
            color: item.close >= item.open ? 'rgba(0, 200, 83, 0.5)' : 'rgba(255, 23, 68, 0.5)',
          }));

          candleSeriesRef.current.setData(candleData);
          volumeSeriesRef.current.setData(volumeData);

          // 自适应显示
          if (chartRef.current) {
            chartRef.current.timeScale().fitContent();
          }
        }
      } catch (error) {
        console.error('加载K线失败:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [ticker, period]);

  return (
    <div className="w-full">
      {/* 周期切换 */}
      <div className="flex gap-2 mb-3 px-4">
        {PERIOD_OPTIONS.map(option => (
          <button
            key={option.value}
            onClick={() => setPeriod(option.value)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
              period === option.value
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted/50 text-muted-foreground hover:bg-muted'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* K线图 */}
      <div className="relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 z-10">
            <div className="text-sm text-muted-foreground">加载中...</div>
          </div>
        )}
        <div ref={chartContainerRef} className="w-full" />
      </div>
    </div>
  );
};

