/**
 * 提现页面组件
 */
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Wallet, AlertCircle, CheckCircle2, Loader2, Info, ChevronDown, Building2, Plus } from 'lucide-react';
import { cn } from '../utils/cn';
import { 
  getAccount, 
  Account, 
  tokenManager,
  getCryptoAddresses,
  getBankCards,
  createWithdrawal,
  CryptoAddress,
  BankCard
} from '../services/api';

interface WithdrawPageProps {
  onBack: () => void;
  onNavigateToAddressManage?: () => void;
}

// 提现方式
const WITHDRAW_METHODS = [
  { id: 'crypto', name: '加密货币', icon: Wallet, desc: '预计1小时内到账' },
  { id: 'bank', name: '银行卡', icon: Building2, desc: '1-3个工作日到账' },
];

export const WithdrawPage: React.FC<WithdrawPageProps> = ({ onBack, onNavigateToAddressManage }) => {
  const [method, setMethod] = useState<'crypto' | 'bank'>('crypto');
  const [amount, setAmount] = useState('');
  const [tradePassword, setTradePassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // 地址选择
  const [selectedAddressId, setSelectedAddressId] = useState<number>(0);
  const [selectedBankCardId, setSelectedBankCardId] = useState<number>(0);
  const [cryptoAddresses, setCryptoAddresses] = useState<CryptoAddress[]>([]);
  const [bankCards, setBankCards] = useState<BankCard[]>([]);
  
  // 账户信息
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  
  // 提交状态
  const [submitting, setSubmitting] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [resultSuccess, setResultSuccess] = useState(false);
  const [resultMessage, setResultMessage] = useState('');

  // 加载账户信息和地址列表
  useEffect(() => {
    const loadData = async () => {
      if (!tokenManager.isLoggedIn()) {
        setLoading(false);
        return;
      }
      
      try {
        const [accountRes, cryptoRes, bankRes] = await Promise.all([
          getAccount(),
          getCryptoAddresses(),
          getBankCards()
        ]);
        
        if (accountRes.code === 0 && accountRes.data) {
          setAccount(accountRes.data);
        }
        
        if (cryptoRes.code === 0 && cryptoRes.data) {
          setCryptoAddresses(cryptoRes.data);
          // 自动选择默认地址
          const defaultAddr = cryptoRes.data.find(a => a.is_default === 1);
          if (defaultAddr) {
            setSelectedAddressId(defaultAddr.id);
          } else if (cryptoRes.data.length > 0) {
            setSelectedAddressId(cryptoRes.data[0].id);
          }
        }
        
        if (bankRes.code === 0 && bankRes.data) {
          setBankCards(bankRes.data);
          // 自动选择默认银行卡
          const defaultCard = bankRes.data.find(c => c.is_default === 1);
          if (defaultCard) {
            setSelectedBankCardId(defaultCard.id);
          } else if (bankRes.data.length > 0) {
            setSelectedBankCardId(bankRes.data[0].id);
          }
        }
      } catch (e) {
        console.error('加载数据失败', e);
      } finally {
        setLoading(false);
      }
    };
    
    loadData();
  }, []);

  // 计算可提现金额
  const availableBalance = account?.balance || 0;
  const amountNum = parseFloat(amount) || 0;
  
  // 手续费计算（假设1%，最低5美元）
  const fee = Math.max(amountNum * 0.01, amountNum > 0 ? 5 : 0);
  const actualAmount = Math.max(amountNum - fee, 0);

  // 快捷金额
  const quickAmounts = [100, 500, 1000, 5000];

  // 全部提现
  const handleWithdrawAll = () => {
    setAmount(availableBalance.toFixed(2));
  };

  // 提交提现
  const handleSubmit = async () => {
    // 验证
    if (!amountNum || amountNum <= 0) {
      setResultSuccess(false);
      setResultMessage('请输入提现金额');
      setShowResult(true);
      return;
    }
    
    if (amountNum < 10) {
      setResultSuccess(false);
      setResultMessage('最低提现金额为 $10');
      setShowResult(true);
      return;
    }
    
    if (amountNum > availableBalance) {
      setResultSuccess(false);
      setResultMessage('提现金额超过可用余额');
      setShowResult(true);
      return;
    }
    
    // 验证地址选择
    if (method === 'crypto') {
      if (!selectedAddressId) {
        setResultSuccess(false);
        setResultMessage('请选择提现地址');
        setShowResult(true);
        return;
      }
    } else {
      if (!selectedBankCardId) {
        setResultSuccess(false);
        setResultMessage('请选择银行卡');
        setShowResult(true);
        return;
      }
    }
    
    if (!tradePassword) {
      setResultSuccess(false);
      setResultMessage('请输入交易密码');
      setShowResult(true);
      return;
    }
    
    setSubmitting(true);
    
    try {
      const res = await createWithdrawal({
        amount: amountNum,
        currency: 'USDT',
        withdraw_type: method,
        address_id: method === 'crypto' ? selectedAddressId : undefined,
        bank_card_id: method === 'bank' ? selectedBankCardId : undefined,
        trade_password: tradePassword
      });
      
      if (res.code === 0) {
        setResultSuccess(true);
        setResultMessage(`提现申请已提交，预计 ${method === 'bank' ? '1-3个工作日' : '1小时内'} 到账`);
        
        // 重置表单
        setAmount('');
        setTradePassword('');
      } else {
        setResultSuccess(false);
        setResultMessage(res.message || '提交失败');
      }
    } catch (e) {
      setResultSuccess(false);
      setResultMessage('提交失败，请稍后重试');
    } finally {
      setSubmitting(false);
      setShowResult(true);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background items-center justify-center">
        <Loader2 size={32} className="animate-spin text-primary" />
      </div>
    );
  }

  const selectedMethod = WITHDRAW_METHODS.find(m => m.id === method) || WITHDRAW_METHODS[0];

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border/50">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base">提现</h1>
        <div className="w-8" />
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-32">
        {/* 可用余额 */}
        <div className="bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20 rounded-2xl p-4 mb-6">
          <div className="text-xs text-muted-foreground mb-1">可用余额</div>
          <div className="text-2xl font-bold tabular-nums">
            ${availableBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>

        {/* 提现方式 */}
        <div className="space-y-3 mb-6">
          <label className="text-xs font-semibold text-muted-foreground">提现方式</label>
          <div className="space-y-2">
            {WITHDRAW_METHODS.map(m => (
              <button
                key={m.id}
                onClick={() => setMethod(m.id)}
                className={cn(
                  "w-full flex items-center gap-3 p-4 rounded-xl border-2 transition-all",
                  method === m.id
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                )}
              >
                <m.icon size={20} className={method === m.id ? "text-primary" : "text-muted-foreground"} />
                <div className="flex-1 text-left">
                  <div className="font-medium text-sm">{m.name}</div>
                  <div className="text-xs text-muted-foreground">{m.desc}</div>
                </div>
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center",
                  method === m.id ? "border-primary bg-primary" : "border-border"
                )}>
                  {method === m.id && <CheckCircle2 size={12} className="text-primary-foreground" />}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* 提现金额 */}
        <div className="space-y-3 mb-6">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-muted-foreground">提现金额</label>
            <button onClick={handleWithdrawAll} className="text-xs text-primary font-medium">
              全部提现
            </button>
          </div>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-muted-foreground">$</span>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full h-14 pl-10 pr-4 bg-muted/40 border border-border rounded-xl text-xl font-bold focus:outline-none focus:border-primary"
            />
          </div>
          {/* 快捷金额 */}
          <div className="flex gap-2">
            {quickAmounts.map(amt => (
              <button
                key={amt}
                onClick={() => setAmount(amt.toString())}
                className="flex-1 py-2 bg-muted/50 rounded-lg text-xs font-medium hover:bg-muted"
              >
                ${amt}
              </button>
            ))}
          </div>
        </div>

        {/* 收款信息 */}
        <div className="space-y-3 mb-6">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-muted-foreground">
              {method === 'bank' ? '选择银行卡' : '选择提现地址'}
            </label>
            {onNavigateToAddressManage && (
              <button
                onClick={onNavigateToAddressManage}
                className="text-xs text-primary font-medium flex items-center gap-1"
              >
                <Plus size={14} />
                管理地址
              </button>
            )}
          </div>
          
          {method === 'crypto' ? (
            cryptoAddresses.length === 0 ? (
              <div className="bg-muted/30 rounded-xl p-4 text-center">
                <p className="text-sm text-muted-foreground mb-3">暂无加密货币地址</p>
                {onNavigateToAddressManage && (
                  <button
                    onClick={onNavigateToAddressManage}
                    className="text-sm text-primary font-medium"
                  >
                    立即添加
                  </button>
                )}
              </div>
            ) : (
              <select
                value={selectedAddressId}
                onChange={(e) => setSelectedAddressId(Number(e.target.value))}
                className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
              >
                {cryptoAddresses.map(addr => (
                  <option key={addr.id} value={addr.id}>
                    {addr.label || addr.chain} - {addr.address.slice(0, 10)}...{addr.address.slice(-8)}
                    {addr.is_default === 1 ? ' (默认)' : ''}
                  </option>
                ))}
              </select>
            )
          ) : (
            bankCards.length === 0 ? (
              <div className="bg-muted/30 rounded-xl p-4 text-center">
                <p className="text-sm text-muted-foreground mb-3">暂无银行卡</p>
                {onNavigateToAddressManage && (
                  <button
                    onClick={onNavigateToAddressManage}
                    className="text-sm text-primary font-medium"
                  >
                    立即添加
                  </button>
                )}
              </div>
            ) : (
              <select
                value={selectedBankCardId}
                onChange={(e) => setSelectedBankCardId(Number(e.target.value))}
                className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
              >
                {bankCards.map(card => (
                  <option key={card.id} value={card.id}>
                    {card.bank_name} - {card.account_number.slice(-4)}
                    {card.is_default === 1 ? ' (默认)' : ''}
                  </option>
                ))}
              </select>
            )
          )}
          
          <div className="flex items-start gap-2 text-[11px] text-orange-500 bg-orange-500/10 p-2 rounded-lg">
            <Info size={14} className="shrink-0 mt-0.5" />
            <span>提现将发送到您选择的{method === 'bank' ? '银行卡' : '地址'}，请确认无误</span>
          </div>
        </div>

        {/* 交易密码 */}
        <div className="space-y-3 mb-6">
          <label className="text-xs font-semibold text-muted-foreground">交易密码</label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={tradePassword}
              onChange={(e) => setTradePassword(e.target.value)}
              placeholder="请输入交易密码"
              className="w-full h-12 px-4 pr-16 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
            />
            <button
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
            >
              {showPassword ? '隐藏' : '显示'}
            </button>
          </div>
        </div>

        {/* 费用明细 */}
        {amountNum > 0 && (
          <div className="bg-muted/30 rounded-xl p-4 space-y-2 mb-6">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">提现金额</span>
              <span className="font-medium">${amountNum.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">手续费 (1%)</span>
              <span className="font-medium text-orange-500">-${fee.toFixed(2)}</span>
            </div>
            <div className="h-px bg-border my-2" />
            <div className="flex justify-between text-sm font-bold">
              <span>实际到账</span>
              <span className="text-lg">${actualAmount.toFixed(2)}</span>
            </div>
          </div>
        )}

        {/* 提示 */}
        <div className="bg-muted/20 rounded-xl p-4 space-y-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <AlertCircle size={14} />
            <span className="font-medium">提现说明</span>
          </div>
          <ul className="space-y-1 pl-5 list-disc">
            <li>单笔最低提现 $10，最高 $50,000</li>
            <li>每日最多提现3次</li>
            <li>提现将在审核通过后处理</li>
            <li>法定节假日可能影响到账时间</li>
          </ul>
        </div>
      </div>

      {/* 底部提交按钮 */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t border-border/50 max-w-md mx-auto">
        <button
          onClick={handleSubmit}
          disabled={submitting || !amountNum}
          className={cn(
            "w-full py-4 rounded-xl font-bold transition-all flex items-center justify-center gap-2",
            amountNum > 0 && !submitting
              ? "bg-primary text-primary-foreground active:scale-[0.98]"
              : "bg-muted text-muted-foreground"
          )}
        >
          {submitting ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              提交中...
            </>
          ) : (
            '确认提现'
          )}
        </button>
      </div>

      {/* 结果弹窗 */}
      {showResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowResult(false)} />
          <div className="relative bg-background rounded-2xl p-6 w-full max-w-sm text-center animate-in zoom-in-95 duration-200">
            <div className={cn(
              "w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4",
              resultSuccess ? "bg-green-500/10" : "bg-red-500/10"
            )}>
              {resultSuccess ? (
                <CheckCircle2 size={32} className="text-green-500" />
              ) : (
                <AlertCircle size={32} className="text-red-500" />
              )}
            </div>
            <h3 className="text-lg font-bold mb-2">{resultSuccess ? '提交成功' : '提交失败'}</h3>
            <p className="text-muted-foreground text-sm mb-6">{resultMessage}</p>
            <button
              onClick={() => setShowResult(false)}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-medium"
            >
              确定
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default WithdrawPage;

