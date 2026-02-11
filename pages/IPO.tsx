/**
 * IPO 新股申购页面 - 精美设计版
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Clock, History, Award, Calendar,
  RefreshCw, Loader2, CheckCircle, AlertCircle, Timer,
  Flame, TrendingUp, ChevronRight
} from 'lucide-react';
import { cn, formatCurrency } from '../utils/cn';
import { Toast, ResultModal } from '../components/Modal';
import {
  getIPOList,
  getMyIPOApplications,
  applyIPO,
  payIPO,
  getAccount,
  getUserInfo,
  IPOStock,
  IPOApplication,
  Account
} from '../services/api';

// IPO状态配置: 0-待开始,1-申购中,2-待中签,3-待缴款,4-待上市,5-已上市
const statusConfig: Record<number, { label: string; color: string; bgLight: string; bgDark: string }> = {
  0: { label: '即将开始', color: 'text-slate-500', bgLight: 'bg-slate-100', bgDark: 'dark:bg-slate-800' },
  1: { label: '火热申购', color: 'text-rose-500', bgLight: 'bg-rose-50', bgDark: 'dark:bg-rose-500/10' },
  2: { label: '待抽签', color: 'text-violet-500', bgLight: 'bg-violet-50', bgDark: 'dark:bg-violet-500/10' },
  3: { label: '待缴款', color: 'text-amber-500', bgLight: 'bg-amber-50', bgDark: 'dark:bg-amber-500/10' },
  4: { label: '待上市', color: 'text-blue-500', bgLight: 'bg-blue-50', bgDark: 'dark:bg-blue-500/10' },
  5: { label: '已上市', color: 'text-emerald-500', bgLight: 'bg-emerald-50', bgDark: 'dark:bg-emerald-500/10' },
};

// 申购记录状态配置: 0-待中签,1-已中签待缴款,2-未中签,3-已缴款待上市,4-已上市,5-放弃缴款
const resultConfig: Record<number, { label: string; color: string; bg: string; icon: React.FC<any> }> = {
  0: { label: '待中签', color: 'text-violet-500', bg: 'bg-violet-50 dark:bg-violet-500/10', icon: Timer },
  1: { label: '待缴款', color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-500/10', icon: AlertCircle },
  2: { label: '未中签', color: 'text-slate-400', bg: 'bg-slate-100 dark:bg-slate-800', icon: AlertCircle },
  3: { label: '待上市', color: 'text-blue-500', bg: 'bg-blue-50 dark:bg-blue-500/10', icon: CheckCircle },
  4: { label: '已上市', color: 'text-emerald-500', bg: 'bg-emerald-50 dark:bg-emerald-500/10', icon: CheckCircle },
  5: { label: '放弃缴款', color: 'text-slate-400', bg: 'bg-slate-100 dark:bg-slate-800', icon: AlertCircle },
};

// 格式化日期
const formatDate = (dateString: string) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const formatDateShort = (dateString: string) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return `${date.getMonth() + 1}.${date.getDate()}`;
};

const IPOPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'list' | 'records'>('list');
  const [ipoList, setIpoList] = useState<IPOStock[]>([]);
  const [applications, setApplications] = useState<IPOApplication[]>([]);
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [selectedIPO, setSelectedIPO] = useState<IPOStock | null>(null);
  const [quantity, setQuantity] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // 缴款弹窗状态
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedApplication, setSelectedApplication] = useState<IPOApplication | null>(null);
  const [payPassword, setPayPassword] = useState('');
  const [paying, setPaying] = useState(false);
  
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
  }, []);

  const loadData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    else setRefreshing(true);
    
    try {
      const [listRes, appsRes, accountRes] = await Promise.all([
        getIPOList(-1, 1, 50),
        getMyIPOApplications(1, 50),
        getAccount()
      ]);

      if (listRes.code === 0) setIpoList(listRes.data?.list || []);
      if (appsRes.code === 0) setApplications(appsRes.data?.list || []);
      if (accountRes.code === 0) setAccount(accountRes.data);
    } catch (error) {
      console.error('加载失败:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // 检查实名认证状态
  const checkKYCStatus = async () => {
    try {
      const res = await getUserInfo();
      if (res.code === 0 && res.data) {
        // kyc_status: 0-未认证, 1-审核中, 2-已认证, 3-已拒绝
        if (res.data.kyc_status !== 2) {
          return false;
        }
        return true;
      }
      return false;
    } catch (error) {
      console.error('获取用户信息失败:', error);
      return false;
    }
  };

  const openApplyModal = async (ipo: IPOStock) => {
    // 检查实名认证状态
    const isKYCVerified = await checkKYCStatus();
    if (!isKYCVerified) {
      showToast('请先完成实名认证', 'warning');
      // 2秒后跳转到实名认证页面
      setTimeout(() => {
        navigate('/kyc');
      }, 2000);
      return;
    }

    setSelectedIPO(ipo);
    setQuantity(String(ipo.min_shares));
    setPassword('');
    setShowModal(true);
  };

  const handleApply = async () => {
    if (!selectedIPO || !quantity || !password) {
      showToast('请填写完整信息', 'warning');
      return;
    }
    
    const qty = parseInt(quantity);
    if (isNaN(qty) || qty < selectedIPO.min_shares) {
      showToast(`最低申购 ${selectedIPO.min_shares} 股`, 'warning');
      return;
    }
    if (selectedIPO.max_shares > 0 && qty > selectedIPO.max_shares) {
      showToast(`最高申购 ${selectedIPO.max_shares} 股`, 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const res = await applyIPO({
        ipo_id: selectedIPO.id,
        quantity: qty,
        trade_password: password
      });
      if (res.code === 0) {
        setShowModal(false);
        loadData();
        showResult(true, '0元申购成功！请等待中签结果，中签后记得及时缴款', '申购成功');
      } else {
        showToast(res.message || '申购失败', 'error');
      }
    } catch (error) {
      showToast('申购失败，请稍后重试', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // 打开缴款弹窗
  const openPayModal = async (app: IPOApplication) => {
    // 检查实名认证状态
    const isKYCVerified = await checkKYCStatus();
    if (!isKYCVerified) {
      showToast('请先完成实名认证', 'warning');
      // 2秒后跳转到实名认证页面
      setTimeout(() => {
        navigate('/kyc');
      }, 2000);
      return;
    }

    setSelectedApplication(app);
    setPayPassword('');
    setShowPayModal(true);
  };

  // 处理缴款
  const handlePay = async () => {
    if (!selectedApplication || !payPassword) {
      showToast('请输入交易密码', 'warning');
      return;
    }

    // 检查余额
    if (account && selectedApplication.amount > account.balance) {
      showToast('余额不足，请先充值', 'error');
      return;
    }

    setPaying(true);
    try {
      const res = await payIPO({
        application_id: selectedApplication.id,
        trade_password: payPassword
      });
      if (res.code === 0) {
        setShowPayModal(false);
        loadData();
        showResult(true, '缴款成功！等待上市后即可交易', '缴款成功');
      } else {
        showToast(res.message || '缴款失败', 'error');
      }
    } catch (error) {
      showToast('缴款失败，请稍后重试', 'error');
    } finally {
      setPaying(false);
    }
  };

  // 统计
  const activeCount = ipoList.filter(i => i.status === 1).length;
  const appliedCount = applications.length;
  const pendingCount = applications.filter(a => a.status === 0).length; // 待中签
  const winCount = applications.filter(a => [1, 3, 4].includes(a.status)).length; // 待缴款、待上市、已上市都算中签

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900">
      {/* Header */}
      <header className="flex-shrink-0 px-4 pt-3 pb-4">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => navigate(-1)} className="w-10 h-10 flex items-center justify-center rounded-full bg-white dark:bg-slate-800 shadow-sm">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold">新股中心</h1>
          <button
            onClick={() => loadData(false)}
            disabled={refreshing}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white dark:bg-slate-800 shadow-sm"
          >
            <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
          </button>
        </div>

        {/* 统计卡片 */}
        <div className="bg-white dark:bg-slate-800/80 rounded-2xl p-4 shadow-sm border border-slate-100 dark:border-slate-700/50">
          <div className="grid grid-cols-4 divide-x divide-slate-100 dark:divide-slate-700">
            <StatItem value={activeCount} label="进行中" highlight />
            <StatItem value={appliedCount} label="已申购" />
            <StatItem value={pendingCount} label="待中签" color="text-violet-500" />
            <StatItem value={winCount} label="已中签" color="text-emerald-500" />
          </div>
        </div>
      </header>

      {/* Tab 切换 */}
      <div className="flex-shrink-0 px-4 mb-3">
        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <TabButton active={activeTab === 'list'} onClick={() => setActiveTab('list')}>
            新股列表
          </TabButton>
          <TabButton active={activeTab === 'records'} onClick={() => setActiveTab('records')}>
            申购记录
          </TabButton>
        </div>
      </div>

      {/* 内容 */}
      <main className="flex-1 overflow-y-auto px-4 pb-8">
        {activeTab === 'list' ? (
          ipoList.length === 0 ? (
            <EmptyState icon={<TrendingUp />} text="暂无新股" />
          ) : (
            <div className="space-y-3">
              {ipoList.map(ipo => {
                // 计算该IPO的累计申购数量（不包括未中签和放弃缴款的）
                const totalApplied = applications
                  .filter(a => a.ipo_id === ipo.id && a.status !== 2 && a.status !== 5)
                  .reduce((sum, a) => sum + a.quantity, 0);
                const reachedMax = ipo.max_shares > 0 && totalApplied >= ipo.max_shares;
                
                return (
                  <IPOCard
                    key={ipo.id}
                    ipo={ipo}
                    applied={reachedMax}
                    totalApplied={totalApplied}
                    onApply={() => openApplyModal(ipo)}
                  />
                );
              })}
            </div>
          )
        ) : (
          applications.length === 0 ? (
            <EmptyState icon={<History />} text="暂无记录" />
          ) : (
            <div className="space-y-3">
              {applications.map(app => (
                <RecordCard key={app.id} record={app} ipoList={ipoList} onPay={openPayModal} />
              ))}
            </div>
          )
        )}
      </main>

      {/* 申购弹窗 */}
      {showModal && selectedIPO && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowModal(false)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl animate-in slide-in-from-bottom duration-300">
            {/* 拖拽指示器 */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>
            
            <div className="px-5 pb-2">
              <div className="flex items-center gap-3 mb-4">
                <StockIcon code={selectedIPO.stock_code} size="lg" />
                <div className="flex-1">
                  <h3 className="font-semibold text-lg">{selectedIPO.stock_name}</h3>
                  <p className="text-sm text-slate-500">{selectedIPO.stock_code} · {selectedIPO.market}</p>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-primary">{formatCurrency(selectedIPO.issue_price)}</div>
                  <div className="text-xs text-slate-400">发行价</div>
                </div>
              </div>

              {/* 信息条 */}
              <div className="flex items-center justify-between py-3 px-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl mb-4">
                <div className="text-center">
                  <div className="text-sm font-medium">{selectedIPO.win_rate}%</div>
                  <div className="text-xs text-slate-400">中签率</div>
                </div>
                <div className="w-px h-8 bg-slate-200 dark:bg-slate-700" />
                <div className="text-center">
                  <div className="text-sm font-medium">{selectedIPO.min_shares}-{selectedIPO.max_shares}</div>
                  <div className="text-xs text-slate-400">申购范围</div>
                </div>
                <div className="w-px h-8 bg-slate-200 dark:bg-slate-700" />
                <div className="text-center">
                  <div className="text-sm font-medium">{formatCurrency(account?.balance || 0)}</div>
                  <div className="text-xs text-slate-400">可用余额</div>
                </div>
              </div>

              {/* 输入区域 */}
              <div className="space-y-4">
                <div>
                  <label className="text-sm text-slate-500 mb-1.5 block">申购数量（股）</label>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full h-12 px-4 bg-slate-50 dark:bg-slate-800 rounded-xl text-base outline-none focus:ring-2 focus:ring-primary/20 transition-shadow"
                    placeholder={`${selectedIPO.min_shares} - ${selectedIPO.max_shares}`}
                  />
                  {quantity && (
                    <p className="text-xs text-slate-400 mt-1.5">
                      中签后需缴款 <span className="text-foreground font-medium">{formatCurrency(selectedIPO.issue_price * parseInt(quantity || '0'))}</span>
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-sm text-slate-500 mb-1.5 block">交易密码</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-12 px-4 bg-slate-50 dark:bg-slate-800 rounded-xl text-base outline-none focus:ring-2 focus:ring-primary/20 transition-shadow"
                    placeholder="请输入交易密码"
                  />
                </div>
              </div>

              {/* 提示 */}
              <p className="text-xs text-slate-400 mt-4 leading-relaxed">
                ⭐ 0元申购，无需冻结资金。中签后请在缴款期内完成缴款，逾期视为放弃
              </p>
            </div>

            {/* 按钮 */}
            <div className="flex gap-3 p-5 pb-8">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 h-12 rounded-xl font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                取消
              </button>
              <button
                onClick={handleApply}
                disabled={submitting}
                className="flex-1 h-12 rounded-xl font-medium bg-primary text-white disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : '确认申购'}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* 缴款弹窗 */}
      {showPayModal && selectedApplication && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowPayModal(false)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl animate-in slide-in-from-bottom duration-300">
            {/* 拖拽指示器 */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>
            
            <div className="px-5 pb-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-xl bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center">
                  <Award className="w-6 h-6 text-amber-500" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-lg">恭喜中签</h3>
                  <p className="text-sm text-slate-500">请在缴款期内完成缴款</p>
                </div>
              </div>

              {/* 中签信息 */}
              <div className="space-y-3 mb-4">
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">股票名称</span>
                  <span className="font-semibold">{selectedApplication.stock_name || '-'}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">中签数量</span>
                  <span className="font-semibold">{selectedApplication.win_quantity || selectedApplication.quantity} 股</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">发行价</span>
                  <span className="font-semibold">{formatCurrency(selectedApplication.issue_price || 0)}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">缴款金额</span>
                  <span className="font-semibold text-lg text-primary">{formatCurrency(
                    (() => {
                      const winQty = selectedApplication.win_quantity || selectedApplication.quantity;
                      const issuePrice = selectedApplication.issue_price || 0;
                      return issuePrice * winQty;
                    })()
                  )}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">可用余额</span>
                  <span className={cn("font-semibold", (() => {
                    const winQty = selectedApplication.win_quantity || selectedApplication.quantity;
                    const issuePrice = selectedApplication.issue_price || 0;
                    const payAmount = issuePrice * winQty;
                    return account && payAmount > account.balance ? "text-rose-500" : "text-emerald-500";
                  })())}>
                    {formatCurrency(account?.balance || 0)}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">缴款截止</span>
                  <span className="text-amber-500 text-sm font-medium">
                    {(() => {
                      const ipo = ipoList.find(i => i.id === selectedApplication.ipo_id);
                      return ipo ? formatDate(ipo.payment_end_time) : '-';
                    })()}
                  </span>
                </div>
              </div>

              {/* 交易密码 */}
              <div>
                <label className="text-sm text-slate-500 mb-1.5 block">交易密码</label>
                <input
                  type="password"
                  value={payPassword}
                  onChange={(e) => setPayPassword(e.target.value)}
                  className="w-full h-12 px-4 bg-slate-50 dark:bg-slate-800 rounded-xl text-base outline-none focus:ring-2 focus:ring-primary/20 transition-shadow"
                  placeholder="请输入交易密码"
                />
              </div>

              {/* 提示 */}
              <p className="text-xs text-slate-400 mt-4 leading-relaxed">
                缴款成功后，股票将在上市日自动配股到您的账户
              </p>
            </div>

            {/* 按钮 */}
            <div className="flex gap-3 p-5 pb-8">
              <button
                onClick={() => setShowPayModal(false)}
                className="flex-1 h-12 rounded-xl font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              >
                取消
              </button>
              <button
                onClick={handlePay}
                disabled={paying}
                className="flex-1 h-12 rounded-xl font-medium bg-amber-500 text-white disabled:opacity-50 hover:bg-amber-600 transition-colors"
              >
                {paying ? <Loader2 className="w-5 h-5 animate-spin mx-auto" /> : '确认缴款'}
              </button>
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

// 统计项
const StatItem: React.FC<{ value: number; label: string; color?: string; highlight?: boolean }> = ({ 
  value, label, color, highlight 
}) => (
  <div className="text-center px-2">
    <div className={cn(
      "text-2xl font-bold tabular-nums",
      color || (highlight ? "text-primary" : "text-foreground")
    )}>
      {value}
    </div>
    <div className="text-xs text-slate-400 mt-0.5">{label}</div>
  </div>
);

// Tab 按钮
const TabButton: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ 
  active, onClick, children 
}) => (
  <button
    onClick={onClick}
    className={cn(
      "px-5 py-2 rounded-lg text-sm font-medium transition-all",
      active 
        ? "bg-white dark:bg-slate-700 text-foreground shadow-sm" 
        : "text-slate-500 hover:text-foreground"
    )}
  >
    {children}
  </button>
);

// 空状态
const EmptyState: React.FC<{ icon: React.ReactNode; text: string }> = ({ icon, text }) => (
  <div className="flex flex-col items-center justify-center py-20 text-slate-300 dark:text-slate-600">
    <div className="w-14 h-14 mb-3">{icon}</div>
    <p className="text-sm text-slate-400">{text}</p>
  </div>
);

// 股票图标
const StockIcon: React.FC<{ code: string; size?: 'sm' | 'md' | 'lg' }> = ({ code, size = 'md' }) => {
  const sizes = { sm: 'w-9 h-9 text-xs', md: 'w-11 h-11 text-sm', lg: 'w-14 h-14 text-base' };
  const colors = [
    'from-blue-500 to-cyan-400',
    'from-violet-500 to-purple-400',
    'from-rose-500 to-pink-400',
    'from-amber-500 to-orange-400',
    'from-emerald-500 to-teal-400',
  ];
  const colorIndex = code.charCodeAt(0) % colors.length;
  
  return (
    <div className={cn(
      "rounded-xl bg-gradient-to-br flex items-center justify-center text-white font-bold shadow-lg",
      sizes[size],
      colors[colorIndex]
    )}>
      {code.slice(0, 2)}
    </div>
  );
};

// IPO 卡片
const IPOCard: React.FC<{ ipo: IPOStock; applied: boolean; totalApplied?: number; onApply: () => void }> = ({ 
  ipo, applied, totalApplied = 0, onApply 
}) => {
  const status = statusConfig[ipo.status] || statusConfig[0];
  const canApply = ipo.status === 1 && !applied;
  
  return (
    <div className="bg-white dark:bg-slate-800/80 rounded-2xl p-4 shadow-sm border border-slate-100 dark:border-slate-700/50 transition-all hover:shadow-md">
      {/* 头部 */}
      <div className="flex items-start gap-3 mb-3">
        <StockIcon code={ipo.stock_code} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold truncate">{ipo.stock_name}</h3>
            {ipo.status === 1 && <Flame className="w-4 h-4 text-rose-500 flex-shrink-0" />}
          </div>
          <p className="text-sm text-slate-400">{ipo.stock_code} · {ipo.market}</p>
        </div>
        <span className={cn(
          "px-2.5 py-1 rounded-lg text-xs font-medium",
          status.bgLight, status.bgDark, status.color
        )}>
          {status.label}
        </span>
      </div>

      {/* 数据行 */}
      <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-100 dark:border-slate-700/50">
        <DataCell label="发行价" value={formatCurrency(ipo.issue_price)} />
        <DataCell label="中签率" value={`${ipo.win_rate}%`} highlight />
        <DataCell label="申购范围" value={`${ipo.min_shares}-${ipo.max_shares}`} />
      </div>

      {/* 底部 */}
      <div className="flex items-center justify-between pt-3">
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatDateShort(ipo.apply_start_time)} - {formatDateShort(ipo.apply_end_time)}
          </span>
          <span className="flex items-center gap-1">
            <Award className="w-3.5 h-3.5" />
            {formatDateShort(ipo.lottery_date)} 开奖
          </span>
        </div>
        
        {applied ? (
          <span className="flex items-center gap-1 text-xs text-slate-500 font-medium">
            <CheckCircle className="w-3.5 h-3.5" />
            已满额 ({totalApplied}/{ipo.max_shares})
          </span>
        ) : canApply ? (
          <button
            onClick={onApply}
            className="flex items-center gap-1 px-4 py-1.5 rounded-lg text-xs font-medium bg-primary text-white hover:bg-primary/90 transition-colors"
          >
            立即申购
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="text-xs text-slate-400">
            {ipo.status === 0 ? '即将开始' : ipo.status === 2 ? '等待开奖' : '已结束'}
          </span>
        )}
      </div>
    </div>
  );
};

// 数据单元格
const DataCell: React.FC<{ label: string; value: string; highlight?: boolean }> = ({ 
  label, value, highlight 
}) => (
  <div className="text-center">
    <div className={cn("font-semibold", highlight && "text-primary")}>{value}</div>
    <div className="text-xs text-slate-400 mt-0.5">{label}</div>
  </div>
);

// 记录卡片
const RecordCard: React.FC<{ record: IPOApplication; ipoList: IPOStock[]; onPay: (app: IPOApplication) => void }> = ({ record, ipoList, onPay }) => {
  const result = resultConfig[record.status] || resultConfig[0];
  const ResultIcon = result.icon;
  const ipo = ipoList.find(i => i.id === record.ipo_id);
  
  // 优先使用 record 自带的股票信息，如果没有再从 ipoList 获取
  const stockName = record.stock_name || ipo?.stock_name || `IPO #${record.ipo_id}`;
  const stockCode = record.stock_code || ipo?.stock_code || '-';
  const market = record.market || ipo?.market || '';
  
  // 根据订单状态判断是否可以缴款
  // status: 0-待中签,1-已中签待缴款,2-未中签,3-已缴款待上市,4-已上市,5-放弃缴款
  // payment_status: 0-未缴款,1-已缴款,2-放弃缴款
  const canPay = record.status === 1 && record.payment_status === 0;
  
  // 根据订单状态获取缴款截止时间
  const getDeadlineInfo = () => {
    // 已中签待缴款 且 未缴款
    if (record.status === 1 && record.payment_status === 0) {
      if (ipo?.payment_end_time) {
        const deadline = new Date(ipo.payment_end_time);
        const now = new Date();
        if (!isNaN(deadline.getTime()) && deadline.getTime() > now.getTime()) {
          return {
            showDeadline: true,
            deadlineText: formatDate(ipo.payment_end_time),
            timeRemaining: (() => {
              const diff = deadline.getTime() - now.getTime();
              const hours = Math.floor(diff / (1000 * 60 * 60));
              if (hours < 24) {
                return `${hours}小时后截止`;
              } else {
                const days = Math.floor(hours / 24);
                return `${days}天后截止`;
              }
            })()
          };
        }
      }
    }
    return { showDeadline: false, deadlineText: '', timeRemaining: '' };
  };
  
  const deadlineInfo = getDeadlineInfo();
  
  return (
    <div className="bg-white dark:bg-slate-800/80 rounded-2xl p-4 shadow-sm border border-slate-100 dark:border-slate-700/50">
      {/* 股票信息 - 优化显示 */}
      <div className="flex items-start gap-3 mb-3">
        <StockIcon code={stockCode} size="sm" />
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-base">{stockName}</h3>
          <p className="text-sm text-slate-400 mt-0.5">
            {stockCode} {market && `· ${market}`}
          </p>
        </div>
        <span className={cn("flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium shrink-0", result.bg, result.color)}>
          <ResultIcon className="w-3.5 h-3.5" />
          {result.label}
        </span>
      </div>

      {/* 数据展示 */}
      <div className="grid grid-cols-3 gap-3 py-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl mb-3">
        <DataCell label="申购数量" value={`${record.quantity} 股`} />
        {record.status === 1 ? (
          // 已中签待缴款状态，显示中签数量和需缴金额
          <>
            <DataCell label="中签数量" value={`${record.win_quantity || record.quantity} 股`} highlight />
            <DataCell label="需缴金额" value={formatCurrency((record.issue_price || ipo?.issue_price || 0) * (record.win_quantity || record.quantity))} highlight />
          </>
        ) : (
          <>
            <DataCell label="申购金额" value={formatCurrency(record.amount)} />
            <DataCell label={record.payment_status === 1 ? "已缴金额" : "需缴金额"} value={formatCurrency(record.payment_status === 1 ? record.payment_amount : record.amount)} />
          </>
        )}
      </div>

      {/* 底部信息 */}
      <div className="space-y-2">
        {/* 缴款截止时间 - 待缴款状态显示 */}
        {deadlineInfo.showDeadline && (
          <div className="px-3 py-2.5 bg-amber-50 dark:bg-amber-500/10 rounded-lg border border-amber-200 dark:border-amber-500/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Timer className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">缴款截止时间</span>
              </div>
              <span className="text-xs font-medium text-amber-500">
                {deadlineInfo.timeRemaining}
              </span>
            </div>
            <div className="mt-1.5 ml-5 text-sm font-bold text-amber-600 dark:text-amber-400">
              {deadlineInfo.deadlineText}
            </div>
          </div>
        )}
        
        {/* 操作按钮和时间 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Clock className="w-3.5 h-3.5" />
            {formatDate(record.created_at)}
          </div>
          
          {canPay && (
            <button
              onClick={() => onPay(record)}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-amber-500 text-white hover:bg-amber-600 transition-colors shadow-sm"
            >
              立即缴款
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default IPOPage;
