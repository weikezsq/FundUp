/**
 * 交易页面 - 完整版
 * 实现真正的下单功能
 */
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { createChart, IChartApi, ISeriesApi, ColorType, CandlestickData, HistogramData, LineData } from 'lightweight-charts';
import { ChevronLeft, Star, TrendingUp, TrendingDown, Minus, Plus, AlertCircle, CheckCircle, Loader2, X, Search, BarChart3 } from 'lucide-react';
import { getRealtimeQuotes, getKline, getMinutes, RealtimeQuote, formatPrice, formatChangeRatio, isUp } from '../services/marketApi';
import { createOrder, CreateOrderRequest, getUserPositions, Position, addToWatchlist, removeFromWatchlist, getWatchlist, WatchlistItem, tokenManager, getAccount, getMyLeverageAccount, createLeverageOrder, LeverageAccount, CreateLeverageOrderRequest, getLeveragePositions, LeveragePosition } from '../services/api';
import { useI18n } from '../i18n';
import { cn, formatCurrency } from '../utils/cn';
import { useAuthStore } from '../store/useAuthStore';

const PERIOD_KEYS = ['periodMinute', 'periodDay', 'periodWeek', 'periodMonth', 'periodQuarter', 'periodYear'] as const;
const PERIOD_VALUES = ['m1', 'd1', 'w1', 'mth1', 'mth3', 'y1'] as const;
function getPeriods(t: (key: string) => string) {
  return PERIOD_KEYS.map((key, i) => ({ label: t(`trade.${key}`), value: PERIOD_VALUES[i] }));
}

// 确认下单弹窗
interface OrderConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  loading: boolean;
  side: 'buy' | 'sell';
  symbol: string;
  price: string;
  quantity: string;
  total: string;
  fee: string;
  isLeverage?: boolean;
  leverageRatio?: number;
  currency?: string;        // 【多货币】交易货币
  exchangeRate?: number;    // 【多货币】汇率
  market?: string;          // 【多货币】市场代码
}

const OrderConfirmModal: React.FC<OrderConfirmModalProps> = ({
  open, onClose, onConfirm, loading, side, symbol, price, quantity, total, fee, isLeverage, leverageRatio, currency, exchangeRate, market
}) => {
  const { t } = useI18n();
  if (!open) return null;
  
  const isBuy = side === 'buy';
  
  // 【多货币】货币符号映射
  const currencySymbols: Record<string, string> = {
    'USD': '$',
    'HKD': 'HK$',
    'CNY': '¥',
    'KRW': '₩',
  };
  const currencySymbol = currency ? (currencySymbols[currency] || currency) : '$';
  
  return (
    <div className="fixed inset-0 z-[100] overflow-hidden">
      {/* 背景遮罩 */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-xl" onClick={onClose} />
      
      {/* 弹窗内容 */}
      <div className="absolute inset-0 flex items-end justify-center">
        <div 
          className="relative w-full max-w-md bg-background rounded-t-[32px] shadow-2xl border-t border-x border-white/10 animate-in slide-in-from-bottom duration-300 overflow-hidden"
          style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 80px)', marginBottom: '0px' }}
        >
          {/* 装饰性渐变 */}
          <div className={cn(
            "absolute top-0 left-0 right-0 h-32 opacity-20 blur-3xl",
            isLeverage ? "bg-amber-500" : (isBuy ? "bg-trade-up" : "bg-trade-down")
          )} />

          {/* 拖拽指示器 */}
          <div className="flex justify-center pt-4 pb-2 relative z-10">
            <div className="w-12 h-1.5 rounded-full bg-muted/40" />
          </div>
          
          <div className="px-8 pb-8 relative z-10">
            {/* 头部 */}
            <div className="flex items-center justify-between mb-8 pt-2">
              <div className="flex items-center gap-4">
                <div className={cn(
                  "w-14 h-14 rounded-[20px] flex items-center justify-center shadow-2xl",
                  isLeverage ? "bg-amber-500/20 text-amber-500" : (isBuy ? "bg-trade-up/20 text-trade-up" : "bg-trade-down/20 text-trade-down")
                )}>
                  {isBuy ? <TrendingUp size={28} strokeWidth={2.5} /> : <TrendingDown size={28} strokeWidth={2.5} />}
                </div>
                <div>
                  <h3 className="text-xl font-black tracking-tight uppercase">{t('trade.confirmOrder')}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={cn(
                      "text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-widest",
                      isLeverage ? "bg-amber-500 text-black" : (isBuy ? "bg-trade-up text-black" : "bg-trade-down text-white")
                    )}>
                      {isBuy ? t('trade.buy') : t('trade.sell')} {isLeverage ? t('trade.leverage') : t('trade.spot')}
                    </span>
                    {isLeverage && (
                      <span className="text-xs font-bold text-amber-500">{leverageRatio}x</span>
                    )}
                  </div>
                </div>
              </div>
              <button 
                onClick={onClose} 
                className="p-3 bg-muted/40 hover:bg-muted rounded-full transition-all active:scale-90"
              >
                <X size={20} className="text-muted-foreground" />
              </button>
            </div>
            
            {/* 订单详情卡片 */}
            <div className="bg-muted/20 rounded-[24px] p-6 mb-8 space-y-5 border border-border/40">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-xs font-bold uppercase tracking-widest">{t('markets.name')}</span>
                <span className="font-black text-lg">{symbol}</span>
              </div>
              
              <div className="h-px bg-border/40" />
              
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-xs font-bold uppercase tracking-widest">{t('trade.limit')} {t('trade.price')}</span>
                <span className="font-black tabular-nums text-lg">{currencySymbol}{price}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-xs font-bold uppercase tracking-widest">{t('trade.amount')}</span>
                <span className="font-black tabular-nums text-lg">{quantity} {t('trade.amount')}</span>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-xs font-bold uppercase tracking-widest">{t('trade.estFees')}</span>
                <span className="font-bold tabular-nums text-muted-foreground/80">{currencySymbol}{fee}</span>
              </div>
              
              {/* 【多货币】汇率显示 */}
              {currency && currency !== 'USD' && exchangeRate && (
                <>
                  <div className="h-px bg-border/40 my-3" />
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-xs font-bold uppercase tracking-widest">{t('trade.exchangeRate')}</span>
                    <span className="font-bold tabular-nums text-xs text-muted-foreground/80">
                      1 {currency} = ${exchangeRate.toFixed(6)} USD
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-muted-foreground text-xs font-bold uppercase tracking-widest">{t('trade.usdAmount')}</span>
                    <span className="font-bold tabular-nums text-sm text-muted-foreground/80">
                      ${(parseFloat(total) * exchangeRate).toFixed(2)}
                    </span>
                  </div>
                </>
              )}
            </div>
            
            {/* 总金额 */}
            <div className={cn(
              "rounded-[24px] p-6 mb-8 text-center border transition-all",
              isLeverage ? "bg-amber-500/5 border-amber-500/20" : (isBuy ? "bg-trade-up/5 border-trade-up/20" : "bg-trade-down/5 border-trade-down/20")
            )}>
              <div className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-2">{t('trade.total')}</div>
              <div className={cn(
                "text-4xl font-black tabular-nums tracking-tighter",
                isLeverage ? "text-amber-500" : (isBuy ? "text-trade-up" : "text-trade-down")
              )}>
                {currencySymbol}{total}
              </div>
              {/* 【多货币】美元等值显示 */}
              {currency && currency !== 'USD' && exchangeRate && (
                <div className="text-sm font-bold text-muted-foreground mt-2">
                  ≈ ${(parseFloat(total) * exchangeRate).toFixed(2)} USD
                </div>
              )}
            </div>
            
            {/* 按钮组 */}
            <div className="flex gap-4">
              <button
                onClick={onClose}
                disabled={loading}
                className="flex-1 py-5 rounded-2xl font-black uppercase tracking-widest bg-muted/40 hover:bg-muted text-foreground transition-all active:scale-95"
              >
                {t('common.cancel')}
              </button>
              <button
                onClick={onConfirm}
                disabled={loading}
                className={cn(
                  "flex-[1.5] py-5 rounded-2xl font-black uppercase tracking-widest text-white transition-all flex items-center justify-center gap-3 active:scale-95 shadow-2xl",
                  isLeverage 
                    ? "bg-amber-500 shadow-amber-500/20" 
                    : (isBuy 
                        ? "bg-trade-up shadow-trade-up/20" 
                        : "bg-trade-down shadow-trade-down/20"),
                  loading && "opacity-70"
                )}
              >
                {loading ? (
                  <Loader2 size={24} className="animate-spin" />
                ) : (
                  <>{t('trade.execute')} {isBuy ? t('trade.buy') : t('trade.sell')}</>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// 结果提示弹窗 - 使用新组件
import { ResultModal as NewResultModal } from '../components/Modal';

const ResultModalWrapper: React.FC<{
  open: boolean;
  onClose: () => void;
  success: boolean;
  message: string;
  title?: string;
}> = ({ open, onClose, success, message, title }) => {
  const { t } = useI18n();
  return (
    <NewResultModal
      open={open}
      onClose={onClose}
      success={success}
      title={title || (success ? t('common.resultSuccessTitle') : t('common.resultFailTitle'))}
      message={message}
    />
  );
};

// 盘口 + 买卖占比条（数据与占比条一致，随 quote 更新实时变化）
const OrderBookWithRatio: React.FC<{ quote: RealtimeQuote; t: (key: string) => string }> = ({ quote, t }) => {
  // 依赖整份 quote，行情每次推送/轮询更新都会重算盘口与占比（之前仅 quote.close 导致价不变时不更新）
  const levels = useMemo(() => {
    const bidVols = Array.from({ length: 10 }, () => Math.floor(Math.random() * 5000 + 1000));
    const askVols = Array.from({ length: 10 }, () => Math.floor(Math.random() * 5000 + 1000));
    return { bidVols, askVols };
  }, [quote]);

  const { bidVols, askVols } = levels;
  const totalBid = bidVols.reduce((a, b) => a + b, 0);
  const totalAsk = askVols.reduce((a, b) => a + b, 0);
  const total = totalBid + totalAsk;
  const buyPct = total > 0 ? (totalBid / total) * 100 : 50;
  const sellPct = total > 0 ? (totalAsk / total) * 100 : 50;

  return (
    <div className="flex h-[360px] mt-4 mb-4 bg-panel-alt">
      <div className="w-full flex flex-col py-2 px-1">
        <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-2 px-1">{t('trade.orderBook')}</h3>
        
        {/* 买卖盘口占比条 - 实时显示 */}
        <div className="mb-3 px-1 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-trade-up tabular-nums">{t('trade.buyName')} {buyPct.toFixed(1)}%</span>
            <span className="text-trade-down tabular-nums">{t('trade.sellName')} {sellPct.toFixed(1)}%</span>
          </div>
          <div className="relative h-2 w-full rounded-full overflow-hidden bg-muted/30 flex">
            <div
              className="h-full bg-trade-up/80 rounded-l-full transition-[width] duration-300"
              style={{ width: `${buyPct}%` }}
            />
            <div
              className="h-full bg-trade-down/80 rounded-r-full transition-[width] duration-300"
              style={{ width: `${sellPct}%` }}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => {
              const bidPrice = parseFloat(quote.close) * (1 - i * 0.001);
              const bidVol = bidVols[i - 1];
              const width = Math.min(100, (bidVol / 6000) * 100);
              return (
                <div key={`bid-${i}`} className="grid grid-cols-[1fr_5fr_1fr] text-xs relative h-4">
                  <div className="absolute inset-y-0 right-0 bg-trade-up/10 rounded-sm" style={{ width: `${width}%` }} />
                  <span>{t('trade.buyName')}{i}</span>
                  <span className="text-trade-up tabular-nums font-bold relative z-10">{bidPrice.toFixed(2)}</span>
                  <span className="text-muted-foreground/60 tabular-nums relative z-10">{(bidVol / 1000).toFixed(1)}k</span>
                </div>
              );
            })}
          </div>
          <div className="space-y-1">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => {
              const askPrice = parseFloat(quote.close) * (1 + i * 0.001);
              const askVol = askVols[i - 1];
              const width = Math.min(100, (askVol / 6000) * 100);
              return (
                <div key={`ask-${i}`} className="grid grid-cols-[1fr_5fr_1fr] text-xs relative h-4">
                  <div className="absolute inset-y-0 right-0 bg-trade-down/10 rounded-sm" style={{ width: `${width}%` }} />
                  <span>{t('trade.sellName')}{i}</span>
                  <span className="text-trade-down tabular-nums font-bold relative z-10">{askPrice.toFixed(2)}</span>
                  <span className="text-muted-foreground/60 tabular-nums relative z-10">{(askVol / 1000).toFixed(1)}k</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// 交易引导页组件 - 显示持仓和自选
interface TradeGuideProps {
  onSelect: (tickerId: string) => void;
  onGoMarkets: () => void;
}

const TradeGuide: React.FC<TradeGuideProps> = ({ onSelect, onGoMarkets }) => {
  const { t } = useI18n();
  const [positions, setPositions] = useState<Position[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'positions' | 'watchlist'>('positions');

  // 加载持仓和自选
  useEffect(() => {
    const loadData = async () => {
      if (!tokenManager.isLoggedIn()) {
        setLoading(false);
        return;
      }
      
      try {
        const [posRes, watchRes] = await Promise.all([
          getUserPositions(),
          getWatchlist()
        ]);
        
        if (posRes.code === 0 && posRes.data) {
          setPositions(posRes.data);
        }
        if (watchRes.code === 0 && watchRes.data) {
          setWatchlist(watchRes.data);
        }
      } catch (e) {
        console.error('Failed to load guide data', e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const hasData = positions.length > 0 || watchlist.length > 0;

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="px-6 pt-10 pb-6">
        <h1 className="text-3xl font-black uppercase tracking-tighter text-foreground mb-2 italic">{t('trade.terminal')}</h1>
        <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">{t('trade.available')}</p>
      </div>

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <Loader2 size={32} className="animate-spin text-primary" />
          <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{t('common.loading')}</span>
        </div>
      ) : !hasData ? (
        // 没有持仓和自选时的引导
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
          <div className="w-24 h-24 rounded-[32px] bg-muted/20 border border-border/40 flex items-center justify-center mb-8 shadow-2xl relative">
            <div className="absolute inset-0 bg-primary/10 blur-2xl rounded-full" />
            <BarChart3 size={48} className="text-muted-foreground/40 relative z-10" strokeWidth={1.5} />
          </div>
          <h2 className="text-xl font-black uppercase tracking-tight mb-3">{t('trade.noActiveAssets')}</h2>
          <p className="text-xs font-bold text-muted-foreground leading-relaxed mb-10 max-w-[240px]">
            {t('trade.noActiveAssetsDesc')}
          </p>
          <button
            onClick={onGoMarkets}
            className="w-full max-w-[200px] py-4 bg-primary text-primary-foreground rounded-2xl font-black uppercase tracking-[0.2em] text-xs shadow-xl shadow-primary/20 active:scale-95 transition-all"
          >
            {t('nav.markets')}
          </button>
        </div>
      ) : (
        <>
          {/* Tab切换 */}
          <div className="flex gap-2 px-6 py-4">
            <button
              onClick={() => setTab('positions')}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
                tab === 'positions' 
                  ? "border-primary bg-primary/5 text-primary shadow-lg shadow-primary/5" 
                  : "border-border/40 text-muted-foreground/60 hover:border-border"
              )}
            >
              <TrendingUp size={14} strokeWidth={2.5} />
              {t('trade.openOrders')} ({positions.length})
            </button>
            <button
              onClick={() => setTab('watchlist')}
              className={cn(
                "flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
                tab === 'watchlist' 
                  ? "border-primary bg-primary/5 text-primary shadow-lg shadow-primary/5" 
                  : "border-border/40 text-muted-foreground/60 hover:border-border"
              )}
            >
              <Star size={14} strokeWidth={2.5} />
              {t('trade.orderHistory')} ({watchlist.length})
            </button>
          </div>

          {/* 列表 */}
          <div className="flex-1 overflow-y-auto px-4 mt-2">
            {tab === 'positions' ? (
              positions.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-muted-foreground opacity-40">
                  <p className="text-[10px] font-black uppercase tracking-widest italic">{t('trade.noOpenPositions')}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {positions.map(pos => {
                    const profit = pos.unrealized_profit || 0;
                    const isUp = profit >= 0;
                    
                    return (
                      <div
                        key={pos.id}
                        onClick={() => onSelect(pos.stock_code)}
                        className="flex items-center justify-between p-4 bg-muted/20 border border-border/40 rounded-2xl hover:bg-muted/30 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-muted/40 flex items-center justify-center font-black text-[10px] text-foreground/60 uppercase">
                            {pos.stock_code.slice(0, 2)}
                          </div>
                          <div>
                            <div className="font-black text-sm uppercase tracking-tight">{pos.stock_code}</div>
                            <div className="text-[10px] font-bold text-muted-foreground mt-0.5">{pos.quantity} {t('trade.shares')} · ${pos.avg_cost?.toFixed(2)}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-black text-sm tabular-nums">${pos.current_price?.toFixed(2) || '--'}</div>
                          <div className={cn(
                            "text-[10px] font-black tabular-nums mt-0.5 uppercase tracking-tighter",
                            isUp ? "text-trade-up" : "text-trade-down"
                          )}>
                            {isUp ? '+' : ''}{profit.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : (
              watchlist.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-muted-foreground opacity-40">
                  <p className="text-[10px] font-black uppercase tracking-widest italic">{t('trade.emptyWatchlist')}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {watchlist.map(item => (
                    <div
                      key={item.id}
                      onClick={() => onSelect(String(item.ticker_id))}
                      className="flex items-center justify-between p-4 bg-muted/20 border border-border/40 rounded-2xl hover:bg-muted/30 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-muted/40 flex items-center justify-center font-black text-[10px] text-foreground/60 uppercase shrink-0">
                          {item.stock_code.slice(0, 2)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-black text-sm uppercase tracking-tight truncate">{item.stock_code}</div>
                          <div className="text-[10px] font-bold text-muted-foreground mt-0.5 truncate uppercase tracking-widest">{item.stock_name || item.market}</div>
                        </div>
                      </div>
                      <div className="w-8 h-8 rounded-full bg-muted/40 flex items-center justify-center text-muted-foreground/60 shrink-0">
                        <ChevronLeft size={16} className="rotate-180" strokeWidth={3} />
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>

          {/* 底部按钮 */}
          <div className="p-6 border-t border-border/40 bg-background/80 backdrop-blur-md">
            <button
              onClick={onGoMarkets}
              className="w-full py-4 bg-muted/40 text-foreground rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-muted transition-all active:scale-[0.98] flex items-center justify-center gap-3 border border-border/40"
            >
              <Search size={16} strokeWidth={3} />
              {t('home.searchPlaceholder')}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

const TradePage: React.FC = () => {
  const { t } = useI18n();
  const { tickerId } = useParams<{ tickerId: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  
  const [quote, setQuote] = useState<RealtimeQuote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<ISeriesApi<'Candlestick'> | ISeriesApi<'Area'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  
  const [period, setPeriod] = useState('m1');
  const [chartLoading, setChartLoading] = useState(false);
  const [chartReady, setChartReady] = useState(false);
  
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [orderType, setOrderType] = useState<'limit' | 'market'>('limit');
  const [price, setPrice] = useState('');
  const [amount, setAmount] = useState('');
  
  // 自选相关
  const [isFavorite, setIsFavorite] = useState(false);
  const [watchlistId, setWatchlistId] = useState<number | null>(null);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  
  // 账户和持仓
  const [balance, setBalance] = useState<number>(0);
  const [position, setPosition] = useState<Position | null>(null);
  
  // 杠杆交易相关
  const [tradeMode, setTradeMode] = useState<'normal' | 'leverage'>('normal');
  const [leverageAccount, setLeverageAccount] = useState<LeverageAccount | null>(null);
  const [leveragePosition, setLeveragePosition] = useState<LeveragePosition | null>(null);
  const [tradePassword, setTradePassword] = useState('');
  const [showPasswordInput, setShowPasswordInput] = useState(false);
  
  // 弹窗状态
  const [showConfirm, setShowConfirm] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [resultSuccess, setResultSuccess] = useState(false);
  const [resultMessage, setResultMessage] = useState('');
  
  // 交易输入弹窗
  const [showTradeSheet, setShowTradeSheet] = useState(false);

  // 计算预估金额和手续费
  const priceNum = parseFloat(price) || 0;
  const amountNum = parseInt(amount) || 0;
  const total = (priceNum * amountNum).toFixed(2);
  const fee = (priceNum * amountNum * 0.001).toFixed(2); // 0.1%手续费
  const totalWithFee = (priceNum * amountNum * (side === 'buy' ? 1.001 : 0.999)).toFixed(2);

  // 加载账户信息和持仓
  useEffect(() => {
    const loadAccountData = async () => {
      if (!tokenManager.isLoggedIn()) return;
      
      try {
        // 获取账户余额
        const accountRes = await getAccount();
        if (accountRes.code === 0 && accountRes.data) {
          setBalance(accountRes.data.balance);
        }
        
        // 获取持仓
        const posRes = await getUserPositions();
        if (posRes.code === 0 && posRes.data) {
          // 通过 ticker_id 或 stock_code 匹配持仓
          const tickerPos = posRes.data.find(p => 
            String(p.ticker_id) === tickerId || p.stock_code === tickerId
          );
          if (tickerPos) {
            setPosition(tickerPos);
          } else {
            setPosition(null); // 没有持仓时清空
          }
        }
        
        // 获取杠杆账户和杠杆持仓
        const leverageRes = await getMyLeverageAccount();
        if (leverageRes.code === 0 && leverageRes.data) {
          setLeverageAccount(leverageRes.data);
          
          // 获取杠杆持仓
          const leveragePosRes = await getLeveragePositions(leverageRes.data.id);
          if (leveragePosRes.code === 0 && leveragePosRes.data) {
            // 通过 ticker_id 或 stock_code 匹配杠杆持仓
            const leveragePos = leveragePosRes.data.find((p: LeveragePosition) => 
              String(p.ticker_id) === tickerId || p.stock_code === tickerId
            );
            if (leveragePos) {
              setLeveragePosition(leveragePos);
            } else {
              setLeveragePosition(null);
            }
          }
        } else {
          setLeverageAccount(null);
          setLeveragePosition(null);
        }
      } catch (e) {
        console.error('加载账户数据失败', e);
      }
    };
    
    loadAccountData();
  }, [tickerId]);

  // 检查自选状态
  useEffect(() => {
    const checkWatchlist = async () => {
      if (!tokenManager.isLoggedIn() || !quote) return;
      
      try {
        const res = await getWatchlist();
        if (res.code === 0 && res.data) {
          const item = res.data.find((w: WatchlistItem) => 
            w.ticker_id === quote.tickerId
          );
          if (item) {
            setIsFavorite(true);
            setWatchlistId(item.id);
          }
        }
      } catch (e) {
        console.error('检查自选失败', e);
      }
    };
    
    checkWatchlist();
  }, [quote]);

  // 切换自选
  const toggleFavorite = async () => {
    if (!tokenManager.isLoggedIn() || !quote) {
      navigate('/login');
      return;
    }
    
    if (favoriteLoading) return;
    setFavoriteLoading(true);
    
    try {
      if (isFavorite && watchlistId) {
        const res = await removeFromWatchlist(watchlistId);
        if (res.code === 0) {
          setIsFavorite(false);
          setWatchlistId(null);
          setResultSuccess(true);
          setResultMessage(t('common.success'));
          setShowResult(true);
        } else {
          setResultSuccess(false);
          setResultMessage(res.message || t('common.error'));
          setShowResult(true);
        }
      } else {
        // 将交易所代码映射为市场代码：NAS/NYSE/AMEX → US，HKG → HK
        const exchangeCode = quote.exchangeCode || '';
        const market = ['NAS', 'NYSE', 'AMEX', 'NASDAQ'].includes(exchangeCode) ? 'US' 
                     : ['HKG', 'HKEX'].includes(exchangeCode) ? 'HK' 
                     : 'US';
        const res = await addToWatchlist(quote.tickerId, market, quote.symbol, quote.name);
        if (res.code === 0) {
          setIsFavorite(true);
          // 重新获取以获得ID
          const watchRes = await getWatchlist();
          if (watchRes.code === 0 && watchRes.data) {
            const item = watchRes.data.find((w: WatchlistItem) => w.ticker_id === quote.tickerId);
            if (item) setWatchlistId(item.id);
          }
          setResultSuccess(true);
          setResultMessage(t('common.success'));
          setShowResult(true);
        } else {
          setResultSuccess(false);
          setResultMessage(res.message || t('common.error'));
          setShowResult(true);
        }
      }
    } catch (e) {
      console.error('操作自选失败', e);
      setResultSuccess(false);
      setResultMessage(t('errors.networkError'));
      setShowResult(true);
    } finally {
      setFavoriteLoading(false);
    }
  };

  // 加载行情
  useEffect(() => {
    if (!tickerId) return;
    let isInitialLoad = true;
    const load = async () => {
      try {
        const data = await getRealtimeQuotes(tickerId);
        if (data?.[0]) {
          setQuote(data[0]);
          // 只在首次加载且价格为空时自动填充
          if (isInitialLoad && !price) {
            setPrice(parseFloat(data[0].close).toFixed(2));
          }
          isInitialLoad = false;
        }
      } catch (e) {
        setError(t('common.error'));
      } finally {
        setLoading(false);
      }
    };
    load();
    const timer = setInterval(load, 1000);
    return () => clearInterval(timer);
  }, [tickerId, t]);

  // 图表初始化
  useEffect(() => {
    if (loading || !chartContainerRef.current) return;
    
    const init = () => {
      const container = chartContainerRef.current;
      if (!container || container.clientWidth === 0) {
        setTimeout(init, 50);
        return;
      }
      
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
        mainSeriesRef.current = null;
        volumeSeriesRef.current = null;
      }
      
      const isDark = document.documentElement.classList.contains('dark');
      const isMinute = period === 'm1';
      
      const chart = createChart(container, {
        width: container.clientWidth,
        height: 320,
        layout: {
          background: { type: ColorType.Solid, color: 'transparent' },
          textColor: isDark ? 'rgba(148,163,184,0.8)' : 'rgba(100,116,139,0.8)',
          fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif',
          fontSize: 11,
        },
        grid: {
          vertLines: { color: isDark ? 'rgba(51,65,85,0.4)' : 'rgba(226,232,240,0.6)', style: 1 },
          horzLines: { color: isDark ? 'rgba(51,65,85,0.4)' : 'rgba(226,232,240,0.6)', style: 1 },
        },
        crosshair: {
          mode: 1,
          vertLine: { 
            color: isDark ? 'rgba(148,163,184,0.5)' : 'rgba(100,116,139,0.5)', 
            width: 1, 
            style: 0,
            labelBackgroundColor: isDark ? '#1e293b' : '#f1f5f9',
          },
          horzLine: { 
            color: isDark ? 'rgba(148,163,184,0.5)' : 'rgba(100,116,139,0.5)', 
            width: 1, 
            style: 0,
            labelBackgroundColor: isDark ? '#1e293b' : '#f1f5f9',
          },
        },
        rightPriceScale: { 
          borderVisible: false, 
          scaleMargins: { top: 0.08, bottom: 0.15 },
          entireTextOnly: true,
        },
        timeScale: { 
          borderVisible: false, 
          timeVisible: true, 
          secondsVisible: false,
          barSpacing: 8,              // K线间距
          minBarSpacing: 4,           // 最小间距
          rightOffset: 5,             // 右侧留白
        },
        handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true },
        handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      });
      
      chartRef.current = chart;
      
      if (isMinute) {
        const series = chart.addAreaSeries({
          topColor: isDark ? 'rgba(99,102,241,0.4)' : 'rgba(99,102,241,0.25)',
          bottomColor: isDark ? 'rgba(99,102,241,0.02)' : 'rgba(99,102,241,0.01)',
          lineColor: '#818cf8',
          lineWidth: 2,
          crosshairMarkerVisible: true,
          crosshairMarkerRadius: 5,
          crosshairMarkerBorderWidth: 2,
          crosshairMarkerBorderColor: '#818cf8',
          crosshairMarkerBackgroundColor: isDark ? '#1e1b4b' : '#ffffff',
          priceLineVisible: false,
          lastValueVisible: true,
        });
        mainSeriesRef.current = series as any;
      } else {
        const series = chart.addCandlestickSeries({
          upColor: '#22c55e',
          downColor: '#ef4444',
          borderUpColor: '#16a34a',
          borderDownColor: '#dc2626',
          wickUpColor: '#22c55e',
          wickDownColor: '#ef4444',
          priceLineVisible: false,
          lastValueVisible: true,
        });
        mainSeriesRef.current = series as any;
      }
      
      const volSeries = chart.addHistogramSeries({
        priceFormat: { type: 'volume' },
        priceScaleId: 'vol',
        lastValueVisible: false,
      });
      volumeSeriesRef.current = volSeries;
      chart.priceScale('vol').applyOptions({ 
        scaleMargins: { top: 0.85, bottom: 0 }, 
        borderVisible: false,
        ticksVisible: false,
      });
      
      const resize = () => {
        if (container && chartRef.current) {
          chartRef.current.applyOptions({ width: container.clientWidth });
        }
      };
      window.addEventListener('resize', resize);
      setChartReady(true);
      return () => window.removeEventListener('resize', resize);
    };
    
    setTimeout(init, 30);
  }, [loading, period]);

  // 加载图表数据
  useEffect(() => {
    if (!chartReady || !tickerId || !mainSeriesRef.current) return;
    
    const load = async (showLoading = true) => {
      if (showLoading) setChartLoading(true);
      try {
        const isMinute = period === 'm1';
        const result = isMinute ? await getMinutes(tickerId, 'd1') : await getKline(tickerId, period, 800);
        const raw = result?.data || result || [];
        if (!raw.length) return;
        
        const sorted = [...raw].sort((a, b) => a.timestamp - b.timestamp);
        
        if (isMinute) {
          const data: LineData[] = sorted.map((d: any) => ({ time: d.timestamp as any, value: +d.close }));
          (mainSeriesRef.current as ISeriesApi<'Area'>)?.setData(data as any);
        } else {
          const data: CandlestickData[] = sorted.map((d: any) => ({
            time: d.timestamp as any, open: +d.open, high: +d.high, low: +d.low, close: +d.close,
          }));
          (mainSeriesRef.current as ISeriesApi<'Candlestick'>)?.setData(data);
        }
        
        const isDark = document.documentElement.classList.contains('dark');
        const volData: HistogramData[] = sorted.map((d: any) => ({
          time: d.timestamp as any,
          value: +(d.volume || 0),
          color: +d.close >= +d.open 
            ? (isDark ? 'rgba(34,197,94,0.35)' : 'rgba(34,197,94,0.45)') 
            : (isDark ? 'rgba(239,68,68,0.35)' : 'rgba(239,68,68,0.45)'),
        }));
        volumeSeriesRef.current?.setData(volData);
        
        // 设置可见范围
        if (showLoading && chartRef.current && sorted.length > 0) {
          const timeScale = chartRef.current.timeScale();
          const visibleBars = 45;
          const from = sorted.length > visibleBars
            ? sorted[sorted.length - visibleBars].timestamp
            : sorted[0].timestamp;
          const to = sorted[sorted.length - 1].timestamp;
          timeScale.setVisibleRange({ from, to } as any);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setChartLoading(false);
      }
    };
    
    load();
    // 分时 1 秒实时更新，其他周期 10 秒刷新
    const refreshInterval = period === 'm1' ? 1000 : 10000;
    const timer = setInterval(() => load(false), refreshInterval);
    return () => clearInterval(timer);
  }, [tickerId, period, chartReady]);

  // 价格/数量调整
  const adjustPrice = (delta: number) => setPrice((prev) => Math.max(0.01, parseFloat(prev || '0') + delta).toFixed(2));
  const adjustAmount = (delta: number) => setAmount((prev) => Math.max(1, parseInt(prev || '0') + delta).toString());

  // 快捷百分比按钮
  const handleQuickPercent = (percent: number) => {
    if (side === 'buy') {
      if (tradeMode === 'leverage') {
        const maxAmount = Math.floor((leverageAvailable * percent / 100) / (priceNum * 1.001));
        setAmount(maxAmount > 0 ? maxAmount.toString() : '0');
      } else {
        const maxAmount = Math.floor((balance * percent / 100) / (priceNum * 1.001));
        setAmount(maxAmount > 0 ? maxAmount.toString() : '0');
      }
    } else {
      if (tradeMode === 'leverage') {
        if (leveragePosition) {
          const availableQty = leveragePosition.quantity - (leveragePosition.frozen_quantity || 0);
          const sellAmount = Math.floor(availableQty * percent / 100);
          setAmount(sellAmount > 0 ? sellAmount.toString() : '0');
        }
      } else {
        if (position) {
          const availableQty = position.quantity - (position.frozen_quantity || 0);
          const sellAmount = Math.floor(availableQty * percent / 100);
          setAmount(sellAmount > 0 ? sellAmount.toString() : '0');
        }
      }
    }
  };

  // 获取杠杆账户可用资金
  const leverageAvailable = leverageAccount?.available || 0;

  // 提交订单
  const handleSubmitOrder = () => {
    if (!tokenManager.isLoggedIn()) {
      navigate('/login');
      return;
    }
    
    if (!priceNum || priceNum <= 0) {
      setResultSuccess(false);
      setResultMessage(t('trade.limit') + t('trade.price'));
      setShowResult(true);
      return;
    }
    
    if (!amountNum || amountNum <= 0) {
      setResultSuccess(false);
      setResultMessage(t('trade.amount'));
      setShowResult(true);
      return;
    }
    
    if (tradeMode === 'leverage') {
      if (!leverageAccount) {
        setResultSuccess(false);
        setResultMessage(t('trade.leverageApplyFirst'));
        setShowResult(true);
        return;
      }
      // 状态说明: 0-待审批, 1-正常, 2-预警, 3-强平中, 4-已平仓, 5-已结算, 6-已拒绝
      // 允许状态 1（正常）和 2（预警）进行交易
      if (leverageAccount.status !== 1 && leverageAccount.status !== 2) {
        setResultSuccess(false);
        const statusMessages: Record<number, string> = {
          0: t('trade.leverageStatusPending'),
          3: t('trade.leverageLiquidationDesc'),
          4: t('trade.leverageStatusClosed'),
          5: t('trade.leverageStatusSettled'),
          6: t('trade.leverageStatusRejected'),
        };
        setResultMessage(statusMessages[leverageAccount.status] || t('trade.leverageStatusAbnormal'));
        setShowResult(true);
        return;
      }
      if (side === 'buy') {
        const requiredAmount = priceNum * amountNum * 1.001;
        if (requiredAmount > leverageAvailable) {
          setResultSuccess(false);
          setResultMessage(t('staking.balanceInsufficient'));
          setShowResult(true);
          return;
        }
      } else {
        const availableQty = leveragePosition ? leveragePosition.quantity - (leveragePosition.frozen_quantity || 0) : 0;
        if (!leveragePosition || availableQty < amountNum) {
          setResultSuccess(false);
          setResultMessage(t('staking.balanceInsufficient'));
          setShowResult(true);
          return;
        }
      }
      setShowPasswordInput(true);
      return;
    }
    
    if (side === 'buy') {
      const requiredAmount = priceNum * amountNum * 1.001;
      if (requiredAmount > balance) {
        setResultSuccess(false);
        setResultMessage(t('staking.balanceInsufficient'));
        setShowResult(true);
        return;
      }
    } else {
      const availableQty = position ? position.quantity - (position.frozen_quantity || 0) : 0;
      if (!position || availableQty < amountNum) {
        setResultSuccess(false);
        setResultMessage(t('staking.balanceInsufficient'));
        setShowResult(true);
        return;
      }
    }
    
    setShowConfirm(true);
  };

  // 杠杆交易密码确认后下单
  const handleLeveragePasswordConfirm = () => {
    if (!tradePassword) {
      setResultSuccess(false);
      setResultMessage(t('auth.pleaseEnterPassword'));
      setShowResult(true);
      return;
    }
    setShowPasswordInput(false);
    setShowConfirm(true);
  };

  // 确认下单
  const confirmOrder = async () => {
    if (!quote) return;
    setOrderLoading(true);
    try {
      // 【修复】将交易所代码映射为系统市场代码
      const exchangeCode = quote.exchangeCode || 'US';
      const market = ['NAS', 'NYSE', 'AMEX', 'NASDAQ'].includes(exchangeCode) ? 'US' 
                   : ['HKG', 'HKEX', 'HK'].includes(exchangeCode) ? 'HK'
                   : ['SH', 'SZ', 'SSE', 'SZSE'].includes(exchangeCode) ? 'CN'
                   : 'US'; // 默认美股
      if (tradeMode === 'leverage' && leverageAccount) {
        const req: CreateLeverageOrderRequest = {
          account_id: leverageAccount.id,
          market: market,
          stock_code: quote.symbol,
          stock_name: quote.name,
          ticker_id: quote.tickerId,
          order_type: orderType === 'limit' ? 1 : 2,
          side: side === 'buy' ? 1 : 2,
          price: priceNum,
          quantity: amountNum,
          trade_password: tradePassword,
        };
        const res = await createLeverageOrder(req);
        setShowConfirm(false);
        setTradePassword('');
        if (res.code === 0) {
          setResultSuccess(true);
          setResultMessage(t('common.success'));
          setAmount('');
        } else {
          setResultSuccess(false);
          setResultMessage(res.message || t('common.error'));
        }
        setShowResult(true);
        return;
      }
      const req: CreateOrderRequest = {
        market: market,
        stock_code: quote.symbol,
        stock_name: quote.name,
        ticker_id: quote.tickerId,
        order_type: orderType === 'limit' ? 1 : 2,
        side: side === 'buy' ? 1 : 2,
        price: priceNum,
        quantity: amountNum,
      };
      const res = await createOrder(req);
      setShowConfirm(false);
      if (res.code === 0) {
        setResultSuccess(true);
        setResultMessage(t('common.success'));
        setAmount('');
      } else {
        setResultSuccess(false);
        setResultMessage(res.message || t('common.error'));
      }
      setShowResult(true);
    } catch (e) {
      setShowConfirm(false);
      setResultSuccess(false);
      setResultMessage(t('errors.networkError'));
      setShowResult(true);
    } finally {
      setOrderLoading(false);
      setTradePassword('');
    }
  };

  const handleSelectStock = (stockCode: string) => {
    navigate(`/trade/${stockCode}`, { replace: true });
  };

  if (!tickerId) {
    return (
      <TradeGuide 
        onSelect={handleSelectStock} 
        onGoMarkets={() => navigate('/markets')} 
      />
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <Loader2 size={32} className="animate-spin text-primary" />
      </div>
    );
  }

  if (error || !quote) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-background gap-3">
        <span className="text-trade-down text-sm">{error || t('home.noResults')}</span>
        <button onClick={() => navigate('/trade')} className="px-4 py-2 bg-muted rounded-lg text-xs font-medium">{t('common.confirm')}</button>
      </div>
    );
  }

  const up = isUp(quote.changeRatio);
  
  // 【多货币】获取市场货币
  const exchangeCode = quote.exchangeCode || 'US';
  const currency = ['HKG', 'HKEX', 'HK'].includes(exchangeCode) ? 'HKD'
                 : ['SH', 'SZ', 'SSE', 'SZSE'].includes(exchangeCode) ? 'CNY'
                 : 'USD';
  
  // 市场标签配置（label 国际化）
  const marketLabel = ['NAS', 'NYSE', 'AMEX', 'NASDAQ'].includes(exchangeCode) ? { flag: '🇺🇸', label: t('trade.marketUS'), key: 'US' }
                   : ['HKG', 'HKEX', 'HK'].includes(exchangeCode) ? { flag: '🇭🇰', label: t('trade.marketHK'), key: 'HK' }
                   : ['SH', 'SZ', 'SSE', 'SZSE'].includes(exchangeCode) ? { flag: '🇨🇳', label: t('trade.marketCN'), key: 'CN' }
                   : { flag: '🇺🇸', label: exchangeCode, key: 'US' };

  return (
    <div className="flex flex-col h-full bg-background text-foreground overflow-y-auto no-scrollbar pb-32">
      {/* 顶部导航 - 彻底重构间距，解决拥挤问题 */}
      <header className="bg-panel-alt sticky top-0 z-30 flex items-center justify-between px-4 bg-background/80 backdrop-blur-xl border-b border-border/40 pt-[calc(16px+env(safe-area-inset-top))] pb-3">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-muted rounded-full active:scale-90 transition-all text-foreground/80">
            <ChevronLeft size={24} />
          </button>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="font-black text-xl tracking-tight text-foreground">{quote.symbol}</span>
              <span className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter shadow-sm",
                marketLabel.key === 'HK' ? "bg-orange-500/10 text-orange-600 dark:text-orange-400" :
                marketLabel.key === 'CN' ? "bg-red-500/10 text-red-600 dark:text-red-400" :
                "bg-blue-500/10 text-blue-600 dark:text-blue-400"
              )}>
                <span>{marketLabel.flag}</span>
                <span>{marketLabel.label}</span>
              </span>
              {quote.status && (
                <span className={cn(
                  "text-[8px] font-black px-1 py-0.5 rounded uppercase tracking-widest border shadow-sm",
                  quote.status.toLowerCase() === 'trading' 
                    ? "text-emerald-500 border-emerald-500/20 bg-emerald-500/5" 
                    : "text-muted-foreground/60 border-border/40 bg-muted/5"
                )}>
                  {quote.status}
                </span>
              )}
            </div>
            <span className="text-[10px] font-bold text-muted-foreground/40 truncate max-w-[200px] uppercase tracking-wider">
              {quote.name}
            </span>
          </div>
        </div>
        
        <div className="flex items-center">
          <button 
            onClick={toggleFavorite} 
            disabled={favoriteLoading}
            className="p-2 -mr-1 hover:bg-muted rounded-full active:scale-90 transition-all disabled:opacity-50"
          >
            {favoriteLoading ? (
              <Loader2 size={20} className="animate-spin text-muted-foreground" />
            ) : (
              <Star size={22} className={cn(isFavorite ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground')} />
            )}
          </button>
        </div>
      </header>

      {/* 核心行情区 */}
      <div className="px-4 py-6 bg-panel-alt from-muted/30 via-muted/5 to-transparent border-b border-border/10">
        <div className="flex items-start justify-between">
          <div className="flex items-center">
            <div className="flex items-baseline gap-2">
              <span className={cn(
                "text-4xl font-black tabular-nums tracking-tighter",
                up ? "text-trade-up" : "text-trade-down"
              )}>
                {formatPrice(quote.close)}
              </span>
              <span className="text-sm font-black text-muted-foreground/40 uppercase tracking-widest">{currency}</span>
            </div>
            <div className={cn(
              "flex items-center gap-2 font-black tabular-nums py-1 px-2.5 w-fit",
              up ? "text-trade-up" : "text-trade-down"
            )}>
              {up ? <TrendingUp size={16} strokeWidth={3} /> : <TrendingDown size={16} strokeWidth={3} />}
              <div className="flex flex-col ml-4">
                <span className="text-sm">{up ? '+' : ''}{quote.change}</span>
                <span className="text-sm">{up ? '+' : ''}{(parseFloat(quote.changeRatio || '0') * 100).toFixed(2)}%</span>
              </div>
            </div>
          </div>
          
          {/* <div className="flex flex-col items-end gap-3 mt-1">
            
            {quote.pPrice && parseFloat(quote.pPrice) > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-500/10 rounded-xl border border-amber-500/20 shadow-sm">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-[10px] font-black text-amber-500 uppercase tracking-tight">AH {formatPrice(quote.pPrice)}</span>
              </div>
            )}
          </div> */}
        </div>
        {/* 核心指标网格 */}
        <div className="mt-4">
          <div className="grid grid-cols-3 gap-x-4 gap-y-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('trade.high')}</span>
              <span className="text-xs font-bold tabular-nums text-trade-up">{quote.high ? formatPrice(quote.high) : '--'}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('trade.open')}</span>
              <span className="text-xs font-bold tabular-nums text-foreground">{quote.open ? formatPrice(quote.open) : '--'}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('trade.volume')}</span>
              <span className="text-xs font-bold tabular-nums text-foreground">{quote.volume ? (parseInt(quote.volume) / 1e6).toFixed(2) + 'M' : '--'}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('trade.low')}</span>
              <span className="text-xs font-bold tabular-nums text-trade-down">{quote.low ? formatPrice(quote.low) : '--'}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('trade.prevClose')}</span>
              <span className="text-xs font-bold tabular-nums text-foreground">{quote.preClose ? formatPrice(quote.preClose) : '--'}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('trade.marketCap')}</span>
              <span className="text-xs font-bold tabular-nums text-foreground">{quote.marketValue ? (parseFloat(quote.marketValue) / 1e9).toFixed(2) + 'B' : '--'}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('trade.turnover')}</span>
              <span className="text-xs font-bold tabular-nums text-foreground">{(parseFloat(quote.turnoverRate || '0') * 100).toFixed(2)}%</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('trade.vibration')}</span>
              <span className="text-xs font-bold tabular-nums text-foreground">{(parseFloat(quote.vibrateRatio || '0') * 100).toFixed(2)}%</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">PE (TTM)</span>
              <span className="text-xs font-bold tabular-nums text-foreground">{quote.peTtm || quote.pe || '--'}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">PB Ratio</span>
              <span className="text-xs font-bold tabular-nums text-foreground">{quote.pb || '--'}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">EPS</span>
              <span className="text-xs font-bold tabular-nums text-foreground">${quote.eps || '--'}</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest">{t('trade.yield')}</span>
              <span className="text-xs font-bold tabular-nums text-foreground">{quote.yield ? (parseFloat(quote.yield) * 100).toFixed(2) + '%' : '0%'}</span>
            </div>
          </div>
        </div>
      </div>
      {/* 图表区 */}
      <div className="bg-panel-alt mt-4">
        <div className="flex items-center gap-1 px-2 py-1 bg-muted/10 overflow-x-auto no-scrollbar border-b border-border/40">
          {getPeriods(t).map(p => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={cn(
                "relative px-3 py-1 text-xs font-black uppercase tracking-widest whitespace-nowrap transition-all",
                period === p.value
                  ? "text-[#2563EB]"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {p.label}
              {period === p.value && (
                  <span className="absolute rounded-full bottom-0 left-1/2 -translate-x-1/2 w-6 h-[4px] bg-[#2563EB]"></span>)}
            </button>
          ))}
        </div>
        <div className="flex-1 relative">
          {chartLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/40 backdrop-blur-[1px] z-10">
              <Loader2 size={20} className="animate-spin text-primary" />
            </div>
          )}
          <div ref={chartContainerRef} className="w-full h-full" />
        </div>
      </div>
      {/* 盘口 */}
      <OrderBookWithRatio quote={quote} t={t} />

      {/* 数据面板 */}
      <div className="flex-1 space-y-4 pt-4 bg-panel-alt">
        {/* 52周范围 & 成交明细 */}
        <div className="px-4 grid grid-cols-2 gap-4">
          <div className="p-4 bg-muted/20 rounded-2xl border border-border/40">
            <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-3">{t('trade.range52W')}</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                <span className="text-trade-down">${quote.fiftyTwoWkLow || '--'}</span>
                <span className="text-trade-up">${quote.fiftyTwoWkHigh || '--'}</span>
              </div>
              <div className="relative h-1.5 w-full bg-muted/60 rounded-full overflow-hidden">
                {quote.fiftyTwoWkLow && quote.fiftyTwoWkHigh && (
                  <>
                    <div className="absolute inset-0 bg-gradient-to-r from-trade-down via-primary/40 to-trade-up opacity-40" />
                    <div 
                      className="absolute top-0 bottom-0 w-1 bg-foreground ring-2 ring-foreground/20 z-10"
                      style={{ 
                        left: `${Math.min(98, Math.max(2, (parseFloat(quote.close) - parseFloat(quote.fiftyTwoWkLow)) / (parseFloat(quote.fiftyTwoWkHigh) - parseFloat(quote.fiftyTwoWkLow)) * 100))}%`,
                      }}
                    />
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="p-4 bg-muted/20 rounded-2xl border border-border/40">
            <h3 className="text-xs font-black text-muted-foreground uppercase tracking-widest mb-3">{t('trade.history')}</h3>
            <div className="space-y-1.5">
              {Array.from({ length: 5 }).map((_, i) => {
                const isBuy = Math.random() > 0.5;
                const vol = Math.floor(Math.random() * 2000 + 50);
                return (
                  <div key={i} className="flex items-center justify-between text-xs h-4">
                    <span className="text-muted-foreground/40 tabular-nums">16:00</span>
                    <span className="tabular-nums font-bold text-foreground/90">{formatPrice(quote.close)}</span>
                    <span className={cn("tabular-nums font-bold", isBuy ? "text-trade-up" : "text-trade-down")}>{vol}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 股票基本信息 */}
        <div className="px-4 pb-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 bg-muted/20 rounded-2xl border border-border/40">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest block mb-1">{t('trade.listedDate')}</span>
              <span className="text-xs font-bold text-foreground/80 tabular-nums">{quote.listDate || '--'}</span>
            </div>
            <div className="p-4 bg-muted/20 rounded-2xl border border-border/40">
              <span className="text-xs font-black text-muted-foreground uppercase tracking-widest block mb-1">{t('trade.earningsDate')}</span>
              <span className="text-xs font-bold text-foreground/80 tabular-nums">{quote.estimateEarningsDate || '--'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 底部固定交易按钮 */}
      <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-background/80 backdrop-blur-xl border-t border-border/40 p-4 z-30 flex gap-3" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
        <button
          onClick={() => { setSide('buy'); setShowTradeSheet(true); }}
          className="flex-1 py-4 rounded-2xl font-black text-white bg-trade-up active:scale-95 transition-all shadow-lg shadow-trade-up/20 uppercase tracking-widest text-xs"
        >
          {t('trade.buyLong')}
        </button>
        <button
          onClick={() => { setSide('sell'); setShowTradeSheet(true); }}
          className="flex-1 py-4 rounded-2xl font-black text-white bg-trade-down active:scale-95 transition-all shadow-lg shadow-trade-down/20 uppercase tracking-widest text-xs"
        >
          {t('trade.sellShort')}
        </button>
      </div>

      {/* 交易输入弹窗 - 专业终端风格 */}
      {showTradeSheet && (
        <div className="fixed inset-0 z-[90] overflow-hidden">
          {/* 背景遮罩 */}
          <div className="absolute inset-0 bg-black/60 backdrop-blur-xl" onClick={() => setShowTradeSheet(false)} />
          
          {/* 弹窗内容 */}
          <div 
            className="absolute bottom-0 left-0 right-0 bg-background rounded-t-[32px] animate-in slide-in-from-bottom duration-300 border-t border-white/10 shadow-2xl"
            style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}
          >
            {/* 装饰渐变 */}
            <div className={cn(
              "absolute top-0 left-0 right-0 h-24 opacity-10 blur-2xl",
              side === 'buy' ? "bg-trade-up" : "bg-trade-down"
            )} />

            {/* 拖拽指示器 */}
            <div className="sticky top-0 bg-background/80 backdrop-blur-md z-10 flex justify-center pt-4 pb-2">
              <div className="w-12 h-1.5 rounded-full bg-muted/40" />
            </div>
            
            <div className="m-4 p-4 pb-8 rounded-[17.5px] relative z-10 bg-panel-alt max-h-[80vh] overflow-y-auto ">
              {/* 头部信息 */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-12 h-12 rounded-[18px] flex items-center justify-center shadow-xl",
                    side === 'buy' ? "bg-trade-up/20 text-trade-up" : "bg-trade-down/20 text-trade-down"
                  )}>
                    {side === 'buy' ? <TrendingUp size={24} strokeWidth={2.5} /> : <TrendingDown size={24} strokeWidth={2.5} />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-black uppercase tracking-tight">{side === 'buy' ? t('trade.buy') : t('trade.sell')} {quote.symbol}</h3>
                      <span className={cn(
                        "text-[9px] font-black px-1.5 py-0.5 rounded uppercase",
                        side === 'buy' ? "bg-trade-up text-black" : "bg-trade-down text-white"
                      )}>
                        {orderType}
                      </span>
                    </div>
                    <div className={cn(
                      "text-xs font-bold tabular-nums mt-0.5",
                      up ? "text-trade-up" : "text-trade-down"
                    )}>
                      {formatPrice(quote.close)} ({formatChangeRatio(quote.changeRatio)})
                    </div>
                  </div>
                </div>
                <button 
                  onClick={() => setShowTradeSheet(false)}
                  className="p-3 bg-muted/40 hover:bg-muted rounded-full transition-all active:scale-90"
                >
                  <X size={20} className="text-muted-foreground" />
                </button>
              </div>

              {/* 交易模式切换 - 极简药丸 */}
              <div className="flex items-center mb-4">
                <button
                  onClick={() => setTradeMode('normal')}
                  className={cn(
                    "flex-1 py-3 rounded-[14px] text-base font-black uppercase tracking-widest transition-all",
                    tradeMode === 'normal' 
                      ? "bg-background text-foreground shadow-xl" 
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t('trade.spot')}
                </button>
                <button
                  onClick={() => {
                    // 允许切换到杠杆模式查看状态，不再弹出错误
                    setTradeMode('leverage');
                  }}
                  className={cn(
                    "flex-1 py-3 rounded-[14px] text-base font-black uppercase tracking-widest transition-all relative",
                    tradeMode === 'leverage' 
                      ? "bg-amber-500 text-black shadow-xl" 
                      : "text-muted-foreground/60 hover:text-foreground"
                  )}
                >
                  {t('trade.leverage')}
                  {leverageAccount && (leverageAccount.status === 1 || leverageAccount.status === 2) && (
                    <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-emerald-500 rounded-full shadow-[0_0_4px_#10b981]" />
                  )}
                </button>
              </div>

              {/* 杠杆详情卡片 - 根据账户状态显示不同内容 */}
              {tradeMode === 'leverage' && (
                <>
                  {/* 没有杠杆账户 */}
                  {!leverageAccount && (
                    <div className="p-4 bg-muted/20 rounded-[20px] border border-border/40 mb-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-xl bg-muted/40 flex items-center justify-center text-muted-foreground">
                          <AlertCircle size={20} strokeWidth={2} />
                        </div>
                        <div>
                          <span className="text-sm font-black text-foreground block">{t('trade.leverageNoAccount')}</span>
                          <span className="text-[10px] font-bold text-muted-foreground">{t('trade.leverageNoAccountDesc')}</span>
                        </div>
                      </div>
                      <button 
                        onClick={() => { setShowTradeSheet(false); navigate('/leverage'); }}
                        className="w-full py-2.5 bg-amber-500 text-black rounded-xl text-xs font-black uppercase tracking-widest"
                      >
                        {t('trade.leverageOpenNow')}
                      </button>
                    </div>
                  )}

                  {/* 待审批状态 */}
                  {leverageAccount && leverageAccount.status === 0 && (
                    <div className="p-4 bg-blue-500/5 rounded-[20px] border border-blue-500/20 mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                          <Loader2 size={20} className="text-blue-500 animate-spin" />
                        </div>
                        <div>
                          <span className="text-sm font-black text-blue-500 block">{t('trade.leveragePending')}</span>
                          <span className="text-[10px] font-bold text-muted-foreground">{t('trade.leveragePendingDesc')}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 正常/预警状态 - 可交易 */}
                  {leverageAccount && (leverageAccount.status === 1 || leverageAccount.status === 2) && (
                    <div className={cn(
                      "p-4 rounded-[20px] border mb-4",
                      leverageAccount.status === 2 
                        ? "bg-orange-500/5 border-orange-500/20" 
                        : "bg-amber-500/5 border-amber-500/20"
                    )}>
                      {/* 预警提示 */}
                      {leverageAccount.status === 2 && (
                        <div className="flex items-center gap-2 mb-3 pb-3 border-b border-orange-500/20">
                          <AlertCircle size={14} className="text-orange-500" />
                          <span className="text-[10px] font-black text-orange-500 uppercase tracking-wider">{t('trade.leverageRiskWarning')}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-8 h-8 rounded-xl flex items-center justify-center",
                            leverageAccount.status === 2 ? "bg-orange-500/20 text-orange-500" : "bg-amber-500/20 text-amber-500"
                          )}>
                            <TrendingUp size={16} strokeWidth={3} />
                          </div>
                          <div>
                            <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider block">{t('trade.leverageMultiplier')}</span>
                            <span className={cn(
                              "text-sm font-black",
                              leverageAccount.status === 2 ? "text-orange-500" : "text-amber-500"
                            )}>{leverageAccount.leverage}x {t('trade.leverage')}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider block">{t('trade.available')}</span>
                          <span className="text-sm font-black text-foreground">{formatCurrency(leverageAvailable)}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 强平中状态 */}
                  {leverageAccount && leverageAccount.status === 3 && (
                    <div className="p-4 bg-red-500/5 rounded-[20px] border border-red-500/20 mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center">
                          <AlertCircle size={20} className="text-red-500" />
                        </div>
                        <div>
                          <span className="text-sm font-black text-red-500 block">{t('trade.leverageLiquidation')}</span>
                          <span className="text-[10px] font-bold text-muted-foreground">{t('trade.leverageLiquidationDesc')}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 已平仓状态 */}
                  {leverageAccount && leverageAccount.status === 4 && (
                    <div className="p-4 bg-muted/20 rounded-[20px] border border-border/40 mb-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-xl bg-muted/40 flex items-center justify-center text-muted-foreground">
                          <X size={20} strokeWidth={2} />
                        </div>
                        <div>
                          <span className="text-sm font-black text-foreground block">{t('trade.leverageClosed')}</span>
                          <span className="text-[10px] font-bold text-muted-foreground">{t('trade.leverageClosedDesc')}</span>
                        </div>
                      </div>
                      <button 
                        onClick={() => { setShowTradeSheet(false); navigate('/leverage'); }}
                        className="w-full py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-black uppercase tracking-widest"
                      >
                        {t('trade.leverageReapply')}
                      </button>
                    </div>
                  )}

                  {/* 已结算状态 */}
                  {leverageAccount && leverageAccount.status === 5 && (
                    <div className="p-4 bg-muted/20 rounded-[20px] border border-border/40 mb-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-500">
                          <CheckCircle size={20} strokeWidth={2} />
                        </div>
                        <div>
                          <span className="text-sm font-black text-foreground block">{t('trade.leverageSettled')}</span>
                          <span className="text-[10px] font-bold text-muted-foreground">{t('trade.leverageSettledDesc')}</span>
                        </div>
                      </div>
                      <button 
                        onClick={() => { setShowTradeSheet(false); navigate('/leverage'); }}
                        className="w-full py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-black uppercase tracking-widest"
                      >
                        {t('trade.leverageReapply')}
                      </button>
                    </div>
                  )}

                  {/* 已拒绝状态 */}
                  {leverageAccount && leverageAccount.status === 6 && (
                    <div className="p-4 bg-red-500/5 rounded-[20px] border border-red-500/20 mb-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center text-red-500">
                          <X size={20} strokeWidth={2} />
                        </div>
                        <div>
                          <span className="text-sm font-black text-red-500 block">{t('trade.leverageRejected')}</span>
                          <span className="text-[10px] font-bold text-muted-foreground">
                            {leverageAccount.approve_remark || t('trade.leverageRejectedDefault')}
                          </span>
                        </div>
                      </div>
                      <button 
                        onClick={() => { setShowTradeSheet(false); navigate('/leverage'); }}
                        className="w-full py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-black uppercase tracking-widest"
                      >
                        {t('trade.leverageReapply')}
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* 订单类型选择 - 只在可交易时显示 */}
              {(tradeMode === 'normal' || (leverageAccount && (leverageAccount.status === 1 || leverageAccount.status === 2))) && (
              <div className="flex gap-2 mb-4">
                {['market', 'limit'].map((type) => (
                  <button
                    key={type}
                    onClick={() => setOrderType(type as any)}
                    className={cn(
                      "flex-1 py-3.5 rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all border-2",
                      orderType === type 
                        ? "border-primary bg-primary/5 text-primary shadow-lg shadow-primary/10" 
                        : "border-border/40 text-muted-foreground/60 hover:border-border"
                    )}
                  >
                    {t(`trade.${type}`)} {t('trade.order')}
                  </button>
                ))}
              </div>
              )}

              {/* 输入区域 - 只在可交易时显示 */}
              {(tradeMode === 'normal' || (leverageAccount && (leverageAccount.status === 1 || leverageAccount.status === 2))) && (
              <>
              <div className="space-y-4 mb-8">
                {orderType === 'limit' && (
                  <div className="group relative">
                    <div className="absolute left-5 top-1/2 -translate-y-1/2 text-[10px] font-black text-muted-foreground/40 uppercase tracking-widest pointer-events-none group-focus-within:text-primary transition-colors">{t('trade.price')}</div>
                    <div className="flex items-center h-16 bg-muted/20 rounded-[20px] border border-border/40 group-focus-within:border-primary/50 group-focus-within:bg-muted/30 transition-all overflow-hidden">
                      <input
                        type="number"
                        value={price}
                        onChange={e => setPrice(e.target.value)}
                        className="w-full h-full bg-transparent pl-20 pr-32 text-xl font-black tabular-nums focus:outline-none text-foreground"
                        placeholder="0.00"
                      />
                      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 pr-2">
                        <button onClick={() => adjustPrice(-0.01)} className="w-10 h-10 flex items-center justify-center bg-muted/40 hover:bg-muted rounded-xl text-foreground transition-all active:scale-90">
                          <Minus size={18} strokeWidth={3} />
                        </button>
                        <button onClick={() => adjustPrice(0.01)} className="w-10 h-10 flex items-center justify-center bg-muted/40 hover:bg-muted rounded-xl text-foreground transition-all active:scale-90">
                          <Plus size={18} strokeWidth={3} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="group relative">
                  <div className="absolute left-5 top-1/2 -translate-y-1/2 text-[10px] font-black text-muted-foreground/40 uppercase tracking-widest pointer-events-none group-focus-within:text-primary transition-colors">{t('trade.amount')}</div>
                  <div className="flex items-center h-16 bg-muted/20 rounded-[20px] border border-border/40 group-focus-within:border-primary/50 group-focus-within:bg-muted/30 transition-all overflow-hidden">
                    <input
                      type="number"
                      value={amount}
                      onChange={e => setAmount(e.target.value)}
                      className="w-full h-full bg-transparent pl-24 pr-32 text-xl font-black tabular-nums focus:outline-none text-foreground"
                      placeholder="0"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 pr-2">
                      <button onClick={() => adjustAmount(-1)} className="w-10 h-10 flex items-center justify-center bg-muted/40 hover:bg-muted rounded-xl text-foreground transition-all active:scale-90">
                        <Minus size={18} strokeWidth={3} />
                      </button>
                      <button onClick={() => adjustAmount(1)} className="w-10 h-10 flex items-center justify-center bg-muted/40 hover:bg-muted rounded-xl text-foreground transition-all active:scale-90">
                        <Plus size={18} strokeWidth={3} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* 快捷比例 */}
                <div className="grid grid-cols-4 gap-2 px-1">
                  {[25, 50, 75, 100].map(p => (
                    <button 
                      key={p} 
                      onClick={() => handleQuickPercent(p)}
                      className="py-2.5 bg-muted/20 hover:bg-muted/40 border border-border/40 rounded-xl text-xs font-black text-muted-foreground/80 transition-all active:scale-95"
                    >
                      {p}%
                    </button>
                  ))}
                </div>
              </div>

              {/* 详情与汇总 */}
              <div className="p-6 bg-muted/20 rounded-[28px] border border-border/40 mb-8">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-black text-muted-foreground/60 uppercase tracking-[0.1em]">{t('trade.totalEst')}</span>
                    <span className="text-2xl font-black tabular-nums text-foreground">${total}</span>
                  </div>
                  <div className="text-right flex flex-col gap-1">
                    <span className="text-xs font-black text-muted-foreground/60 uppercase tracking-[0.1em]">{t('trade.fee')}</span>
                    <span className="text-sm font-bold tabular-nums text-muted-foreground">${fee}</span>
                  </div>
                </div>
                
                <div className="h-px bg-border/40 mb-6" />
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-primary/60" />
                    <span className="text-xs font-black text-muted-foreground/60 uppercase tracking-widest">
                      {side === 'buy' ? (tradeMode === 'leverage' ? t('trade.leverageCap') : t('trade.available')) : t('trade.available')}
                    </span>
                  </div>
                  <span className={cn(
                    "text-xs font-black tabular-nums transition-all",
                    tradeMode === 'leverage' ? "text-amber-500" : "text-foreground/80"
                  )}>
                    {side === 'buy' 
                      ? (tradeMode === 'leverage' ? formatCurrency(leverageAvailable) : `$${balance.toLocaleString()}`)
                      : (tradeMode === 'leverage' ? `${leveragePosition?.quantity || 0} ${t('trade.shares')}` : `${position?.quantity || 0} ${t('trade.shares')}`)
                    }
                  </span>
                </div>
              </div>

              {/* 提交主按钮 */}
              <button
                onClick={() => {
                  setShowTradeSheet(false);
                  handleSubmitOrder();
                }}
                className={cn(
                  "w-full py-5 rounded-[24px] font-black text-white transition-all active:scale-95 shadow-2xl uppercase tracking-[0.2em] text-sm",
                  tradeMode === 'leverage' 
                    ? "bg-amber-500 shadow-amber-500/20" 
                    : (side === 'buy' ? "bg-trade-up shadow-trade-up/20" : "bg-trade-down shadow-trade-down/20")
                )}
              >
                {t('trade.execute')} {tradeMode === 'leverage' ? t('trade.leverage') : ''} {side === 'buy' ? t('trade.buy') : t('trade.sell')}
              </button>
              </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 杠杆交易密码弹窗 */}
      {showPasswordInput && (
        <div className="fixed inset-0 z-[100] overflow-hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-md" onClick={() => {
            setShowPasswordInput(false);
            setTradePassword('');
          }} />
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="relative w-full max-w-sm bg-gradient-to-b from-background to-background/95 rounded-3xl shadow-2xl border border-white/10 animate-in zoom-in-95 duration-300 p-6">
              {/* 图标 */}
              <div className="flex justify-center mb-5">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center shadow-lg">
                  <BarChart3 size={32} className="text-amber-500" />
                </div>
              </div>
              
              {/* 标题 */}
              <div className="text-center mb-5">
                <h3 className="text-xl font-bold mb-2">{t('profile.security')}</h3>
                <p className="text-sm text-muted-foreground">{t('auth.pleaseEnterPassword')}</p>
              </div>
              
              {/* 交易信息卡片 */}
              <div className="bg-amber-500/5 rounded-2xl p-4 mb-5 border border-amber-500/10">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-muted-foreground">{t('trade.leverageMultiplier')}</span>
                  <span className="text-amber-500 font-bold text-sm">{t('trade.leverage')} {leverageAccount?.leverage}x</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{t('trade.total')}</span>
                  <span className="text-foreground font-bold">${total}</span>
                </div>
              </div>
              
              {/* 密码输入 */}
              <input
                type="password"
                value={tradePassword}
                onChange={e => setTradePassword(e.target.value)}
                placeholder={t('auth.password')}
                className={cn(
                  "w-full px-4 py-3.5 rounded-2xl text-center text-lg font-medium tracking-widest mb-6",
                  "bg-muted/50 border-2 border-transparent",
                  "focus:border-amber-500 focus:bg-background",
                  "outline-none transition-all",
                  "placeholder:text-muted-foreground/50 placeholder:tracking-normal placeholder:font-normal placeholder:text-base"
                )}
                autoFocus
              />
              
              {/* 按钮组 */}
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowPasswordInput(false);
                    setTradePassword('');
                  }}
                  className="flex-1 py-3.5 rounded-2xl font-semibold bg-muted/80 hover:bg-muted text-foreground transition-all active:scale-[0.98]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  onClick={handleLeveragePasswordConfirm}
                  disabled={!tradePassword}
                  className={cn(
                    "flex-1 py-3.5 rounded-2xl font-semibold text-white transition-all active:scale-[0.98]",
                    "bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700",
                    !tradePassword && "opacity-50"
                  )}
                >
                  {t('common.confirm')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 确认弹窗 */}
      <OrderConfirmModal
        open={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={confirmOrder}
        loading={orderLoading}
        side={side}
        symbol={quote.symbol}
        price={price}
        quantity={amount}
        total={totalWithFee}
        fee={fee}
        isLeverage={tradeMode === 'leverage'}
        leverageRatio={leverageAccount?.leverage}
        market={quote.exchangeCode || 'US'}
        currency={quote.exchangeCode === 'HK' ? 'HKD' : (quote.exchangeCode === 'SH' || quote.exchangeCode === 'SZ' ? 'CNY' : 'USD')}
        exchangeRate={quote.exchangeCode === 'HK' ? 0.128 : (quote.exchangeCode === 'SH' || quote.exchangeCode === 'SZ' ? 0.139 : 1.0)}
      />

      {/* 结果弹窗 */}
      <ResultModalWrapper
        open={showResult}
        onClose={() => setShowResult(false)}
        success={resultSuccess}
        message={resultMessage}
      />
    </div>
  );
};

export default TradePage;
