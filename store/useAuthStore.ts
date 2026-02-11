/**
 * 用户认证状态管理
 * 使用 zustand 进行状态管理
 */

import { create } from 'zustand';
import { User, tokenManager, getUserInfo, logout as apiLogout, login as apiLogin, register as apiRegister, LoginRequest, RegisterRequest } from '../services/api';

interface AuthState {
  // 状态
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  
  // Actions
  login: (req: LoginRequest) => Promise<boolean>;
  register: (req: RegisterRequest) => Promise<boolean>;
  logout: () => void;
  checkAuth: () => Promise<void>;
  refreshUser: () => Promise<void>;
  clearError: () => void;
  setUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  // 初始状态 - 从 localStorage 恢复
  user: tokenManager.getUser(),
  token: tokenManager.getToken(),
  isAuthenticated: tokenManager.isLoggedIn(),
  isLoading: false,
  error: null,
  
  // 登录
  login: async (req: LoginRequest): Promise<boolean> => {
    set({ isLoading: true, error: null });
    
    try {
      const response = await apiLogin(req);
      
      if (response.code === 0 && response.data) {
        set({
          user: response.data.user,
          token: response.data.token,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
        return true;
      } else {
        set({
          isLoading: false,
          error: response.message || '登录失败',
        });
        return false;
      }
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : '网络错误',
      });
      return false;
    }
  },
  
  // 注册
  register: async (req: RegisterRequest): Promise<boolean> => {
    set({ isLoading: true, error: null });
    
    try {
      const response = await apiRegister(req);
      
      if (response.code === 0) {
        set({ isLoading: false, error: null });
        return true;
      } else {
        set({
          isLoading: false,
          error: response.message || '注册失败',
        });
        return false;
      }
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : '网络错误',
      });
      return false;
    }
  },
  
  // 退出登录
  logout: () => {
    apiLogout();
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      error: null,
    });
  },
  
  // 检查认证状态
  checkAuth: async () => {
    const token = tokenManager.getToken();
    
    if (!token) {
      set({ isAuthenticated: false, user: null });
      return;
    }
    
    set({ isLoading: true });
    
    try {
      const response = await getUserInfo();
      
      if (response.code === 0 && response.data) {
        tokenManager.setUser(response.data);
        set({
          user: response.data,
          isAuthenticated: true,
          isLoading: false,
        });
      } else {
        // Token 无效，清除登录状态
        tokenManager.clear();
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
        });
      }
    } catch (error) {
      set({ isLoading: false });
    }
  },
  
  // 刷新用户信息
  refreshUser: async () => {
    const token = tokenManager.getToken();
    
    if (!token) {
      return;
    }
    
    try {
      const response = await getUserInfo();
      
      if (response.code === 0 && response.data) {
        tokenManager.setUser(response.data);
        set({
          user: response.data,
        });
      }
    } catch (error) {
      console.error('刷新用户信息失败', error);
    }
  },
  
  // 清除错误
  clearError: () => {
    set({ error: null });
  },
  
  // 设置用户信息
  setUser: (user: User) => {
    tokenManager.setUser(user);
    set({ user });
  },
}));

// 监听登出事件（由 API 401 错误触发）
if (typeof window !== 'undefined') {
  window.addEventListener('auth:logout', () => {
    // 直接设置状态，不调用 logout() 避免无限循环
    useAuthStore.setState({
      user: null,
      token: null,
      isAuthenticated: false,
      error: null,
    });
  });
}

export default useAuthStore;

