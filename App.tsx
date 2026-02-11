/**
 * FundUp - 主应用入口
 */
import React, { useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from './router';
import { useAuthStore } from './store/useAuthStore';

// 创建 React Query 客户端
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 分钟
      retry: 1,
    },
  },
});

// 初始化组件 - 处理认证状态检查
const AppInitializer: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { checkAuth } = useAuthStore();

  useEffect(() => {
    // 应用启动时检查认证状态
    checkAuth();
  }, [checkAuth]);

  // 初始化主题和偏好设置
  useEffect(() => {
    // 主题
    const savedTheme = localStorage.getItem('nova_theme') || 'light';
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(savedTheme);
    
    // 涨跌颜色方案
    try {
      const prefsStr = localStorage.getItem('nova_preferences');
      if (prefsStr) {
        const prefs = JSON.parse(prefsStr);
        if (prefs.colorScheme === 'redUp') {
          document.documentElement.style.setProperty('--trade-up', '239 68 68');    // 红色
          document.documentElement.style.setProperty('--trade-down', '45 164 78');  // 绿色
        }
      }
    } catch (e) {
      // 忽略解析错误
    }
  }, []);

  return <>{children}</>;
};

// 主应用组件
function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppInitializer>
        <RouterProvider router={router} />
      </AppInitializer>
    </QueryClientProvider>
  );
}

export default App;
