/**
 * 市场数据全局缓存存储
 * 实现 stale-while-revalidate 策略：
 * 1. 首次加载：显示 loading，加载完成后缓存
 * 2. 再次访问：立即显示缓存数据，后台静默更新
 * 3. 数据变化：只有真正变化时才更新 UI
 */
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { getMarketOverview, StockTicker } from '../services/webullApi';
import {
  getStockList,
  getRealtimeQuotes,
  getMicroTrend,
  Stock,
  RealtimeQuote,
  MicroTrendData,
} from '../services/marketApi';

// ========== 类型定义 ==========

// 首页 Ticker 格式
export interface HomeTicker {
  symbol: string;
  name: string;
  price: number;
  priceChangePercent: number;
  volume: number;
  history: number[];
  tickerId: number;
  logo?: string;
}

// 市场页面数据缓存
interface MarketPageCache {
  stocks: Stock[];
  quotes: Map<number, RealtimeQuote>;
  trends: Map<number, MicroTrendData>;
  page: number;
  total: number;
  hasMore: boolean;
  lastUpdated: number;
}

interface MarketStore {
  // ========== 首页数据 ==========
  homeData: HomeTicker[];
  homeMicroTrends: Map<number, number[]>;
  homeLastUpdated: number;
  homeLoading: boolean;
  homeInitialized: boolean; // 是否已首次加载

  // ========== 市场页面数据 ==========
  usMarket: MarketPageCache;
  hkMarket: MarketPageCache;
  marketsLoading: boolean;
  marketsInitialized: Map<'US' | 'HK', boolean>;

  // ========== 首页方法 ==========
  loadHomeData: (silent?: boolean) => Promise<void>;
  loadHomeMicroTrends: (ids: string) => Promise<void>;
  updateHomeMicroTrend: (tickerId: number, data: number[]) => void;

  // ========== 市场页面方法 ==========
  loadMarketStocks: (market: 'US' | 'HK', page: number, append?: boolean, silent?: boolean) => Promise<void>;
  loadMarketQuotes: (market: 'US' | 'HK', ids: string, silent?: boolean) => Promise<void>;
  resetMarket: (market: 'US' | 'HK') => void;

  // ========== 工具方法 ==========
  isStale: (lastUpdated: number, maxAge?: number) => boolean;
}

// 获取股票Logo
const getStockLogo = (tickerId: number): string => {
  return `https://quotes-static.webullfintech.com/ticker-icon/${tickerId}.png`;
};

// 转换 Webull 数据到 HomeTicker
const convertToHomeTicker = (stock: StockTicker): HomeTicker => {
  const price = parseFloat(stock.close) || 0;
  const changeRatio = parseFloat(stock.changeRatio) || 0;
  return {
    symbol: stock.symbol,
    name: stock.name,
    price,
    priceChangePercent: changeRatio * 100,
    volume: parseFloat(stock.volume) || 0,
    history: [],
    tickerId: stock.tickerId,
    logo: getStockLogo(stock.tickerId),
  };
};

// 解析 MiniK 线数据
const parseMicroTrendData = (data: string[]): number[] => {
  if (!data || data.length === 0) return [];
  return data.map(d => {
    const parts = d.split(',');
    return parseFloat(parts[1]) || 0;
  }).filter(v => v > 0);
};

// 数据对比：检查数组是否相同
const arraysEqual = <T>(a: T[], b: T[], compareFn: (x: T, y: T) => boolean): boolean => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (!compareFn(a[i], b[i])) return false;
  }
  return true;
};

// 对比 HomeTicker 是否有变化
const homeTickerEqual = (a: HomeTicker, b: HomeTicker): boolean => {
  return (
    a.tickerId === b.tickerId &&
    a.price === b.price &&
    a.priceChangePercent === b.priceChangePercent &&
    a.volume === b.volume
  );
};

// 创建空的市场缓存
const createEmptyMarketCache = (): MarketPageCache => ({
  stocks: [],
  quotes: new Map(),
  trends: new Map(),
  page: 0,
  total: 0,
  hasMore: true,
  lastUpdated: 0,
});

// ========== Store ==========

export const useMarketStore = create<MarketStore>()(
  subscribeWithSelector((set, get) => ({
    // 首页初始状态
    homeData: [],
    homeMicroTrends: new Map(),
    homeLastUpdated: 0,
    homeLoading: false,
    homeInitialized: false,

    // 市场页面初始状态
    usMarket: createEmptyMarketCache(),
    hkMarket: createEmptyMarketCache(),
    marketsLoading: false,
    marketsInitialized: new Map([['US', false], ['HK', false]]),

    // 检查数据是否过期（默认 30 秒）
    isStale: (lastUpdated: number, maxAge: number = 30000) => {
      return Date.now() - lastUpdated > maxAge;
    },

    // ========== 首页数据加载 ==========
    loadHomeData: async (silent = false) => {
      const state = get();
      
      // 如果有缓存且不是静默更新，跳过 loading 状态
      if (!silent && state.homeData.length === 0) {
        set({ homeLoading: true });
      }

      try {
        const marketData = await getMarketOverview();
        
        const allStocks: HomeTicker[] = [];
        const seen = new Set<number>();
        
        const addStock = (s: StockTicker) => {
          if (s.tickerId && !seen.has(s.tickerId)) {
            seen.add(s.tickerId);
            allStocks.push(convertToHomeTicker(s));
          }
        };
        
        marketData.gainers.forEach(addStock);
        marketData.losers.forEach(addStock);
        marketData.actives.forEach(addStock);
        
        if (allStocks.length > 0) {
          const currentData = get().homeData;
          
          // 数据对比：只有真正变化时才更新
          const hasChange = !arraysEqual(currentData, allStocks, homeTickerEqual);
          
          if (hasChange || currentData.length === 0) {
            set({
              homeData: allStocks,
              homeLastUpdated: Date.now(),
              homeInitialized: true,
            });
          }
        }
      } catch (error) {
        console.error('加载首页市场数据失败:', error);
      } finally {
        set({ homeLoading: false });
      }
    },

    // 加载首页 MiniK 线
    loadHomeMicroTrends: async (ids: string) => {
      try {
        const trends = await getMicroTrend(ids);
        set(state => {
          const next = new Map(state.homeMicroTrends);
          trends.forEach((t: MicroTrendData) => {
            const priceData = parseMicroTrendData(t.data);
            if (priceData.length > 0) {
              // 对比数据是否变化
              const current = next.get(t.tickerId);
              if (!current || !arraysEqual(current, priceData, (a, b) => a === b)) {
                next.set(t.tickerId, priceData);
              }
            }
          });
          return { homeMicroTrends: next };
        });
      } catch (error) {
        console.error('加载 MiniK 线失败:', error);
      }
    },

    // 更新单个 MiniK 线
    updateHomeMicroTrend: (tickerId: number, data: number[]) => {
      set(state => {
        const next = new Map(state.homeMicroTrends);
        next.set(tickerId, data);
        return { homeMicroTrends: next };
      });
    },

    // ========== 市场页面数据加载 ==========
    loadMarketStocks: async (market: 'US' | 'HK', page: number, append = false, silent = false) => {
      const state = get();
      const cacheKey = market === 'US' ? 'usMarket' : 'hkMarket';
      const cache = state[cacheKey];
      
      // 如果有缓存且不是静默更新，跳过 loading
      if (!silent && cache.stocks.length === 0) {
        set({ marketsLoading: true });
      }

      try {
        const result = await getStockList(market, page, 20);
        
        set(state => {
          const currentCache = state[cacheKey];
          let newStocks: typeof result.list;
          
          if (append) {
            // 合并并去重（使用 code 作为唯一标识）
            const existingCodes = new Set(currentCache.stocks.map(s => s.code));
            const uniqueNewStocks = result.list.filter(s => !existingCodes.has(s.code));
            newStocks = [...currentCache.stocks, ...uniqueNewStocks];
          } else {
            newStocks = result.list;
          }
          
          return {
            [cacheKey]: {
              ...currentCache,
              stocks: newStocks,
              page,
              total: result.total,
              hasMore: result.list.length === 20,
              lastUpdated: Date.now(),
            },
            marketsInitialized: new Map(state.marketsInitialized).set(market, true),
          };
        });

        // 加载行情数据
        if (result.list.length > 0) {
          const ids = result.list.map(s => s.code).join(',');
          get().loadMarketQuotes(market, ids, true);
        }
      } catch (error) {
        console.error('加载股票列表失败:', error);
      } finally {
        set({ marketsLoading: false });
      }
    },

    // 加载市场页面行情
    loadMarketQuotes: async (market: 'US' | 'HK', ids: string, silent = false) => {
      const cacheKey = market === 'US' ? 'usMarket' : 'hkMarket';

      try {
        const [quoteData, trendData] = await Promise.all([
          getRealtimeQuotes(ids),
          getMicroTrend(ids).catch(() => []),
        ]);

        set(state => {
          const currentCache = state[cacheKey];
          
          // 合并行情数据
          const newQuotes = new Map(currentCache.quotes);
          quoteData.forEach(q => {
            const current = newQuotes.get(q.tickerId);
            // 只有价格变化时才更新
            if (!current || current.close !== q.close || current.changeRatio !== q.changeRatio) {
              newQuotes.set(q.tickerId, q);
            }
          });

          // 合并 MiniK 线数据
          const newTrends = new Map(currentCache.trends);
          trendData.forEach(t => newTrends.set(t.tickerId, t));

          return {
            [cacheKey]: {
              ...currentCache,
              quotes: newQuotes,
              trends: newTrends,
              lastUpdated: Date.now(),
            },
          };
        });
      } catch (error) {
        console.error('加载行情数据失败:', error);
      }
    },

    // 重置市场数据
    resetMarket: (market: 'US' | 'HK') => {
      const cacheKey = market === 'US' ? 'usMarket' : 'hkMarket';
      set(state => ({
        [cacheKey]: createEmptyMarketCache(),
        marketsInitialized: new Map(state.marketsInitialized).set(market, false),
      }));
    },
  }))
);

// ========== 选择器（性能优化）==========

// 首页数据选择器
export const selectHomeData = (state: MarketStore) => state.homeData;
export const selectHomeMicroTrends = (state: MarketStore) => state.homeMicroTrends;
export const selectHomeLoading = (state: MarketStore) => state.homeLoading;
export const selectHomeInitialized = (state: MarketStore) => state.homeInitialized;

// 市场页面选择器
export const selectUsMarket = (state: MarketStore) => state.usMarket;
export const selectHkMarket = (state: MarketStore) => state.hkMarket;
export const selectMarketsLoading = (state: MarketStore) => state.marketsLoading;

