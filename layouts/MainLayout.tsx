/**
 * 主布局 - 包含底部导航栏
 * 图标：首页 home/homelight，市场 shichang/shichanglight，资产 zichan/zichanlight，我的 wode/wodelight
 */
import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';
import { cn } from '../utils/cn';

import homeSvg from '../static/home.svg';
import homelightSvg from '../static/homelight.svg';
import shichangSvg from '../static/shichang.svg';
import shichanglightSvg from '../static/shichanglight.svg';
import zichanSvg from '../static/zichan.svg';
import zichanlightSvg from '../static/zichanlight.svg';
import wodeSvg from '../static/wode.svg';
import wodelightSvg from '../static/wodelight.svg';

const MainLayout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useI18n();

  // 判断当前激活的 tab
  const getActiveTab = () => {
    const path = location.pathname;
    if (path === '/' || path === '/home') return 'home';
    if (path.startsWith('/markets') || path.startsWith('/trade')) return 'markets';
    if (path.startsWith('/orders')) return 'assets';
    if (path.startsWith('/profile')) return 'profile';
    return 'home';
  };

  const activeTab = getActiveTab();

  // 需要隐藏导航栏的页面（交易页面有自己的底部按钮）
  const hideNavPaths = ['/deposit', '/kyc', '/security', '/withdraw', '/block-trade', '/ipo', '/fund-records', '/help', '/leverage', '/trade/'];
  const shouldHideNav = hideNavPaths.some(p => location.pathname.startsWith(p));

  // 导航项: 首页 - 市场 - 资产 - 我的（统一图标+文案样式，图标用 static 下 SVG，高亮用 light 版本）
  const navItems = [
    { id: 'home', path: '/', icon: homeSvg, iconActive: homelightSvg, label: t('nav.home') },
    { id: 'markets', path: '/markets', icon: shichangSvg, iconActive: shichanglightSvg, label: t('nav.markets') },
    { id: 'assets', path: '/orders', icon: zichanSvg, iconActive: zichanlightSvg, label: t('assets.title') },
    { id: 'profile', path: '/profile', icon: wodeSvg, iconActive: wodelightSvg, label: t('nav.profile') },
  ];

  return (
    <div className="max-w-md mx-auto h-[100dvh] bg-background main-layout-bg text-foreground flex flex-col relative shadow-2xl overflow-hidden border-x border-border">
      {/* Content Area */}
      <main className="flex-1 overflow-hidden relative z-0 pb-14">
        <Outlet />
      </main>

      {/* Bottom Nav - 固定在最底部 */}
      {!shouldHideNav && (
        <nav className="absolute bottom-0 left-0 right-0 h-16 pb-[env(safe-area-inset-bottom)] bg-background main-layout-bg border-t border-border grid grid-cols-4 items-center justify-items-center z-50">
          {navItems.map(item => {
            const isActive = activeTab === item.id;
            const iconSrc = isActive ? item.iconActive : item.icon;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.path)}
                className={cn(
                  "flex flex-col items-center w-full h-full justify-center active:scale-95 transition-transform select-none lightBtn",
                  isActive ? "text-primary" : "text-muted-foreground/80"
                )}
              >
                <img
                  src={iconSrc}
                  alt=""
                  className={cn("w-7 h-7 object-contain transition-all duration-200", isActive && "-translate-y-0.5")}
                />
                <span className={cn("text-[12px] font-medium transition-all", isActive ? "opacity-100" : "opacity-70")}>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};

export default MainLayout;
