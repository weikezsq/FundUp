/**
 * 配资杠杆页面
 */
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, TrendingUp, TrendingDown, AlertTriangle, 
  Wallet, BarChart3, DollarSign, ChevronRight, Plus,
  Shield, Clock, Percent, CheckCircle, XCircle, Loader2, Info
} from 'lucide-react';
import { cn, formatCurrency } from '../utils/cn';
import { useI18n } from '../i18n';
import { Toast, ResultModal } from '../components/Modal';
import {
  getLeverageProducts,
  getMyLeverageAccount,
  applyLeverageAccount,
  getLeveragePositions,
  getLeverageOrders,
  settleLeverageAccount,
  type LeverageProduct,
  type LeverageAccount,
  type LeveragePosition,
  type LeverageOrder
} from '../services/api';

const getAccountStatus = (t: (k: string) => string) => ({
  0: { text: t('leverage.statusPending'), color: 'bg-amber-500' },
  1: { text: t('leverage.statusNormal'), color: 'bg-emerald-500' },
  2: { text: t('leverage.statusWarning'), color: 'bg-orange-500' },
  3: { text: t('leverage.statusLiquidation'), color: 'bg-rose-500' },
  4: { text: t('leverage.statusClosed'), color: 'bg-slate-500' },
  5: { text: t('leverage.statusSettled'), color: 'bg-slate-400' },
  6: { text: t('leverage.statusRejected'), color: 'bg-rose-600' },
});

const LeveragePage: React.FC = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const ACCOUNT_STATUS = getAccountStatus(t);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<LeverageProduct[]>([]);
  const [account, setAccount] = useState<LeverageAccount | null>(null);
  const [positions, setPositions] = useState<LeveragePosition[]>([]);
  const [orders, setOrders] = useState<LeverageOrder[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'positions' | 'orders'>('overview');
  
  // 申请表单
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<LeverageProduct | null>(null);
  const [applyMargin, setApplyMargin] = useState('');
  const [applyPassword, setApplyPassword] = useState('');
  const [applying, setApplying] = useState(false);
  
  // 结算表单
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settlePassword, setSettlePassword] = useState('');
  const [settling, setSettling] = useState(false);
  
  // Toast 和结果弹窗状态
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'warning' | 'info' }>({ open: false, message: '', type: 'info' });
  const [resultModal, setResultModal] = useState<{ open: boolean; success: boolean; title?: string; message: string }>({ open: false, success: true, message: '' });
  
  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    setToast({ open: true, message, type });
  };
  
  const showResult = (success: boolean, message: string, title?: string) => {
    setResultModal({ open: true, success, message, title });
  };

  useEffect(() => {
    loadData();
    // 每3秒刷新数据
    const interval = setInterval(loadData, 3000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      const [prodRes, accRes] = await Promise.all([
        getLeverageProducts(),
        getMyLeverageAccount()
      ]);
      
      if (prodRes.code === 0) {
        setProducts(prodRes.data || []);
      }
      
      if (accRes.code === 0 && accRes.data) {
        setAccount(accRes.data);
        // 加载持仓和订单
        const [posRes, ordRes] = await Promise.all([
          getLeveragePositions(accRes.data.id),
          getLeverageOrders(accRes.data.id, -1, 1, 10)
        ]);
        if (posRes.code === 0) setPositions(posRes.data || []);
        if (ordRes.code === 0) setOrders(ordRes.data?.list || []);
      } else {
        setAccount(null);
      }
    } catch (error) {
      console.error('Load data error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!selectedProduct || !applyMargin || !applyPassword) return;
    
    const margin = parseFloat(applyMargin);
    if (margin < selectedProduct.min_margin || margin > selectedProduct.max_margin) {
      showToast(`保证金范围：$${selectedProduct.min_margin} - $${selectedProduct.max_margin}`, 'warning');
      return;
    }

    setApplying(true);
    try {
      const res = await applyLeverageAccount({
        product_id: selectedProduct.id,
        margin,
        trade_password: applyPassword
      });
      
      if (res.code === 0) {
        setShowApplyModal(false);
        setSelectedProduct(null);
        setApplyMargin('');
        setApplyPassword('');
        loadData();
        showResult(true, t('leverage.applySubmitted'), t('common.resultSuccessTitle'));
      } else {
        showToast(res.message || '申请失败', 'error');
      }
    } catch (error: any) {
      showToast(error.message || '申请失败', 'error');
    } finally {
      setApplying(false);
    }
  };

  // 结算账户
  const handleSettle = async () => {
    if (!account || !settlePassword) return;
    
    setSettling(true);
    try {
      const res = await settleLeverageAccount(account.id, settlePassword);
      
      if (res.code === 0) {
        setShowSettleModal(false);
        setSettlePassword('');
        loadData();
        showResult(true, '资金已返还到您的主账户', '结算成功');
      } else {
        showToast(res.message || '结算失败', 'error');
      }
    } catch (error: any) {
      showToast(error.message || '结算失败', 'error');
    } finally {
      setSettling(false);
    }
  };

  const getRiskColor = (account: LeverageAccount) => {
    if (account.risk_ratio < account.liquidation_line) return 'text-rose-500';
    if (account.risk_ratio < account.warning_line) return 'text-amber-500';
    return 'text-emerald-500';
  };

  const getRiskPercent = (account: LeverageAccount) => {
    // 将风险率映射到百分比（假设风险率范围1-2）
    const percent = Math.min(Math.max((account.risk_ratio - 1) * 100, 0), 100);
    return percent;
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-background">
      {/* Header */}
      <div className="flex-shrink-0 bg-background border-b border-border">
        <div className="flex items-center justify-between px-4 py-3">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-accent rounded-lg">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold">配资杠杆</h1>
          <div className="w-9" />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-8">
        {/* 没有账户时显示产品列表 */}
        {!account && (
          <div className="p-4 space-y-4">
            <div className="text-center py-6">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
                <TrendingUp className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-bold mb-2">开通融资账户</h2>
              <p className="text-muted-foreground text-sm">选择合适的杠杆产品，开启您的配资交易</p>
            </div>

            <div className="space-y-3">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="bg-card border border-border rounded-xl p-4 hover:shadow-md transition-shadow"
                  onClick={() => {
                    setSelectedProduct(product);
                    setShowApplyModal(true);
                  }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-white font-bold">
                        {product.leverage}x
                      </div>
                      <div>
                        <h3 className="font-semibold">{product.name}</h3>
                        <p className="text-xs text-muted-foreground">{product.description || '高杠杆，高收益'}</p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground" />
                  </div>
                  
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div className="text-center p-2 bg-muted/50 rounded-lg">
                      <div className="text-xs text-muted-foreground mb-1">日利率</div>
                      <div className="font-medium">{(product.daily_interest_rate * 100).toFixed(3)}%</div>
                    </div>
                    <div className="text-center p-2 bg-muted/50 rounded-lg">
                      <div className="text-xs text-muted-foreground mb-1">预警线</div>
                      <div className="font-medium text-amber-500">{(product.warning_line * 100).toFixed(0)}%</div>
                    </div>
                    <div className="text-center p-2 bg-muted/50 rounded-lg">
                      <div className="text-xs text-muted-foreground mb-1">平仓线</div>
                      <div className="font-medium text-rose-500">{(product.liquidation_line * 100).toFixed(0)}%</div>
                    </div>
                  </div>
                  
                  <div className="mt-3 pt-3 border-t border-border text-xs text-muted-foreground">
                    保证金：{formatCurrency(product.min_margin)} - {formatCurrency(product.max_margin)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 有账户时显示账户信息 */}
        {account && (
          <div className="p-4 space-y-4">
            {/* 账户概览卡片 */}
            <div className="bg-gradient-to-br from-primary via-primary/90 to-primary/70 rounded-2xl p-5 text-white">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-sm opacity-80">融资账户</div>
                  <div className="text-2xl font-bold">{account.product_name}</div>
                </div>
                <div className={cn(
                  "px-3 py-1 rounded-full text-xs font-medium",
                  ACCOUNT_STATUS[account.status as keyof typeof ACCOUNT_STATUS]?.color || 'bg-slate-500'
                )}>
                  {ACCOUNT_STATUS[account.status as keyof typeof ACCOUNT_STATUS]?.text || '未知'}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <div className="text-sm opacity-70">总资产</div>
                  <div className="text-xl font-bold">{formatCurrency(account.total_assets)}</div>
                </div>
                <div>
                  <div className="text-sm opacity-70">可用资金</div>
                  <div className="text-xl font-bold">{formatCurrency(account.available)}</div>
                </div>
              </div>

              {/* 风险率进度条 */}
              <div className="bg-white/20 rounded-lg p-3">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span>风险率</span>
                  <span className={getRiskColor(account)}>{(account.risk_ratio * 100).toFixed(1)}%</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full overflow-hidden">
                  <div 
                    className={cn(
                      "h-full rounded-full transition-all",
                      account.risk_ratio < account.liquidation_line ? 'bg-rose-500' :
                      account.risk_ratio < account.warning_line ? 'bg-amber-500' : 'bg-emerald-500'
                    )}
                    style={{ width: `${getRiskPercent(account)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs mt-1 opacity-60">
                  <span>平仓{(account.liquidation_line * 100).toFixed(0)}%</span>
                  <span>预警{(account.warning_line * 100).toFixed(0)}%</span>
                </div>
              </div>
            </div>

            {/* 资金详情 */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <Wallet className="w-4 h-4" />
                  <span className="text-sm">保证金</span>
                </div>
                <div className="text-lg font-bold">{formatCurrency(account.margin)}</div>
              </div>
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <DollarSign className="w-4 h-4" />
                  <span className="text-sm">配资金额</span>
                </div>
                <div className="text-lg font-bold">{formatCurrency(account.borrowed)}</div>
              </div>
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <BarChart3 className="w-4 h-4" />
                  <span className="text-sm">持仓市值</span>
                </div>
                <div className="text-lg font-bold">{formatCurrency(account.position_value)}</div>
              </div>
              <div className="bg-card border border-border rounded-xl p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-2">
                  <TrendingUp className="w-4 h-4" />
                  <span className="text-sm">浮动盈亏</span>
                </div>
                <div className={cn(
                  "text-lg font-bold",
                  account.floating_pl >= 0 ? 'text-trade-up' : 'text-trade-down'
                )}>
                  {account.floating_pl >= 0 ? '+' : ''}{formatCurrency(account.floating_pl)}
                </div>
              </div>
            </div>

            {/* Tab 切换 */}
            <div className="flex bg-muted rounded-lg p-1">
              {[
                { key: 'overview', label: '概览' },
                { key: 'positions', label: '持仓' },
                { key: 'orders', label: '委托' }
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as any)}
                  className={cn(
                    "flex-1 py-2 text-sm font-medium rounded-md transition-colors",
                    activeTab === tab.key
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab 内容 */}
            {activeTab === 'overview' && (
              <div className="space-y-3">
                <div className="bg-card border border-border rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm text-muted-foreground">杠杆倍数</span>
                    <span className="font-bold">{account.leverage}倍</span>
                  </div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm text-muted-foreground">已实现盈亏</span>
                    <span className={cn("font-bold", account.realized_pl >= 0 ? 'text-trade-up' : 'text-trade-down')}>
                      {account.realized_pl >= 0 ? '+' : ''}{formatCurrency(account.realized_pl)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm text-muted-foreground">累计利息</span>
                    <span className="font-bold text-rose-500">-{formatCurrency(account.interest_accrued)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">到期时间</span>
                    <span className="font-medium">{account.expire_time || '-'}</span>
                  </div>
                </div>

                {/* 操作按钮 */}
                {(account.status === 1 || account.status === 2) && (
                  <div className="flex gap-3">
                    <button
                      onClick={() => navigate('/markets')}
                      className="flex-1 py-3 bg-primary text-primary-foreground rounded-xl font-medium"
                    >
                      去交易
                    </button>
                    <button
                      onClick={() => setShowSettleModal(true)}
                      className="flex-1 py-3 bg-rose-500 text-white rounded-xl font-medium"
                    >
                      结算平仓
                    </button>
                  </div>
                )}
                
                {/* 待审批状态 */}
                {account.status === 0 && (
                  <div className="text-center py-4 text-muted-foreground text-sm">
                    <Clock className="w-8 h-8 mx-auto mb-2 text-amber-500" />
                    您的申请正在审核中，请耐心等待
                  </div>
                )}
                
                {/* 强平中状态 */}
                {account.status === 3 && (
                  <div className="text-center py-4 text-rose-500 text-sm">
                    <AlertTriangle className="w-8 h-8 mx-auto mb-2" />
                    账户正在强制平仓中，请等待处理完成
                  </div>
                )}
              </div>
            )}

            {activeTab === 'positions' && (
              <div className="space-y-3">
                {positions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无持仓
                  </div>
                ) : (
                  positions.map((pos) => (
                    <div key={pos.id} className="bg-card border border-border rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <div className="font-semibold">{pos.stock_code}</div>
                          <div className="text-xs text-muted-foreground">{pos.stock_name}</div>
                        </div>
                        <div className="text-right">
                          <div className={cn(
                            "font-bold",
                            pos.floating_pl >= 0 ? 'text-trade-up' : 'text-trade-down'
                          )}>
                            {pos.floating_pl >= 0 ? '+' : ''}{formatCurrency(pos.floating_pl)}
                          </div>
                          <div className={cn(
                            "text-xs",
                            pos.floating_pl_rate >= 0 ? 'text-trade-up' : 'text-trade-down'
                          )}>
                            {(pos.floating_pl_rate * 100).toFixed(2)}%
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <div className="text-xs text-muted-foreground">持仓</div>
                          <div>{pos.quantity}股</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground">成本</div>
                          <div>${pos.avg_cost.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground">现价</div>
                          <div>${pos.current_price.toFixed(2)}</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'orders' && (
              <div className="space-y-3">
                {orders.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    暂无委托
                  </div>
                ) : (
                  orders.map((order) => (
                    <div key={order.id} className="bg-card border border-border rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-xs font-medium",
                            order.side === 1 ? 'bg-trade-up/10 text-trade-up' : 'bg-trade-down/10 text-trade-down'
                          )}>
                            {order.side === 1 ? '买入' : '卖出'}
                          </span>
                          <span className="font-semibold">{order.stock_code}</span>
                        </div>
                        <div className={cn(
                          "text-xs px-2 py-0.5 rounded",
                          order.status === 0 ? 'bg-amber-500/10 text-amber-500' :
                          order.status === 1 ? 'bg-emerald-500/10 text-emerald-500' :
                          'bg-slate-500/10 text-slate-500'
                        )}>
                          {order.status === 0 ? '待成交' : order.status === 1 ? '已成交' : '已取消'}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <div>
                          <div className="text-xs text-muted-foreground">价格</div>
                          <div>${order.price.toFixed(2)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground">数量</div>
                          <div>{order.quantity}股</div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground">金额</div>
                          <div>{formatCurrency(order.amount)}</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 申请弹窗 */}
      {showApplyModal && selectedProduct && (
        <div className="fixed inset-0 z-[100] overflow-hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-md" onClick={() => setShowApplyModal(false)} />
          <div className="absolute inset-0 flex items-end justify-center p-4">
            <div 
              className="relative w-full max-w-md bg-gradient-to-b from-background to-background/95 rounded-t-3xl shadow-2xl border border-white/10 animate-in slide-in-from-bottom duration-300"
              onClick={(e) => e.stopPropagation()}
              style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 24px), 24px)' }}
            >
              {/* 拖拽指示器 */}
              <div className="flex justify-center pt-3 pb-2">
                <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
              </div>
              
              <div className="px-6 pb-6">
                {/* 标题 */}
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center">
                    <TrendingUp size={24} className="text-primary" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold">申请 {selectedProduct.name}</h2>
                    <p className="text-sm text-muted-foreground">{selectedProduct.leverage}倍杠杆</p>
                  </div>
                </div>
                
                {/* 产品信息卡片 */}
                <div className="bg-muted/30 rounded-2xl p-4 mb-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 bg-background/50 rounded-xl">
                      <div className="text-xs text-muted-foreground mb-1">杠杆倍数</div>
                      <div className="text-lg font-bold text-primary">{selectedProduct.leverage}x</div>
                    </div>
                    <div className="text-center p-3 bg-background/50 rounded-xl">
                      <div className="text-xs text-muted-foreground mb-1">日利率</div>
                      <div className="text-lg font-bold">{(selectedProduct.daily_interest_rate * 100).toFixed(3)}%</div>
                    </div>
                    <div className="text-center p-3 bg-background/50 rounded-xl">
                      <div className="text-xs text-muted-foreground mb-1">预警线</div>
                      <div className="text-lg font-bold text-amber-500">{(selectedProduct.warning_line * 100).toFixed(0)}%</div>
                    </div>
                    <div className="text-center p-3 bg-background/50 rounded-xl">
                      <div className="text-xs text-muted-foreground mb-1">平仓线</div>
                      <div className="text-lg font-bold text-rose-500">{(selectedProduct.liquidation_line * 100).toFixed(0)}%</div>
                    </div>
                  </div>
                </div>

                {/* 表单 */}
                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-sm font-medium mb-2">
                      保证金（{formatCurrency(selectedProduct.min_margin)} - {formatCurrency(selectedProduct.max_margin)}）
                    </label>
                    <input
                      type="number"
                      value={applyMargin}
                      onChange={(e) => setApplyMargin(e.target.value)}
                      placeholder="请输入保证金金额"
                      className={cn(
                        "w-full px-4 py-3.5 rounded-2xl transition-all",
                        "bg-muted/50 border-2 border-transparent",
                        "focus:border-primary focus:bg-background",
                        "outline-none text-lg font-medium"
                      )}
                    />
                  </div>
                  
                  {applyMargin && (
                    <div className="p-4 bg-primary/5 border border-primary/10 rounded-2xl space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">保证金</span>
                        <span className="font-medium">{formatCurrency(parseFloat(applyMargin) || 0)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">配资金额</span>
                        <span className="font-medium">{formatCurrency((parseFloat(applyMargin) || 0) * (selectedProduct.leverage - 1))}</span>
                      </div>
                      <div className="h-px bg-border/50" />
                      <div className="flex justify-between">
                        <span className="font-bold">总操盘资金</span>
                        <span className="font-bold text-primary text-lg">{formatCurrency((parseFloat(applyMargin) || 0) * selectedProduct.leverage)}</span>
                      </div>
                    </div>
                  )}
                  
                  <div>
                    <label className="block text-sm font-medium mb-2">交易密码</label>
                    <input
                      type="password"
                      value={applyPassword}
                      onChange={(e) => setApplyPassword(e.target.value)}
                      placeholder="请输入交易密码"
                      className={cn(
                        "w-full px-4 py-3.5 rounded-2xl transition-all",
                        "bg-muted/50 border-2 border-transparent",
                        "focus:border-primary focus:bg-background",
                        "outline-none text-center text-lg font-medium tracking-widest",
                        "placeholder:tracking-normal"
                      )}
                    />
                  </div>
                </div>

                {/* 按钮组 */}
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowApplyModal(false)}
                    className="flex-1 py-3.5 rounded-2xl font-semibold bg-muted/80 hover:bg-muted text-foreground transition-all active:scale-[0.98]"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleApply}
                    disabled={applying || !applyMargin || !applyPassword}
                    className={cn(
                      "flex-1 py-3.5 rounded-2xl font-semibold text-white transition-all active:scale-[0.98]",
                      "bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70",
                      "flex items-center justify-center gap-2",
                      (applying || !applyMargin || !applyPassword) && "opacity-50"
                    )}
                  >
                    {applying ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        提交中...
                      </>
                    ) : '确认申请'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* 结算确认弹窗 */}
      {showSettleModal && account && (
        <div className="fixed inset-0 z-[100] overflow-hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-md" onClick={() => setShowSettleModal(false)} />
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div 
              className="relative w-full max-w-sm bg-gradient-to-b from-background to-background/95 rounded-3xl shadow-2xl border border-white/10 animate-in zoom-in-95 duration-300 p-6"
              onClick={(e) => e.stopPropagation()}
            >
              {/* 图标 */}
              <div className="flex justify-center mb-5">
                <div className="w-16 h-16 rounded-2xl bg-rose-500/10 flex items-center justify-center shadow-lg">
                  <AlertTriangle className="w-8 h-8 text-rose-500" />
                </div>
              </div>
              
              {/* 标题 */}
              <div className="text-center mb-5">
                <h2 className="text-xl font-bold mb-2">确认结算</h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  结算后将平掉所有持仓，归还配资金额，剩余资金返还至主账户
                </p>
              </div>
              
              {/* 资产明细卡片 */}
              <div className="bg-muted/30 rounded-2xl p-4 mb-5 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">账户总资产</span>
                  <span className="font-semibold">{formatCurrency(account.total_assets)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">持仓市值</span>
                  <span className="font-semibold">{formatCurrency(account.position_value)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">配资金额</span>
                  <span className="font-semibold text-rose-500">-{formatCurrency(account.borrowed)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">待付利息</span>
                  <span className="font-semibold text-rose-500">-{formatCurrency(account.interest_accrued - account.interest_paid)}</span>
                </div>
                
                <div className="h-px bg-border/50" />
                
                <div className="flex justify-between items-center">
                  <span className="font-bold">预计返还</span>
                  <span className={cn(
                    "text-xl font-bold",
                    account.total_assets - account.borrowed - (account.interest_accrued - account.interest_paid) >= 0 
                      ? 'text-emerald-500' : 'text-rose-500'
                  )}>
                    {formatCurrency(Math.max(0, account.total_assets - account.borrowed - (account.interest_accrued - account.interest_paid)))}
                  </span>
                </div>
              </div>
              
              {/* 持仓提示 */}
              {account.position_value > 0 && (
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-3 mb-5 flex items-start gap-2">
                  <Info className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-amber-600 dark:text-amber-400">
                    当前有持仓，结算将按市价卖出所有股票
                  </span>
                </div>
              )}
              
              {/* 密码输入 */}
              <div className="mb-6">
                <label className="block text-sm font-medium mb-2">请输入交易密码确认</label>
                <input
                  type="password"
                  value={settlePassword}
                  onChange={(e) => setSettlePassword(e.target.value)}
                  placeholder="交易密码"
                  className={cn(
                    "w-full px-4 py-3.5 rounded-2xl text-center text-lg font-medium tracking-widest",
                    "bg-muted/50 border-2 border-transparent",
                    "focus:border-rose-500 focus:bg-background",
                    "outline-none transition-all",
                    "placeholder:text-muted-foreground/50 placeholder:tracking-normal placeholder:font-normal placeholder:text-base"
                  )}
                />
              </div>
              
              {/* 按钮组 */}
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowSettleModal(false);
                    setSettlePassword('');
                  }}
                  className="flex-1 py-3.5 rounded-2xl font-semibold bg-muted/80 hover:bg-muted text-foreground transition-all active:scale-[0.98]"
                >
                  取消
                </button>
                <button
                  onClick={handleSettle}
                  disabled={settling || !settlePassword}
                  className={cn(
                    "flex-1 py-3.5 rounded-2xl font-semibold text-white transition-all active:scale-[0.98]",
                    "bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700",
                    "flex items-center justify-center gap-2",
                    (settling || !settlePassword) && "opacity-50"
                  )}
                >
                  {settling ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      处理中...
                    </>
                  ) : '确认结算'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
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

export default LeveragePage;
