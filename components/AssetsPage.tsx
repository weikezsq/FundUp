/**
 * 订单/资产页面 - 完整版
 * 包含：当前委托、历史订单、持仓、成交记录
 */
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, Calendar, CheckCircle2, XCircle, Clock, RefreshCw,
  TrendingUp, TrendingDown, Wallet, FileText, BarChart3, Activity,
  ChevronRight, AlertTriangle, Loader2
} from 'lucide-react';
import { cn, formatCurrency } from '../utils/cn';
import { useI18n } from '../i18n';
import { Toast } from './Modal';
import { 
  getUserOrders, getUserPositions, getUserTrades, cancelOrder,
  Order, Position, Trade, tokenManager, getAccountSummary, AccountSummary,
  getMyLeverageAccount, getLeverageOrders, cancelLeverageOrder,
  LeverageAccount, LeverageOrder, createOrder, CreateOrderRequest
} from '../services/api';

interface AssetsPageProps {
  onNavigate: (page: string) => void;
}

type TabType = 'positions' | 'open' | 'history' | 'trades' | 'leverage';

// 状态标签映射（通过 t 注入文案）
const getOrderStatusMap = (t: (k: string) => string): Record<number, { label: string; color: string }> => ({
  0: { label: t('assets.orderStatusPending'), color: 'text-orange-500 bg-orange-500/10' },
  1: { label: t('assets.orderStatusFilled'), color: 'text-green-500 bg-green-500/10' },
  2: { label: t('assets.orderStatusCancelled'), color: 'text-gray-500 bg-gray-500/10' },
});
const getLeverageOrderStatusMap = (t: (k: string) => string): Record<number, { label: string; color: string }> => ({
  0: { label: t('assets.orderStatusPending'), color: 'text-orange-500 bg-orange-500/10' },
  1: { label: t('assets.orderStatusFilled'), color: 'text-green-500 bg-green-500/10' },
  2: { label: t('assets.orderStatusCancelled'), color: 'text-gray-500 bg-gray-500/10' },
  3: { label: t('assets.orderStatusPartial'), color: 'text-blue-500 bg-blue-500/10' },
});

// 通用时间格式化函数（包含年份）
const formatDateTime = (timeStr: string) => {
  if (!timeStr || timeStr === '0001-01-01T00:00:00Z') return '-';
  return new Date(timeStr).toLocaleString('zh-CN', { 
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' 
  });
};

// 简短时间格式（不含年份，用于紧凑显示）
const formatShortTime = (timeStr: string) => {
  if (!timeStr || timeStr === '0001-01-01T00:00:00Z') return '-';
  return new Date(timeStr).toLocaleString('zh-CN', { 
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' 
  });
};

export const AssetsPage: React.FC<AssetsPageProps> = ({ onNavigate }) => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<TabType>('positions');
  const ORDER_STATUS_MAP = getOrderStatusMap(t);
  const LEVERAGE_ORDER_STATUS_MAP = getLeverageOrderStatusMap(t);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // 数据状态
  const [accountSummary, setAccountSummary] = useState<AccountSummary | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  
  // 配资相关
  const [leverageAccount, setLeverageAccount] = useState<LeverageAccount | null>(null);
  const [leverageOrders, setLeverageOrders] = useState<LeverageOrder[]>([]);
  
  // 取消订单
  const [cancelingId, setCancelingId] = useState<number | null>(null);
  const [cancelingLeverageId, setCancelingLeverageId] = useState<number | null>(null);
  
  // Toast 状态
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'warning' | 'info' }>({ open: false, message: '', type: 'info' });
  
  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    setToast({ open: true, message, type });
  };

  // 快速卖出弹窗
  const [quickSellModal, setQuickSellModal] = useState<{ show: boolean; position: Position | null }>({ show: false, position: null });
  const [sellQuantity, setSellQuantity] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [sellType, setSellType] = useState<'market' | 'limit'>('market');
  const [sellLoading, setSellLoading] = useState(false);

  // 加载数据
  const loadData = useCallback(async (showLoading = true) => {
    if (!tokenManager.isLoggedIn()) {
      setLoading(false);
      return;
    }
    
    if (showLoading) setLoading(true);
    else setRefreshing(true);
    
    try {
      // 并行加载数据（使用后端计算的资产汇总）
      const [summaryRes, posRes, ordersRes, tradesRes, leverageAccRes] = await Promise.all([
        getAccountSummary(),
        getUserPositions(),
        getUserOrders(1, 50),
        getUserTrades(1, 50),
        getMyLeverageAccount(),
      ]);
      
      // 账户资产汇总（后端计算）
      if (summaryRes.code === 0 && summaryRes.data) {
        setAccountSummary(summaryRes.data);
      }
      
      if (posRes.code === 0 && posRes.data) {
        setPositions(posRes.data);
      }
      
      if (ordersRes.code === 0 && ordersRes.data) {
        setOrders(ordersRes.data.list || []);
      }
      
      if (tradesRes.code === 0 && tradesRes.data) {
        setTrades(tradesRes.data.list || []);
      }
      
      // 加载配资数据
      if (leverageAccRes.code === 0 && leverageAccRes.data) {
        setLeverageAccount(leverageAccRes.data);
        // 加载配资订单
        const leverageOrdersRes = await getLeverageOrders(leverageAccRes.data.id, -1, 1, 50);
        if (leverageOrdersRes.code === 0 && leverageOrdersRes.data) {
          setLeverageOrders(leverageOrdersRes.data.list || []);
        }
      } else {
        setLeverageAccount(null);
        setLeverageOrders([]);
      }
    } catch (e) {
      console.error('加载数据失败', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    
    // 每3秒自动刷新数据
    const interval = setInterval(() => {
      loadData(false);
    }, 3000);
    
    return () => clearInterval(interval);
  }, [loadData]);

  // 取消订单
  const handleCancelOrder = async (orderId: number) => {
    setCancelingId(orderId);
    try {
      const res = await cancelOrder(orderId);
      if (res.code === 0) {
        // 刷新订单列表
        loadData(false);
        showToast(t('assets.cancelSuccess'), 'success');
      } else {
        showToast(res.message || t('assets.cancelFail'), 'error');
      }
    } catch (e) {
      showToast(t('errors.networkError'), 'error');
    } finally {
      setCancelingId(null);
    }
  };
  
  // 取消配资订单
  const handleCancelLeverageOrder = async (orderId: number) => {
    setCancelingLeverageId(orderId);
    try {
      const res = await cancelLeverageOrder(orderId);
      if (res.code === 0) {
        loadData(false);
        showToast(t('assets.cancelSuccess'), 'success');
      } else {
        showToast(res.message || t('assets.cancelFail'), 'error');
      }
    } catch (e) {
      showToast(t('errors.networkError'), 'error');
    } finally {
      setCancelingLeverageId(null);
    }
  };

  // 打开快速卖出弹窗
  const handleQuickSell = (position: Position) => {
    setQuickSellModal({ show: true, position });
    setSellQuantity(position.quantity.toString());
    setSellPrice(position.current_price.toFixed(2));
    setSellType('market');
  };

  // 提交快速卖出
  const handleSubmitQuickSell = async () => {
    if (!quickSellModal.position) return;

    const qty = parseInt(sellQuantity);
    if (!qty || qty <= 0) {
      showToast(t('assets.pleaseEnterSellQty'), 'error');
      return;
    }

    if (qty > quickSellModal.position.quantity) {
      showToast(t('assets.sellQtyExceed'), 'error');
      return;
    }

    if (sellType === 'limit' && (!sellPrice || parseFloat(sellPrice) <= 0)) {
      showToast(t('assets.pleaseEnterSellPrice'), 'error');
      return;
    }

    setSellLoading(true);
    try {
      const orderReq: CreateOrderRequest = {
        market: quickSellModal.position.market,
        stock_code: quickSellModal.position.stock_code,
        stock_name: quickSellModal.position.stock_name,
        ticker_id: quickSellModal.position.ticker_id,
        order_type: sellType === 'market' ? 2 : 1,
        side: 2, // 卖出
        price: sellType === 'limit' ? parseFloat(sellPrice) : undefined,
        quantity: qty
      };

      console.log('快速卖出请求:', orderReq);
      const res = await createOrder(orderReq);
      console.log('快速卖出响应:', res);
      
      if (res.code === 0) {
        showToast(t('assets.sellSuccess'), 'success');
        setQuickSellModal({ show: false, position: null });
        setSellQuantity('');
        setSellPrice('');
        loadData(false);
      } else {
        showToast(res.message || t('assets.sellFail'), 'error');
      }
    } catch (e) {
      console.error('快速卖出错误:', e);
      showToast(`${t('errors.networkError')}: ${e instanceof Error ? e.message : t('common.error')}`, 'error');
    } finally {
      setSellLoading(false);
    }
  };

  // 筛选订单
  const openOrders = orders.filter(o => o.status === 0);
  const historyOrders = orders.filter(o => o.status !== 0);
  
  // 筛选配资订单
  const openLeverageOrders = leverageOrders.filter(o => o.status === 0);
  const allLeverageOrders = leverageOrders;

  // 跳转交易
  const goToTrade = (tickerId: number) => {
    navigate(`/trade/${tickerId}`);
  };

  // 未登录提示
  if (!tokenManager.isLoggedIn()) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <Wallet size={64} className="text-muted-foreground/30 mb-4" />
          <h3 className="text-lg font-semibold mb-2">{t('assets.loginFirst')}</h3>
          <p className="text-sm text-muted-foreground mb-6">{t('assets.loginFirstDesc')}</p>
          <button
            onClick={() => navigate('/login')}
            className="px-8 py-3 bg-primary text-primary-foreground rounded-xl font-medium"
          >
            去登录
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="px-4 pt-4 pb-2 sticky top-0 bg-background z-10 border-b border-border/40">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{t('assets.title')}</h1>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => loadData(false)}
              disabled={refreshing}
              className="p-2 text-muted-foreground hover:text-foreground bg-muted/30 rounded-full"
            >
              <RefreshCw size={20} className={cn(refreshing && "animate-spin")} />
            </button>
          </div>
        </div>
      </div>
      <div
        className="px-4 bg-panel pt-4 pb-2 rounded-[17.5px] ml-4 mr-4 h-[calc(100dvh-150px)] overflow-y-auto no-scrollbar"
      >
        {/* 资产概览卡片（使用后端计算的数据） */}
        <div className="bg-gradient-to-br from-primary/20 via-primary/10 to-transparent rounded-2xl p-4 mb-4 border border-primary/20">
          {/* 总资产 */}
          <div className="text-center mb-4">
            <div className="text-xs text-muted-foreground mb-1">{t('assets.totalAssetsUsd')}</div>
            <div className="text-3xl font-bold tabular-nums">
              ${(accountSummary?.total_assets || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            {accountSummary && accountSummary.total_profit !== 0 && (
              <div className={cn(
                "inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-xs font-semibold",
                accountSummary.total_profit >= 0 ? "bg-trade-up/10 text-trade-up" : "bg-trade-down/10 text-trade-down"
              )}>
                {accountSummary.total_profit >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {accountSummary.total_profit >= 0 ? '+' : ''}{formatCurrency(accountSummary.total_profit)}
                {accountSummary.profit_percent !== 0 && ` (${accountSummary.total_profit >= 0 ? '+' : ''}${accountSummary.profit_percent.toFixed(2)}%)`}
              </div>
            )}
          </div>
          
          {/* 资金明细（后端计算） */}
          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/30">
            <div className="text-center">
              <div className="text-[10px] text-muted-foreground mb-0.5">{t('home.availableBalance')}</div>
              <div className="text-sm font-bold tabular-nums text-foreground">
                ${(accountSummary?.balance || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="text-center border-x border-border/30">
              <div className="text-[10px] text-muted-foreground mb-0.5">{t('home.positionValue')}</div>
              <div className="text-sm font-bold tabular-nums text-foreground">
                ${(accountSummary?.position_value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="text-center">
              <div className="text-[10px] text-muted-foreground mb-0.5">{t('home.frozenAmount')}</div>
              <div className="text-sm font-bold tabular-nums text-amber-600 dark:text-amber-400">
                ${(accountSummary?.frozen || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        </div>

        {/* Tab 切换 */}
        <div className="flex gap-1 overflow-x-auto no-scrollbar pb-2 px-1">
          <TabButton 
            label={t('assets.positions')} 
            icon={<Wallet size={14} />}
            count={positions.length}
            active={activeTab === 'positions'} 
            onClick={() => setActiveTab('positions')} 
          />
          <TabButton 
            label={t('assets.openOrders')} 
            icon={<Clock size={14} />}
            count={openOrders.length}
            active={activeTab === 'open'} 
            onClick={() => setActiveTab('open')} 
          />
          <TabButton 
            label={t('assets.closed')} 
            icon={<Activity size={14} />}
            active={activeTab === 'trades'} 
            onClick={() => setActiveTab('trades')} 
          />
          <TabButton 
            label={t('assets.historyOrders')} 
            icon={<FileText size={14} />}
            active={activeTab === 'history'} 
            onClick={() => setActiveTab('history')} 
          />
          <TabButton 
            label={t('assets.leverageTab')} 
            icon={<BarChart3 size={14} />}
            count={openLeverageOrders.length}
            active={activeTab === 'leverage'} 
            onClick={() => setActiveTab('leverage')} 
          />
        </div>
        {/* Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar pt-2 pb-2 space-y-3">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <Loader2 size={32} className="animate-spin mb-4" />
              <p className="text-sm">{t('common.loading')}</p>
            </div>
          ) : (
            <>
              {/* 持仓列表 */}
              {activeTab === 'positions' && (
                positions.length === 0 ? (
                  <EmptyState icon={<Wallet />} title={t('assets.noPositions')} desc={t('assets.noPositionsDesc')} />
                ) : (
                  positions.map(pos => (
                    <PositionCard 
                      key={pos.id} 
                      position={pos} 
                      onTrade={() => goToTrade(pos.ticker_id)}
                      onQuickSell={() => handleQuickSell(pos)}
                    />
                  ))
                )
              )}

              {/* 当前委托 */}
              {activeTab === 'open' && (
                openOrders.length === 0 ? (
                  <EmptyState icon={<Clock />} title={t('assets.noOpenOrders')} desc={t('assets.noOpenOrdersDesc')} />
                ) : (
                  openOrders.map(order => (
                    <OrderCard 
                      key={order.id} 
                      order={order} 
                      onCancel={() => handleCancelOrder(order.id)}
                      canceling={cancelingId === order.id}
                      statusMap={ORDER_STATUS_MAP}
                    />
                  ))
                )
              )}

              {/* 历史委托 */}
              {activeTab === 'history' && (
                historyOrders.length === 0 ? (
                  <EmptyState icon={<FileText />} title={t('assets.noHistoryOrders')} desc={t('assets.noHistoryOrdersDesc')} />
                ) : (
                  historyOrders.map(order => (
                    <OrderCard key={order.id} order={order} statusMap={ORDER_STATUS_MAP} />
                  ))
                )
              )}

              {/* 平仓记录 */}
              {activeTab === 'trades' && (
                trades.length === 0 ? (
                  <EmptyState icon={<Activity />} title={t('assets.noClosedTrades')} desc={t('assets.noClosedTradesDesc')} />
                ) : (
                  trades.map(trade => (
                    <TradeCard 
                      key={trade.id} 
                      trade={trade}
                      onSell={(tickerId) => goToTrade(tickerId)}
                    />
                  ))
                )
              )}
              
              {/* 配资订单 */}
              {activeTab === 'leverage' && (
                !leverageAccount ? (
                  <EmptyState 
                    icon={<BarChart3 />} 
                    title={t('assets.noLeverageAccount')} 
                    desc={t('assets.noLeverageAccountDesc')} 
                    action={
                      <button 
                        onClick={() => navigate('/leverage')}
                        className="mt-4 px-6 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium"
                      >
                        去申请
                      </button>
                    }
                  />
                ) : allLeverageOrders.length === 0 ? (
                  <EmptyState icon={<BarChart3 />} title={t('assets.noLeverageOrders')} desc={t('assets.noLeverageOrdersDesc')} />
                ) : (
                  <>
                    {/* 配资账户概览 */}
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 mb-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-muted-foreground">{t('assets.leverageAccount')}</span>
                        <span className="text-xs px-2 py-0.5 bg-amber-500/20 text-amber-600 rounded-full font-medium">
                          {leverageAccount.leverage}x 杠杆
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs text-muted-foreground">{t('assets.availableFunds')}</div>
                          <div className="text-lg font-bold text-amber-600">{formatCurrency(leverageAccount.available)}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-muted-foreground">{t('assets.riskRate')}</div>
                          <div className={cn(
                            "text-lg font-bold",
                            leverageAccount.risk_ratio < leverageAccount.warning_line ? "text-red-500" : "text-green-500"
                          )}>
                            {(leverageAccount.risk_ratio * 100).toFixed(1)}%
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* 订单列表 */}
                    {allLeverageOrders.map(order => (
                      <LeverageOrderCard 
                        key={order.id} 
                        order={order} 
                        onCancel={order.status === 0 ? () => handleCancelLeverageOrder(order.id) : undefined}
                        canceling={cancelingLeverageId === order.id}
                        statusMap={LEVERAGE_ORDER_STATUS_MAP}
                        t={t}
                      />
                    ))}
                  </>
                )
              )}
            </>
          )}
        </div>
      </div>
      
      {/* Toast 提示 */}
      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast(prev => ({ ...prev, open: false }))}
      />

      {/* 快速卖出弹窗 */}
      <QuickSellModal
        show={quickSellModal.show}
        position={quickSellModal.position}
        sellType={sellType}
        sellQuantity={sellQuantity}
        sellPrice={sellPrice}
        loading={sellLoading}
        onClose={() => {
          setQuickSellModal({ show: false, position: null });
          setSellQuantity('');
          setSellPrice('');
        }}
        onTypeChange={setSellType}
        onQuantityChange={setSellQuantity}
        onPriceChange={setSellPrice}
        onSubmit={handleSubmitQuickSell}
      />
    </div>
  );
};

// Tab 按钮组件
const TabButton: React.FC<{
  label: string;
  icon: React.ReactNode;
  count?: number;
  active: boolean;
  onClick: () => void;
}> = ({ label, icon, count, active, onClick }) => (
  <button
    onClick={onClick}
    className={cn(
      "flex items-center gap-1 px-3 py-2 rounded-full text-xs font-medium whitespace-nowrap transition-all border flex-shrink-0",
      active
        ? localStorage.getItem('nova_theme') === 'light' ? "bg-foreground text-white border-foreground" : "bg-foreground text-black border-foreground"
        : "bg-background text-muted-foreground border-border hover:border-foreground/30"
    )}
  >
    {icon}
    {label}
    {count !== undefined && count > 0 && (
      <span className={cn(
        "ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold",
        active ? "bg-background/20" : "bg-muted"
      )}>
        {count}
      </span>
    )}
  </button>
);

// 空状态组件
const EmptyState: React.FC<{ icon: React.ReactNode; title: string; desc: string; action?: React.ReactNode }> = ({ icon, title, desc, action }) => (
  <div className="flex flex-col items-center justify-center h-64 text-muted-foreground/50">
    <div className="text-muted-foreground/30 mb-4">{React.cloneElement(icon as React.ReactElement, { size: 48 })}</div>
    <p className="text-sm font-medium text-foreground/60">{title}</p>
    <p className="text-xs text-muted-foreground mt-1">{desc}</p>
    {action}
  </div>
);

// 持仓卡片
const PositionCard: React.FC<{ position: Position; onTrade: () => void; onQuickSell: () => void }> = ({ position, onTrade, onQuickSell }) => {
  const isProfit = position.profit >= 0;
  const marketValue = position.market_value || (position.current_price * position.quantity);
  
  // 市场标识
  const marketBadge = position.market === 'HK' 
    ? { flag: '🇭🇰', label: '港股', color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-500/10' }
    : position.market === 'CN' || position.market === 'SH' || position.market === 'SZ'
    ? { flag: '🇨🇳', label: 'A股', color: 'text-red-600 dark:text-red-400', bg: 'bg-red-500/10' }
    : { flag: '🇺🇸', label: '美股', color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-500/10' };
  
  // 货币符号
  const currencySymbol = position.currency === 'HKD' ? 'HK$' 
    : position.currency === 'CNY' ? '¥' 
    : '$';
  
  return (
    <div className="bg-muted/20 border border-border/50 rounded-2xl p-4 transition-transform"
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={cn("w-1 h-10 rounded-full", isProfit ? "bg-trade-up" : "bg-trade-down")} />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base">{position.stock_code}</span>
              <span className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold",
                marketBadge.bg, marketBadge.color
              )}>
                <span>{marketBadge.flag}</span>
                <span>{marketBadge.label}</span>
              </span>
            </div>
            <div className="text-xs text-muted-foreground">{position.stock_name || position.market}</div>
          </div>
        </div>
        <div className="text-right">
          <div className={cn("text-lg font-bold tabular-nums", isProfit ? "text-trade-up" : "text-trade-down")}>
            {isProfit ? '+' : ''}{formatCurrency(position.profit)}
          </div>
          <div className={cn("text-xs font-medium", isProfit ? "text-trade-up" : "text-trade-down")}>
            {isProfit ? '+' : ''}{position.profit_percent.toFixed(2)}%
          </div>
        </div>
      </div>
      
      {/* 主要数据：数量、成本、现价 */}
      <div className="grid grid-cols-3 gap-3 text-sm">
        <div>
          <div className="text-xs text-muted-foreground mb-1">持仓数量</div>
          <div className="font-mono font-medium">{position.quantity}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">成本价</div>
          <div className="font-mono font-medium">{currencySymbol}{position.avg_cost.toFixed(2)}</div>
          {position.currency !== 'USD' && position.avg_cost_usd && (
            <div className="text-[10px] text-muted-foreground/60">≈${position.avg_cost_usd.toFixed(2)}</div>
          )}
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">现价</div>
          <div className="font-mono font-medium">{currencySymbol}{position.current_price.toFixed(2)}</div>
        </div>
      </div>
      
      {/* 补充数据：市值、手续费、买入时间 */}
      <div className="mt-3 pt-3 border-t border-border/40 grid grid-cols-3 gap-3 text-sm">
        <div>
          <div className="text-xs text-muted-foreground mb-1">市值</div>
          <div className="font-mono font-medium">{currencySymbol}{marketValue.toFixed(2)}</div>
          {position.currency !== 'USD' && (
            <div className="text-[10px] text-muted-foreground/60">≈${(marketValue * (position.avg_cost_usd || 0) / (position.avg_cost || 1)).toFixed(2)}</div>
          )}
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">手续费</div>
          <div className="font-mono font-medium text-amber-600">{currencySymbol}{(position.total_fee || 0).toFixed(2)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">买入时间</div>
          <div className="font-mono font-medium text-xs">{formatDateTime(position.first_buy_time)}</div>
        </div>
      </div>
      
      <div className="mt-3 pt-3 border-t border-border/40 flex items-center justify-between">
        <div className="text-xs text-muted-foreground">
          总成本 <span className="text-foreground font-medium">{currencySymbol}{(position.total_cost || position.avg_cost * position.quantity).toFixed(2)}</span>
          {position.currency !== 'USD' && position.total_cost_usd && (
            <span className="block text-[10px] mt-0.5">≈${position.total_cost_usd.toFixed(2)} USD</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onQuickSell();
            }}
            className="px-4 py-1.5 bg-red-500 hover:bg-red-600 text-white text-xs font-medium rounded-lg transition-colors active:scale-95"
          >
            卖出
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onTrade();
            }}
            className="p-1.5 hover:bg-muted rounded-lg transition-colors"
          >
            <ChevronRight size={16} className="text-muted-foreground" />
          </button>
        </div>
      </div>
    </div>
  );
};

// 订单卡片
const OrderCard: React.FC<{ 
  order: Order; 
  onCancel?: () => void;
  canceling?: boolean;
  statusMap: Record<number, { label: string; color: string }>;
}> = ({ order, onCancel, canceling, statusMap }) => {
  const isBuy = order.side === 1;
  const statusInfo = statusMap[order.status] || statusMap[0];
  
  // 【多货币】货币符号
  const currencySymbol = order.currency === 'HKD' ? 'HK$' 
    : order.currency === 'CNY' ? '¥' 
    : '$';
  
  // 【多货币】市场标识
  const marketBadge = order.market === 'HK' 
    ? { flag: '🇭🇰', label: '港股', color: 'text-orange-600', bg: 'bg-orange-500/10' }
    : order.market === 'CN' || order.market === 'SH' || order.market === 'SZ'
    ? { flag: '🇨🇳', label: 'A股', color: 'text-red-600', bg: 'bg-red-500/10' }
    : { flag: '🇺🇸', label: '美股', color: 'text-blue-600', bg: 'bg-blue-500/10' };
  
  return (
    <div className="bg-muted/20 border border-border/50 rounded-2xl p-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={cn("w-1 h-10 rounded-full", isBuy ? "bg-trade-up" : "bg-trade-down")} />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold">{order.stock_code}</span>
              {/* 【多货币】市场标签 */}
              <span className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold",
                marketBadge.bg, marketBadge.color
              )}>
                <span>{marketBadge.flag}</span>
                <span>{marketBadge.label}</span>
              </span>
              <span className={cn(
                "text-[10px] font-bold px-1.5 py-0.5 rounded uppercase",
                isBuy ? "bg-trade-up/10 text-trade-up" : "bg-trade-down/10 text-trade-down"
              )}>
                {isBuy ? '买入' : '卖出'}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {order.order_type === 1 ? '限价' : '市价'} · {formatDateTime(order.created_at)}
            </div>
          </div>
        </div>
        <div className={cn("flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full", statusInfo.color)}>
          {order.status === 0 && <Clock size={12} />}
          {order.status === 1 && <CheckCircle2 size={12} />}
          {order.status === 2 && <XCircle size={12} />}
          {statusInfo.label}
        </div>
      </div>

      {/* 【多货币】市场标识 */}
      {order.currency && (
        <div className="mb-2">
          <span className={cn(
            "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold",
            order.market === 'HK' ? 'bg-orange-500/10 text-orange-600' :
            order.market === 'CN' ? 'bg-red-500/10 text-red-600' :
            'bg-blue-500/10 text-blue-600'
          )}>
            <span>{order.market === 'HK' ? '🇭🇰' : order.market === 'CN' ? '🇨🇳' : '🇺🇸'}</span>
            <span>{order.market === 'HK' ? '港股' : order.market === 'CN' ? 'A股' : '美股'}</span>
          </span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3 text-sm">
        <div>
          <div className="text-xs text-muted-foreground mb-1">委托价</div>
          <div className="font-mono font-medium">{order.currency === 'HKD' ? 'HK$' : order.currency === 'CNY' ? '¥' : '$'}{order.price.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">数量</div>
          <div className="font-mono font-medium">{order.quantity}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">金额</div>
          <div className="font-mono font-medium">{order.currency === 'HKD' ? 'HK$' : order.currency === 'CNY' ? '¥' : '$'}{order.amount.toFixed(2)}</div>
          {/* 【多货币】显示美元等值 */}
          {order.currency && order.currency !== 'USD' && order.amount_usd && (
            <div className="text-[10px] text-muted-foreground/60 mt-0.5">≈${order.amount_usd.toFixed(2)}</div>
          )}
        </div>
      </div>

      {order.status === 1 && order.trade_price > 0 && (
        <div className="mt-3 pt-3 border-t border-border/40 text-xs text-muted-foreground space-y-1">
          <div>
            成交价 <span className="text-foreground font-medium">{order.currency === 'HKD' ? 'HK$' : order.currency === 'CNY' ? '¥' : '$'}{order.trade_price.toFixed(2)}</span>
            <span className="mx-2">·</span>
            手续费 <span className="text-foreground font-medium">{order.currency === 'HKD' ? 'HK$' : order.currency === 'CNY' ? '¥' : '$'}{order.fee.toFixed(2)}</span>
          </div>
          {/* 【多货币】汇率信息 */}
          {order.currency && order.currency !== 'USD' && order.exchange_rate && (
            <div className="text-[10px] text-muted-foreground/70">
              汇率: 1 {order.currency} = ${order.exchange_rate.toFixed(6)} USD · 扣款: ${order.amount_usd.toFixed(2)} USD
            </div>
          )}
          <div>
            成交时间 <span className="text-foreground font-medium">{formatDateTime(order.trade_time)}</span>
          </div>
        </div>
      )}

      {order.status === 0 && onCancel && (
        <div className="mt-3 pt-3 border-t border-border/40 flex justify-end">
          <button
            onClick={(e) => { e.stopPropagation(); onCancel(); }}
            disabled={canceling}
            className="px-4 py-1.5 rounded-lg bg-muted hover:bg-muted/80 text-xs font-medium transition-colors flex items-center gap-1"
          >
            {canceling ? <Loader2 size={12} className="animate-spin" /> : null}
            撤单
          </button>
        </div>
      )}
    </div>
  );
};

// 成交记录卡片
const TradeCard: React.FC<{ trade: Trade; onSell?: (tickerId: number) => void }> = ({ trade, onSell }) => {
  const isBuy = trade.side === 1;
  const isSell = trade.side === 2;
  const hasProfit = isSell && trade.real_profit !== 0;
  const isProfit = trade.real_profit >= 0;
  
  // 计算收益率
  const profitPercent = isSell && trade.total_cost > 0 
    ? (trade.real_profit / trade.total_cost) * 100 
    : 0;
  
  // 【多货币】货币符号
  const currencySymbol = trade.currency === 'HKD' ? 'HK$' 
    : trade.currency === 'CNY' ? '¥' 
    : '$';
  
  // 【多货币】市场标识
  const marketBadge = trade.market === 'HK' 
    ? { flag: '🇭🇰', label: '港股', color: 'text-orange-600', bg: 'bg-orange-500/10' }
    : trade.market === 'CN' || trade.market === 'SH' || trade.market === 'SZ'
    ? { flag: '🇨🇳', label: 'A股', color: 'text-red-600', bg: 'bg-red-500/10' }
    : { flag: '🇺🇸', label: '美股', color: 'text-blue-600', bg: 'bg-blue-500/10' };
  
  return (
    <div className={cn(
      "border rounded-2xl p-4",
      isSell ? "bg-amber-500/5 border-amber-500/20" : "bg-muted/20 border-border/50"
    )}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={cn("w-1 h-10 rounded-full", isBuy ? "bg-trade-up" : "bg-trade-down")} />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold">{trade.stock_code}</span>
              {/* 【多货币】市场标签 */}
              <span className={cn(
                "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold",
                marketBadge.bg, marketBadge.color
              )}>
                <span>{marketBadge.flag}</span>
                <span>{marketBadge.label}</span>
              </span>
              <span className={cn(
                "text-[10px] font-bold px-1.5 py-0.5 rounded uppercase",
                isBuy ? "bg-trade-up/10 text-trade-up" : "bg-trade-down/10 text-trade-down"
              )}>
                {isBuy ? '买入' : '平仓'}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {trade.stock_name || trade.market}
            </div>
          </div>
        </div>
        <div className="text-right">
          {isSell && hasProfit ? (
            <>
              <div className={cn("font-bold tabular-nums", isProfit ? "text-trade-up" : "text-trade-down")}>
                {isProfit ? '+' : ''}{formatCurrency(trade.real_profit)}
              </div>
              <div className={cn("text-xs font-medium", isProfit ? "text-trade-up" : "text-trade-down")}>
                {isProfit ? '+' : ''}{profitPercent.toFixed(2)}%
              </div>
            </>
          ) : (
            <>
              <div className="font-bold tabular-nums">${trade.amount.toFixed(2)}</div>
              <div className="text-xs text-muted-foreground">手续费 ${trade.fee.toFixed(2)}</div>
            </>
          )}
        </div>
      </div>

      {/* 【多货币】买入记录 */}
      {isBuy && (
        <>
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground mb-1">买入价</div>
              <div className="font-mono font-medium">{currencySymbol}{trade.price.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">数量</div>
              <div className="font-mono font-medium">{trade.quantity} 股</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">总金额</div>
              <div className="font-mono font-medium">{currencySymbol}{trade.amount.toFixed(2)}</div>
              {trade.currency !== 'USD' && trade.amount_usd && (
                <div className="text-[10px] text-muted-foreground/60 mt-0.5">≈${trade.amount_usd.toFixed(2)}</div>
              )}
            </div>
          </div>
          {/* 【多货币】汇率信息 */}
          {trade.currency && trade.currency !== 'USD' && trade.exchange_rate && (
            <div className="mt-2 text-[10px] text-muted-foreground/70">
              汇率: 1 {trade.currency} = ${trade.exchange_rate.toFixed(6)} USD · 扣款: ${trade.amount_usd.toFixed(2)} USD
            </div>
          )}
        </>
      )}

      {/* 【多货币】平仓记录 - 详细信息 */}
      {isSell && (
        <>
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground mb-1">买入价</div>
              <div className="font-mono font-medium">{currencySymbol}{(trade.buy_cost || 0).toFixed(2)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">卖出价</div>
              <div className="font-mono font-medium">{currencySymbol}{trade.price.toFixed(2)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">数量</div>
              <div className="font-mono font-medium">{trade.quantity} 股</div>
            </div>
          </div>
          
          <div className="mt-3 pt-3 border-t border-border/40 grid grid-cols-3 gap-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground mb-1">总成本</div>
              <div className="font-mono font-medium">{currencySymbol}{(trade.total_cost || 0).toFixed(2)}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">卖出金额</div>
              <div className="font-mono font-medium">{currencySymbol}{trade.amount.toFixed(2)}</div>
              {trade.currency !== 'USD' && trade.amount_usd && (
                <div className="text-[10px] text-muted-foreground/60">≈${trade.amount_usd.toFixed(2)}</div>
              )}
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">手续费</div>
              <div className="font-mono font-medium text-amber-600">
                {currencySymbol}{(trade.fee + (trade.buy_fee || 0)).toFixed(2)}
              </div>
            </div>
          </div>
          
          <div className="mt-3 pt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-4">
              <span>下单: {formatDateTime(trade.order_time || trade.trade_time)}</span>
              {trade.holding_days > 0 && (
                <span>持仓 {trade.holding_days} 天</span>
              )}
            </div>
            <span>成交: {formatDateTime(trade.trade_time)}</span>
          </div>
        </>
      )}
      
      {/* 【多货币】买入记录的时间和操作 */}
      {isBuy && (
        <div className="mt-3 pt-3 border-t border-border/40 flex items-center justify-between text-xs">
          <div>
            <span className="text-muted-foreground">手续费 {currencySymbol}{trade.fee.toFixed(2)}</span>
            {trade.currency !== 'USD' && trade.fee_usd && (
              <span className="text-[10px] text-muted-foreground/60 ml-1">(${trade.fee_usd.toFixed(2)})</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">{formatDateTime(trade.trade_time)}</span>
            {onSell && trade.ticker_id && (
              <button
                onClick={() => onSell(trade.ticker_id)}
                className="ml-2 px-3 py-1.5 bg-trade-down/10 hover:bg-trade-down/20 text-trade-down font-medium rounded-lg transition-colors text-xs"
              >
                卖出
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// 配资订单状态映射

// 配资订单卡片
const LeverageOrderCard: React.FC<{ 
  order: LeverageOrder; 
  onCancel?: () => void;
  canceling?: boolean;
  statusMap: Record<number, { label: string; color: string }>;
  t: (k: string) => string;
}> = ({ order, onCancel, canceling, statusMap, t }) => {
  const isBuy = order.side === 1;
  const statusInfo = statusMap[order.status] || statusMap[0];
  
  return (
    <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={cn("w-1 h-10 rounded-full", isBuy ? "bg-trade-up" : "bg-trade-down")} />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold">{order.stock_code}</span>
              <span className={cn(
                "text-[10px] font-bold px-1.5 py-0.5 rounded uppercase",
                isBuy ? "bg-trade-up/10 text-trade-up" : "bg-trade-down/10 text-trade-down"
              )}>
                {isBuy ? t('assets.leverageBuy') : t('assets.leverageSell')}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {order.order_type === 1 ? t('trade.limit') : t('trade.market')} · {formatDateTime(order.created_at)}
            </div>
          </div>
        </div>
        <div className={cn("flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full", statusInfo.color)}>
          {order.status === 0 && <Clock size={12} />}
          {order.status === 1 && <CheckCircle2 size={12} />}
          {order.status === 2 && <XCircle size={12} />}
          {statusInfo.label}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 text-sm">
        <div>
          <div className="text-xs text-muted-foreground mb-1">{t('assets.orderPrice')}</div>
          <div className="font-mono font-medium">${order.price.toFixed(2)}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">{t('assets.quantity')}</div>
          <div className="font-mono font-medium">{order.quantity}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground mb-1">{t('assets.amount')}</div>
          <div className="font-mono font-medium">${order.amount.toFixed(2)}</div>
        </div>
      </div>

      {order.status === 1 && order.trade_price > 0 && (
        <div className="mt-3 pt-3 border-t border-amber-500/20 text-xs text-muted-foreground">
          {t('assets.tradePrice')} <span className="text-foreground font-medium">${order.trade_price.toFixed(2)}</span>
          <span className="mx-2">·</span>
          {t('assets.fee')} <span className="text-foreground font-medium">${order.fee.toFixed(2)}</span>
          <span className="mx-2">·</span>
          {t('assets.tradeTime')} <span className="text-foreground font-medium">{formatDateTime(order.trade_time)}</span>
        </div>
      )}

      {order.status === 0 && onCancel && (
        <div className="mt-3 pt-3 border-t border-amber-500/20 flex justify-end">
          <button
            onClick={(e) => { e.stopPropagation(); onCancel(); }}
            disabled={canceling}
            className="px-4 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-600 text-xs font-medium transition-colors flex items-center gap-1"
          >
            {canceling ? <Loader2 size={12} className="animate-spin" /> : null}
            撤单
          </button>
        </div>
      )}
    </div>
  );
};

// 快速卖出弹窗组件
const QuickSellModal: React.FC<{
  show: boolean;
  position: Position | null;
  sellType: 'market' | 'limit';
  sellQuantity: string;
  sellPrice: string;
  loading: boolean;
  onClose: () => void;
  onTypeChange: (type: 'market' | 'limit') => void;
  onQuantityChange: (value: string) => void;
  onPriceChange: (value: string) => void;
  onSubmit: () => void;
}> = ({ show, position, sellType, sellQuantity, sellPrice, loading, onClose, onTypeChange, onQuantityChange, onPriceChange, onSubmit }) => {
  if (!show || !position) return null;

  const qty = parseInt(sellQuantity) || 0;
  const price = parseFloat(sellPrice) || position.current_price;
  const amount = qty * price;
  const fee = amount * 0.001;
  const proceeds = amount - fee;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-background rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[75vh] flex flex-col animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
        {/* 内容区域 */}
        <div className="flex-1 overflow-y-auto p-6">
          <h3 className="text-lg font-bold mb-4">快速卖出</h3>

          {/* 股票信息 */}
          <div className="bg-muted/30 rounded-xl p-4 mb-4">
            <div className="flex items-center justify-between mb-2">
              <div>
                <div className="font-bold text-base">{position.stock_code}</div>
                <div className="text-xs text-muted-foreground">{position.stock_name}</div>
              </div>
              <div className="text-right">
                <div className="text-sm text-muted-foreground">持仓</div>
                <div className="font-bold">{position.quantity} 股</div>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">当前价</span>
              <span className="font-mono font-medium">${position.current_price.toFixed(2)}</span>
            </div>
          </div>

          {/* 订单类型 */}
          <div className="mb-4">
            <label className="text-xs font-semibold text-muted-foreground mb-2 block">订单类型</label>
            <div className="flex gap-2">
              <button
                onClick={() => onTypeChange('market')}
                className={cn(
                  "flex-1 py-2 rounded-lg text-sm font-medium transition-colors",
                  sellType === 'market'
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground"
                )}
              >
                市价单
              </button>
              <button
                onClick={() => onTypeChange('limit')}
                className={cn(
                  "flex-1 py-2 rounded-lg text-sm font-medium transition-colors",
                  sellType === 'limit'
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground"
                )}
              >
                限价单
              </button>
            </div>
          </div>

          {/* 卖出数量 */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-muted-foreground">卖出数量</label>
              <button
                onClick={() => onQuantityChange(position.quantity.toString())}
                className="text-xs text-primary font-medium"
              >
                全部卖出
              </button>
            </div>
            <input
              type="number"
              value={sellQuantity}
              onChange={(e) => onQuantityChange(e.target.value)}
              placeholder="请输入卖出数量"
              className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
            />
          </div>

          {/* 限价价格 */}
          {sellType === 'limit' && (
            <div className="mb-4">
              <label className="text-xs font-semibold text-muted-foreground mb-2 block">卖出价格</label>
              <input
                type="number"
                value={sellPrice}
                onChange={(e) => onPriceChange(e.target.value)}
                placeholder="请输入卖出价格"
                step="0.01"
                className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
              />
            </div>
          )}

          {/* 预估收益 */}
          {qty > 0 && (
            <div className="bg-muted/30 rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">卖出金额</span>
                <span className="font-medium">${amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">手续费</span>
                <span className="font-medium text-orange-500">-${fee.toFixed(2)}</span>
              </div>
              <div className="h-px bg-border" />
              <div className="flex justify-between text-sm font-bold">
                <span>预计到账</span>
                <span className="text-lg text-green-500">${proceeds.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>

        {/* 按钮区域 */}
        <div className="border-t border-border/50 p-4 bg-background">
          <div className="flex gap-3 pb-24">
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-xl bg-muted text-foreground font-medium active:scale-95 transition-transform"
            >
              取消
            </button>
            <button
              onClick={onSubmit}
              disabled={loading || !qty}
              className="flex-1 py-3 rounded-xl bg-red-500 text-white font-medium disabled:opacity-50 flex items-center justify-center gap-2 active:scale-95 transition-transform"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              确认卖出
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AssetsPage;
