import React from 'react';
import { RealtimeQuote, MicroTrendData } from '../services/marketApi';
import { RealMiniChart } from './RealMiniChart';

interface StockListItemProps {
  stock: RealtimeQuote;
  miniChart?: MicroTrendData;
  onClick: () => void;
}

export const StockListItem: React.FC<StockListItemProps> = ({ stock, miniChart, onClick }) => {
  const change = parseFloat(stock.change);
  const changeRatio = parseFloat(stock.changeRatio);
  const price = parseFloat(stock.close);
  const isUp = change >= 0;

  // Logo URL
  const logoUrl = `https://quotes-static.webullfintech.com/ticker-icon/${stock.tickerId}.png`;

  return (
    <div
      onClick={onClick}
      className="grid grid-cols-[2fr_1fr_1fr_1fr] items-center gap-2 px-4 py-3 hover:bg-muted/30 active:bg-muted/50 transition-colors cursor-pointer border-b border-border"
    >
      {/* 名称代码列 */}
      <div className="flex items-center gap-2 min-w-0">
        <img
          src={logoUrl}
          alt={stock.symbol}
          loading="lazy"
          className="w-10 h-10 rounded-full flex-shrink-0 bg-muted object-cover"
          onError={(e) => {
            const target = e.currentTarget;
            target.style.display = 'none';
            const fallback = target.nextElementSibling as HTMLElement;
            if (fallback) fallback.style.display = 'flex';
          }}
        />
        <div
          className="w-10 h-10 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center text-sm font-bold text-primary flex-shrink-0 border border-primary/20"
          style={{ display: 'none' }}
        >
          {stock.symbol[0]}
        </div>
        <div className="flex flex-col min-w-0">
          <div className="font-bold text-sm">{stock.symbol}</div>
          <div className="text-xs text-muted-foreground truncate">{stock.name}</div>
        </div>
      </div>

      {/* 图表列 */}
      <div className="w-16 h-8 flex-shrink-0 flex items-center justify-center">
        {miniChart && miniChart.data && miniChart.data.length > 0 ? (
          <RealMiniChart data={miniChart} isUp={isUp} />
        ) : (
          <div className="w-full h-full rounded bg-muted/40" />
        )}
      </div>

      {/* 价格列 */}
      <div className="font-mono font-medium text-sm text-right">
        <span className={isUp ? 'text-trade-up' : 'text-trade-down'}>
          ${price < 1 ? price.toFixed(4) : price.toFixed(2)}
        </span>
      </div>

      {/* 涨跌幅列 */}
      <div className="flex justify-end">
        <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${isUp ? 'bg-trade-up text-white' : 'bg-trade-down text-white'}`}>
          {isUp ? '+' : ''}{changeRatio.toFixed(2)}%
        </span>
      </div>
    </div>
  );
};

