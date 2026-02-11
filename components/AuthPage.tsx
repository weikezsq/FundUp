import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { Eye, EyeOff, ArrowRight, Mail, Lock, Hash, Phone, Loader2, AlertCircle, CheckCircle, Globe } from 'lucide-react';
import { cn } from '../utils/cn';
import { useAuthStore } from '../store/useAuthStore';
import { useI18n, Locale, localeNames } from '../i18n';

interface AuthPageProps {
  onLogin: () => void;
  onNavigateRegister: () => void;
  onNavigateLogin: () => void;
  onNavigateAgreement?: (type: string) => void;
  view: 'login' | 'register';
}

// Professional Google Icon SVG
const GoogleIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.24-1.18-2.6z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

// Professional Apple Icon SVG
const AppleIcon = () => (
   <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
        <path d="M17.05 20.28c-.98.95-2.05.87-3.08.49-1.07-.4-2.09-.4-3.13.05-1.4.52-2.31.2-3.13-.93C4.52 15.31 3.2 9.53 7.85 9.3c1.37.12 2.34.8 3.12.8 1.01 0 1.95-.91 3.47-.8 2.21.16 3.45 1.13 4.19 2.22-3.66 1.93-3.05 6.64.67 8.16-.36 1.05-.99 2.16-1.53 2.91-.72 1.02-1.5 2.05-2.72 2.05v-.36zM12.03 7.25c-.24-1.88 1.4-3.56 3.15-3.73.32 1.97-1.78 3.79-3.15 3.73z" />
   </svg>
)

// Toast 提示组件
const Toast = ({ message, type, onClose }: { message: string; type: 'success' | 'error'; onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className={cn(
      "fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg animate-in slide-in-from-top-4 fade-in duration-300",
      type === 'success' ? "bg-green-500 text-white" : "bg-red-500 text-white"
    )}>
      {type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
};

// 语言选择器组件 - 使用 Portal 确保下拉菜单在最上层
const LanguageSelector = () => {
  const { locale, setLocale } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // 打开下拉菜单时立即计算位置
  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isOpen && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setPosition({
        top: rect.bottom + 4,
        left: rect.left,
      });
    }
    setIsOpen(!isOpen);
  };

  // 点击外部关闭
  useEffect(() => {
    if (!isOpen) return;
    
    const handleClickOutside = (e: MouseEvent) => {
      if (buttonRef.current && !buttonRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    
    // 延迟添加监听，避免立即触发
    const timer = setTimeout(() => {
      document.addEventListener('click', handleClickOutside);
    }, 10);
    
    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', handleClickOutside);
    };
  }, [isOpen]);

  const dropdown = (isOpen && position) ? ReactDOM.createPortal(
    <div 
      className="fixed bg-background border border-border rounded-xl shadow-2xl py-1 min-w-[120px]"
      style={{ 
        top: position.top,
        left: position.left,
        zIndex: 99999,
      }}
    >
      {(Object.keys(localeNames) as Locale[]).map((lang) => (
        <button
          key={lang}
          onClick={(e) => {
            e.stopPropagation();
            setLocale(lang);
            setIsOpen(false);
          }}
          className={cn(
            "w-full px-4 py-2.5 text-left text-sm hover:bg-muted transition-colors",
            locale === lang ? "text-primary font-medium bg-primary/5" : "text-foreground"
          )}
        >
          {localeNames[lang]}
        </button>
      ))}
    </div>,
    document.body
  ) : null;

  return (
    <div className="relative inline-block">
      <button
        ref={buttonRef}
        onClick={handleToggle}
        className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors p-2 rounded-lg hover:bg-muted/50"
      >
        <Globe size={18} />
        <span className="text-xs font-medium">{localeNames[locale]}</span>
      </button>
      {dropdown}
    </div>
  );
};

export const AuthPage: React.FC<AuthPageProps> = ({ onLogin, onNavigateRegister, onNavigateLogin, onNavigateAgreement, view }) => {
  const { t } = useI18n();
  const [showPassword, setShowPassword] = useState(false);
  const [activeTab, setActiveTab] = useState<'email' | 'phone'>('phone');
  
  // 表单状态
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  
  // Toast 状态
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  
  // 从 store 获取状态和方法
  const { login, register, isLoading, error, clearError } = useAuthStore();

  const isLogin = view === 'login';

  // 清除错误提示
  useEffect(() => {
    if (error) {
      setToast({ message: error, type: 'error' });
      clearError();
    }
  }, [error, clearError]);

  // 表单验证
  const validateForm = (): boolean => {
    if (activeTab === 'phone' && !phone.trim()) {
      setToast({ message: t('auth.pleaseEnterPhone'), type: 'error' });
      return false;
    }
    if (activeTab === 'email' && !email.trim()) {
      setToast({ message: t('auth.pleaseEnterEmail'), type: 'error' });
      return false;
    }
    if (!password.trim()) {
      setToast({ message: t('auth.pleaseEnterPassword'), type: 'error' });
      return false;
    }
    
    // 注册时验证密码长度为8-12位
    if (!isLogin) {
      if (password.length < 8 || password.length > 12) {
        setToast({ message: '密码长度必须为8-12位', type: 'error' });
        return false;
      }
    } else {
      // 登录时最少6位
      if (password.length < 6) {
        setToast({ message: t('auth.passwordMinLength'), type: 'error' });
        return false;
      }
    }
    
    // 注册时邀请码必填
    if (!isLogin && !referralCode.trim()) {
      setToast({ message: '请输入邀请码', type: 'error' });
      return false;
    }
    
    return true;
  };

  // 处理登录
  const handleLogin = async () => {
    if (!validateForm()) return;
    
    const success = await login({
      phone: activeTab === 'phone' ? phone : undefined,
      email: activeTab === 'email' ? email : undefined,
      password,
    });
    
    if (success) {
      setToast({ message: t('auth.loginSuccess'), type: 'success' });
      setTimeout(() => {
        onLogin();
      }, 500);
    }
  };

  // 处理注册
  const handleRegister = async () => {
    if (!validateForm()) return;
    
    const success = await register({
      phone: activeTab === 'phone' ? phone : '00000000000', // 邮箱注册使用占位符
      email: activeTab === 'email' ? email : undefined,
      password,
      invite_code: referralCode, // 使用邀请码（6位数字）
    });
    
    if (success) {
      setToast({ message: t('auth.registerSuccess'), type: 'success' });
      setTimeout(() => {
        onNavigateLogin();
      }, 1000);
    }
  };

  // 提交表单
  const handleSubmit = () => {
    if (isLogin) {
      handleLogin();
    } else {
      handleRegister();
    }
  };

  return (
    <div className="flex flex-col h-full bg-background p-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      
      {/* Toast 提示 */}
      {toast && (
        <Toast 
          message={toast.message} 
          type={toast.type} 
          onClose={() => setToast(null)} 
        />
      )}
      
      {/* Background Ambience */}
      <div className="absolute top-[-20%] right-[-20%] w-[300px] h-[300px] bg-primary/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[200px] h-[200px] bg-blue-500/5 rounded-full blur-[80px] pointer-events-none" />

      {/* Header */}
      <div className="flex justify-between items-center mb-10 relative z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg shadow-lg shadow-primary/30">
              N
          </div>
          <LanguageSelector />
        </div>
        <button 
            onClick={isLogin ? onNavigateRegister : onNavigateLogin}
            className="text-sm font-semibold text-primary hover:text-primary/80 transition-colors bg-primary/5 px-3 py-1.5 rounded-full"
        >
            {isLogin ? t('auth.signUp') : t('auth.logIn')}
        </button>
      </div>

      {/* Title */}
      <div className="mb-8 relative z-10">
        <h1 className="text-3xl font-bold mb-3 tracking-tight">
          {isLogin ? t('auth.welcomeBack') : t('auth.createAccount')}
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
            {isLogin ? t('auth.loginSubtitle') : t('auth.registerSubtitle')}
        </p>
      </div>

      {/* Tabs (Email/Phone) */}
      <div className="flex gap-6 mb-6 border-b border-border/40 relative z-10">
          <button 
            onClick={() => setActiveTab('phone')}
            className={cn("pb-2 text-sm font-bold border-b-2 transition-colors", activeTab === 'phone' ? "text-foreground border-primary" : "text-muted-foreground border-transparent hover:text-foreground")}
          >
            {t('auth.phone')}
          </button>
          <button 
            onClick={() => setActiveTab('email')}
            className={cn("pb-2 text-sm font-bold border-b-2 transition-colors", activeTab === 'email' ? "text-foreground border-primary" : "text-muted-foreground border-transparent hover:text-foreground")}
          >
            {t('auth.email')}
          </button>
      </div>

      {/* Form */}
      <div className="space-y-5 flex-1 relative z-10">
        <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground ml-1">
                {activeTab === 'email' ? t('auth.emailAddress') : t('auth.phoneNumber')}
            </label>
            <div className="relative group">
                {activeTab === 'phone' ? (
                  <input 
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-background border border-border rounded-xl px-4 py-3.5 pl-11 text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium shadow-sm group-hover:border-border/80"
                      placeholder={t('auth.phonePlaceholder')}
                  />
                ) : (
                  <input 
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-background border border-border rounded-xl px-4 py-3.5 pl-11 text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium shadow-sm group-hover:border-border/80"
                      placeholder={t('auth.emailPlaceholder')}
                  />
                )}
                {activeTab === 'phone' ? (
                  <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/50 transition-colors group-focus-within:text-primary" size={18} />
                ) : (
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/50 transition-colors group-focus-within:text-primary" size={18} />
                )}
            </div>
        </div>

        <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground ml-1">{t('auth.password')}</label>
            <div className="relative group">
                <input 
                    type={showPassword ? "text" : "password"} 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-background border border-border rounded-xl px-4 py-3.5 pl-11 text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium pr-10 shadow-sm group-hover:border-border/80"
                    placeholder={t('auth.passwordPlaceholder')}
                />
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/50 transition-colors group-focus-within:text-primary" size={18} />
                <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-foreground transition-colors p-1"
                >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
            </div>
        </div>

        {!isLogin && (
             <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground ml-1">
                  {t('auth.referralId')}
                  <span className="text-red-500 ml-1">*</span>
                </label>
                <div className="relative group">
                    <input 
                        type="text" 
                        value={referralCode}
                        onChange={(e) => setReferralCode(e.target.value)}
                        className="w-full bg-background border border-border rounded-xl px-4 py-3.5 pl-11 text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium uppercase shadow-sm group-hover:border-border/80"
                        placeholder={t('auth.referralPlaceholder')}
                        required
                    />
                    <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/50 transition-colors group-focus-within:text-primary" size={16} />
                </div>
                <p className="text-xs text-muted-foreground ml-1">邀请码为必填项，请输入推荐人的用户ID</p>
            </div>
        )}

        {isLogin && (
            <div className="flex justify-end">
                <button className="text-xs text-muted-foreground font-medium hover:text-primary transition-colors">
                  {t('auth.forgotPassword')}
                </button>
            </div>
        )}

        <button 
            onClick={handleSubmit}
            disabled={isLoading}
            className={cn(
              "w-full bg-primary text-primary-foreground font-bold rounded-xl py-4 mt-6 transition-all flex items-center justify-center gap-2 shadow-lg shadow-primary/25",
              isLoading 
                ? "opacity-70 cursor-not-allowed" 
                : "active:scale-[0.98] hover:shadow-primary/40 hover:bg-primary/90"
            )}
        >
            {isLoading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>{isLogin ? t('auth.loggingIn') : t('auth.creatingAccount')}</span>
              </>
            ) : (
              <>
                <span>{isLogin ? t('auth.login') : t('auth.register')}</span>
                <ArrowRight size={18} strokeWidth={2.5} />
              </>
            )}
        </button>

        <div className="relative py-6">
            <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-border/60"></span>
            </div>
            <div className="relative flex justify-center text-[11px] font-medium uppercase tracking-wider">
                <span className="bg-background px-3 text-muted-foreground/60">{t('auth.orContinueWith')}</span>
            </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
            <button className="flex items-center justify-center gap-2.5 py-3.5 border border-border/60 bg-background rounded-xl font-medium hover:bg-muted/30 active:scale-[0.98] transition-all shadow-sm">
                <AppleIcon />
                <span className="text-sm">Apple</span>
            </button>
            <button className="flex items-center justify-center gap-2.5 py-3.5 border border-border/60 bg-background rounded-xl font-medium hover:bg-muted/30 active:scale-[0.98] transition-all shadow-sm">
                 <GoogleIcon />
                <span className="text-sm">Google</span>
            </button>
        </div>
      </div>
      
      {/* Footer Text */}
      <div className="text-center mt-auto py-4">
        <p className="text-[10px] text-muted-foreground/50">
            {t('auth.termsText')} 
            <span 
              className="underline cursor-pointer hover:text-foreground transition-colors"
              onClick={() => onNavigateAgreement?.('terms')}
            >
              {t('auth.termsOfService')}
            </span> 
            {t('auth.and')} 
            <span 
              className="underline cursor-pointer hover:text-foreground transition-colors"
              onClick={() => onNavigateAgreement?.('privacy')}
            >
              {t('auth.privacyPolicy')}
            </span>
        </p>
      </div>
    </div>
  );
};
