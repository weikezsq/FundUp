/**
 * 质押理财页面 - 缓存 + 静默更新优化版
 * 特性：
 * 1. 首次加载显示 loading，之后立即显示缓存数据
 * 2. 后台静默刷新，数据变化时无感更新
 * 3. 切换页面不再重新加载，流畅丝滑
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, TrendingUp, Clock, Shield, ChevronRight, 
  Wallet, History, Gift, Sparkles, Percent, Calendar,
  RefreshCw, Loader2, CheckCircle, AlertCircle
} from 'lucide-react';
import { cn, formatCurrency } from '../utils/cn';
import { Toast, ResultModal, ConfirmModal } from '../components/Modal';
import { useI18n } from '../i18n';
import {
  useStakingStore,
  selectStakingProducts,
  selectStakingOrders,
  selectStakingSummary,
  selectStakingAccount,
  selectStakingLoading,
  selectStakingRefreshing,
  selectStakingInitialized,
} from '../store';
import {
  subscribeStaking,
  redeemStaking,
  StakingProduct,
  StakingOrder,
} from '../services/api';

const StakingPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useI18n();
  
  // ========== 使用全局缓存 Store ==========
  const products = useStakingStore(selectStakingProducts);
  const orders = useStakingStore(selectStakingOrders);
  const summary = useStakingStore(selectStakingSummary);
  const account = useStakingStore(selectStakingAccount);
  const loading = useStakingStore(selectStakingLoading);
  const refreshing = useStakingStore(selectStakingRefreshing);
  const initialized = useStakingStore(selectStakingInitialized);
  const { loadData, refreshData, isStale, updateAfterSubscribe, updateAfterRedeem } = useStakingStore();
  
  const [activeTab, setActiveTab] = useState<'products' | 'orders'>('products');
  const [showSubscribeModal, setShowSubscribeModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<StakingProduct | null>(null);
  const [subscribeAmount, setSubscribeAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // 赎回确认弹窗
  const [showRedeemConfirm, setShowRedeemConfirm] = useState(false);
  const [redeemingOrder, setRedeemingOrder] = useState<StakingOrder | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  
  // Toast 和结果弹窗状态
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'warning' | 'info' }>({ open: false, message: '', type: 'info' });
  const [resultModal, setResultModal] = useState<{ open: boolean; success: boolean; title?: string; message: string }>({ open: false, success: true, message: '' });

  // 风险等级标签
  const riskLabels: Record<number, { label: string; color: string; bg: string }> = {
    1: { label: t('staking.riskLow'), color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-100 dark:bg-emerald-500/20' },
    2: { label: t('staking.riskMedium'), color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-100 dark:bg-amber-500/20' },
    3: { label: t('staking.riskHigh'), color: 'text-red-600 dark:text-red-400', bg: 'bg-red-100 dark:bg-red-500/20' },
  };

  // 状态标签
  const statusLabels: Record<number, { label: string; color: string }> = {
    0: { label: t('staking.statusHolding'), color: 'text-blue-600 dark:text-blue-400' },
    1: { label: t('staking.statusExpired'), color: 'text-muted-foreground' },
    2: { label: t('staking.statusRedeemed'), color: 'text-emerald-600 dark:text-emerald-400' },
    3: { label: t('staking.statusCancelled'), color: 'text-red-600 dark:text-red-400' },
  };
  
  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    setToast({ open: true, message, type });
  };
  
  const showResult = (success: boolean, message: string, title?: string) => {
    setResultModal({ open: true, success, message, title });
  };

  // ========== 数据加载（缓存 + 静默更新）==========
  useEffect(() => {
    // 首次加载 或 数据过期时加载
    if (!initialized) {
      // 首次加载，显示 loading
      loadData(false);
    } else if (isStale(10000)) {
      // 数据过期（10秒），静默更新（不显示 loading）
      loadData(true);
    }
    
    // 后台定时静默刷新（10秒间隔）
    const timer = setInterval(() => {
      loadData(true);
    }, 10000);
    
    return () => clearInterval(timer);
  }, [initialized, isStale, loadData]);

  const handleSubscribe = (product: StakingProduct) => {
    setSelectedProduct(product);
    setSubscribeAmount('');
    setShowSubscribeModal(true);
  };

  const confirmSubscribe = async () => {
    if (!selectedProduct || !subscribeAmount) return;
    
    const amount = parseFloat(subscribeAmount);
    if (isNaN(amount) || amount <= 0) {
      showToast(t('staking.invalidAmount'), 'warning');
      return;
    }
    if (amount < selectedProduct.min_amount) {
      showToast(`${t('staking.minAmountRequired')} $${selectedProduct.min_amount}`, 'warning');
      return;
    }
    if (selectedProduct.max_amount > 0 && amount > selectedProduct.max_amount) {
      showToast(`${t('staking.maxAmountRequired')} $${selectedProduct.max_amount}`, 'warning');
      return;
    }
    if (account && amount > account.balance) {
      showToast(t('staking.balanceInsufficient'), 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await subscribeStaking({
        product_id: selectedProduct.id,
        amount: amount
      });
      if (res.code === 0) {
        setShowSubscribeModal(false);
        updateAfterSubscribe(); // 静默更新数据
        showResult(true, t('staking.startEarning'), t('staking.subscribeSuccess'));
      } else {
        showToast(res.message || t('errors.serverError'), 'error');
      }
    } catch (error) {
      showToast(t('errors.networkError'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // 打开赎回确认弹窗
  const handleRedeem = (order: StakingOrder) => {
    setRedeemingOrder(order);
    setShowRedeemConfirm(true);
  };
  
  // 确认赎回
  const confirmRedeem = async () => {
    if (!redeemingOrder) return;
    
    setRedeeming(true);
    try {
      const res = await redeemStaking(redeemingOrder.id);
      if (res.code === 0) {
        setShowRedeemConfirm(false);
        setRedeemingOrder(null);
        updateAfterRedeem(); // 静默更新数据
        showResult(true, t('staking.fundReturned'), t('staking.redeemSuccess'));
      } else {
        showToast(res.message || t('errors.serverError'), 'error');
      }
    } catch (error) {
      showToast(t('errors.networkError'), 'error');
    } finally {
      setRedeeming(false);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('zh-CN');
  };

  // 首次加载且无数据时显示 loading
  const showFullLoading = loading && !initialized;

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="flex items-center justify-between px-4 py-4">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-muted rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <h1 className="text-lg font-semibold text-foreground">{t('staking.title')}</h1>
          <button 
            onClick={() => refreshData()}
            disabled={refreshing}
            className="p-2 -mr-2 hover:bg-muted rounded-full transition-colors"
          >
            <RefreshCw className={cn("w-5 h-5 text-muted-foreground", refreshing && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* Summary Card */}
      <div className="flex-shrink-0 mx-4 mt-4 p-5 rounded-2xl bg-gradient-to-br from-primary/20 via-primary/10 to-transparent border border-primary/20">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-primary" />
          </div>
          <span className="text-sm font-medium text-muted-foreground">{t('staking.myStaking')}</span>
          {refreshing && <Loader2 className="w-3 h-3 text-primary animate-spin ml-auto" />}
        </div>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <div className="text-xs text-muted-foreground mb-1">{t('staking.holdingAmount')}</div>
            <div className="text-2xl font-bold text-foreground tabular-nums">
              ${summary?.total_investment?.toFixed(2) || '0.00'}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">{t('staking.totalEarnings')}</div>
            <div className="text-2xl font-bold text-trade-up tabular-nums">
              +${summary?.total_earning?.toFixed(2) || '0.00'}
            </div>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-border/50 flex justify-between text-xs text-muted-foreground">
          <span>{t('staking.availableBalance')}: ${account?.balance?.toFixed(2) || '0.00'}</span>
          <button onClick={() => navigate('/deposit')} className="text-primary font-medium">
            {t('staking.goDeposit')} →
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex-shrink-0 flex px-4 mt-6 gap-2">
        <button
          onClick={() => setActiveTab('products')}
          className={cn(
            'flex-1 py-3 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2',
            activeTab === 'products'
              ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          )}
        >
          <Gift className="w-4 h-4" />
          {t('staking.products')}
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={cn(
            'flex-1 py-3 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2',
            activeTab === 'orders'
              ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          )}
        >
          <History className="w-4 h-4" />
          {t('staking.orders')}
        </button>
      </div>

      {/* Content - 修复滚动问题 */}
      <div className="flex-1 overflow-y-auto px-4 mt-4 pb-24">
        {showFullLoading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
            <span className="text-sm text-muted-foreground">{t('common.loading')}</span>
          </div>
        ) : activeTab === 'products' ? (
          <div className="space-y-4">
            {products.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <Gift className="w-16 h-16 opacity-30 mb-4" />
                <p>{t('staking.noProducts')}</p>
              </div>
            ) : (
              products.map((product) => (
                <div
                  key={product.id}
                  className="p-5 rounded-2xl bg-card border border-border hover:border-primary/30 hover:shadow-lg transition-all"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-foreground text-lg">{product.name}</h3>
                        {product.tags && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                            {product.tags.split(',')[0]}
                          </span>
                        )}
                      </div>
                      <span className={cn('text-xs px-2 py-1 rounded-full', riskLabels[product.risk_level]?.bg, riskLabels[product.risk_level]?.color)}>
                        <Shield className="w-3 h-3 inline mr-1" />
                        {riskLabels[product.risk_level]?.label}
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="text-3xl font-bold text-trade-down tabular-nums">
                        {product.annual_rate}%
                      </div>
                      <div className="text-xs text-muted-foreground">{t('staking.annualRate')}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 py-4 border-t border-b border-border/50 text-sm">
                    <div className="text-center">
                      <div className="text-muted-foreground text-xs mb-1 flex items-center justify-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {t('staking.lockDays')}
                      </div>
                      <div className="font-semibold text-foreground">{product.lock_days}{t('staking.days')}</div>
                    </div>
                    <div className="text-center border-x border-border/50">
                      <div className="text-muted-foreground text-xs mb-1">{t('staking.minAmount')}</div>
                      <div className="font-semibold text-foreground">${product.min_amount}</div>
                    </div>
                    <div className="text-center">
                      <div className="text-muted-foreground text-xs mb-1">{t('staking.remainingQuota')}</div>
                      <div className="font-semibold text-foreground">
                        {product.total_quota > 0
                          ? `$${(product.total_quota - product.used_quota).toFixed(0)}`
                          : t('staking.unlimited')}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => handleSubscribe(product)}
                    className="w-full mt-4 py-3 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    {t('staking.subscribe')}
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <History className="w-16 h-16 opacity-30 mb-4" />
                <p>{t('staking.noOrders')}</p>
                <button 
                  onClick={() => setActiveTab('products')}
                  className="mt-4 text-primary font-medium"
                >
                  {t('staking.goSubscribe')} →
                </button>
              </div>
            ) : (
              orders.map((order) => (
                <div
                  key={order.id}
                  className="p-5 rounded-2xl bg-card border border-border"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold text-foreground mb-1">{order.product_name}</h3>
                      <span className={cn('text-xs font-medium', statusLabels[order.status]?.color)}>
                        {order.status === 0 && <Clock className="w-3 h-3 inline mr-1" />}
                        {order.status === 2 && <CheckCircle className="w-3 h-3 inline mr-1" />}
                        {statusLabels[order.status]?.label}
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-bold text-foreground tabular-nums">
                        ${order.amount.toFixed(2)}
                      </div>
                      <div className="text-sm text-trade-up font-medium tabular-nums">
                        +${order.actual_earning?.toFixed(2) || order.expected_earning?.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 py-3 border-t border-border/50 text-sm">
                    <div>
                      <div className="text-muted-foreground text-xs mb-1">{t('staking.annualRate')}</div>
                      <div className="font-semibold text-trade-down">{order.annual_rate}%</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-1">{t('staking.startDate')}</div>
                      <div className="font-medium text-foreground">{formatDate(order.start_date)}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-1">{t('staking.endDate')}</div>
                      <div className="font-medium text-foreground">{formatDate(order.end_date)}</div>
                    </div>
                  </div>

                  {order.status === 0 && (() => {
                    // 计算剩余天数
                    const now = new Date();
                    const endDate = new Date(order.end_date);
                    const remainingDays = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                    const isExpired = remainingDays <= 0;
                    
                    // 获取产品信息以判断是否允许提前赎回
                    const product = products.find(p => p.id === order.product_id);
                    const allowEarlyRedeem = product?.early_redemption === 1;
                    
                    // 如果到期了，显示赎回按钮
                    if (isExpired) {
                      return (
                        <button
                          onClick={() => handleRedeem(order)}
                          className="w-full mt-3 py-2.5 rounded-xl bg-trade-up/10 text-trade-up font-medium hover:bg-trade-up/20 transition-colors"
                        >
                          {t('staking.redeem')}
                        </button>
                      );
                    }
                    
                    // 未到期但允许提前赎回，显示提前赎回按钮（带手续费提示）
                    if (allowEarlyRedeem) {
                      const feePercent = product?.redemption_fee || 0;
                      return (
                        <button
                          onClick={() => handleRedeem(order)}
                          className="w-full mt-3 py-2.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium hover:bg-amber-500/20 transition-colors"
                        >
                          {t('staking.earlyRedeem')} {feePercent > 0 && `(${feePercent}% ${t('staking.fee')})`}
                        </button>
                      );
                    }
                    
                    // 不允许提前赎回，显示倒计时
                    return (
                      <div className="w-full mt-3 py-2.5 rounded-xl bg-muted/50 border border-border/50 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Clock className="w-4 h-4 text-muted-foreground" />
                          <span className="text-muted-foreground font-medium">
                            {remainingDays > 0 ? `${remainingDays} ${t('staking.daysRemaining')}` : t('staking.expiringToday')}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Subscribe Modal - 使用 Portal 渲染到 body */}
      {showSubscribeModal && selectedProduct && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-end justify-center">
          <div
            className="absolute inset-0 bg-black/50 dark:bg-black/70"
            onClick={() => setShowSubscribeModal(false)}
          />
          <div className="relative w-full max-w-md mx-auto bg-background rounded-t-3xl p-6 pb-8 animate-slide-up shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-semibold text-foreground">{t('staking.subscribeTitle')} {selectedProduct.name}</h2>
              <button
                onClick={() => setShowSubscribeModal(false)}
                className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-muted/50">
                <div className="flex justify-between mb-3">
                  <span className="text-muted-foreground text-sm">{t('staking.annualRate')}</span>
                  <span className="text-trade-down font-bold text-lg">{selectedProduct.annual_rate}%</span>
                </div>
                <div className="flex justify-between mb-3">
                  <span className="text-muted-foreground text-sm">{t('staking.lockDays')}</span>
                  <span className="text-foreground font-medium">{selectedProduct.lock_days}{t('staking.days')}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-sm">{t('staking.minAmount')}</span>
                  <span className="text-foreground font-medium">${selectedProduct.min_amount}</span>
                </div>
              </div>

              <div>
                <label className="block text-sm text-muted-foreground mb-2">{t('staking.subscribeAmount')}</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">$</span>
                  <input
                    type="number"
                    value={subscribeAmount}
                    onChange={(e) => setSubscribeAmount(e.target.value)}
                    placeholder={`${t('staking.minAmountTip')} ${selectedProduct.min_amount}`}
                    className="w-full py-3.5 pl-8 pr-4 rounded-xl bg-muted border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-foreground transition-all"
                  />
                </div>
                <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                  <span>{t('staking.availableBalance')}: ${account?.balance?.toFixed(2) || '0.00'}</span>
                  <button
                    onClick={() => setSubscribeAmount(account?.balance?.toString() || '0')}
                    className="text-primary font-medium"
                  >
                    {t('common.all')}
                  </button>
                </div>
              </div>

              {subscribeAmount && parseFloat(subscribeAmount) >= selectedProduct.min_amount && (
                <div className="p-4 rounded-xl bg-trade-up/10 border border-trade-up/20">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
                    <TrendingUp className="w-4 h-4 text-trade-up" />
                    {t('staking.expectedEarnings')}
                  </div>
                  <div className="text-2xl font-bold text-trade-up tabular-nums">
                    +${(parseFloat(subscribeAmount) * (selectedProduct.annual_rate / 100) * selectedProduct.lock_days / 365).toFixed(2)}
                  </div>
                </div>
              )}

              <button
                onClick={confirmSubscribe}
                disabled={submitting || !subscribeAmount}
                className={cn(
                  'w-full py-4 rounded-xl font-semibold transition-all flex items-center justify-center gap-2',
                  submitting || !subscribeAmount
                    ? 'bg-muted text-muted-foreground cursor-not-allowed'
                    : 'bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:opacity-90'
                )}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t('staking.processing')}
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4" />
                    {t('staking.confirmSubscribe')}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      
      {/* 赎回确认弹窗 */}
      <ConfirmModal
        open={showRedeemConfirm}
        onClose={() => {
          setShowRedeemConfirm(false);
          setRedeemingOrder(null);
        }}
        onConfirm={confirmRedeem}
        title={t('staking.redeemTitle')}
        description={t('staking.redeemDesc')}
        confirmText={t('staking.confirmRedeem')}
        cancelText={t('staking.thinkAgain')}
        loading={redeeming}
        type="warning"
      />
      
      {/* Toast 提示 */}
      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast(prev => ({ ...prev, open: false }))}
      />
      
      {/* 结果弹窗 */}
      <ResultModal
        open={resultModal.open}
        success={resultModal.success}
        title={resultModal.title}
        message={resultModal.message}
        onClose={() => setResultModal(prev => ({ ...prev, open: false }))}
      />
    </div>
  );
};

export default StakingPage;
