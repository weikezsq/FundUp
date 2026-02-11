import React, { useRef, useEffect, memo } from 'react';
import { Ticker } from '../types';
import { MiniChart } from './MiniChart';
import { cn, formatCompactNumber } from '../utils/cn';

interface MarketRowProps {
  item: Ticker;
  style: React.CSSProperties;
  onClick: (ticker: Ticker) => void;
}

// Separate component for price to isolate flash logic
const PriceCell = ({ price }: { price: number }) => {
  const prevPrice = useRef(price);
  const flashRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (flashRef.current) {
      if (price > prevPrice.current) {
        flashRef.current.classList.add('bg-trade-up/20', 'text-trade-up');
        setTimeout(() => flashRef.current?.classList.remove('bg-trade-up/20', 'text-trade-up'), 300);
      } else if (price < prevPrice.current) {
        flashRef.current.classList.add('bg-trade-down/20', 'text-trade-down');
        setTimeout(() => flashRef.current?.classList.remove('bg-trade-down/20', 'text-trade-down'), 300);
      }
    }
    prevPrice.current = price;
  }, [price]);

  return (
    <div 
      ref={flashRef}
      className="font-mono font-medium text-[15px] transition-colors duration-300 px-1 py-0.5 rounded"
    >
      {price < 1 ? price.toFixed(6) : price.toFixed(2)}
    </div>
  );
};

export const MarketRow = memo(({ item, style, onClick }: MarketRowProps) => {
  const isUp = item.priceChangePercent >= 0;

  return (
    <div 
        style={style} 
        onClick={() => onClick(item)}
        className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 active:bg-muted/50 cursor-pointer border-b border-border/40"
    >
      <div className="flex items-center gap-3 w-[140px]">
        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-muted-foreground shrink-0">
          {item.baseAsset[0]}
        </div>
        <div className="flex flex-col">
          <span className="font-bold text-sm text-foreground">{item.baseAsset}</span>
          <span className="text-[10px] text-muted-foreground flex items-center gap-1">
             Vol {formatCompactNumber(item.volume)}
          </span>
        </div>
      </div>

      <div className="flex-1 flex justify-center">
         <div className="hidden sm:block">
            <MiniChart data={item.history} color={isUp ? '#2DBD85' : '#F6465D'} isUp={isUp} />
         </div>
      </div>

      <div className="flex flex-col items-end w-[100px]">
        <PriceCell price={item.price} />
        <div className={cn(
            "text-[11px] font-medium px-1.5 py-0.5 rounded flex items-center justify-end w-[60px]",
            isUp ? "bg-trade-up text-white" : "bg-trade-down text-white"
        )}>
          {isUp ? '+' : ''}{item.priceChangePercent.toFixed(2)}%
        </div>
      </div>
    </div>
  );
}, (prev, next) => {
  // Custom comparison to only re-render if visible data changes significantly
  return (
    prev.item.price === next.item.price && 
    prev.item.volume === next.item.volume &&
    prev.style.top === next.style.top // Virtual scroll position
  );
});
