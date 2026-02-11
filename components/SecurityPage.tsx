import React, { useState, useEffect } from 'react';
import { ArrowLeft, Lock, KeyRound, Smartphone, Mail, ChevronRight, AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { cn } from '../utils/cn';
import { changePassword, setTradePassword, checkTradePassword, tokenManager, bindEmail, bindPhone } from '../services/api';
import { useAuthStore } from '../store/useAuthStore';

export const SecurityPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [view, setView] = useState<'menu' | 'password' | 'trade-password' | 'bind-email' | 'bind-phone'>('menu');
  const { user, refreshUser } = useAuthStore();
  const [hasTradePassword, setHasTradePassword] = useState(false);
  const [checkingPassword, setCheckingPassword] = useState(false);

  // 检查是否已设置交易密码
  const checkHasTradePassword = async () => {
    if (!tokenManager.isLoggedIn()) return;
    
    setCheckingPassword(true);
    try {
      const res = await checkTradePassword();
      if (res.code === 0) {
        setHasTradePassword(res.data.has_trade_password);
      }
    } catch (e) {
      console.error('检查交易密码状态失败', e);
    } finally {
      setCheckingPassword(false);
    }
  };

  // 进入交易密码设置页面前检查状态
  const handleTradePasswordClick = async () => {
    await checkHasTradePassword();
    setView('trade-password');
  };

  useEffect(() => {
    checkHasTradePassword();
  }, []);

  // 计算安全强度
  const hasPhone = !!user?.phone;
  const hasEmail = !!user?.email;
  const hasPassword = true; // 登录密码肯定设置了
  // 交易密码状态需要从后端获取，这里暂时使用用户kyc状态作为参考
  
  let securityScore = 0;
  let securityItems = 0;
  if (hasPassword) { securityScore += 25; securityItems++; }
  if (hasPhone) { securityScore += 25; securityItems++; }
  if (hasEmail) { securityScore += 25; securityItems++; }
  // 假设KYC通过的用户大概率设置了交易密码
  if (user?.kyc_status === 2) { securityScore += 25; securityItems++; }

  const getSecurityLevel = () => {
    if (securityScore >= 100) return { label: '强', color: 'green', width: '100%' };
    if (securityScore >= 75) return { label: '较强', color: 'green', width: '75%' };
    if (securityScore >= 50) return { label: '中等', color: 'yellow', width: '60%' };
    return { label: '弱', color: 'red', width: '30%' };
  };

  const security = getSecurityLevel();

  // 隐藏手机号中间四位
  const maskPhone = (phone: string) => {
    if (phone.length < 7) return phone;
    return phone.slice(0, 3) + '****' + phone.slice(-4);
  };

  // 隐藏邮箱
  const maskEmail = (email: string) => {
    const [name, domain] = email.split('@');
    if (!domain) return email;
    const maskedName = name.slice(0, 3) + '***';
    return maskedName + '@' + domain;
  };

  if (view === 'password') {
    return <ChangePasswordView onBack={() => setView('menu')} />;
  }

  if (view === 'trade-password') {
    if (checkingPassword) {
      return (
        <div className="flex flex-col h-full bg-background items-center justify-center">
          <Loader2 size={32} className="animate-spin text-primary" />
          <p className="text-sm text-muted-foreground mt-4">加载中...</p>
        </div>
      );
    }
    return <SetTradePasswordView onBack={() => setView('menu')} hasTradePassword={hasTradePassword} />;
  }

  if (view === 'bind-email') {
    return <BindEmailView onBack={() => { setView('menu'); refreshUser(); }} />;
  }

  if (view === 'bind-phone') {
    return <BindPhoneView onBack={() => { setView('menu'); refreshUser(); }} />;
  }

  return (
    <div className="flex flex-col h-full bg-background animate-in slide-in-from-right duration-300">
      <div className="flex items-center p-4">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base ml-2">安全中心</h1>
      </div>
      
      <div className="p-4 space-y-4">
        <div className={cn(
          "p-4 rounded-xl mb-4 border",
          security.color === 'green' && "bg-green-500/10 border-green-500/20",
          security.color === 'yellow' && "bg-yellow-500/10 border-yellow-500/20",
          security.color === 'red' && "bg-red-500/10 border-red-500/20"
        )}>
          <h3 className={cn(
            "text-sm font-bold mb-1",
            security.color === 'green' && "text-green-600",
            security.color === 'yellow' && "text-yellow-600",
            security.color === 'red' && "text-red-600"
          )}>
            安全强度: {security.label}
          </h3>
          <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
            <div 
              className={cn(
                "h-full rounded-full transition-all",
                security.color === 'green' && "bg-green-500",
                security.color === 'yellow' && "bg-yellow-500",
                security.color === 'red' && "bg-red-500"
              )} 
              style={{ width: security.width }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <SecurityItem 
            icon={Lock} 
            label="登录密码" 
            status="已设置" 
            onClick={() => setView('password')}
          />
          <SecurityItem 
            icon={KeyRound} 
            label="交易密码" 
            status={hasTradePassword ? "已设置" : "未设置"}
            isWarning={!hasTradePassword}
            onClick={handleTradePasswordClick}
          />
          <SecurityItem 
            icon={Smartphone} 
            label="手机号码" 
            status={user?.phone ? maskPhone(user.phone) : "未绑定"} 
            isWarning={!user?.phone}
            onClick={() => setView('bind-phone')}
          />
          <SecurityItem 
            icon={Mail} 
            label="邮箱地址" 
            status={user?.email ? maskEmail(user.email) : "未绑定"}
            isWarning={!user?.email}
            onClick={() => setView('bind-email')}
          />
        </div>
      </div>
    </div>
  );
};

// 修改登录密码
const ChangePasswordView = ({ onBack }: { onBack: () => void }) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const validatePassword = (pwd: string): string[] => {
    const errors: string[] = [];
    if (pwd.length < 6 || pwd.length > 128) {
      errors.push('密码长度需6-128位');
    }
    if (!/[A-Z]/.test(pwd)) {
      errors.push('需包含至少一个大写字母');
    }
    if (!/[0-9]/.test(pwd)) {
      errors.push('需包含至少一个数字');
    }
    return errors;
  };

  const handleSubmit = async () => {
    setError(null);

    if (!oldPassword) {
      setError('请输入旧密码');
      return;
    }

    const validationErrors = validatePassword(newPassword);
    if (validationErrors.length > 0) {
      setError(validationErrors[0]);
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    if (oldPassword === newPassword) {
      setError('新密码不能与旧密码相同');
      return;
    }

    setLoading(true);
    try {
      const res = await changePassword(oldPassword, newPassword);
      if (res.code === 0) {
        setSuccess(true);
        setTimeout(() => onBack(), 1500);
      } else {
        setError(res.message || '修改失败，请重试');
      }
    } catch (err) {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col h-full bg-background animate-in fade-in duration-300">
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mb-4">
            <CheckCircle2 size={40} className="text-green-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">密码修改成功</h2>
          <p className="text-sm text-muted-foreground">正在返回...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background animate-in slide-in-from-right duration-300">
      <div className="flex items-center p-4">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base ml-2">修改登录密码</h1>
      </div>
      
      <div className="p-6 space-y-6">
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-center gap-3">
            <AlertCircle size={18} className="text-red-500 shrink-0" />
            <p className="text-sm text-red-500">{error}</p>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground">旧密码</label>
          <div className="relative">
            <input 
              type={showOld ? "text" : "password"}
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="请输入当前密码"
              className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/50" 
            />
            <button 
              onClick={() => setShowOld(!showOld)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            >
              {showOld ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground">新密码</label>
          <div className="relative">
            <input 
              type={showNew ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="请输入新密码"
              className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/50" 
            />
            <button 
              onClick={() => setShowNew(!showNew)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            >
              {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-muted-foreground">确认新密码</label>
          <div className="relative">
            <input 
              type={showConfirm ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="请再次输入新密码"
              className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/50" 
            />
            <button 
              onClick={() => setShowConfirm(!showConfirm)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            >
              {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <ul className="text-xs text-muted-foreground list-disc pl-4 space-y-1 mt-4">
          <li className={newPassword.length >= 6 && newPassword.length <= 128 ? 'text-green-500' : ''}>
            6-128位字符
          </li>
          <li className={/[A-Z]/.test(newPassword) ? 'text-green-500' : ''}>
            至少包含一个大写字母
          </li>
          <li className={/[0-9]/.test(newPassword) ? 'text-green-500' : ''}>
            至少包含一个数字
          </li>
        </ul>

        <button 
          onClick={handleSubmit}
          disabled={loading}
          className={cn(
            "w-full font-bold py-3.5 rounded-xl mt-8 transition-all",
            loading 
              ? "bg-muted text-muted-foreground" 
              : "bg-foreground text-background active:scale-[0.98]"
          )}
        >
          {loading ? '提交中...' : '确认修改'}
        </button>
      </div>
    </div>
  );
};

// 设置/修改交易密码
const SetTradePasswordView = ({ onBack, hasTradePassword }: { onBack: () => void; hasTradePassword: boolean }) => {
  const [oldPassword, setOldPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async () => {
    setError(null);

    // 如果已设置过交易密码，需要验证旧密码
    if (hasTradePassword && !oldPassword) {
      setError('请输入旧交易密码');
      return;
    }

    if (!password || password.length < 6) {
      setError('交易密码至少6位');
      return;
    }

    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    setLoading(true);
    try {
      const res = await setTradePassword(password, hasTradePassword ? oldPassword : undefined);
      if (res.code === 0) {
        setSuccess(true);
        setTimeout(() => onBack(), 1500);
      } else {
        setError(res.message || '操作失败，请重试');
      }
    } catch (err) {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col h-full bg-background animate-in fade-in duration-300">
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mb-4">
            <CheckCircle2 size={40} className="text-green-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">
            {hasTradePassword ? '交易密码修改成功' : '交易密码设置成功'}
          </h2>
          <p className="text-sm text-muted-foreground">正在返回...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background animate-in slide-in-from-right duration-300">
      <div className="flex items-center p-4 border-b border-border/50">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base ml-2">
          {hasTradePassword ? '修改交易密码' : '设置交易密码'}
        </h1>
      </div>
      
      <div className="flex-1 overflow-y-auto p-6 pb-32">
        <div className="space-y-6">
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
            <p className="text-sm text-muted-foreground">
              交易密码用于确认买入、卖出、提现等交易操作，请妥善保管
            </p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-center gap-3">
              <AlertCircle size={18} className="text-red-500 shrink-0" />
              <p className="text-sm text-red-500">{error}</p>
            </div>
          )}

          {/* 如果已设置过交易密码，需要输入旧密码 */}
          {hasTradePassword && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground">旧交易密码</label>
              <div className="relative">
                <input 
                  type={showOld ? "text" : "password"}
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="请输入旧交易密码"
                  className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/50" 
                />
                <button 
                  onClick={() => setShowOld(!showOld)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
                >
                  {showOld ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground">
              {hasTradePassword ? '新交易密码' : '交易密码'}
            </label>
            <div className="relative">
              <input 
                type={showPwd ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入6位以上交易密码"
                className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/50" 
              />
              <button 
                onClick={() => setShowPwd(!showPwd)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground">确认交易密码</label>
            <div className="relative">
              <input 
                type={showConfirm ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="请再次输入交易密码"
                className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/50" 
              />
              <button 
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button 
            onClick={handleSubmit}
            disabled={loading}
            className={cn(
              "w-full font-bold py-3.5 rounded-xl mt-8 transition-all",
              loading 
                ? "bg-muted text-muted-foreground" 
                : "bg-foreground text-background active:scale-[0.98]"
            )}
          >
            {loading ? '提交中...' : '确认设置'}
          </button>
        </div>
      </div>
    </div>
  );
};

const SecurityItem = ({ icon: Icon, label, status, isWarning, onClick }: any) => (
  <button onClick={onClick} className="w-full flex items-center justify-between p-4 bg-muted/20 border border-border/40 rounded-xl hover:bg-muted/40 transition-colors">
    <div className="flex items-center gap-3">
      <Icon size={18} className="text-muted-foreground" />
      <span className="text-sm font-medium">{label}</span>
    </div>
    <div className="flex items-center gap-2">
      <span className={`text-xs font-medium ${isWarning ? 'text-orange-500' : 'text-muted-foreground'}`}>{status}</span>
      <ChevronRight size={16} className="text-muted-foreground/50" />
    </div>
  </button>
);

// 绑定邮箱视图
const BindEmailView = ({ onBack }: { onBack: () => void }) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleSubmit = async () => {
    setError(null);

    if (!email) {
      setError('请输入邮箱地址');
      return;
    }

    if (!validateEmail(email)) {
      setError('邮箱格式不正确');
      return;
    }

    setLoading(true);
    try {
      const res = await bindEmail(email);
      if (res.code === 0) {
        setSuccess(true);
        setTimeout(() => onBack(), 1500);
      } else {
        setError(res.message || '绑定失败，请重试');
      }
    } catch (err) {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col h-full bg-background animate-in fade-in duration-300">
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mb-4">
            <CheckCircle2 size={40} className="text-green-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">邮箱绑定成功</h2>
          <p className="text-sm text-muted-foreground">正在返回...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background animate-in slide-in-from-right duration-300">
      <div className="flex items-center p-4 border-b border-border/50">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base ml-2">绑定邮箱</h1>
      </div>
      
      <div className="flex-1 overflow-y-auto p-6 pb-32">
        <div className="space-y-6">
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
            <p className="text-sm text-muted-foreground">
              绑定邮箱后可用于登录和找回密码
            </p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-center gap-3">
              <AlertCircle size={18} className="text-red-500 shrink-0" />
              <p className="text-sm text-red-500">{error}</p>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground">邮箱地址</label>
            <input 
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="请输入邮箱地址"
              className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50" 
            />
          </div>

          <button 
            onClick={handleSubmit}
            disabled={loading}
            className={cn(
              "w-full font-bold py-3.5 rounded-xl mt-8 transition-all",
              loading 
                ? "bg-muted text-muted-foreground" 
                : "bg-foreground text-background active:scale-[0.98]"
            )}
          >
            {loading ? '提交中...' : '确认绑定'}
          </button>
        </div>
      </div>
    </div>
  );
};

// 绑定手机号视图
const BindPhoneView = ({ onBack }: { onBack: () => void }) => {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const validatePhone = (phone: string): boolean => {
    const phoneRegex = /^1[3-9]\d{9}$/;
    return phoneRegex.test(phone);
  };

  const handleSubmit = async () => {
    setError(null);

    if (!phone) {
      setError('请输入手机号');
      return;
    }

    if (!validatePhone(phone)) {
      setError('手机号格式不正确');
      return;
    }

    setLoading(true);
    try {
      const res = await bindPhone(phone);
      if (res.code === 0) {
        setSuccess(true);
        setTimeout(() => onBack(), 1500);
      } else {
        setError(res.message || '绑定失败，请重试');
      }
    } catch (err) {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col h-full bg-background animate-in fade-in duration-300">
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mb-4">
            <CheckCircle2 size={40} className="text-green-500" />
          </div>
          <h2 className="text-xl font-bold mb-2">手机号绑定成功</h2>
          <p className="text-sm text-muted-foreground">正在返回...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background animate-in slide-in-from-right duration-300">
      <div className="flex items-center p-4 border-b border-border/50">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base ml-2">绑定手机号</h1>
      </div>
      
      <div className="flex-1 overflow-y-auto p-6 pb-32">
        <div className="space-y-6">
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-4">
            <p className="text-sm text-muted-foreground">
              绑定手机号后可用于登录和接收重要通知
            </p>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex items-center gap-3">
              <AlertCircle size={18} className="text-red-500 shrink-0" />
              <p className="text-sm text-red-500">{error}</p>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground">手机号</label>
            <input 
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="请输入手机号"
              maxLength={11}
              className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50" 
            />
          </div>

          <button 
            onClick={handleSubmit}
            disabled={loading}
            className={cn(
              "w-full font-bold py-3.5 rounded-xl mt-8 transition-all",
              loading 
                ? "bg-muted text-muted-foreground" 
                : "bg-foreground text-background active:scale-[0.98]"
            )}
          >
            {loading ? '提交中...' : '确认绑定'}
          </button>
        </div>
      </div>
    </div>
  );
};
