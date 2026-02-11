import React, { useState, useEffect, useRef } from 'react';
import { Sheet } from 'react-modal-sheet';
import { createChart, ColorType } from 'lightweight-charts';
import { Ticker, Candle } from '../types';
import { cn, formatCurrency } from '../utils/cn';
import { generateCandles } from '../services/mockMarket';
import { Loader2, ArrowUp, ArrowDown, Bot } from 'lucide-react';

interface DetailSheetProps {
  isOpen: boolean;
  onClose: () => void;
  ticker: Ticker | null;
}

export const DetailSheet: React.FC<DetailSheetProps> = ({ isOpen, onClose, ticker }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [candles, setCandles] = useState<Candle[]>([]);

  useEffect(() => {
    if (isOpen) {
      // Simulate fetch delay
      setTimeout(() => {
        setCandles(generateCandles(100));
      }, 300);
    }
  }, [isOpen, ticker?.symbol]);

  useEffect(() => {
    if (!chartContainerRef.current || candles.length === 0 || !isOpen) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: '#9ca3af',
        attributionLogo: false,
      },
      width: chartContainerRef.current.clientWidth,
      height: 300,
      grid: {
        vertLines: { color: 'rgba(42, 46, 57, 0.05)' },
        horzLines: { color: 'rgba(42, 46, 57, 0.05)' },
      },
    });

    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#2DBD85',
      downColor: '#F6465D',
      borderVisible: false,
      wickUpColor: '#2DBD85',
      wickDownColor: '#F6465D',
    });

    candlestickSeries.setData(candles);
    chart.timeScale().fitContent();

    const handleResize = () => {
      if (chartContainerRef.current) {
        chart.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [candles, isOpen]);

  if (!ticker) return null;

  const isUp = ticker.priceChangePercent >= 0;

  return (
    <Sheet isOpen={isOpen} onClose={onClose} snapPoints={[0.85]}>
      <Sheet.Container>
        <Sheet.Header />
        <Sheet.Content>
            <div className="p-6 h-full flex flex-col overflow-y-auto no-scrollbar">
                {/* Header Info */}
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">{ticker.baseAsset}/<span className="text-muted-foreground text-lg">{ticker.quoteAsset}</span></h2>
                        <div className={cn("flex items-center gap-1 font-mono text-xl font-medium mt-1", isUp ? "text-trade-up" : "text-trade-down")}>
                            {formatCurrency(ticker.price)}
                            <span className="text-sm px-1.5 py-0.5 rounded-sm bg-muted/50 ml-2">
                                {ticker.priceChangePercent > 0 ? '+' : ''}{ticker.priceChangePercent.toFixed(2)}%
                            </span>
                        </div>
                    </div>
                    <div className="flex flex-col items-end text-xs text-muted-foreground gap-1">
                        <span>24h Vol</span>
                        <span className="font-mono text-foreground font-medium">{(ticker.volume / 1000000).toFixed(2)}M</span>
                    </div>
                </div>

                {/* Gemini Insight Banner */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 p-4 rounded-xl mb-6 border border-blue-100 dark:border-blue-800 flex items-start gap-3">
                    <div className="bg-blue-600 p-2 rounded-lg text-white">
                        <Bot size={18} />
                    </div>
                    <div>
                        <h3 className="font-semibold text-sm text-blue-900 dark:text-blue-100">AI Market Insight</h3>
                        <p className="text-xs text-blue-700 dark:text-blue-300 mt-1 leading-relaxed">
                            {ticker.baseAsset} shows strong momentum. Recent volume spikes suggest institutional interest. Resistance at {formatCurrency(ticker.price * 1.05)}.
                        </p>
                    </div>
                </div>

                {/* Chart Area */}
                <div className="w-full h-[300px] mb-6 relative">
                    {candles.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                            <Loader2 className="animate-spin" />
                        </div>
                    )}
                    <div ref={chartContainerRef} className="w-full h-full" />
                </div>

                {/* Order Book Mock */}
                <div className="flex-1">
                    <h3 className="text-sm font-semibold mb-3 text-muted-foreground uppercase">Order Book</h3>
                    <div className="flex gap-4 text-xs font-mono">
                        <div className="flex-1">
                            <div className="flex justify-between mb-1 text-muted-foreground"><span>Bid</span><span>Amt</span></div>
                            {Array.from({length: 5}).map((_, i) => (
                                <div key={i} className="flex justify-between py-1 text-trade-up relative overflow-hidden">
                                    <span className="z-10 relative">{(ticker.price * (1 - (i+1)*0.001)).toFixed(2)}</span>
                                    <span className="text-foreground z-10 relative">{(Math.random() * 5).toFixed(3)}</span>
                                    <div className="absolute right-0 top-0 bottom-0 bg-trade-up/10" style={{width: `${Math.random() * 100}%`}} />
                                </div>
                            ))}
                        </div>
                        <div className="flex-1">
                            <div className="flex justify-between mb-1 text-muted-foreground"><span>Ask</span><span>Amt</span></div>
                            {Array.from({length: 5}).map((_, i) => (
                                <div key={i} className="flex justify-between py-1 text-trade-down relative overflow-hidden">
                                    <span className="z-10 relative">{(ticker.price * (1 + (i+1)*0.001)).toFixed(2)}</span>
                                    <span className="text-foreground z-10 relative">{(Math.random() * 5).toFixed(3)}</span>
                                    <div className="absolute right-0 top-0 bottom-0 bg-trade-down/10" style={{width: `${Math.random() * 100}%`}} />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-6 grid grid-cols-2 gap-3 pb-safe">
                    <button className="bg-trade-up text-white py-3.5 rounded-lg font-bold text-lg active:scale-[0.98] transition-transform">Buy</button>
                    <button className="bg-trade-down text-white py-3.5 rounded-lg font-bold text-lg active:scale-[0.98] transition-transform">Sell</button>
                </div>
            </div>
        </Sheet.Content>
      </Sheet.Container>
      <Sheet.Backdrop />
    </Sheet>
  );
};
