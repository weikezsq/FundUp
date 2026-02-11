import React, { useEffect, useRef, useState } from 'react';
import { createChart, IChartApi, ISeriesApi, ColorType, CandlestickData, HistogramData } from 'lightweight-charts';
import { getKline, KlineData } from '../services/marketApi';

interface TradeKlineChartProps {
  ticker: string;  // tickerId
  symbol: string;  // 股票代码
}

const PERIOD_OPTIONS = [
  { label: '分时', value: 'm1' },
  { label: '日线', value: 'd1' },
  { label: '周线', value: 'w1' },
  { label: '月线', value: 'mth1' },
];

export const TradeKlineChart: React.FC<TradeKlineChartProps> = ({ ticker, symbol }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const [period, setPeriod] = useState('d1');
  const [loading, setLoading] = useState(false);

  // 初始化图表
  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 350,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#9ca3af',
      },
      grid: {
        vertLines: { color: 'rgba(42, 46, 57, 0.3)' },
        horzLines: { color: 'rgba(42, 46, 57, 0.3)' },
      },
      crosshair: {
        mode: 1,
        vertLine: {
          color: 'rgba(156, 163, 175, 0.5)',
          width: 1,
          style: 3,
        },
        horzLine: {
          color: 'rgba(156, 163, 175, 0.5)',
          width: 1,
          style: 3,
        },
      },
      rightPriceScale: {
        borderColor: 'rgba(197, 203, 206, 0.2)',
      },
      timeScale: {
        borderColor: 'rgba(197, 203, 206, 0.2)',
        timeVisible: true,
        secondsVisible: false,
        barSpacing: 8,              // K线间距
        minBarSpacing: 4,           // 最小间距（缩放时）
        rightOffset: 5,             // 右侧留白
      },
      handleScroll: {
        mouseWheel: true,           // 鼠标滚轮缩放
        pressedMouseMove: true,     // 按住拖动
        horzTouchDrag: true,        // 水平触摸拖动
        vertTouchDrag: false,       // 禁止垂直触摸拖动
      },
      handleScale: {
        axisPressedMouseMove: true, // 按住坐标轴缩放
        mouseWheel: true,           // 鼠标滚轮缩放
        pinch: true,                // 双指缩放
      },
    });

    chartRef.current = chart;

    // 创建蜡烛图
    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00c853',
      downColor: '#ff1744',
      borderUpColor: '#00c853',
      borderDownColor: '#ff1744',
      wickUpColor: '#00c853',
      wickDownColor: '#ff1744',
    });
    candleSeriesRef.current = candleSeries;

    // 创建成交量柱状图
    const volumeSeries = chart.addHistogramSeries({
      color: '#26a69a',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: '',
    });
    volumeSeriesRef.current = volumeSeries;

    // 成交量在底部20%区域
    chart.priceScale('').applyOptions({
      scaleMargins: {
        top: 0.8,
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
      if (!candleSeriesRef.current || !volumeSeriesRef.current || !ticker) return;

      setLoading(true);
      try {
        const result = await getKline(ticker, period, 500);

        if (result.data && result.data.length > 0) {
          // 转换为lightweight-charts格式
          const candleData: CandlestickData[] = result.data.map((item: KlineData) => ({
            time: item.timestamp as any,
            open: item.open,
            high: item.high,
            low: item.low,
            close: item.close,
          }));

          const volumeData: HistogramData[] = result.data.map((item: KlineData) => ({
            time: item.timestamp as any,
            value: item.volume,
            color: item.close >= item.open ? 'rgba(0, 200, 83, 0.4)' : 'rgba(255, 23, 68, 0.4)',
          }));

          candleSeriesRef.current.setData(candleData);
          volumeSeriesRef.current.setData(volumeData);

          // 滚动到最新数据，只显示最近60-80根K线
          if (chartRef.current && candleData.length > 0) {
            const timeScale = chartRef.current.timeScale();
            // 设置可见范围为最近25根K线左右
            const visibleBars = 45;
            const from = candleData.length > visibleBars 
              ? candleData[candleData.length - visibleBars].time 
              : candleData[0].time;
            const to = candleData[candleData.length - 1].time;
            timeScale.setVisibleRange({ from, to } as any);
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
    <div className="w-full bg-background/50 rounded-lg overflow-hidden">
      {/* 周期切换 */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border/30">
        <div className="flex gap-1">
          {PERIOD_OPTIONS.map(option => (
            <button
              key={option.value}
              onClick={() => setPeriod(option.value)}
              className={`px-3 py-1 rounded text-xs font-medium transition-all ${
                period === option.value
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="text-xs text-muted-foreground">
          {symbol}
        </div>
      </div>

      {/* K线图 */}
      <div className="relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <div className="text-xs text-muted-foreground">加载K线数据...</div>
            </div>
          </div>
        )}
        <div ref={chartContainerRef} className="w-full" />
      </div>
    </div>
  );
};

