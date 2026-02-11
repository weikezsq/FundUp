import React, { useState, useRef, useEffect } from 'react';
import { 
  User, ChevronRight, ShieldCheck, Lock, 
  Settings, HelpCircle, LogOut, Award, CheckCircle2, AlertCircle,
  Moon, Sun, Globe, Copy, ScanLine, Bell, Gem, Check,
  TrendingUp, Wallet, PiggyBank, Zap, CreditCard, FileText, Info
} from 'lucide-react';
import { cn } from '../utils/cn';
import { useAuthStore } from '../store/useAuthStore';
import { useI18n, Locale, localeNames } from '../i18n';

interface ProfilePageProps {
  onNavigate: (page: string) => void;
  onLogout: () => void;
  toggleTheme: () => void;
  theme: 'light' | 'dark';
}

const MenuItem = ({ icon: Icon, label, value, onClick, highlightValue }: any) => (
  <button onClick={onClick} className="w-full flex items-center justify-between p-4 hover:bg-muted/40 active:bg-muted transition-colors group">
    <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center text-foreground/60 group-hover:text-primary transition-colors">
            <Icon size={18} />
        </div>
        <span className="text-sm font-medium group-hover:text-foreground transition-colors">{label}</span>
    </div>
    <div className="flex items-center gap-2">
        {value && <span className={cn("text-xs font-medium text-muted-foreground", highlightValue && "text-primary")}>{value}</span>}
        <ChevronRight size={16} className="text-muted-foreground/30 group-hover:text-muted-foreground transition-colors" />
    </div>
  </button>
)

// 语言选择下拉菜单（显示在右上角）
const LanguageDropdown = ({ isOpen, onClose, anchorRef }: { isOpen: boolean; onClose: () => void; anchorRef: React.RefObject<HTMLButtonElement> }) => {
  const { locale, setLocale, t } = useI18n();
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      const handleClickOutside = (event: MouseEvent) => {
        if (
          dropdownRef.current && 
          !dropdownRef.current.contains(event.target as Node) &&
          anchorRef.current &&
          !anchorRef.current.contains(event.target as Node)
        ) {
          onClose();
        }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen, onClose, anchorRef]);

  if (!isOpen) return null;

  return (
    <div 
      ref={dropdownRef}
      className="absolute right-0 top-full mt-2 w-40 bg-background border border-border rounded-xl shadow-lg overflow-hidden z-[100] animate-in fade-in slide-in-from-top-2 duration-200"
    >
      <div className="py-1">
        {(Object.keys(localeNames) as Locale[]).map((lang) => (
          <button
            key={lang}
            onClick={() => {
              setLocale(lang);
              onClose();
            }}
            className={cn(
              "w-full flex items-center justify-between px-4 py-3 text-sm transition-colors",
              locale === lang 
                ? "bg-primary/10 text-primary font-medium" 
                : "text-foreground hover:bg-muted"
            )}
          >
            <span>{localeNames[lang]}</span>
            {locale === lang && <Check size={16} />}
          </button>
        ))}
      </div>
    </div>
  );
};

export const ProfilePage: React.FC<ProfilePageProps> = ({ onNavigate, onLogout, toggleTheme, theme }) => {
  const { user } = useAuthStore();
  const { t, locale } = useI18n();
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const languageButtonRef = useRef<HTMLButtonElement>(null);
  
  // 根据用户的 KYC 状态判断是否已验证
  const isVerified = user?.kyc_status === 2;
  
  // 获取用户显示名称
  const displayName = user?.nickname || user?.phone || user?.email || 'Nova User';
  const displayInitial = displayName.charAt(0).toUpperCase();

  return (
    <div className="flex flex-col h-full bg-background overflow-y-auto no-scrollbar">
      {/* Top Actions Row */}
      <div className="flex items-center justify-end p-4 gap-4 text-foreground/60 relative">
         <button className="hover:text-foreground transition-colors p-2 -mr-2 rounded-full active:bg-muted">
            <ScanLine size={22} />
         </button>
         <button className="hover:text-foreground transition-colors p-2 -mr-2 rounded-full active:bg-muted">
            <Bell size={22} />
         </button>
         {/* 语言切换按钮 */}
         <div className="relative">
           <button 
             ref={languageButtonRef}
             onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
             className={cn(
               "hover:text-foreground transition-colors p-2 rounded-full flex items-center gap-1.5",
               showLanguageDropdown ? "text-primary bg-primary/10" : "active:bg-muted"
             )}
           >
             <Globe size={22} />
           </button>
           <LanguageDropdown 
             isOpen={showLanguageDropdown} 
             onClose={() => setShowLanguageDropdown(false)}
             anchorRef={languageButtonRef}
           />
         </div>
         <button className="hover:text-foreground transition-colors p-2 -mr-2 rounded-full active:bg-muted">
            <Settings size={22} />
         </button>
      </div>

      {/* 第一个盒子：个人数据 + 服务 + 安全 */}
      <div className="flex-1 px-4 pb-6">
        <div
          className="overflow-hidden rounded-[17.5px] p-5 bg-panel"
        >
          {/* 个人数据 */}
          <div className="flex items-center gap-5 mb-6">
            <div className="relative">
              <div className="w-18 h-18 rounded-full bg-gradient-to-tr from-primary to-blue-600 flex items-center justify-center text-3xl font-bold text-white shadow-xl shadow-primary/20 ring-4 ring-panel">
                {displayInitial}
              </div>
              <div className="absolute -bottom-1 -right-1 p-1 rounded-full bg-panel">
                <div className="bg-green-500 w-4 h-4 rounded-full border-[3px] border-panel shadow-sm" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-2xl font-bold truncate text-foreground tracking-tight">{displayName}</h2>
              <div className="flex items-center gap-2 mt-1.5">
                <button
                  className="text-[11px] font-mono font-medium text-muted-foreground bg-muted/50 border border-border/50 px-2 py-1 rounded-md flex items-center gap-1.5 active:bg-muted hover:border-border transition-all group"
                  onClick={() => user?.id && navigator.clipboard.writeText(String(user.id))}
                >
                  <span>UID: {user?.id || '------'}</span>
                  <Copy size={10} className="opacity-50 group-hover:opacity-100" />
                </button>
                <div className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-yellow-500/30 bg-yellow-500/10 text-yellow-600 dark:text-yellow-500 flex items-center gap-1">
                  <Gem size={10} />
                  <span>Regular</span>
                </div>
              </div>
            </div>
            <button
              className="text-muted-foreground/50 hover:text-foreground transition-colors"
              onClick={() => onNavigate('security')}
            >
              <ChevronRight size={24} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-6">
            <div className="bg-gradient-to-br from-yellow-500/5 to-orange-500/5 border border-yellow-500/20 rounded-2xl p-4 flex flex-col justify-between h-24 relative overflow-hidden group active:scale-[0.98] transition-all cursor-pointer">
              <div className="absolute -right-6 -top-6 bg-yellow-500/10 w-20 h-20 rounded-full blur-2xl group-hover:bg-yellow-500/20 transition-colors" />
              <div className="flex items-center gap-2 text-yellow-700 dark:text-yellow-500 relative z-10">
                <Award size={18} />
                <span className="text-xs font-bold uppercase tracking-wider opacity-80">{t('profile.vipLevel')}</span>
              </div>
              <div className="relative z-10">
                <div className="text-lg font-bold text-foreground">VIP 0</div>
                <div className="text-[10px] text-muted-foreground">{t('profile.nextTrade')} 50k</div>
              </div>
            </div>
            <div
              onClick={() => onNavigate('kyc')}
              className={cn(
                'border rounded-2xl p-4 flex flex-col justify-between h-24 relative overflow-hidden active:scale-[0.98] transition-all cursor-pointer group',
                isVerified ? 'bg-green-500/5 border-green-500/20' : 'bg-muted/30 border-border/60 hover:border-primary/30'
              )}
            >
              <div className="flex items-center gap-2 text-muted-foreground relative z-10">
                <ShieldCheck size={18} className={cn('transition-colors', isVerified ? 'text-green-500' : 'group-hover:text-primary')} />
                <span className="text-xs font-bold uppercase tracking-wider opacity-80">{t('profile.identity')}</span>
              </div>
              <div className="flex items-end justify-between relative z-10">
                <div className="text-sm font-bold text-foreground">
                  {isVerified ? t('profile.verified') : t('profile.unverified')}
                </div>
                <div className={cn('text-[10px] px-2.5 py-1 rounded-full font-bold', isVerified ? 'bg-green-500/20 text-green-600' : 'bg-primary text-primary-foreground shadow-md shadow-primary/20')}>
                  {isVerified ? 'Lvl 2' : t('profile.verify')}
                </div>
              </div>
            </div>
          </div>

          {/* 服务 */}
          <h3 className="px-1 text-xs font-bold text-muted-foreground/60 uppercase mb-2 tracking-widest">{t('profile.services')}</h3>
          <div className={cn("rounded-2xl overflow-hidden border border-border/40", theme === 'light' ? 'bg-panel' : 'bg-[#080E1E]')}>
            <MenuItem icon={Wallet} label={t('profile.recharge')} onClick={() => onNavigate('deposit')} />
            <MenuItem icon={CreditCard} label={t('profile.addressManage')} value={t('profile.addressManageValue')} onClick={() => onNavigate('address-manage')} />
            <MenuItem icon={Zap} label={t('profile.stockLeverage')} value={t('profile.highProfit')} onClick={() => onNavigate('leverage')} highlightValue />
          </div>

          {/* 安全 */}
          <h3 className="px-1 text-xs font-bold text-muted-foreground/60 uppercase mb-2 mt-4 tracking-widest">{t('profile.security')}</h3>
          <div className="rounded-2xl overflow-hidden border border-border/40">
            <MenuItem icon={Lock} label={t('profile.securityCenter')} value={t('profile.twoFaEnabled')} onClick={() => onNavigate('security')} highlightValue />
          </div>
        </div>

        {/* 第二个盒子：设置 + 帮助 */}
        <div
          className="mt-6 overflow-hidden rounded-[17.5px] p-5 bg-panel"
        >
          <h3 className="px-1 text-xs font-bold text-muted-foreground/60 uppercase mb-2 tracking-widest">{t('profile.settings')}</h3>
          <div className={cn("rounded-2xl overflow-hidden border border-border/40", theme === 'light' ? 'bg-panel' : 'bg-[#080E1E]')}>
            <MenuItem
              icon={theme === 'light' ? Moon : Sun}
              label={t('profile.appearance')}
              value={theme === 'light' ? t('profile.light') : t('profile.dark')}
              onClick={toggleTheme}
            />
            <MenuItem icon={Settings} label={t('profile.preferences')} onClick={() => onNavigate('preferences')} />
          </div>

          <h3 className="px-1 text-xs font-bold text-muted-foreground/60 uppercase mb-2 mt-4 tracking-widest">{t('profile.support')}</h3>
          <div
            className={cn("rounded-2xl overflow-hidden border border-border/40 bg-[#080E1E]", theme === 'light' ? 'bg-panel' : 'bg-[#080E1E]')}>
            <MenuItem icon={HelpCircle} label={t('profile.helpCenter')} onClick={() => onNavigate('help')} />
            <MenuItem icon={FileText} label={t('profile.termsOfService')} onClick={() => onNavigate('agreement?type=terms')} />
            <MenuItem icon={ShieldCheck} label={t('profile.privacyPolicy')} onClick={() => onNavigate('agreement?type=privacy')} />
            <MenuItem icon={Info} label={t('profile.aboutUs')} onClick={() => onNavigate('agreement?type=about')} />
            <div className="h-[1px] w-full bg-border/50" />
            <MenuItem icon={LogOut} label={t('profile.logOut')} onClick={onLogout} />
          </div>
        </div>

        <div className="text-center text-[10px] text-muted-foreground/40 pt-4 pb-24 font-mono">
          v2.4.0 (302)
        </div>
      </div>
    </div>
  );
};
