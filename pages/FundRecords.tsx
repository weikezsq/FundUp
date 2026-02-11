/**
 * 资金记录页面
 */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, RefreshCw, Loader2, ArrowDownLeft, ArrowUpRight, 
  ShoppingCart, Wallet, Coins, DollarSign, TrendingUp, TrendingDown,
  Filter, ChevronDown
} from 'lucide-react';
import { cn, formatCurrency } from '../utils/cn';
import { getFundRecords, FundRecord, getAccount, Account } from '../services/api';

// 资金类型配置
const typeConfig: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  deposit: { label: '充值', icon: <ArrowDownLeft className="w-4 h-4" />, color: 'text-trade-up' },
  withdraw: { label: '提现', icon: <ArrowUpRight className="w-4 h-4" />, color: 'text-trade-down' },
  withdraw_freeze: { label: '提现冻结', icon: <Wallet className="w-4 h-4" />, color: 'text-amber-500' },
  withdraw_refund: { label: '提现退回', icon: <ArrowDownLeft className="w-4 h-4" />, color: 'text-trade-up' },
  buy: { label: '买入成交', icon: <ShoppingCart className="w-4 h-4" />, color: 'text-trade-down' },
  buy_freeze: { label: '下单冻结', icon: <Wallet className="w-4 h-4" />, color: 'text-amber-500' },
  sell: { label: '卖出成交', icon: <DollarSign className="w-4 h-4" />, color: 'text-trade-up' },
  sell_freeze: { label: '卖出冻结', icon: <Wallet className="w-4 h-4" />, color: 'text-slate-500' },
  cancel_refund: { label: '撤单返还', icon: <ArrowDownLeft className="w-4 h-4" />, color: 'text-trade-up' },
  fee: { label: '手续费', icon: <Coins className="w-4 h-4" />, color: 'text-muted-foreground' },
  staking: { label: '💎 理财申购', icon: <TrendingDown className="w-4 h-4" />, color: 'text-purple-600' },
  redeem: { label: '💵 理财返还', icon: <TrendingUp className="w-4 h-4" />, color: 'text-emerald-600' },
  dividend: { label: '💰 理财收益', icon: <Coins className="w-4 h-4" />, color: 'text-emerald-600' },
  staking_earning: { label: '💰 理财收益', icon: <Coins className="w-4 h-4" />, color: 'text-emerald-600' },
  adjust: { label: '系统调整', icon: <Wallet className="w-4 h-4" />, color: 'text-blue-500' },
  ipo_freeze: { label: 'IPO冻结', icon: <Wallet className="w-4 h-4" />, color: 'text-amber-500' },
  ipo_refund: { label: 'IPO退款', icon: <ArrowDownLeft className="w-4 h-4" />, color: 'text-trade-up' },
  ipo_payment: { label: 'IPO缴款', icon: <ShoppingCart className="w-4 h-4" />, color: 'text-trade-down' },
  block_buy: { label: '大宗买入', icon: <ShoppingCart className="w-4 h-4" />, color: 'text-trade-down' },
  block_sell: { label: '大宗卖出', icon: <DollarSign className="w-4 h-4" />, color: 'text-trade-up' },
};

const filterOptions = [
  { value: '', label: '全部类型' },
  { value: 'deposit', label: '充值' },
  { value: 'withdraw', label: '提现' },
  { value: 'buy', label: '买入成交' },
  { value: 'buy_freeze', label: '下单冻结' },
  { value: 'sell', label: '卖出成交' },
  { value: 'cancel_refund', label: '撤单返还' },
  { value: 'staking', label: '理财申购' },
  { value: 'redeem', label: '理财赎回' },
  { value: 'dividend', label: '理财收益' },
];

const FundRecordsPage: React.FC = () => {
  const navigate = useNavigate();
  const [records, setRecords] = useState<FundRecord[]>([]);
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterType, setFilterType] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  
  // 用于无限滚动的 ref
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    loadData();
  }, [filterType]);

  const loadData = async (loadMore = false) => {
    if (!loadMore) {
      setLoading(true);
      setPage(1);
    } else {
      setLoadingMore(true);
    }
    
    try {
      const currentPage = loadMore ? page + 1 : 1;
      const [recordsRes, accountRes] = await Promise.all([
        getFundRecords(filterType || undefined, currentPage, 20),
        !loadMore ? getAccount() : Promise.resolve(null)
      ]);

      if (recordsRes.code === 0 && recordsRes.data) {
        const newRecords = recordsRes.data.list || [];
        if (loadMore) {
          setRecords(prev => [...prev, ...newRecords]);
        } else {
          setRecords(newRecords);
        }
        setHasMore(newRecords.length === 20);
        setPage(currentPage);
      }

      if (accountRes && accountRes.code === 0) {
        setAccount(accountRes.data);
      }
    } catch (error) {
      console.error('加载数据失败:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleLoadMore = useCallback(() => {
    if (!loading && !loadingMore && hasMore) {
      loadData(true);
    }
  }, [loading, loadingMore, hasMore, page]);
  
  // 无限滚动 - 使用 IntersectionObserver 监听
  useEffect(() => {
    if (!loadMoreRef.current) return;

    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loading && !loadingMore && hasMore) {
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
  }, [handleLoadMore, loading, loadingMore, hasMore]);

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getTypeInfo = (type: string) => {
    return typeConfig[type] || { label: type, icon: <Wallet className="w-4 h-4" />, color: 'text-muted-foreground' };
  };

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="flex items-center justify-between px-4 py-4">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-muted rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <h1 className="text-lg font-semibold text-foreground">资金记录</h1>
          <button 
            onClick={handleRefresh}
            disabled={refreshing}
            className="p-2 -mr-2 hover:bg-muted rounded-full transition-colors"
          >
            <RefreshCw className={cn("w-5 h-5 text-muted-foreground", refreshing && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Account Summary */}
        {account && (
          <div className="mx-4 mt-4 p-4 rounded-2xl bg-gradient-to-r from-primary/10 to-primary/5 border border-border">
            <div className="flex justify-between items-center">
              <div>
                <div className="text-sm text-muted-foreground mb-1">可用余额</div>
                <div className="text-2xl font-bold text-foreground tabular-nums">
                  {formatCurrency(account.balance)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-muted-foreground mb-1">冻结金额</div>
                <div className="text-lg font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  {formatCurrency(account.frozen)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filter */}
        <div className="px-4 mt-4">
          <div className="relative">
            <button
              onClick={() => setShowFilter(!showFilter)}
              className="flex items-center gap-2 px-4 py-2 bg-muted rounded-lg text-sm font-medium text-foreground"
            >
              <Filter className="w-4 h-4" />
              {filterOptions.find(o => o.value === filterType)?.label || '全部类型'}
              <ChevronDown className={cn("w-4 h-4 transition-transform", showFilter && "rotate-180")} />
            </button>
            
            {showFilter && (
              <div className="absolute top-full left-0 mt-2 w-48 bg-card border border-border rounded-xl shadow-xl z-20 overflow-hidden">
                {filterOptions.map(option => (
                  <button
                    key={option.value}
                    onClick={() => {
                      setFilterType(option.value);
                      setShowFilter(false);
                    }}
                    className={cn(
                      "w-full px-4 py-3 text-left text-sm transition-colors",
                      filterType === option.value 
                        ? "bg-primary/10 text-primary font-medium" 
                        : "text-foreground hover:bg-muted"
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Records List */}
        <div className="px-4 mt-4 pb-24">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
            <span className="text-sm text-muted-foreground">加载中...</span>
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Wallet className="w-16 h-16 opacity-30 mb-4" />
            <p>暂无资金记录</p>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {records.map((record) => {
                const typeInfo = getTypeInfo(record.type);
                const isPositive = record.amount > 0;
                
                return (
                  <div
                    key={record.id}
                    className="p-4 rounded-xl bg-card border border-border"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-9 h-9 rounded-full flex items-center justify-center",
                          isPositive ? "bg-trade-up/10" : "bg-trade-down/10"
                        )}>
                          <span className={typeInfo.color}>{typeInfo.icon}</span>
                        </div>
                        <div>
                          <div className="font-medium text-foreground">{typeInfo.label}</div>
                          <div className="text-xs text-muted-foreground">{formatDate(record.created_at)}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={cn(
                          "font-bold tabular-nums",
                          isPositive ? "text-trade-up" : "text-trade-down"
                        )}>
                          {isPositive ? '+' : ''}{formatCurrency(record.amount)}
                        </div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          余额: {formatCurrency(record.balance)}
                        </div>
                      </div>
                    </div>
                    
                    {record.remark && (
                      <div className="text-xs mt-2 pt-2 border-t border-border/50">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* 解析市场标识 */}
                          {record.remark.includes('[港股]') && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400 text-[10px] font-bold">
                              🇭🇰 港股
                            </span>
                          )}
                          {record.remark.includes('[美股]') && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-bold">
                              🇺🇸 美股
                            </span>
                          )}
                          {record.remark.includes('[A股]') && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-500/10 text-red-600 dark:text-red-400 text-[10px] font-bold">
                              🇨🇳 A股
                            </span>
                          )}
                          {/* 显示备注文本（移除标识） */}
                          <span className="text-muted-foreground flex-1">
                            {record.remark.replace(/\[(港股|美股|A股)\]/g, '').trim()}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Load More Trigger & Loading Indicator */}
            {hasMore && (
              <div ref={loadMoreRef} className="w-full mt-4 py-3 flex items-center justify-center">
                {loadingMore ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm">加载中...</span>
                  </div>
                ) : (
                  <button
                    onClick={handleLoadMore}
                    className="w-full py-3 text-sm text-primary font-medium hover:bg-muted rounded-xl transition-colors"
                  >
                    加载更多
                  </button>
                )}
              </div>
            )}
            
            {/* 已加载全部 */}
            {!hasMore && records.length > 0 && (
              <div className="w-full mt-4 py-3 text-center text-sm text-muted-foreground">
                已加载全部记录
              </div>
            )}
          </>
        )}
        </div>
      </div>
    </div>
  );
};

export default FundRecordsPage;

