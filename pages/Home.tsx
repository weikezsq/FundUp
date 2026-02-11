/**
 * 首页 - 缓存 + 静默更新优化版
 * 特性：
 * 1. 首次加载显示 loading，之后立即显示缓存数据
 * 2. 后台静默刷新，数据变化时无感更新
 * 3. 切换页面不再重新加载，流畅丝滑
 */
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAccountSummary, AccountSummary, tokenManager, getAnnouncements, Announcement, getUnreadCount } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';
import { useMarketStore, selectHomeData, selectHomeMicroTrends, selectHomeLoading, selectHomeInitialized, HomeTicker } from '../store';
import { useI18n } from '../i18n';
import { cn } from '../utils/cn';
import { 
  Search, Eye, MessageCircle, X, FileText,
  Gift, ShieldCheck, Globe, Copy, Grid, MoreHorizontal,
  Bell, ScanLine, ChevronRight, Flame, TrendingUp, TrendingDown, EyeOff, User, Loader2, Rocket, Sun, Moon
} from 'lucide-react';
import chongzhiSvg from '../static/chongzhi.svg';
import tixianSvg from '../static/tixian.svg';
import zhangdanSvg from '../static/zhangdan.svg';
import kefuSvg from '../static/kefu.svg';
import labaSvg from '../static/laba.svg';
import maskGroupSvg from '../static/Mask_group.png';

// 使用 store 中的 HomeTicker 类型
type Ticker = HomeTicker;


// 快捷操作按钮
const ActionButton = ({ icon: Icon, label, onClick }: { icon: any, label: string, onClick?: () => void }) => (
  <button onClick={onClick} className="flex flex-col items-center gap-2 group w-full">
    <div className="w-11 h-11 rounded-full bg-muted/60 flex items-center justify-center text-foreground transition-all group-active:scale-95 group-active:bg-muted group-hover:bg-primary/10 group-hover:text-primary">
      <Icon size={20} strokeWidth={2} />
    </div>
    <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground transition-colors whitespace-nowrap">{label}</span>
  </button>
);

// 搜索弹窗组件
interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  stocks: Ticker[];
  onSelect: (ticker: Ticker) => void;
}

const SearchModal: React.FC<SearchModalProps> = ({ open, onClose, stocks, onSelect }) => {
  const [keyword, setKeyword] = useState('');
  const [searching, setSearching] = useState(false);
  const { t } = useI18n();
  
  const filteredStocks = useMemo(() => {
    if (!keyword.trim()) return stocks.slice(0, 20);
    const kw = keyword.toUpperCase();
    return stocks.filter(s => 
      s.symbol.toUpperCase().includes(kw) || 
      s.name.toUpperCase().includes(kw)
    ).slice(0, 20);
  }, [keyword, stocks]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-panel-alt animate-in fade-in duration-200">
      {/* 搜索头部 */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border/50">
        <div className="flex-1 h-10 bg-muted/60 rounded-full flex items-center px-4 gap-2">
          <Search size={18} className="text-muted-foreground" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t('home.searchPlaceholder')}
            className="flex-1 bg-transparent text-sm focus:outline-none"
            autoFocus
          />
          {keyword && (
            <button onClick={() => setKeyword('')} className="text-muted-foreground">
              <X size={16} />
            </button>
          )}
        </div>
        <button onClick={onClose} className="text-sm font-medium text-primary px-2">
          {t('common.cancel')}
        </button>
      </div>

      {/* 热门搜索 */}
      {!keyword && (
        <div className="px-4 py-3">
          <h3 className="text-xs font-bold text-muted-foreground mb-3">{t('home.hotStocks')}</h3>
          <div className="flex flex-wrap gap-2">
            {['AAPL', 'TSLA', 'NVDA', 'MSFT', 'GOOGL', 'AMZN', 'META', 'AMD'].map(symbol => (
              <button
                key={symbol}
                onClick={() => setKeyword(symbol)}
                className="px-3 py-1.5 bg-muted/50 rounded-full text-xs font-medium hover:bg-muted"
              >
                {symbol}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 搜索结果 */}
      <div className="flex-1 overflow-y-auto">
        {filteredStocks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
            <Search size={40} className="opacity-30 mb-3" />
            <p className="text-sm">{t('home.noResults')}</p>
          </div>
        ) : (
          filteredStocks.map(stock => (
            <div
              key={stock.tickerId}
              onClick={() => { onSelect(stock); onClose(); }}
              className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 active:bg-muted/50 cursor-pointer border-b border-border/30"
            >
              <div className="flex items-center gap-3">
                <img
                  src={stock.logo}
                  alt={stock.symbol}
                  className="w-9 h-9 rounded-full bg-muted"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
                <div>
                  <div className="font-bold text-sm">{stock.symbol}</div>
                  <div className="text-xs text-muted-foreground truncate max-w-[180px]">{stock.name}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-bold text-sm tabular-nums">${stock.price.toFixed(2)}</div>
                <div className={cn(
                  "text-xs font-semibold tabular-nums",
                  stock.priceChangePercent >= 0 ? "text-trade-up" : "text-trade-down"
                )}>
                  {stock.priceChangePercent >= 0 ? '+' : ''}{stock.priceChangePercent.toFixed(2)}%
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// MiniChart组件
const MiniChart = ({ data, color, isUp, width = 80 }: { data: number[], color: string, isUp: boolean, width?: number }) => {
  const height = 32;
  const padding = 2;
  
  if (!data || data.length < 2) {
    // 显示占位符
    return (
      <div className="w-full h-full bg-muted/30 rounded animate-pulse" style={{ width, height }} />
    );
  }
  
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  
  const points = data.map((v, i) => {
    const x = padding + (i / (data.length - 1)) * (width - padding * 2);
    const y = height - padding - ((v - min) / range) * (height - padding * 2);
    return `${x},${y}`;
  }).join(' ');
  
  const gradientId = `gradient-${isUp ? 'up' : 'down'}-${Math.random().toString(36).substr(2, 9)}`;
  
  return (
    <svg width={width} height={height} className="overflow-visible">
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={`${padding},${height} ${points} ${width - padding},${height}`}
        fill={`url(#${gradientId})`}
      />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

// 股票Logo组件（与Markets页面一致）
const StockLogo = ({ symbol, logo, size = 36 }: { symbol: string, logo?: string, size?: number }) => {
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <img
        src={logo}
        alt={symbol}
        loading="lazy"
        className="rounded-full bg-muted object-cover"
        style={{ width: size, height: size }}
        onError={(e) => {
          // Logo加载失败时显示首字母
          const target = e.currentTarget;
          target.style.display = 'none';
          const fallback = target.nextElementSibling as HTMLElement;
          if (fallback) fallback.style.display = 'flex';
        }}
      />
      <div
        className="rounded-full bg-gradient-to-br from-primary/20 to-primary/10 items-center justify-center text-xs font-bold text-primary border border-primary/20"
        style={{ width: size, height: size, display: 'none' }}
      >
        {symbol.slice(0, 2)}
      </div>
    </div>
  );
};

// 高亮卡片（市场亮点：涨幅榜/成交量/跌幅榜）
const HighlightCard = ({ title, icon: Icon, colorClass, data, onClick }: { 
  title: string, 
  icon: any, 
  colorClass: string, 
  data: Ticker, 
  onClick: () => void 
}) => {
  const isUp = data.priceChangePercent >= 0;

  return (
    <div 
      onClick={onClick}
      className="bg-panel-alt rounded-[17.5px] border border-[rgba(238,241,246,0.2)] w-[150px] shrink-0 p-3 flex flex-col justify-between shadow-sm active:scale-95 transition-all relative overflow-hidden group snap-start cursor-pointer"
    >
      <div className={cn("absolute -right-6 -top-6 w-20 h-20 blur-2xl opacity-[0.08] rounded-full pointer-events-none transition-opacity group-hover:opacity-20", isUp ? "bg-trade-up" : "bg-trade-down")} />

      {/* 顶部：图标 + 标签（涨幅榜/成交量/跌幅榜） */}
      <div className="flex items-center gap-1.5 mb-2 relative z-10">
        <Icon size={12} className={colorClass} />
        <span className={cn("text-[10px] font-bold uppercase tracking-wider", colorClass)}>{title}</span>
      </div>

      {/* 股票代码：使用 text-foreground 随主题切换，避免浅色主题下白字不可见 */}
      <div className="font-bold text-sm text-foreground truncate mb-1 relative z-10">
        {data.symbol}
      </div>

      {/* 价格与涨跌幅 */}
      <div className="flex items-baseline gap-1.5 flex-wrap relative z-10">
        <span className="text-xs font-mono font-medium text-[#64748B]">${data.price.toFixed(2)}</span>
        <span className={cn("text-[10px] font-bold tabular-nums", isUp ? "text-trade-up" : "text-trade-down")}>
          {isUp ? '+' : ''}{data.priceChangePercent.toFixed(2)}%
        </span>
      </div>

      {/* 底部迷你图 */}
      <div className="h-[32px] w-full relative z-10 mt-2 flex justify-end">
        <MiniChart data={data.history} color={isUp ? '#2DBD85' : '#F6465D'} isUp={isUp} width={126} />
      </div>
    </div>
  );
};

// Tab按钮
const MarketTab = ({ active, id, label, onClick }: { active: string, id: string, label: React.ReactNode, onClick: (id: any) => void }) => (
  <button 
    onClick={() => onClick(id)}
    className={cn(
      "flex flex-col items-center gap-1 px-3 py-2 min-w-[60px] transition-all relative",
      active === id ? "text-foreground font-bold" : "text-muted-foreground font-medium hover:text-foreground/80"
    )}
  >
    <span className="text-[13px] whitespace-nowrap">{label}</span>
    {active === id && (
      <div className="w-4 h-0.5 bg-primary rounded-full absolute bottom-0" />
    )}
  </button>
);

// 股票行（懒加载）
interface MarketRowProps {
  item: Ticker;
  onClick: (item: Ticker) => void;
  onVisible?: (tickerId: number) => void;
}

const MarketRow: React.FC<MarketRowProps> = ({ item, onClick, onVisible }) => {
  const isUp = item.priceChangePercent >= 0;
  const rowRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!onVisible) return;
    
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onVisible(item.tickerId);
          observer.disconnect();
        }
      },
      { rootMargin: '50px' }
    );
    
    if (rowRef.current) {
      observer.observe(rowRef.current);
    }
    
    return () => observer.disconnect();
  }, [item.tickerId, onVisible]);
  
  return (
    <div 
      ref={rowRef}
      onClick={() => onClick(item)}
      className="flex items-center justify-between px-4 py-3 hover:bg-muted/30 active:bg-muted/50 cursor-pointer transition-colors border-b border-border/80"
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <StockLogo symbol={item.symbol} logo={item.logo} size={36} />
        <div className="min-w-0">
          <div className="font-bold text-sm text-foreground">{item.symbol}</div>
          <div className="text-[11px] text-muted-foreground truncate max-w-[120px]">{item.name}</div>
        </div>
      </div>
      
      <div className="w-[80px] h-[32px] mx-2">
        <MiniChart data={item.history} color={isUp ? '#2DBD85' : '#F6465D'} isUp={isUp} width={80} />
      </div>
      
      <div className="text-right min-w-[90px]">
        <div className="font-bold text-sm tabular-nums text-foreground">${item.price.toFixed(2)}</div>
        <div className={cn(
          "text-xs font-semibold tabular-nums",
          isUp ? "text-trade-up" : "text-trade-down"
        )}>
          {isUp ? '+' : ''}{item.priceChangePercent.toFixed(2)}%
        </div>
      </div>
    </div>
  );
};

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  
  // ========== 使用全局缓存 Store ==========
  const homeData = useMarketStore(selectHomeData);
  const microTrends = useMarketStore(selectHomeMicroTrends);
  const loading = useMarketStore(selectHomeLoading);
  const initialized = useMarketStore(selectHomeInitialized);
  const { loadHomeData, loadHomeMicroTrends, isStale, homeLastUpdated } = useMarketStore();
  
  const pendingTrends = useRef<Set<number>>(new Set());
  
  const [showBalance, setShowBalance] = useState(true);
  const [listTab, setListTab] = useState<'hot'|'gainers'|'losers'|'vol'>('hot');
  
  // 搜索弹窗状态
  const [showSearch, setShowSearch] = useState(false);
  
  // 账户资产汇总（后端计算）
  const [accountSummary, setAccountSummary] = useState<AccountSummary | null>(null);
  
  // 公告数据
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [currentAnnouncementIndex, setCurrentAnnouncementIndex] = useState(0);
  
  // 未读消息数量
  const [unreadCount, setUnreadCount] = useState(0);
  
  // 主题状态（默认 dark）
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  
  const { user } = useAuthStore();
  const { t } = useI18n();
  const userInitial = user?.nickname?.charAt(0) || user?.phone?.charAt(0) || user?.email?.charAt(0) || 'N';

  // 初始化主题
  useEffect(() => {
    const savedTheme = (localStorage.getItem('nova_theme') || 'dark') as 'light' | 'dark';
    setTheme(savedTheme);
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(savedTheme);
  }, []);

  // 切换主题
  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(newTheme);
    localStorage.setItem('nova_theme', newTheme);
  };

  // 主文字色随主题：light 用 #020817，dark 用 #FFFFFF，避免浅色主题下白字不可见
  const primaryTextColor = theme === 'light' ? '#020817' : '#FFFFFF';

  // 加载账户资产汇总（后端计算）
  useEffect(() => {
    const loadAccountData = async () => {
      if (!tokenManager.isLoggedIn()) return;
      
      try {
        // 获取后端计算好的资产汇总数据
        const res = await getAccountSummary();
        if (res.code === 0 && res.data) {
          setAccountSummary(res.data);
        }
      } catch (e) {
        console.error('加载账户数据失败:', e);
      }
    };
    
    loadAccountData();
    // 每5秒刷新一次账户数据
    const timer = setInterval(loadAccountData, 5000);
    return () => clearInterval(timer);
  }, []);

  // 加载未读消息数量
  useEffect(() => {
    const loadUnreadCount = async () => {
      if (!tokenManager.isLoggedIn()) return;
      
      try {
        const res = await getUnreadCount();
        if (res.code === 0 && res.data) {
          setUnreadCount(res.data.count);
        }
      } catch (e) {
        console.error('加载未读消息数量失败:', e);
      }
    };
    
    loadUnreadCount();
    // 每10秒刷新一次未读消息数量
    const timer = setInterval(loadUnreadCount, 10000);
    return () => clearInterval(timer);
  }, []);

  // 加载公告数据
  useEffect(() => {
    const loadAnnouncements = async () => {
      try {
        const res = await getAnnouncements(1, 10);
        if (res.code === 0 && res.data?.list) {
          setAnnouncements(res.data.list.filter(a => a.status === 1));
        }
      } catch (e) {
        console.error('加载公告失败:', e);
      }
    };
    loadAnnouncements();
  }, []);

  // 公告轮播
  useEffect(() => {
    if (announcements.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentAnnouncementIndex(prev => (prev + 1) % announcements.length);
    }, 5000); // 5秒切换一次
    return () => clearInterval(timer);
  }, [announcements.length]);

  // ========== 首页数据加载（缓存 + 静默更新）==========
  useEffect(() => {
    // 首次加载 或 数据过期时加载
    if (!initialized) {
      // 首次加载，显示 loading
      loadHomeData(false);
    } else if (isStale(homeLastUpdated, 5000)) {
      // 数据过期，静默更新（不显示 loading）
      loadHomeData(true);
    }
    
    // 后台定时静默刷新（5秒间隔，不显示 loading）
    const timer = setInterval(() => {
      loadHomeData(true);
    }, 5000);
    
    return () => clearInterval(timer);
  }, [initialized, isStale, homeLastUpdated, loadHomeData]);

  // 首批加载 MiniK 线
  useEffect(() => {
    if (homeData.length > 0 && microTrends.size === 0) {
      const firstBatch = homeData.slice(0, 10).map(s => s.tickerId).join(',');
      loadHomeMicroTrends(firstBatch);
    }
  }, [homeData, microTrends.size, loadHomeMicroTrends]);

  // 懒加载 MiniK 线（批量请求）
  const handleRowVisible = useCallback((tickerId: number) => {
    if (microTrends.has(tickerId) || pendingTrends.current.has(tickerId)) return;
    
    pendingTrends.current.add(tickerId);
    
    // 批量请求（100ms 内的请求合并）
    setTimeout(() => {
      const batch = Array.from(pendingTrends.current).slice(0, 20);
      if (batch.length > 0) {
        loadHomeMicroTrends(batch.join(','));
        batch.forEach(id => pendingTrends.current.delete(id));
      }
    }, 100);
  }, [microTrends, loadHomeMicroTrends]);

  // 合并 MiniK 线数据到 ticker
  const tickersWithHistory = useMemo(() => {
    return homeData.map(t => ({
      ...t,
      history: microTrends.get(t.tickerId) || t.history,
    }));
  }, [homeData, microTrends]);

  const displayedList = useMemo(() => {
    if (tickersWithHistory.length === 0) return [];
    let sorted = [...tickersWithHistory];
    switch(listTab) {
      case 'gainers':
        return sorted.sort((a, b) => b.priceChangePercent - a.priceChangePercent).slice(0, 15);
      case 'losers':
        return sorted.sort((a, b) => a.priceChangePercent - b.priceChangePercent).slice(0, 15);
      case 'vol':
        return sorted.sort((a, b) => b.volume - a.volume).slice(0, 15);
      case 'hot':
      default:
        return sorted.sort((a, b) => (b.volume * Math.abs(b.priceChangePercent)) - (a.volume * Math.abs(a.priceChangePercent))).slice(0, 15);
    }
  }, [tickersWithHistory, listTab]);

  const topGainer = useMemo(() => tickersWithHistory.length > 0 ? [...tickersWithHistory].sort((a, b) => b.priceChangePercent - a.priceChangePercent)[0] : null, [tickersWithHistory]);
  const topVol = useMemo(() => tickersWithHistory.length > 0 ? [...tickersWithHistory].sort((a, b) => b.volume - a.volume)[0] : null, [tickersWithHistory]);
  const topLoser = useMemo(() => tickersWithHistory.length > 0 ? [...tickersWithHistory].sort((a, b) => a.priceChangePercent - b.priceChangePercent)[0] : null, [tickersWithHistory]);

  const handleSelectTicker = (ticker: Ticker) => {
    navigate(`/trade/${ticker.tickerId}`);
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto no-scrollbar pb-32">
      {/* Top Header */}
      <div className="sticky top-0 z-20 bg-background/80 backdrop-blur-md px-4 pt-4 flex items-center gap-3 border-b border-transparent transition-all">
        <div className="shrink-0 cursor-pointer active:opacity-70 transition-opacity" onClick={() => navigate('/profile')}>
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg shadow-lg shadow-primary/30">
            N
          </div>
        </div>

        <div 
          onClick={() => setShowSearch(true)}
          className={cn("flex-1 h-9 rounded-full flex items-center px-3 gap-2 text-muted-foreground cursor-pointer active:scale-[0.98] transition-all hover:bg-muted", theme === 'light' ? 'text-[#020817]' : 'text-white', theme === 'light' ? 'bg-white' : 'bg-[#0E111E]')}
        >
          <Search size={16} />
          <span className="text-xs opacity-60">{t('home.searchCoin')}</span>
        </div>

        <div className="flex items-center gap-3 text-foreground/70 pl-1">
          <button 
            onClick={toggleTheme}
            className="p-1 hover:bg-muted rounded-full transition-all hover:text-foreground cursor-pointer active:scale-95"
          >
            {theme === 'light' ? (
              <Moon size={20} className="transition-transform" />
            ) : (
              <Sun size={20} className="transition-transform" />
            )}
          </button>
          <div 
            className="relative cursor-pointer"
            onClick={() => navigate('/messages')}
          >
            <Bell size={20} className="hover:text-foreground transition-colors" />
            {unreadCount > 0 && (
              <div className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-red-500 rounded-full flex items-center justify-center text-white text-[10px] font-bold px-1">
                {unreadCount > 99 ? '99+' : unreadCount}
              </div>
            )}
          </div>
        </div>
      </div>

      <div>
        {/* 账户余额（使用后端计算的数据） */}
        <div className="px-4 pt-4 pb-2">
          {/* 资产卡片 */}
          <div
            className="p-4 border border-white/[0.08] bg-panel-alt rounded-[17.5px]"
          >
            <div className="flex flex-col items-start text-left">
              <div
                className="flex items-center gap-1.5 mb-2 cursor-pointer select-none hover:opacity-80 transition-opacity"
                onClick={() => setShowBalance(!showBalance)}
                style={{
                  fontFamily: 'PingFang SC, PingFang SC',
                  fontWeight: 400,
                  fontSize: 'calc(100vw * 35 / 750)',
                  color: '#64748B',
                  textAlign: 'left',
                }}
              >
                <span>{t('home.totalBalance')}</span>
                {showBalance ? <Eye size={12} /> : <EyeOff size={12} />}
              </div>
              <div
                className="tracking-tight font-mono"
                style={{
                  fontFamily: 'MiSans, MiSans',
                  fontWeight: 600,
                  fontSize: 'calc(100vw * 86 / 750)',
                  color: primaryTextColor,
                  lineHeight: 'calc(100vw * 81 / 750)',
                  textAlign: 'left',
                }}
              >
                {showBalance ? `$${(accountSummary?.total_assets || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '******'}
              </div>
              {showBalance && accountSummary && accountSummary.total_profit !== 0 && (
                <div className={cn(
                  'flex items-center gap-2 px-2 py-1 rounded-lg',
                  accountSummary.total_profit >= 0 ? 'bg-green-500/10 dark:bg-green-500/20' : 'bg-red-500/10 dark:bg-red-500/20'
                )}>
                  {accountSummary.total_profit >= 0 ? <TrendingUp size={12} className="text-trade-up" /> : <TrendingDown size={12} className="text-trade-down" />}
                  <span className={cn('text-xs font-bold', accountSummary.total_profit >= 0 ? 'text-trade-up' : 'text-trade-down')}>
                    {accountSummary.total_profit >= 0 ? '+' : ''}{`$${accountSummary.total_profit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    {accountSummary.profit_percent !== 0 && ` (${accountSummary.total_profit >= 0 ? '+' : ''}${accountSummary.profit_percent.toFixed(2)}%)`}
                  </span>
                </div>
              )}
            </div>

            {/* 资金明细（后端计算）- 无边框无背景 */}
            {showBalance && (
              <div className="grid grid-cols-3 gap-2 mt-4">
                <div className="text-center py-2 px-0">
                  <div className="mb-0.5" style={{ fontSize: 'calc(100vw * 32 / 750)', color: '#64748B' }}>{t('home.availableBalance')}</div>
                  <div className="font-mono font-semibold" style={{ fontSize: 'calc(100vw * 32 / 750)', color: primaryTextColor }}>
                    ${(accountSummary?.balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="text-center py-2 px-0">
                  <div className="mb-0.5" style={{ fontSize: 'calc(100vw * 32 / 750)', color: '#64748B' }}>{t('home.positionValue')}</div>
                  <div className="font-mono font-semibold" style={{ fontSize: 'calc(100vw * 32 / 750)', color: primaryTextColor }}>
                    ${(accountSummary?.position_value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="text-center py-2 px-0">
                  <div className="mb-0.5" style={{ fontSize: 'calc(100vw * 32 / 750)', color: '#64748B' }}>{t('home.frozenAmount')}</div>
                  <div className="font-mono font-semibold" style={{ fontSize: 'calc(100vw * 32 / 750)', color: '#D97706' }}>
                    ${(accountSummary?.frozen || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 充值、提现、账单、客服 */}
          <div
            className="grid grid-cols-4 gap-3 mt-4 p-4 border border-white/[0.08] bg-panel-alt rounded-[17.5px]"
          >
            <button onClick={() => navigate('/deposit')} className="flex flex-col items-center gap-2 group w-full">
              <div className="w-8 h-8 rounded-full flex items-center justify-center transition-all group-active:scale-95 group-hover:bg-muted">
                <img src={chongzhiSvg} alt="" className="w-8 h-8" />
              </div>
              <span className="text-[14px] font-medium text-foreground group-hover:text-foreground whitespace-nowrap">{t('home.deposit')}</span>
            </button>
            <button onClick={() => navigate('/withdraw')} className="flex flex-col items-center gap-2 group w-full">
              <div className="w-8 h-8 rounded-full flex items-center justify-center transition-all group-active:scale-95 group-hover:bg-muted">
                <img src={tixianSvg} alt="" className="w-8 h-8" />
              </div>
              <span className="text-[14px] font-medium text-foreground group-hover:text-foreground whitespace-nowrap">{t('home.withdraw')}</span>
            </button>
            <button onClick={() => navigate('/fund-records')} className="flex flex-col items-center gap-2 group w-full">
              <div className="w-8 h-8 rounded-full flex items-center justify-center transition-all group-active:scale-95 group-hover:bg-muted">
                <img src={zhangdanSvg} alt="" className="w-8 h-8" />
              </div>
              <span className="text-[14px] font-medium text-foreground group-hover:text-foreground whitespace-nowrap">{t('home.bill')}</span>
            </button>
            <button onClick={() => navigate('/help')} className="flex flex-col items-center gap-2 group w-full">
              <div className="w-8 h-8 rounded-full flex items-center justify-center transition-all group-active:scale-95 group-hover:bg-muted">
                <img src={kefuSvg} alt="" className="w-8 h-8" />
              </div>
              <span className="text-[14px] font-medium text-foreground group-hover:text-foreground whitespace-nowrap">{t('home.service')}</span>
            </button>
          </div>
        </div>

        {/* 公告 */}
        {announcements.length > 0 && (
          <div className="px-4 mb-4 mt-2">
            <div
              className="flex bg-panel-alt rounded-[17.5px] items-center gap-3 px-3 py-2.5 border border-white/[0.08] overflow-hidden cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all"
              onClick={() => navigate(`/announcements/${announcements[currentAnnouncementIndex].id}`)}
            >
              <img src={labaSvg} alt="" className="w-3.5 h-3.5 shrink-0" />
              <div className="h-[1px] w-3 bg-border rotate-90 shrink-0" />
              <span className={cn("flex-1 truncate font-medium text-[14px]", theme === 'light' ? 'text-[#020817]' : 'text-white')}>
                {announcements[currentAnnouncementIndex]?.title}
              </span>
              {announcements.length > 1 && (
                <span className="text-[10px] text-muted-foreground/60 shrink-0">
                  {currentAnnouncementIndex + 1}/{announcements.length}
                </span>
              )}
              <ChevronRight size={14} className="opacity-50 shrink-0" />
            </div>
          </div>
        )}

        {/* 市场亮点 */}
        {tickersWithHistory.length > 0 && (
          <div
            className="mx-4 mb-0 rounded-[17.5px] p-4 pt-3 bg-panel-alt"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3
                className="font-bold uppercase tracking-wider"
                style={{ color: primaryTextColor, fontSize: 'calc(100vw * 40 / 750)' }}
              >
                {t('home.marketHighlights')}
              </h3>
              {loading && <div className="w-3 h-3 border border-primary border-t-transparent rounded-full animate-spin" />}
            </div>
            <div className="w-full overflow-x-auto no-scrollbar -mx-1">
              <div className="flex gap-4 min-w-max px-1">
                {topGainer && <HighlightCard title={t('home.topGainer')} icon={TrendingUp} colorClass="text-trade-up" data={topGainer} onClick={() => handleSelectTicker(topGainer)} />}
                {topVol && <HighlightCard title={t('home.hotVolume')} icon={Flame} colorClass="text-orange-500" data={topVol} onClick={() => handleSelectTicker(topVol)} />}
                {topLoser && <HighlightCard title={t('home.topLoser')} icon={TrendingDown} colorClass="text-trade-down" data={topLoser} onClick={() => handleSelectTicker(topLoser)} />}
              </div>
            </div>
          </div>
        )}

        {/* Banner图片 */}
        <div className="px-4 mt-4 mb-4">
          <div className="relative aspect-[3.2/1] rounded-xl overflow-hidden cursor-pointer group">
            <img 
              src={maskGroupSvg} 
              alt="Banner" 
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-90"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-r to-transparent flex flex-col justify-center px-6">
              <h3 className="font-bold text-lg text-white mb-0.5">{t('home.bannerTitle')}</h3>
              <p className="text-xs text-white/80">{t('home.bannerSubtitle')}</p>
            </div>
          </div>
        </div>

        {/* 股票列表 */}
        <div className="min-h-[400px] rounded-[17.5px] bg-panel-alt mr-4 ml-4">
          <div className="sticky top-[52px] z-10 px-2 flex items-center justify-between">
            <div className="flex items-center">
              <MarketTab id="hot" label={t('home.hot')} active={listTab} onClick={setListTab} />
              <MarketTab id="gainers" label={t('home.gainers')} active={listTab} onClick={setListTab} />
              <MarketTab id="losers" label={t('home.losers')} active={listTab} onClick={setListTab} />
              <MarketTab id="vol" label={t('home.vol24h')} active={listTab} onClick={setListTab} />
            </div>
          </div>

          <div className="pt-1">
            {loading && homeData.length === 0 ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3">
                <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <span className="text-sm text-muted-foreground">{t('common.loading')}</span>
              </div>
            ) : displayedList.length > 0 ? (
              displayedList.map((item) => (
                <MarketRow 
                  key={item.tickerId} 
                  item={item} 
                  onClick={handleSelectTicker}
                  onVisible={handleRowVisible}
                />
              ))
            ) : (
              <div className="py-20 text-center text-muted-foreground">{t('common.noData')}</div>
            )}
            
            {displayedList.length > 0 && (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-muted-foreground/40">
                <div className="w-1 h-1 rounded-full bg-current" />
                <span className="text-[10px] font-medium uppercase tracking-widest">{t('home.endOfList')}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 搜索弹窗 */}
      <SearchModal
        open={showSearch}
        onClose={() => setShowSearch(false)}
        stocks={tickersWithHistory}
        onSelect={handleSelectTicker}
      />
    </div>
  );
};

export default HomePage;
