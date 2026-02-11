import { Ticker, Candle } from '../types';

// Seed data
const TOKENS = [
  { s: 'BTC', n: 'Bitcoin' }, { s: 'ETH', n: 'Ethereum' }, { s: 'SOL', n: 'Solana' },
  { s: 'XRP', n: 'Ripple' }, { s: 'BNB', n: 'BNB' }, { s: 'ADA', n: 'Cardano' },
  { s: 'DOGE', n: 'Dogecoin' }, { s: 'AVAX', n: 'Avalanche' }, { s: 'TRX', n: 'Tron' },
  { s: 'DOT', n: 'Polkadot' }, { s: 'MATIC', n: 'Polygon' }, { s: 'LTC', n: 'Litecoin' },
  { s: 'SHIB', n: 'Shiba Inu' }, { s: 'UNI', n: 'Uniswap' }, { s: 'LINK', n: 'Chainlink' },
  { s: 'ATOM', n: 'Cosmos' }, { s: 'XLM', n: 'Stellar' }, { s: 'BCH', n: 'Bitcoin Cash' },
  { s: 'ALGO', n: 'Algorand' }, { s: 'NEAR', n: 'NEAR' }, { s: 'FIL', n: 'Filecoin' },
  { s: 'SUI', n: 'Sui' }, { s: 'APT', n: 'Aptos' }, { s: 'ARB', n: 'Arbitrum' },
  { s: 'OP', n: 'Optimism' }, { s: 'LDO', n: 'Lido' }, { s: 'QNT', n: 'Quant' },
  { s: 'ICP', n: 'Internet Computer' }, { s: 'HBAR', n: 'Hedera' }, { s: 'VET', n: 'VeChain' }
];

const generateInitialData = (): Ticker[] => {
  return TOKENS.map(t => {
    const basePrice = Math.random() * 1000 + 10;
    return {
      symbol: `${t.s}USDT`,
      baseAsset: t.s,
      quoteAsset: 'USDT',
      price: basePrice,
      priceChangePercent: (Math.random() * 10) - 5,
      volume: Math.random() * 100000000,
      history: Array.from({ length: 20 }, () => basePrice + (Math.random() * 10 - 5))
    };
  });
};

export const MOCK_DATA = generateInitialData();

// Simulate live updates
export const subscribeToTicker = (
  callback: (data: Ticker[]) => void
) => {
  const interval = setInterval(() => {
    // Update 5 random tokens every tick
    const indices = Array.from({ length: 5 }, () => Math.floor(Math.random() * MOCK_DATA.length));
    
    indices.forEach(idx => {
      const item = MOCK_DATA[idx];
      const change = (Math.random() - 0.5) * (item.price * 0.02); // 2% volatility
      const newPrice = item.price + change;
      
      item.price = newPrice;
      item.priceChangePercent += (Math.random() - 0.5);
      
      // Update history for sparkline
      item.history.shift();
      item.history.push(newPrice);
    });

    callback([...MOCK_DATA]);
  }, 1000); // 1 second update rate

  return () => clearInterval(interval);
};

export const generateCandles = (count: number = 100): Candle[] => {
  const candles: Candle[] = [];
  let price = 50000;
  const now = new Date();
  
  for (let i = 0; i < count; i++) {
    const time = new Date(now.getTime() - (count - i) * 86400000);
    const volatility = price * 0.02;
    const open = price;
    const close = price + (Math.random() - 0.5) * volatility;
    const high = Math.max(open, close) + Math.random() * volatility * 0.5;
    const low = Math.min(open, close) - Math.random() * volatility * 0.5;
    
    candles.push({
      time: time.toISOString().split('T')[0],
      open,
      high,
      low,
      close,
    });
    price = close;
  }
  return candles;
};
