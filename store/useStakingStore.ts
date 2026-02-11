/**
 * 理财数据全局缓存存储
 * 实现 stale-while-revalidate 策略：
 * 1. 首次加载：显示 loading，加载完成后缓存
 * 2. 再次访问：立即显示缓存数据，后台静默更新
 * 3. 数据变化：只有真正变化时才更新 UI
 */
import { create } from 'zustand';
import {
  getStakingProducts,
  getStakingOrders,
  getStakingSummary,
  getAccount,
  StakingProduct,
  StakingOrder,
  StakingSummary,
  Account
} from '../services/api';

interface StakingStore {
  // 数据
  products: StakingProduct[];
  orders: StakingOrder[];
  summary: StakingSummary | null;
  account: Account | null;
  
  // 状态
  loading: boolean;
  refreshing: boolean;
  initialized: boolean;
  lastUpdated: number;
  
  // 方法
  loadData: (silent?: boolean) => Promise<void>;
  refreshData: () => Promise<void>;
  isStale: (maxAge?: number) => boolean;
  
  // 更新单个数据（用于操作后局部更新）
  updateAfterSubscribe: () => Promise<void>;
  updateAfterRedeem: () => Promise<void>;
}

export const useStakingStore = create<StakingStore>((set, get) => ({
  // 初始状态
  products: [],
  orders: [],
  summary: null,
  account: null,
  loading: false,
  refreshing: false,
  initialized: false,
  lastUpdated: 0,

  // 检查数据是否过期（默认 30 秒）
  isStale: (maxAge: number = 30000) => {
    return Date.now() - get().lastUpdated > maxAge;
  },

  // 加载数据
  loadData: async (silent = false) => {
    const state = get();
    
    // 如果有缓存且不是静默更新，跳过 loading 状态
    if (!silent && !state.initialized) {
      set({ loading: true });
    }
    
    if (silent) {
      set({ refreshing: true });
    }

    try {
      const [productsRes, ordersRes, summaryRes, accountRes] = await Promise.all([
        getStakingProducts(),
        getStakingOrders(-1, 1, 50),
        getStakingSummary(),
        getAccount()
      ]);

      const updates: Partial<StakingStore> = {
        lastUpdated: Date.now(),
        initialized: true,
      };

      if (productsRes.code === 0) {
        updates.products = productsRes.data || [];
      }
      if (ordersRes.code === 0) {
        updates.orders = ordersRes.data?.list || [];
      }
      if (summaryRes.code === 0) {
        updates.summary = summaryRes.data;
      }
      if (accountRes.code === 0) {
        updates.account = accountRes.data;
      }

      set(updates);
    } catch (error) {
      console.error('加载理财数据失败:', error);
    } finally {
      set({ loading: false, refreshing: false });
    }
  },

  // 刷新数据（手动触发）
  refreshData: async () => {
    await get().loadData(true);
  },

  // 申购后更新
  updateAfterSubscribe: async () => {
    try {
      const [ordersRes, summaryRes, accountRes] = await Promise.all([
        getStakingOrders(-1, 1, 50),
        getStakingSummary(),
        getAccount()
      ]);

      const updates: Partial<StakingStore> = {
        lastUpdated: Date.now(),
      };

      if (ordersRes.code === 0) {
        updates.orders = ordersRes.data?.list || [];
      }
      if (summaryRes.code === 0) {
        updates.summary = summaryRes.data;
      }
      if (accountRes.code === 0) {
        updates.account = accountRes.data;
      }

      set(updates);
    } catch (error) {
      console.error('更新理财数据失败:', error);
    }
  },

  // 赎回后更新
  updateAfterRedeem: async () => {
    await get().updateAfterSubscribe();
  },
}));

// 选择器
export const selectStakingProducts = (state: StakingStore) => state.products;
export const selectStakingOrders = (state: StakingStore) => state.orders;
export const selectStakingSummary = (state: StakingStore) => state.summary;
export const selectStakingAccount = (state: StakingStore) => state.account;
export const selectStakingLoading = (state: StakingStore) => state.loading;
export const selectStakingRefreshing = (state: StakingStore) => state.refreshing;
export const selectStakingInitialized = (state: StakingStore) => state.initialized;

