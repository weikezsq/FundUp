/**
 * 路由配置
 */
import React from 'react';
import { createHashRouter, Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import MainLayout from '../layouts/MainLayout';

// 懒加载页面组件
const AuthPage = React.lazy(() => import('../pages/Auth'));
const HomePage = React.lazy(() => import('../pages/Home'));
const MarketsPage = React.lazy(() => import('../pages/Markets'));
const TradePage = React.lazy(() => import('../pages/Trade'));
const OrdersPage = React.lazy(() => import('../pages/Orders'));
const ProfilePage = React.lazy(() => import('../pages/Profile'));
const DepositPage = React.lazy(() => import('../pages/Deposit'));
const KYCPage = React.lazy(() => import('../pages/KYC'));
const SecurityPage = React.lazy(() => import('../pages/Security'));
// const LeveragePage = React.lazy(() => import('../pages/Leverage')); // 暂时隐藏配资功能
const WithdrawPage = React.lazy(() => import('../pages/Withdraw'));
const AddressManagePage = React.lazy(() => import('../pages/AddressManage'));
const StakingPage = React.lazy(() => import('../pages/Staking'));
const BlockTradePage = React.lazy(() => import('../pages/BlockTrade'));
const LeveragePage = React.lazy(() => import('../pages/Leverage'));
const FundRecordsPage = React.lazy(() => import('../pages/FundRecords'));
const IPOPage = React.lazy(() => import('../pages/IPO'));
const HelpPage = React.lazy(() => import('../pages/Help'));
const PreferencesPage = React.lazy(() => import('../pages/Preferences'));
const MessagesPage = React.lazy(() => import('../pages/Messages'));
const MessageDetailPage = React.lazy(() => import('../pages/MessageDetail'));
const AnnouncementDetailPage = React.lazy(() => import('../pages/AnnouncementDetail'));
const AgreementPage = React.lazy(() => import('../pages/Agreement'));

// 加载组件
const PageLoader = () => (
  <div className="flex items-center justify-center h-full min-h-[200px]">
    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
  </div>
);

// 认证守卫 - 需要登录才能访问
const AuthGuard: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  return children ? <>{children}</> : <Outlet />;
};

// 访客守卫 - 已登录用户重定向到首页
const GuestGuard: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  
  return children ? <>{children}</> : <Outlet />;
};

// 认证页面容器
const AuthContainer: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="max-w-md mx-auto h-[100dvh] bg-background border-x border-border relative overflow-hidden">
    {children}
  </div>
);

// 路由配置
export const routes = [
  // 公开路由（访客）
  {
    path: '/login',
    element: (
      <GuestGuard>
        <AuthContainer>
          <React.Suspense fallback={<PageLoader />}>
            <AuthPage view="login" />
          </React.Suspense>
        </AuthContainer>
      </GuestGuard>
    ),
  },
  {
    path: '/register',
    element: (
      <GuestGuard>
        <AuthContainer>
          <React.Suspense fallback={<PageLoader />}>
            <AuthPage view="register" />
          </React.Suspense>
        </AuthContainer>
      </GuestGuard>
    ),
  },
  
  // 公开路由 - 协议文章（无需登录）
  {
    path: '/agreement',
    element: (
      <AuthContainer>
        <React.Suspense fallback={<PageLoader />}>
          <AgreementPage />
        </React.Suspense>
      </AuthContainer>
    ),
  },
  
  // 受保护路由（需要登录）- 使用主布局
  {
    path: '/',
    element: (
      <AuthGuard>
        <MainLayout />
      </AuthGuard>
    ),
    children: [
      {
        index: true,
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <HomePage />
          </React.Suspense>
        ),
      },
      {
        path: 'markets',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <MarketsPage />
          </React.Suspense>
        ),
      },
      {
        path: 'trade',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <TradePage />
          </React.Suspense>
        ),
      },
      {
        path: 'trade/:tickerId',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <TradePage />
          </React.Suspense>
        ),
      },
      {
        path: 'orders',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <OrdersPage />
          </React.Suspense>
        ),
      },
      {
        path: 'profile',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <ProfilePage />
          </React.Suspense>
        ),
      },
      {
        path: 'deposit',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <DepositPage />
          </React.Suspense>
        ),
      },
      {
        path: 'kyc',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <KYCPage />
          </React.Suspense>
        ),
      },
      {
        path: 'security',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <SecurityPage />
          </React.Suspense>
        ),
      },
      // 暂时隐藏配资功能
      // {
      //   path: 'leverage',
      //   element: (
      //     <React.Suspense fallback={<PageLoader />}>
      //       <LeveragePage />
      //     </React.Suspense>
      //   ),
      // },
      {
        path: 'withdraw',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <WithdrawPage />
          </React.Suspense>
        ),
      },
      {
        path: 'address-manage',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <AddressManagePage />
          </React.Suspense>
        ),
      },
      {
        path: 'staking',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <StakingPage />
          </React.Suspense>
        ),
      },
      {
        path: 'block-trade',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <BlockTradePage />
          </React.Suspense>
        ),
      },
      {
        path: 'leverage',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <LeveragePage />
          </React.Suspense>
        ),
      },
      {
        path: 'fund-records',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <FundRecordsPage />
          </React.Suspense>
        ),
      },
      {
        path: 'ipo',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <IPOPage />
          </React.Suspense>
        ),
      },
      {
        path: 'help',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <HelpPage />
          </React.Suspense>
        ),
      },
      {
        path: 'preferences',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <PreferencesPage />
          </React.Suspense>
        ),
      },
      {
        path: 'messages',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <MessagesPage />
          </React.Suspense>
        ),
      },
      {
        path: 'messages/:id',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <MessageDetailPage />
          </React.Suspense>
        ),
      },
      {
        path: 'announcements/:id',
        element: (
          <React.Suspense fallback={<PageLoader />}>
            <AnnouncementDetailPage />
          </React.Suspense>
        ),
      },
    ],
  },
  
  // 404 重定向
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
];

// 创建路由器
export const router = createHashRouter(routes);

export default router;
