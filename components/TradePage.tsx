import React, { useState, useEffect } from 'react';
import { Ticker } from '../types';
import { cn, formatCurrency } from '../utils/cn';
import { ChevronDown, SlidersHorizontal, MoreHorizontal, Clock, TrendingUp } from 'lucide-react';
import { TradeKlineChart } from './TradeKlineChart';

interface TradePageProps {
  ticker: Ticker;
}

const PRICE_LEVELS = 8; // Number of asks/bids to show

export const TradePage: React.FC<TradePageProps> = ({ ticker }) => {
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [orderType, setOrderType] = useState<'limit' | 'market'>('limit');
  const [price, setPrice] = useState(ticker.price.toFixed(2));
  const [amount, setAmount] = useState('');
  
  // Update price when ticker changes externally (if user hasn't typed)
  useEffect(() => {
    // In a real app, you might want to only update this if the user asks for "Latest"
  }, [ticker.price]);

  // Mock Order Book Data
  const asks = Array.from({ length: PRICE_LEVELS }).map((_, i) => ({
    price: (ticker.price * (1 + (i + 1) * 0.0005)).toFixed(2),
    amount: (Math.random() * 2).toFixed(3),
    total: (Math.random() * 10).toFixed(2),
    depth: Math.random() * 100
  })).reverse();

  const bids = Array.from({ length: PRICE_LEVELS }).map((_, i) => ({
    price: (ticker.price * (1 - (i + 1) * 0.0005)).toFixed(2),
    amount: (Math.random() * 2).toFixed(3),
    total: (Math.random() * 10).toFixed(2),
    depth: Math.random() * 100
  }));

  const percentOptions = [25, 50, 75, 100];
  const [showChart, setShowChart] = useState(true);

  return (
    <div className="flex flex-col h-full bg-background text-foreground">
      {/* Header */}
      <header className="flex items-center justify-between px-4 h-12 border-b border-border/50 shrink-0">
        <div className="flex items-center gap-1 cursor-pointer">
            <h2 className="text-lg font-bold">{ticker.baseAsset}/<span className="text-sm text-muted-foreground">{ticker.quoteAsset}</span></h2>
            <ChevronDown size={16} className="text-muted-foreground" />
            <span className={cn("text-xs font-medium px-1.5 rounded ml-2", ticker.priceChangePercent >= 0 ? "text-trade-up bg-trade-up/10" : "text-trade-down bg-trade-down/10")}>
                {ticker.priceChangePercent >= 0 ? '+' : ''}{ticker.priceChangePercent.toFixed(2)}%
            </span>
        </div>
        <div className="flex items-center gap-4 text-muted-foreground">
            <button 
              onClick={() => setShowChart(!showChart)}
              className={cn("transition-colors", showChart && "text-primary")}
            >
              <TrendingUp size={20} />
            </button>
            <SlidersHorizontal size={20} />
            <MoreHorizontal size={20} />
        </div>
      </header>

      {/* 专业K线图区域（可折叠） */}
      {showChart && (
        <div className="px-3 py-3 border-b border-border/30">
          <TradeKlineChart 
            ticker={ticker.symbol} 
            symbol={ticker.baseAsset}
          />
        </div>
      )}

      {/* Main Trade Area */}
      <div className="flex flex-1 overflow-hidden">
        
        {/* Left Column: Form */}
        <div className="flex-1 p-4 pr-2 flex flex-col gap-5 border-r border-border/30">
            {/* Buy/Sell Tabs */}
            <div className="flex bg-muted/40 rounded-lg p-0.5">
                <button 
                    onClick={() => setSide('buy')}
                    className={cn("flex-1 py-1.5 text-sm font-bold rounded-md transition-all", side === 'buy' ? "bg-trade-up text-white shadow-sm" : "text-muted-foreground hover:text-foreground")}
                >
                    Buy
                </button>
                <button 
                     onClick={() => setSide('sell')}
                     className={cn("flex-1 py-1.5 text-sm font-bold rounded-md transition-all", side === 'sell' ? "bg-trade-down text-white shadow-sm" : "text-muted-foreground hover:text-foreground")}
                >
                    Sell
                </button>
            </div>

            {/* Order Type */}
            <div className="flex items-center justify-between text-sm font-medium">
                <div className="flex items-center gap-1 cursor-pointer">
                    <span>Limit Order</span>
                    <ChevronDown size={14} />
                </div>
            </div>

            {/* Inputs */}
            <div className="space-y-3">
                <div className="flex items-center bg-muted/30 border border-border rounded-lg px-3 h-10">
                    <span className="text-xs text-muted-foreground w-12">Price</span>
                    <input 
                        type="number" 
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        className="flex-1 bg-transparent text-right font-mono text-sm focus:outline-none" 
                    />
                    <span className="text-xs text-muted-foreground w-8 text-right">USDT</span>
                </div>
                <div className="flex items-center bg-muted/30 border border-border rounded-lg px-3 h-10">
                    <span className="text-xs text-muted-foreground w-12">Amount</span>
                    <input 
                        type="number" 
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="Min 0.01"
                        className="flex-1 bg-transparent text-right font-mono text-sm focus:outline-none" 
                    />
                    <span className="text-xs text-muted-foreground w-8 text-right">{ticker.baseAsset}</span>
                </div>
                
                {/* Total estimate */}
                <div className="flex items-center bg-muted/30 border border-border rounded-lg px-3 h-10">
                    <span className="text-xs text-muted-foreground w-12">Total</span>
                    <input 
                        readOnly
                        value={amount && price ? (parseFloat(amount) * parseFloat(price)).toFixed(2) : ''}
                        placeholder="0.00"
                        className="flex-1 bg-transparent text-right font-mono text-sm focus:outline-none text-muted-foreground" 
                    />
                    <span className="text-xs text-muted-foreground w-8 text-right">USDT</span>
                </div>
            </div>

            {/* Percentage Slider / Buttons */}
            <div className="flex justify-between gap-1">
                {percentOptions.map(p => (
                    <button key={p} className="flex-1 py-1 bg-muted/30 rounded text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                        {p}%
                    </button>
                ))}
            </div>

            {/* Available */}
            <div className="flex justify-between items-center text-[11px] text-muted-foreground font-medium">
                <span>Avail</span>
                <span>1,245.92 USDT</span>
            </div>

            {/* Action Button */}
            <button className={cn(
                "w-full py-3 rounded-lg font-bold text-white text-base mt-2 active:scale-[0.98] transition-transform shadow-lg",
                side === 'buy' ? "bg-trade-up shadow-trade-up/20" : "bg-trade-down shadow-trade-down/20"
            )}>
                {side === 'buy' ? 'Buy' : 'Sell'} {ticker.baseAsset}
            </button>
        </div>

        {/* Right Column: Order Book */}
        <div className="w-[42%] p-2 pl-1 flex flex-col gap-1 text-[11px] font-mono">
            <div className="flex justify-between text-[10px] text-muted-foreground mb-1 px-1">
                <span>Price</span>
                <span>Amount</span>
            </div>
            
            {/* Asks */}
            <div className="flex flex-col justify-end gap-[1px]">
                {asks.map((ask, i) => (
                    <div key={i} className="flex justify-between relative px-1 h-5 items-center cursor-pointer hover:bg-muted/50" onClick={() => setPrice(ask.price)}>
                        <span className="text-trade-down relative z-10">{ask.price}</span>
                        <span className="text-foreground/70 relative z-10">{ask.amount}</span>
                        <div className="absolute top-0 bottom-0 right-0 bg-trade-down/10 z-0 transition-all duration-500" style={{ width: `${ask.depth}%` }}></div>
                    </div>
                ))}
            </div>

            {/* Current Price */}
            <div className={cn("text-center py-2 text-lg font-bold my-1 flex items-center justify-center gap-1", ticker.priceChangePercent >= 0 ? "text-trade-up" : "text-trade-down")}>
                {ticker.price.toFixed(2)}
                <span className="text-[10px] opacity-70">≈${ticker.price.toFixed(2)}</span>
            </div>

            {/* Bids */}
            <div className="flex flex-col gap-[1px]">
                {bids.map((bid, i) => (
                    <div key={i} className="flex justify-between relative px-1 h-5 items-center cursor-pointer hover:bg-muted/50" onClick={() => setPrice(bid.price)}>
                        <span className="text-trade-up relative z-10">{bid.price}</span>
                        <span className="text-foreground/70 relative z-10">{bid.amount}</span>
                        <div className="absolute top-0 bottom-0 right-0 bg-trade-up/10 z-0 transition-all duration-500" style={{ width: `${bid.depth}%` }}></div>
                    </div>
                ))}
            </div>
        </div>
      </div>

      {/* Bottom: Open Orders (Minimally visible) */}
      <div className="flex-1 bg-background border-t border-border/50 p-4">
        <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm">Open Orders (0)</h3>
            <Clock size={14} className="text-muted-foreground" />
        </div>
        <div className="flex flex-col items-center justify-center h-20 text-muted-foreground/40 gap-2">
            <div className="w-8 h-8 rounded-full border border-dashed border-current"></div>
            <span className="text-xs">No Open Orders</span>
        </div>
      </div>
    </div>
  );
};
