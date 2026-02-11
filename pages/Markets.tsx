/**
 * 市场页面 - 缓存 + 静默更新优化版
 * 特性：
 * 1. 首次加载显示 loading，之后立即显示缓存数据
 * 2. 后台静默刷新，数据变化时无感更新
 * 3. 切换页面不再重新加载，流畅丝滑
 */
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Star, ChevronUp, ChevronDown } from 'lucide-react';
import {
  searchStocks,
  getRealtimeQuotes,
  Stock,
  RealtimeQuote,
  MicroTrendData,
} from '../services/marketApi';
import { getWatchlist, WatchlistItem, tokenManager } from '../services/api';
import { useMarketStore, selectUsMarket, selectHkMarket, selectMarketsLoading } from '../store';
import { StockListItem } from '../components/StockListItem';
import { useI18n } from '../i18n';
import { cn } from '../utils/cn';

const MarketsPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'market' | 'watchlist'>('market');
  const [market, setMarket] = useState<'US' | 'HK'>('US');
  const [searchKey, setSearchKey] = useState('');
  const [searchResults, setSearchResults] = useState<Stock[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  
  // 自选相关
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [watchlistQuotes, setWatchlistQuotes] = useState<Map<number, RealtimeQuote>>(new Map());
  const [watchlistLoading, setWatchlistLoading] = useState(false);

  // 列表排序：行情
  const [sortByMarket, setSortByMarket] = useState<'price' | 'changeRatio' | null>(null);
  const [sortOrderMarket, setSortOrderMarket] = useState<'asc' | 'desc'>('asc');
  // 列表排序：自选
  const [sortByWatchlist, setSortByWatchlist] = useState<'price' | 'changeRatio' | null>(null);
  const [sortOrderWatchlist, setSortOrderWatchlist] = useState<'asc' | 'desc'>('asc');

  // 主题：与 App 一致，从 localStorage 读取
  const [theme] = useState<'light' | 'dark'>(() =>
    (localStorage.getItem('nova_theme') || 'dark') as 'light' | 'dark'
  );
  
  const observerRef = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const currentMarketRef = useRef(market);

  // ========== 使用全局缓存 Store ==========
  const usMarket = useMarketStore(selectUsMarket);
  const hkMarket = useMarketStore(selectHkMarket);
  const globalLoading = useMarketStore(selectMarketsLoading);
  const { loadMarketStocks, loadMarketQuotes, marketsInitialized, isStale } = useMarketStore();
  
  // 当前市场缓存
  const currentCache = market === 'US' ? usMarket : hkMarket;
  const stocks = searchKey ? searchResults : currentCache.stocks;
  const quotes = currentCache.quotes;
  const trends = currentCache.trends;
  const total = currentCache.total;
  const hasMore = searchKey ? false : currentCache.hasMore;
  const loading = globalLoading && stocks.length === 0;

  // 行情列表排序后的数据
  const sortedStocks = useMemo(() => {
    if (!sortByMarket || stocks.length === 0) return stocks;
    const mult = sortOrderMarket === 'asc' ? 1 : -1;
    return [...stocks].sort((a, b) => {
      const qA = quotes.get(parseInt(a.code));
      const qB = quotes.get(parseInt(b.code));
      const vA = sortByMarket === 'price' ? (qA ? parseFloat(qA.close) : 0) : (qA ? parseFloat(qA.changeRatio) : 0);
      const vB = sortByMarket === 'price' ? (qB ? parseFloat(qB.close) : 0) : (qB ? parseFloat(qB.changeRatio) : 0);
      return (vA - vB) * mult;
    });
  }, [stocks, quotes, sortByMarket, sortOrderMarket]);

  // 自选列表排序后的数据
  const sortedWatchlist = useMemo(() => {
    if (!sortByWatchlist || watchlist.length === 0) return watchlist;
    const mult = sortOrderWatchlist === 'asc' ? 1 : -1;
    return [...watchlist].sort((a, b) => {
      const qA = watchlistQuotes.get(a.ticker_id);
      const qB = watchlistQuotes.get(b.ticker_id);
      const vA = sortByWatchlist === 'price' ? (qA ? parseFloat(qA.close) : 0) : (qA ? parseFloat(qA.changeRatio) : 0);
      const vB = sortByWatchlist === 'price' ? (qB ? parseFloat(qB.close) : 0) : (qB ? parseFloat(qB.changeRatio) : 0);
      return (vA - vB) * mult;
    });
  }, [watchlist, watchlistQuotes, sortByWatchlist, sortOrderWatchlist]);

  const toggleMarketSort = (field: 'price' | 'changeRatio') => {
    if (sortByMarket === field) {
      setSortOrderMarket(o => o === 'asc' ? 'desc' : 'asc');
    } else {
      setSortByMarket(field);
      setSortOrderMarket('asc');
    }
  };
  const toggleWatchlistSort = (field: 'price' | 'changeRatio') => {
    if (sortByWatchlist === field) {
      setSortOrderWatchlist(o => o === 'asc' ? 'desc' : 'asc');
    } else {
      setSortByWatchlist(field);
      setSortOrderWatchlist('asc');
    }
  };

  // 搜索
  const handleSearch = async (keyword: string) => {
    if (!keyword.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    try {
      setIsSearching(true);
      const results = await searchStocks(keyword);
      setSearchResults(results);

      // 加载搜索结果的行情
      if (results.length > 0) {
        const ids = results.map(s => s.code).join(',');
        loadMarketQuotes(market, ids, true);
      }
    } catch (error) {
      console.error('搜索失败:', error);
    } finally {
      setIsSearching(false);
    }
  };

  // 切换市场
  const handleMarketChange = (newMarket: 'US' | 'HK') => {
    if (newMarket === market) return;
    currentMarketRef.current = newMarket;
    setMarket(newMarket);
    setSearchKey('');
    setSearchResults([]);
    
    // 切换时立即检查是否需要加载数据
    const targetCache = newMarket === 'US' ? usMarket : hkMarket;
    const initialized = marketsInitialized.get(newMarket);
    const stale = isStale(targetCache.lastUpdated, 10000);
    
    if (!initialized || targetCache.stocks.length === 0) {
      // 首次加载或数据为空
      loadMarketStocks(newMarket, 1, false, false);
    } else if (stale) {
      // 数据过期，静默更新
      loadMarketStocks(newMarket, 1, false, true);
    }
  };

  // 下拉加载更多
  const handleLoadMore = useCallback(() => {
    if (loadingRef.current || !hasMore || searchKey) return;
    
    loadingRef.current = true;
    const nextPage = currentCache.page + 1;
    loadMarketStocks(market, nextPage, true, true).finally(() => {
      loadingRef.current = false;
    });
  }, [hasMore, searchKey, market, currentCache.page, loadMarketStocks]);

  // ========== 页面首次挂载时加载 ==========
  useEffect(() => {
    // 只在组件首次挂载时执行
    const initialized = marketsInitialized.get(market);
    if (!initialized || currentCache.stocks.length === 0) {
      loadMarketStocks(market, 1, false, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // 只在挂载时执行一次

  // 定时静默刷新行情（5秒）
  useEffect(() => {
    if (stocks.length === 0) return;

    const timer = setInterval(() => {
      const ids = stocks.map(s => s.code).join(',');
      loadMarketQuotes(market, ids, true);
    }, 5000);

    return () => clearInterval(timer);
  }, [stocks, market, loadMarketQuotes]);

  // 无限滚动
  useEffect(() => {
    if (!loadMoreRef.current) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          handleLoadMore();
        }
      },
      { threshold: 0.1 }
    );

    observerRef.current.observe(loadMoreRef.current);

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, [handleLoadMore]);

  // 搜索防抖
  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch(searchKey);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchKey]);

  // 加载自选列表
  const loadWatchlist = useCallback(async () => {
    if (!tokenManager.isLoggedIn()) {
      setWatchlist([]);
      return;
    }
    
    setWatchlistLoading(true);
    try {
      const res = await getWatchlist();
      if (res.code === 0 && res.data) {
        setWatchlist(res.data);
        
        // 获取自选股票的实时行情（使用 ticker_id）
        if (res.data.length > 0) {
          const tickerIds = res.data.map(w => w.ticker_id).join(',');
          const quotes = await getRealtimeQuotes(tickerIds);
          const quotesMap = new Map<number, RealtimeQuote>();
          quotes.forEach(q => quotesMap.set(q.tickerId, q));
          setWatchlistQuotes(quotesMap);
        }
      }
    } catch (e) {
      console.error('加载自选列表失败', e);
    } finally {
      setWatchlistLoading(false);
    }
  }, []);

  // 切换到自选 Tab 时加载数据
  useEffect(() => {
    if (activeTab === 'watchlist') {
      loadWatchlist();
    }
  }, [activeTab, loadWatchlist]);

  // 自选列表定时刷新行情
  useEffect(() => {
    if (activeTab !== 'watchlist' || watchlist.length === 0) return;
    
    const timer = setInterval(async () => {
      try {
        const tickerIds = watchlist.map(w => w.ticker_id).join(',');
        const quotes = await getRealtimeQuotes(tickerIds);
        const quotesMap = new Map<number, RealtimeQuote>();
        quotes.forEach(q => quotesMap.set(q.tickerId, q));
        setWatchlistQuotes(quotesMap);
      } catch (e) {
        console.error('刷新自选行情失败', e);
      }
    }, 5000);
    
    return () => clearInterval(timer);
  }, [activeTab, watchlist]);

  return (
    <div className="flex flex-col h-full bg-background">
      {/* 顶部 Tab 切换 + 搜索框同一行 */}
      <div className="sticky top-0 z-20 bg-background/80 backdrop-blur-xl">
        <div className="flex items-center gap-2 px-4 pt-3 pb-2">
          {/* 行情 Tab */}
          <button
            onClick={() => setActiveTab('market')}
            className={cn(
              "relative px-3 py-2 text-base font-semibold transition-colors",
              activeTab === 'market' ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t('markets.tabMarket')}
            {activeTab === 'market' && (
              <img src="/tabs.svg" alt="" className="absolute left-1/2 -translate-x-1/2 bottom-0 w-[18px] h-[6px]" />
            )}
          </button>
          {/* 自选 Tab */}
          <button
            onClick={() => setActiveTab('watchlist')}
            className={cn(
              "relative px-3 py-2 text-base font-semibold transition-colors",
              activeTab === 'watchlist' ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Star size={14} className="inline-block mr-1 -mt-0.5" />
            {t('markets.tabWatchlist')}
            {watchlist.length > 0 && activeTab !== 'watchlist' && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 bg-primary text-primary-foreground text-[10px] rounded-full flex items-center justify-center font-bold">
                {watchlist.length > 99 ? '99+' : watchlist.length}
              </span>
            )}
            {activeTab === 'watchlist' && (
              <img src="/tabs.svg" alt="" className="absolute left-1/2 -translate-x-1/2 bottom-0 w-[18px] h-[6px]" />
            )}
          </button>
          {/* 搜索框 - 仅行情 Tab 显示 */}
          {activeTab === 'market' && (
            <div className="flex-1 min-w-0 flex items-center rounded-3xl border border-border/50 bg-panel">
              <Search className="ml-3 text-muted-foreground flex-shrink-0" size={16} />
              <input
                type="text"
                placeholder={t('markets.searchPlaceholder')}
                value={searchKey}
                onChange={(e) => setSearchKey(e.target.value)}
                className="flex-1 min-w-0 bg-transparent px-2 py-2 text-sm focus:outline-none placeholder:text-muted-foreground/60"
              />
              {searchKey && (
                <button
                  type="button"
                  onClick={() => setSearchKey('')}
                  className="mr-2 w-5 h-5 rounded-full bg-muted-foreground/20 flex items-center justify-center text-muted-foreground hover:bg-muted-foreground/30"
                >
                  <span className="text-xs">✕</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 行情 Tab 内容：美股/港股切换 */}
        {activeTab === 'market' && (
          <div className={theme === 'light' ? "mb-2 bg-[#E0EAF8]" : "mb-2 bg-panel-alt"}>
            <div className="relative flex">
              <div
                className={cn(
                  "absolute top-1 bottom-1 w-[calc(50%-4px)] transition-all duration-300 ease-out",
                  market === 'US' ? "left-1" : "left-[calc(50%+2px)]"
                )}
              />
              <button
                onClick={() => handleMarketChange('US')}
                className={cn(
                  "relative flex-1 py-2.5 text-lg font-semibold transition-all z-10",
                  market === 'US' ? "text-[#2563EB]" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t('markets.usStock')}
                {market === 'US' && (
                  <span className="absolute rounded-full bottom-0 left-1/2 -translate-x-1/2 w-6 h-[4px] bg-[#2563EB]"></span>
                )}
              </button>
              <button
                onClick={() => handleMarketChange('HK')}
                className={cn(
                  "relative flex-1 py-2.5 text-lg font-semibold transition-all z-10",
                  market === 'HK' ? "text-[#2563EB]" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t('markets.hkStock')}
                {market === 'HK' && (
                  <span className="absolute rounded-full bottom-0 left-1/2 -translate-x-1/2 w-6 h-[4px] bg-[#2563EB]"></span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 行情列表 */}
      {activeTab === 'market' && (
        <div className="flex-1 overflow-y-auto mb-4 mr-4 ml-4 mt-2 rounded-[17.5px] bg-panel">
          {/* 表头：名称代码、图表、价格、涨跌幅 */}
          <div className="sticky top-0 z-10 grid grid-cols-[1fr_2fr_1fr_1fr] items-center gap-2 px-4 py-2.5 text-xs text-[#666666] font-medium border-b border-border/50 bg-panel">
            <div className="min-w-0">{t('markets.nameCode')}</div>
            <div className="w-16 text-center"></div>
            <div className="flex items-center gap-0.5 justify-end">
              <button type="button" onClick={() => toggleMarketSort('price')} className="flex items-center gap-0.5 hover:text-foreground">
                {t('markets.price')}
                <span className="inline-flex flex-col leading-none">
                  <ChevronUp size={12} className={cn(sortByMarket === 'price' && sortOrderMarket === 'asc' && 'text-primary')} />
                  <ChevronDown size={12} className={cn('-mt-1', sortByMarket === 'price' && sortOrderMarket === 'desc' && 'text-primary')} />
                </span>
              </button>
            </div>
            <div className="flex items-center gap-0.5 justify-end">
              <button type="button" onClick={() => toggleMarketSort('changeRatio')} className="flex items-center gap-0.5 hover:text-foreground">
                {t('markets.change')}
                <span className="inline-flex flex-col leading-none">
                  <ChevronUp size={12} className={cn(sortByMarket === 'changeRatio' && sortOrderMarket === 'asc' && 'text-primary')} />
                  <ChevronDown size={12} className={cn('-mt-1', sortByMarket === 'changeRatio' && sortOrderMarket === 'desc' && 'text-primary')} />
                </span>
              </button>
            </div>
          </div>
          {sortedStocks.map(stock => {
            const tickerId = parseInt(stock.code);
            const quote = quotes.get(tickerId);
            const trend = trends.get(tickerId);
            // 使用 market + code 作为唯一 key，避免 US/HK 股票 id 冲突
            const uniqueKey = `${market}-${stock.code}`;

            if (!quote) {
              return (
                <div key={uniqueKey} className="px-4 py-3 border-b border-border/30">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-muted animate-pulse" />
                    <div className="flex-1">
                      <div className="h-4 bg-muted rounded w-20 mb-1 animate-pulse" />
                      <div className="h-3 bg-muted rounded w-32 animate-pulse" />
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <StockListItem
                key={uniqueKey}
                stock={quote}
                miniChart={trend}
                onClick={() => navigate(`/trade/${stock.code}`)}
              />
            );
          })}

          {hasMore && !searchKey && (
            <div ref={loadMoreRef} className="py-4 text-center text-sm text-muted-foreground">
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                  <span>{t('common.loading')}</span>
                </div>
              ) : (
                t('markets.loadMore')
              )}
            </div>
          )}

          {!hasMore && stocks.length > 0 && (
            <div className="py-4 text-center text-sm text-muted-foreground">
              {t('markets.loadedAll', { count: stocks.length })}
            </div>
          )}

          {stocks.length === 0 && !loading && (
            <div className="py-20 text-center text-sm text-muted-foreground">
              {searchKey ? t('markets.noStocksFound') : t('markets.noData')}
            </div>
          )}
        </div>
      )}

      {/* 自选列表 */}
      {activeTab === 'watchlist' && (
        <div className="flex-1 overflow-y-auto pb-32 mr-4 ml-4 rounded-[17.5px] bg-panel">
          {watchlistLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-muted-foreground">{t('common.loading')}</span>
            </div>
          ) : !tokenManager.isLoggedIn() ? (
            <div className="py-20 flex flex-col items-center justify-center gap-4 px-6">
              <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
                <Star size={28} className="text-muted-foreground/50" />
              </div>
              <p className="text-sm text-muted-foreground text-center">{t('markets.loginToViewWatchlist')}</p>
              <button
                onClick={() => navigate('/login')}
                className="px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm active:scale-[0.98] transition-all"
              >
                {t('markets.goLogin')}
              </button>
            </div>
          ) : watchlist.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center gap-4 px-6">
              <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
                <Star size={28} className="text-muted-foreground/50" />
              </div>
              <p className="text-sm text-muted-foreground text-center">{t('markets.noWatchlist')}<br/>{t('markets.noWatchlistHint')}</p>
              <button
                onClick={() => setActiveTab('market')}
                className="px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-semibold text-sm active:scale-[0.98] transition-all"
              >
                {t('markets.browseMarket')}
              </button>
            </div>
          ) : (
            <>
              {/* 自选表头：名称代码、图表、价格、涨跌幅 */}
              <div className="sticky top-0 z-10 grid grid-cols-[1fr_2fr_1fr_1fr] items-center gap-2 px-4 py-2.5 text-xs text-[#666666] font-medium border-b border-border/50 bg-panel">
                <div className="min-w-0">{t('markets.nameCode')}</div>
                <div className="w-16 text-center">{t('markets.chart')}</div>
                <div className="flex items-center gap-0.5 justify-end">
                  <button type="button" onClick={() => toggleWatchlistSort('price')} className="flex items-center gap-0.5 hover:text-foreground">
                    {t('markets.price')}
                    <span className="inline-flex flex-col leading-none">
                      <ChevronUp size={12} className={cn(sortByWatchlist === 'price' && sortOrderWatchlist === 'asc' && 'text-primary')} />
                      <ChevronDown size={12} className={cn('-mt-1', sortByWatchlist === 'price' && sortOrderWatchlist === 'desc' && 'text-primary')} />
                    </span>
                  </button>
                </div>
                <div className="flex items-center gap-0.5 justify-end">
                  <button type="button" onClick={() => toggleWatchlistSort('changeRatio')} className="flex items-center gap-0.5 hover:text-foreground">
                    {t('markets.change')}
                    <span className="inline-flex flex-col leading-none">
                      <ChevronUp size={12} className={cn(sortByWatchlist === 'changeRatio' && sortOrderWatchlist === 'asc' && 'text-primary')} />
                      <ChevronDown size={12} className={cn('-mt-1', sortByWatchlist === 'changeRatio' && sortOrderWatchlist === 'desc' && 'text-primary')} />
                    </span>
                  </button>
                </div>
              </div>
              {sortedWatchlist.map(item => {
                const quote = watchlistQuotes.get(item.ticker_id);
                const isUp = quote ? parseFloat(quote.changeRatio) >= 0 : true;
                const logoUrl = `https://quotes-static.webullfintech.com/ticker-icon/${item.ticker_id}.png`;
                
                return (
                  <div
                    key={item.id}
                    onClick={() => navigate(`/trade/${item.ticker_id}`)}
                    className="grid grid-cols-[2fr_1fr_1fr_1fr] items-center gap-2 px-4 py-3 hover:bg-muted/30 active:bg-muted/50 transition-colors cursor-pointer border-b border-border"
                  >
                    {/* 名称代码列 */}
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={logoUrl}
                        alt={item.stock_code}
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
                        {item.stock_code[0]}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="font-bold text-sm">{item.stock_code}</div>
                        <div className="text-xs text-muted-foreground truncate">{item.stock_name || item.market}</div>
                      </div>
                    </div>
                    {/* 图表列（自选暂无微趋势数据，占位） */}
                    <div className="w-16 h-8 flex-shrink-0 flex items-center justify-center">
                      <div className="w-full h-full rounded bg-muted/40" />
                    </div>
                    {/* 价格列 */}
                    {quote ? (
                      <div className="font-mono font-medium text-sm text-right">
                        <span className={isUp ? 'text-trade-up' : 'text-trade-down'}>
                          ${parseFloat(quote.close).toFixed(2)}
                        </span>
                      </div>
                    ) : (
                      <div className="h-4 bg-muted rounded w-16 animate-pulse" />
                    )}
                    {/* 涨跌幅列 */}
                    {quote ? (
                      <div className="flex justify-end">
                        <span className={cn(
                          "text-xs font-medium px-1.5 py-0.5 rounded",
                          isUp ? "bg-trade-up text-white" : "bg-trade-down text-white"
                        )}>
                          {isUp ? '+' : ''}{(parseFloat(quote.changeRatio) * 100).toFixed(2)}%
                        </span>
                      </div>
                    ) : (
                      <div className="h-5 bg-muted rounded w-12 animate-pulse" />
                    )}
                  </div>
                );
              })}
              
              <div className="py-4 text-center text-sm text-muted-foreground">
                {t('markets.watchlistCount', { count: watchlist.length })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default MarketsPage;

