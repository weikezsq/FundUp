/**
 * 偏好设置页面 - 只包含真实可用的功能
 */
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, TrendingUp, Shield, RotateCcw, Moon, Sun, Globe, Check
} from 'lucide-react';
import { cn } from '../utils/cn';
import { useI18n, Locale, localeNames } from '../i18n';
import { Toast, ConfirmModal } from '../components/Modal';

// 偏好设置存储key
const PREFERENCES_KEY = 'nova_preferences';

interface Preferences {
  confirmOrder: boolean;        // 下单确认
  colorScheme: 'greenUp' | 'redUp';  // 涨跌颜色方案
}

const defaultPreferences: Preferences = {
  confirmOrder: true,
  colorScheme: 'greenUp',
};

// 切换开关组件
const ToggleSwitch = ({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) => (
  <button
    onClick={() => onChange(!enabled)}
    className={cn(
      "relative w-12 h-7 rounded-full transition-colors",
      enabled ? "bg-primary" : "bg-muted"
    )}
  >
    <div
      className={cn(
        "absolute top-1 w-5 h-5 rounded-full bg-white shadow-md transition-transform",
        enabled ? "translate-x-6" : "translate-x-1"
      )}
    />
  </button>
);

// 设置项组件
const SettingItem = ({ 
  icon: Icon, 
  title, 
  description, 
  children,
  onClick
}: { 
  icon: any; 
  title: string; 
  description?: string;
  children?: React.ReactNode;
  onClick?: () => void;
}) => (
  <div 
    onClick={onClick}
    className={cn(
      "flex items-center justify-between p-4 transition-colors",
      onClick && "hover:bg-muted/30 cursor-pointer active:bg-muted/50"
    )}
  >
    <div className="flex items-center gap-3 flex-1 min-w-0">
      <div className="w-9 h-9 rounded-lg bg-muted/50 flex items-center justify-center text-foreground/60">
        <Icon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-foreground">{title}</div>
        {description && (
          <div className="text-xs text-muted-foreground mt-0.5">{description}</div>
        )}
      </div>
    </div>
    {children && (
      <div className="ml-3 flex-shrink-0">
        {children}
      </div>
    )}
  </div>
);

// 获取偏好设置
export const getPreferences = (): Preferences => {
  try {
    const stored = localStorage.getItem(PREFERENCES_KEY);
    if (stored) {
      return { ...defaultPreferences, ...JSON.parse(stored) };
    }
  } catch (e) {
    console.error('Failed to load preferences:', e);
  }
  return defaultPreferences;
};

// 保存偏好设置
export const savePreferences = (prefs: Preferences): void => {
  localStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
};

const PreferencesPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, locale, setLocale } = useI18n();
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'warning' | 'info' }>({ 
    open: false, message: '', type: 'info' 
  });
  
  // 获取当前主题
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // 加载偏好设置和主题
  useEffect(() => {
    setPreferences(getPreferences());
    const savedTheme = localStorage.getItem('nova_theme') || 'light';
    setTheme(savedTheme as 'light' | 'dark');
  }, []);

  // 保存偏好设置
  const updatePreference = <K extends keyof Preferences>(key: K, value: Preferences[K]) => {
    const newPrefs = { ...preferences, [key]: value };
    setPreferences(newPrefs);
    savePreferences(newPrefs);
    
    // 如果是颜色方案，更新 CSS 变量
    if (key === 'colorScheme') {
      updateColorScheme(value as 'greenUp' | 'redUp');
    }
  };

  // 更新涨跌颜色方案
  const updateColorScheme = (scheme: 'greenUp' | 'redUp') => {
    const root = document.documentElement;
    if (scheme === 'greenUp') {
      root.style.setProperty('--trade-up', '45 164 78');      // 绿色
      root.style.setProperty('--trade-down', '239 68 68');    // 红色
    } else {
      root.style.setProperty('--trade-up', '239 68 68');      // 红色
      root.style.setProperty('--trade-down', '45 164 78');    // 绿色
    }
  };

  // 切换主题
  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(newTheme);
    localStorage.setItem('nova_theme', newTheme);
  };

  // 重置所有设置
  const handleReset = () => {
    setPreferences(defaultPreferences);
    savePreferences(defaultPreferences);
    updateColorScheme('greenUp');
    setShowResetConfirm(false);
    setToast({ open: true, message: t('preferences.resetSuccess'), type: 'success' });
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="flex items-center justify-between px-4 py-3">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-muted rounded-lg">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold">{t('preferences.title')}</h1>
          <div className="w-9" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto pb-8">
        {/* 外观设置 */}
        <div className="px-4 pt-6 pb-2">
          <h3 className="text-xs font-bold text-muted-foreground/60 uppercase tracking-widest mb-2">
            {t('profile.appearance')}
          </h3>
        </div>
        <div className="mx-4 bg-card border border-border rounded-2xl overflow-hidden">
          <SettingItem 
            icon={theme === 'light' ? Moon : Sun} 
            title={t('profile.appearance')}
            description={theme === 'light' ? t('profile.light') : t('profile.dark')}
            onClick={toggleTheme}
          >
            <ToggleSwitch 
              enabled={theme === 'dark'} 
              onChange={toggleTheme} 
            />
          </SettingItem>
          <div className="h-px bg-border/50 mx-4" />
          <SettingItem 
            icon={Globe} 
            title={t('profile.language')}
            description={localeNames[locale]}
            onClick={() => setShowLanguageModal(true)}
          />
        </div>

        {/* 交易设置 */}
        <div className="px-4 pt-6 pb-2">
          <h3 className="text-xs font-bold text-muted-foreground/60 uppercase tracking-widest mb-2">
            {t('preferences.trading')}
          </h3>
        </div>
        <div className="mx-4 bg-card border border-border rounded-2xl overflow-hidden">
          <SettingItem 
            icon={Shield} 
            title={t('preferences.confirmOrder')}
            description={t('preferences.confirmOrderDesc')}
          >
            <ToggleSwitch 
              enabled={preferences.confirmOrder} 
              onChange={(v) => updatePreference('confirmOrder', v)} 
            />
          </SettingItem>
        </div>

        {/* 显示设置 */}
        <div className="px-4 pt-6 pb-2">
          <h3 className="text-xs font-bold text-muted-foreground/60 uppercase tracking-widest mb-2">
            {t('preferences.display')}
          </h3>
        </div>
        <div className="mx-4 bg-card border border-border rounded-2xl overflow-hidden">
          <SettingItem 
            icon={TrendingUp} 
            title={t('preferences.colorScheme')}
          >
            <div className="flex bg-muted/50 rounded-lg p-1 gap-1">
              <button
                onClick={() => updatePreference('colorScheme', 'greenUp')}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5",
                  preferences.colorScheme === 'greenUp' 
                    ? "bg-background text-foreground shadow-sm" 
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="w-2 h-2 rounded-full bg-green-500" />
                <span className="w-2 h-2 rounded-full bg-red-500" />
              </button>
              <button
                onClick={() => updatePreference('colorScheme', 'redUp')}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5",
                  preferences.colorScheme === 'redUp' 
                    ? "bg-background text-foreground shadow-sm" 
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="w-2 h-2 rounded-full bg-red-500" />
                <span className="w-2 h-2 rounded-full bg-green-500" />
              </button>
            </div>
          </SettingItem>
        </div>

        {/* 重置按钮 */}
        <div className="px-4 pt-8">
          <button
            onClick={() => setShowResetConfirm(true)}
            className="w-full py-3 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors flex items-center justify-center gap-2"
          >
            <RotateCcw size={16} />
            {t('preferences.resetAll')}
          </button>
        </div>
      </div>

      {/* 语言选择弹窗 */}
      {showLanguageModal && (
        <>
          <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowLanguageModal(false)} />
          <div className="fixed bottom-0 left-0 right-0 bg-background rounded-t-3xl z-50 p-6 animate-in slide-in-from-bottom duration-300 max-w-md mx-auto">
            <div className="w-12 h-1 bg-muted rounded-full mx-auto mb-6" />
            <h3 className="text-lg font-bold mb-4">{t('profile.selectLanguage')}</h3>
            <div className="space-y-2">
              {(Object.keys(localeNames) as Locale[]).map((lang) => (
                <button
                  key={lang}
                  onClick={() => {
                    setLocale(lang);
                    setShowLanguageModal(false);
                  }}
                  className={cn(
                    "w-full flex items-center justify-between p-4 rounded-xl transition-colors",
                    locale === lang ? "bg-primary/10 text-primary" : "hover:bg-muted"
                  )}
                >
                  <span className="font-medium">{localeNames[lang]}</span>
                  {locale === lang && <Check size={20} />}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowLanguageModal(false)}
              className="w-full mt-4 py-3 text-muted-foreground font-medium"
            >
              {t('common.cancel')}
            </button>
          </div>
        </>
      )}

      {/* 重置确认弹窗 */}
      <ConfirmModal
        open={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={handleReset}
        title={t('preferences.resetAll')}
        description={t('preferences.resetConfirm')}
        confirmText={t('common.confirm')}
        cancelText={t('common.cancel')}
        type="warning"
      />

      {/* Toast */}
      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast(prev => ({ ...prev, open: false }))}
      />
    </div>
  );
};

export default PreferencesPage;
