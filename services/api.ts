/**
 * FundUp API 服务
 * 用于与后端服务器通信
 */

import { API_CONFIG, getFullImageUrl as getImageUrl } from '../config';

// API 基础配置
const API_BASE_URL = API_CONFIG.baseURL;
const API_PREFIX = API_CONFIG.prefix;

// 导出图片URL获取函数
export const getFullImageUrl = getImageUrl;

// 通用响应类型
export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data: T;
}

// 用户模型
export interface User {
  id: number;
  phone: string;
  email: string;
  nickname: string;
  avatar: string;
  status: number;
  kyc_status: number;
  agent_id: number;
  language: string;
  created_at: string;
  updated_at: string;
}

// 登录响应
export interface LoginResponse {
  token: string;
  user: User;
}

// 注册请求
export interface RegisterRequest {
  phone: string;
  email?: string;
  password: string;
  code?: string;
  invite_code?: string; // 邀请码（6位数字）
}

// 登录请求
export interface LoginRequest {
  phone?: string;
  email?: string;
  password: string;
}

// Token 管理
const TOKEN_KEY = 'nova_token';
const USER_KEY = 'nova_user';

export const tokenManager = {
  getToken: (): string | null => {
    return localStorage.getItem(TOKEN_KEY);
  },
  
  setToken: (token: string): void => {
    localStorage.setItem(TOKEN_KEY, token);
  },
  
  removeToken: (): void => {
    localStorage.removeItem(TOKEN_KEY);
  },
  
  getUser: (): User | null => {
    const userStr = localStorage.getItem(USER_KEY);
    if (userStr) {
      try {
        return JSON.parse(userStr);
      } catch {
        return null;
      }
    }
    return null;
  },
  
  setUser: (user: User): void => {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  
  removeUser: (): void => {
    localStorage.removeItem(USER_KEY);
  },
  
  clear: (): void => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  
  isLoggedIn: (): boolean => {
    return !!localStorage.getItem(TOKEN_KEY);
  }
};

// API 请求封装
class ApiClient {
  private baseUrl: string;
  
  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }
  
  private async request<T>(
    endpoint: string, 
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${API_PREFIX}${endpoint}`;
    
    const headers: Record<string, string> = {
      ...options.headers as Record<string, string>,
    };
    
    // 只为有请求体的请求设置 Content-Type
    if (options.body) {
      headers['Content-Type'] = 'application/json';
    }
    
    // 添加认证 token
    const token = tokenManager.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });
      
      const data: ApiResponse<T> = await response.json();
      
      // 处理未授权错误
      if (response.status === 401) {
        tokenManager.clear();
        window.dispatchEvent(new CustomEvent('auth:logout'));
      }
      
      return data;
    } catch (error) {
      console.error('API request failed:', error);
      return {
        code: -1,
        message: error instanceof Error ? error.message : '网络错误',
        data: null as any,
      };
    }
  }
  
  // GET 请求
  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' });
  }
  
  // POST 请求
  async post<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  
  // PUT 请求
  async put<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }
  
  // DELETE 请求（支持传递请求体）
  async delete<T>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { 
      method: 'DELETE',
      body: body ? JSON.stringify(body) : undefined,
    });
  }
}

// 创建 API 客户端实例
const apiClient = new ApiClient(API_BASE_URL);

// ==================== 认证 API ====================

/**
 * 用户注册
 */
export async function register(req: RegisterRequest): Promise<ApiResponse<null>> {
  return apiClient.post<null>('/register', req);
}

/**
 * 用户登录
 */
export async function login(req: LoginRequest): Promise<ApiResponse<LoginResponse>> {
  const response = await apiClient.post<LoginResponse>('/login', req);
  
  // 登录成功后保存 token 和用户信息
  if (response.code === 0 && response.data) {
    tokenManager.setToken(response.data.token);
    tokenManager.setUser(response.data.user);
  }
  
  return response;
}

/**
 * 退出登录
 */
export function logout(): void {
  tokenManager.clear();
  window.dispatchEvent(new CustomEvent('auth:logout'));
}

/**
 * 获取用户信息
 */
export async function getUserInfo(): Promise<ApiResponse<User>> {
  return apiClient.get<User>('/user/info');
}

/**
 * 更新用户资料
 */
export async function updateProfile(data: { nickname?: string; avatar?: string }): Promise<ApiResponse<null>> {
  return apiClient.put<null>('/user/profile', data);
}

/**
 * 修改密码
 */
export async function changePassword(oldPassword: string, newPassword: string): Promise<ApiResponse<null>> {
  return apiClient.put<null>('/user/password', { old_password: oldPassword, new_password: newPassword });
}

/**
 * 检查是否已设置交易密码
 */
export async function checkTradePassword(): Promise<ApiResponse<{ has_trade_password: boolean }>> {
  return apiClient.get<{ has_trade_password: boolean }>('/user/check-trade-password');
}

/**
 * 设置/修改交易密码
 * @param password 新密码
 * @param oldPassword 旧密码（修改时需要，首次设置不需要）
 */
export async function setTradePassword(password: string, oldPassword?: string): Promise<ApiResponse<null>> {
  const data: any = { password };
  if (oldPassword) {
    data.old_password = oldPassword;
  }
  return apiClient.put<null>('/user/trade-password', data);
}

/**
 * 绑定邮箱
 * @param email 邮箱地址
 * @param code 验证码（如果需要）
 */
export async function bindEmail(email: string, code?: string): Promise<ApiResponse<null>> {
  const data: any = { email };
  if (code) {
    data.code = code;
  }
  return apiClient.put<null>('/user/email', data);
}

/**
 * 绑定手机号
 * @param phone 手机号
 * @param code 验证码（如果需要）
 */
export async function bindPhone(phone: string, code?: string): Promise<ApiResponse<null>> {
  const data: any = { phone };
  if (code) {
    data.code = code;
  }
  return apiClient.put<null>('/user/phone', data);
}

// ==================== KYC API ====================

// KYC记录模型
export interface KYCRecord {
  id: number;
  user_id: number;
  real_name: string;
  id_type: string;
  id_number: string;
  front_image: string;
  back_image: string;
  status: number; // 0-待审核, 1-通过, 2-拒绝
  reason: string;
  reviewed_at: string;
  created_at: string;
  updated_at: string;
}

// 提交KYC请求
export interface SubmitKYCRequest {
  real_name: string;
  id_type: string; // idcard, passport
  id_number: string;
  front_image: string;
  back_image?: string;
}

/**
 * 提交KYC认证
 */
export async function submitKYC(req: SubmitKYCRequest): Promise<ApiResponse<null>> {
  return apiClient.post<null>('/kyc/submit', req);
}

/**
 * 获取KYC认证状态
 */
export async function getKYCInfo(): Promise<ApiResponse<KYCRecord>> {
  return apiClient.get<KYCRecord>('/kyc/info');
}

// ==================== 交易订单 API ====================

// 订单模型
export interface Order {
  id: number;
  user_id: number;
  market: string;
  currency: string;      // 【多货币】交易货币
  stock_code: string;
  stock_name: string;
  ticker_id: number;
  order_type: number; // 1-限价, 2-市价
  side: number; // 1-买入, 2-卖出
  price: number;
  quantity: number;
  filled: number;
  amount: number;        // 【多货币】原始货币金额
  amount_usd: number;    // 【多货币】美元等值金额
  fee: number;           // 【多货币】原始货币手续费
  fee_usd: number;       // 【多货币】美元等值手续费
  exchange_rate: number; // 【多货币】下单时汇率
  trade_price: number;
  trade_time: string;
  status: number; // 0-待成交, 1-已成交, 2-已撤销
  created_at: string;
  updated_at: string;
}

// 持仓模型
export interface Position {
  id: number;
  user_id: number;
  market: string;
  currency: string;        // 【多货币】交易货币
  stock_code: string;
  stock_name: string;
  ticker_id: number;
  quantity: number;
  frozen_quantity: number;
  avg_cost: number;        // 【多货币】原始货币平均成本
  avg_cost_usd: number;    // 【多货币】美元平均成本
  total_cost: number;      // 【多货币】原始货币总成本
  total_cost_usd: number;  // 【多货币】美元总成本
  total_fee: number;       // 累计手续费
  first_buy_time: string;  // 首次买入时间
  last_buy_time: string;   // 最近买入时间
  current_price: number;
  profit: number;
  profit_percent: number;
  market_value: number;    // 市值
  created_at: string;
  updated_at: string;
}

// 成交记录模型
export interface Trade {
  id: number;
  order_id: number;
  user_id: number;
  market: string;
  currency: string;      // 【多货币】交易货币
  stock_code: string;
  stock_name: string;
  ticker_id: number;
  side: number; // 1-买入, 2-卖出
  price: number;
  quantity: number;
  amount: number;        // 【多货币】原始货币金额
  amount_usd: number;    // 【多货币】美元等值金额
  fee: number;           // 【多货币】原始货币手续费
  fee_usd: number;       // 【多货币】美元等值手续费
  exchange_rate: number; // 【多货币】成交时汇率
  buy_cost: number;      // 买入成本价（卖出时记录）
  buy_fee: number;       // 买入手续费（按比例分摊）
  real_profit: number;   // 实现盈亏（卖出时计算）
  total_cost: number;    // 总成本
  trade_time: string;
  order_time: string;    // 下单时间
  holding_days: number;  // 持仓天数
  created_at: string;
}

// 创建订单请求
export interface CreateOrderRequest {
  market: string;
  stock_code: string;
  stock_name?: string; // 股票名称
  ticker_id?: number; // Webull TickerId（用于实时行情监控）
  order_type: number; // 1-限价, 2-市价
  side: number; // 1-买入, 2-卖出
  price?: number; // 限价单必填
  quantity: number;
}

// 分页响应
export interface PageResponse<T> {
  list: T[];
  total: number;
  page: number;
  page_size: number;
}

/**
 * 创建订单（下单）
 */
export async function createOrder(req: CreateOrderRequest): Promise<ApiResponse<Order>> {
  return apiClient.post<Order>('/order', req);
}

/**
 * 取消订单
 */
export async function cancelOrder(orderId: number): Promise<ApiResponse<null>> {
  return apiClient.delete<null>(`/order/${orderId}`);
}

/**
 * 获取用户订单列表
 */
export async function getUserOrders(page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<Order>>> {
  return apiClient.get<PageResponse<Order>>(`/orders?page=${page}&page_size=${pageSize}`);
}

/**
 * 获取用户持仓列表
 */
export async function getUserPositions(): Promise<ApiResponse<Position[]>> {
  return apiClient.get<Position[]>('/positions');
}

/**
 * 获取用户成交记录
 */
export async function getUserTrades(page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<Trade>>> {
  return apiClient.get<PageResponse<Trade>>(`/trades?page=${page}&page_size=${pageSize}`);
}

// ==================== 账户 API ====================

// 账户模型
export interface Account {
  id: number;
  user_id: number;
  balance: number;
  frozen: number;
  total_profit: number;
  created_at: string;
  updated_at: string;
}

/**
 * 获取账户信息
 */
export async function getAccount(): Promise<ApiResponse<Account>> {
  return apiClient.get<Account>('/user/account');
}

/**
 * 账户资产汇总（后端计算）
 * 
 * 计算逻辑（后端执行）：
 * 1. 总资产 = 可用余额 + 冻结金额 + 持仓市值
 * 2. 持仓市值 = Σ(每只股票的 持仓数量 × 当前价格)
 * 3. 持仓盈亏 = Σ(每只股票的 unrealized_profit)
 * 4. 盈亏比例 = 持仓总盈亏 / 持仓总成本 × 100%
 */
export interface AccountSummary {
  balance: number;         // 可用余额
  frozen: number;          // 冻结金额（挂单冻结）
  position_value: number;  // 持仓市值
  total_assets: number;    // 总资产
  total_profit: number;    // 持仓总盈亏
  total_cost: number;      // 持仓总成本
  profit_percent: number;  // 盈亏比例(%)
  position_count: number;  // 持仓股票数量
}

/**
 * 获取账户资产汇总（后端计算好的完整数据）
 */
export async function getAccountSummary(): Promise<ApiResponse<AccountSummary>> {
  return apiClient.get<AccountSummary>('/user/account-summary');
}

// ==================== 配资 API ====================

// 配资订单模型
export interface LeverageOrder {
  id: number;
  user_id: number;
  principal: number; // 保证金
  leverage_ratio: number; // 杠杆倍数
  leverage_amount: number; // 配资金额
  total_amount: number; // 总资金
  interest_rate: number; // 日利率
  total_interest: number; // 总利息
  warn_line: number; // 预警线金额
  close_line: number; // 平仓线金额
  actual_profit: number; // 实际盈亏
  status: number; // 0-待审核, 1-进行中, 2-已结算, 3-已拒绝, 4-已爆仓
  reason: string; // 拒绝原因
  start_time: string;
  end_time: string;
  approved_at: string;
  closed_at: string;
  created_at: string;
  updated_at: string;
}

// 申请配资请求
export interface ApplyLeverageRequest {
  principal: number; // 保证金
  leverage_ratio: number; // 杠杆倍数 2-10
  days: number; // 配资天数
  trade_password: string; // 交易密码
}

/**
 * 申请配资
 */
export async function applyLeverage(req: ApplyLeverageRequest): Promise<ApiResponse<LeverageOrder>> {
  return apiClient.post<LeverageOrder>('/leverage/apply', req);
}

/**
 * 获取用户配资列表
 */
export async function getUserLeverages(page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<LeverageOrder>>> {
  return apiClient.get<PageResponse<LeverageOrder>>(`/leverages?page=${page}&page_size=${pageSize}`);
}

// ==================== 自选股 API ====================

// 自选股模型
export interface WatchlistItem {
  id: number;
  user_id: number;
  ticker_id: number;
  market: string;
  stock_code: string;
  stock_name: string;
  created_at: string;
}

/**
 * 添加自选
 */
export async function addToWatchlist(tickerId: number, market: string, stockCode: string, stockName: string): Promise<ApiResponse<null>> {
  return apiClient.post<null>('/watchlist', { ticker_id: tickerId, market, stock_code: stockCode, stock_name: stockName });
}

/**
 * 删除自选
 */
export async function removeFromWatchlist(id: number): Promise<ApiResponse<null>> {
  return apiClient.delete<null>(`/watchlist/${id}`);
}

/**
 * 获取自选列表
 */
export async function getWatchlist(): Promise<ApiResponse<WatchlistItem[]>> {
  return apiClient.get<WatchlistItem[]>('/watchlist');
}

// ==================== 大宗交易 API ====================

// 大宗交易模型
export interface BlockTrade {
  id: number;
  user_id: number;
  market: string;
  stock_code: string;
  stock_name: string;
  side: number; // 1-买入, 2-卖出
  price: number;
  quantity: number;
  amount: number;
  fee: number;
  trade_price: number;
  trade_time: string;
  status: number; // 0-待审核, 1-已通过, 2-已拒绝, 3-已成交, 4-已取消
  review_remark: string;
  contact_name: string;
  contact_phone: string;
  remark: string;
  created_at: string;
}

// 大宗交易配置
export interface BlockTradeConfig {
  id: number;
  min_quantity: number;
  min_amount: number;
  fee_rate: number;
  discount_rate: number;
  status: number;
}

// 创建大宗交易请求
export interface CreateBlockTradeRequest {
  market: string;
  stock_code: string;
  stock_name?: string;
  side: number;
  price: number;
  quantity: number;
  contact_name?: string;
  contact_phone?: string;
  remark?: string;
}

/**
 * 获取大宗交易配置
 */
export async function getBlockTradeConfig(): Promise<ApiResponse<BlockTradeConfig>> {
  return apiClient.get<BlockTradeConfig>('/block-trade/config');
}

/**
 * 创建大宗交易申请
 */
export async function createBlockTrade(req: CreateBlockTradeRequest): Promise<ApiResponse<BlockTrade>> {
  return apiClient.post<BlockTrade>('/block-trade/create', req);
}

/**
 * 获取可用的大宗交易机会列表
 */
export async function getBlockTradeOffers(page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<BlockTradeOffer>>> {
  return apiClient.get<PageResponse<BlockTradeOffer>>(`/block-trade/offers?page=${page}&page_size=${pageSize}`);
}

/**
 * 获取大宗交易列表
 */
export async function getBlockTradeList(status: number = -1, page: number = 1, pageSize: number = 10): Promise<ApiResponse<PageResponse<BlockTrade>>> {
  return apiClient.get<PageResponse<BlockTrade>>(`/block-trade/list?status=${status}&page=${page}&page_size=${pageSize}`);
}

/**
 * 获取大宗交易详情
 */
export async function getBlockTradeDetail(id: number): Promise<ApiResponse<BlockTrade>> {
  return apiClient.get<BlockTrade>(`/block-trade/${id}`);
}

/**
 * 取消大宗交易
 */
export async function cancelBlockTrade(id: number): Promise<ApiResponse<null>> {
  return apiClient.post<null>(`/block-trade/${id}/cancel`);
}

// ==================== 大宗交易 V2.0 密钥模式 API ====================

// 大宗交易机会（密钥验证后返回）
export interface BlockTradeOffer {
  id: number;
  code: string;
  market: string;
  stock_code: string;
  stock_name: string;
  ticker_id: number;
  side: number; // 1-买入, 2-卖出
  discount_rate: number;
  quantity: number;
  min_quantity: number;
  max_quantity: number;
  user_id: number;
  used: boolean;
  start_time: string;
  end_time: string;
  status: number;
  remark: string;
}

// 密钥验证响应
export interface ValidateCodeResponse {
  valid: boolean;
  message: string;
  offer?: BlockTradeOffer;
  market_price?: number;
  trade_price?: number;
  discount_rate?: number;
}

// 执行交易请求
export interface ExecuteBlockTradeRequest {
  code: string;
  quantity: number;
}

// 执行交易响应
export interface ExecuteBlockTradeResponse {
  id: number;
  stock_code: string;
  stock_name: string;
  market_price: number;
  trade_price: number;
  quantity: number;
  amount: number;
  fee: number;
  trade_time: string;
}

/**
 * 验证大宗交易密钥
 */
export async function validateBlockTradeCode(code: string): Promise<ApiResponse<ValidateCodeResponse>> {
  return apiClient.post<ValidateCodeResponse>('/block-trade/validate', { code });
}

/**
 * 执行大宗交易（使用密钥）
 */
export async function executeBlockTrade(req: ExecuteBlockTradeRequest): Promise<ApiResponse<ExecuteBlockTradeResponse>> {
  return apiClient.post<ExecuteBlockTradeResponse>('/block-trade/execute', req);
}

// ==================== 质押理财 API ====================

// 理财产品模型
export interface StakingProduct {
  id: number;
  name: string;
  description: string;
  image: string;
  annual_rate: number;
  min_amount: number;
  max_amount: number;
  lock_days: number;
  total_quota: number;
  used_quota: number;
  settlement_type: number; // 1-到期结算, 2-每日结算
  early_redemption: number; // 0-不允许, 1-允许
  redemption_fee: number;
  risk_level: number; // 1-低, 2-中, 3-高
  tags: string;
  status: number;
  start_time: string;
  end_time: string;
}

// 理财订单模型
export interface StakingOrder {
  id: number;
  user_id: number;
  product_id: number;
  product_name: string;
  amount: number;
  annual_rate: number;
  lock_days: number;
  expected_earning: number;
  actual_earning: number;
  start_date: string;
  end_date: string;
  redeem_date: string;
  status: number; // 0-持有中, 1-已到期, 2-已赎回, 3-已取消
  created_at: string;
}

// 收益记录模型
export interface StakingEarning {
  id: number;
  user_id: number;
  order_id: number;
  product_id: number;
  amount: number;
  type: number; // 1-每日收益, 2-到期收益, 3-赎回收益
  date: string;
  created_at: string;
}

// 理财概览
export interface StakingSummary {
  total_investment: number;
  total_earning: number;
}

// 申购请求
export interface SubscribeRequest {
  product_id: number;
  amount: number;
}

/**
 * 获取理财产品列表
 */
export async function getStakingProducts(): Promise<ApiResponse<StakingProduct[]>> {
  return apiClient.get<StakingProduct[]>('/staking/products');
}

/**
 * 获取理财产品详情
 */
export async function getStakingProduct(id: number): Promise<ApiResponse<StakingProduct>> {
  return apiClient.get<StakingProduct>(`/staking/products/${id}`);
}

/**
 * 申购理财产品
 */
export async function subscribeStaking(req: SubscribeRequest): Promise<ApiResponse<StakingOrder>> {
  return apiClient.post<StakingOrder>('/staking/subscribe', req);
}

/**
 * 获取理财订单列表
 */
export async function getStakingOrders(status: number = -1, page: number = 1, pageSize: number = 10): Promise<ApiResponse<PageResponse<StakingOrder>>> {
  return apiClient.get<PageResponse<StakingOrder>>(`/staking/orders?status=${status}&page=${page}&page_size=${pageSize}`);
}

/**
 * 获取理财订单详情
 */
export async function getStakingOrder(id: number): Promise<ApiResponse<StakingOrder>> {
  return apiClient.get<StakingOrder>(`/staking/orders/${id}`);
}

/**
 * 赎回理财订单
 */
export async function redeemStaking(orderId: number): Promise<ApiResponse<null>> {
  return apiClient.post<null>(`/staking/orders/${orderId}/redeem`);
}

/**
 * 获取理财概览
 */
export async function getStakingSummary(): Promise<ApiResponse<StakingSummary>> {
  return apiClient.get<StakingSummary>('/staking/summary');
}

/**
 * 获取收益记录
 */
export async function getStakingEarnings(page: number = 1, pageSize: number = 10): Promise<ApiResponse<PageResponse<StakingEarning>>> {
  return apiClient.get<PageResponse<StakingEarning>>(`/staking/earnings?page=${page}&page_size=${pageSize}`);
}

// ==================== 公告 API ====================

// 公告模型
export interface Announcement {
  id: number;
  title: string;
  content: string;
  language: string;
  status: number;
  created_at: string;
}

/**
 * 获取公告列表
 */
export async function getAnnouncements(page: number = 1, pageSize: number = 10): Promise<ApiResponse<PageResponse<Announcement>>> {
  return apiClient.get<PageResponse<Announcement>>(`/announcements?page=${page}&page_size=${pageSize}`);
}

/**
 * 获取公告详情
 */
export async function getAnnouncement(id: number): Promise<ApiResponse<Announcement>> {
  return apiClient.get<Announcement>(`/announcements/${id}`);
}

// ==================== 轮播图 API ====================

// 轮播图模型
export interface Banner {
  id: number;
  image: string;
  link: string;
  position: string;
  sort: number;
  status: number;
}

/**
 * 获取轮播图列表
 */
export async function getBanners(position?: string): Promise<ApiResponse<Banner[]>> {
  const query = position ? `?position=${position}` : '';
  return apiClient.get<Banner[]>(`/banners${query}`);
}

// ==================== 站内消息 API ====================

// 站内消息模型
export interface Message {
  id: number;
  user_id: number;
  title: string;
  content: string;
  type: string; // system, trade, notice
  is_read: number; // 0-未读, 1-已读
  created_at: string;
}

/**
 * 获取用户消息列表
 */
export async function getMessages(page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<Message>>> {
  return apiClient.get<PageResponse<Message>>(`/messages?page=${page}&page_size=${pageSize}`);
}

/**
 * 获取未读消息数量
 */
export async function getUnreadCount(): Promise<ApiResponse<{ count: number }>> {
  return apiClient.get<{ count: number }>(`/messages/unread-count`);
}

/**
 * 获取消息详情
 */
export async function getMessageDetail(id: number): Promise<ApiResponse<Message>> {
  return apiClient.get<Message>(`/messages/${id}`);
}

/**
 * 标记消息为已读
 */
export async function markMessageAsRead(id: number): Promise<ApiResponse<null>> {
  return apiClient.put<null>(`/messages/${id}/read`, {});
}

/**
 * 标记所有消息为已读
 */
export async function markAllMessagesAsRead(): Promise<ApiResponse<null>> {
  return apiClient.put<null>(`/messages/read-all`, {});
}

/**
 * 删除消息
 */
export async function deleteMessage(id: number): Promise<ApiResponse<null>> {
  return apiClient.delete<null>(`/messages/${id}`);
}

// ==================== 支付配置 API ====================

// 支付通道模型（与后端 PaymentChannel 对应）
export interface PaymentChannel {
  id: number;
  name: string;
  code: string;
  type: string;
  currency: string;
  chain: string;
  address: string;
  qr_code: string;
  min_amount: number;
  max_amount: number;
  fee_type: string;
  fee_value: number;
  daily_limit: number;
  sort: number;
  status: number;
  remark: string;
}

// 兼容旧接口
export type PaymentConfig = PaymentChannel;

/**
 * 获取支付通道列表
 */
export async function getPaymentConfigs(type: string = 'deposit'): Promise<ApiResponse<PaymentChannel[]>> {
  return apiClient.get<PaymentChannel[]>(`/payment/configs?type=${type}`);
}

/**
 * 获取单个支付通道
 */
export async function getPaymentConfig(chain: string, type: string = 'deposit'): Promise<ApiResponse<PaymentChannel>> {
  return apiClient.get<PaymentChannel>(`/payment/config?chain=${chain}&type=${type}`);
}

// ==================== 充值提现 API ====================

// 充值记录模型
export interface DepositRecord {
  id: number;
  user_id: number;
  amount: number;
  currency: string;
  chain: string;
  address: string;
  tx_hash: string;
  status: number; // 0-待审核, 1-已完成, 2-已拒绝
  remark: string;
  created_at: string;
  confirmed_at: string;
}

// 提现记录模型
export interface WithdrawalRecord {
  id: number;
  user_id: number;
  withdraw_type: string; // crypto-加密货币, bank-银行卡
  crypto_address_id: number;
  bank_card_id: number;
  amount: number;
  fee: number;
  currency: string;
  chain: string;
  address: string;
  status: number; // 0-待审核, 1-已完成, 2-已拒绝
  reason: string;
  tx_hash: string;
  created_at: string;
  processed_at: string;
}

// 创建充值请求
export interface CreateDepositRequest {
  amount: number;
  currency: string;
  chain: string;
  tx_hash?: string;
  /** 转账凭证图片 URL（上传后得到） */
  voucher_url?: string;
}

/**
 * 创建充值订单
 */
export async function createDeposit(req: CreateDepositRequest): Promise<ApiResponse<DepositRecord>> {
  return apiClient.post<DepositRecord>('/deposit', req);
}

/**
 * 获取充值记录
 */
export async function getDeposits(page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<DepositRecord>>> {
  return apiClient.get<PageResponse<DepositRecord>>(`/deposits?page=${page}&page_size=${pageSize}`);
}

// 创建提现请求
export interface CreateWithdrawalRequest {
  amount: number;
  currency: string;
  withdraw_type: 'crypto' | 'bank';
  address_id?: number;
  bank_card_id?: number;
  trade_password: string;
}

/**
 * 创建提现申请
 */
export async function createWithdrawal(req: CreateWithdrawalRequest): Promise<ApiResponse<WithdrawalRecord>> {
  return apiClient.post<WithdrawalRecord>('/withdrawal', req);
}

/**
 * 获取提现记录
 */
export async function getWithdrawals(page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<WithdrawalRecord>>> {
  return apiClient.get<PageResponse<WithdrawalRecord>>(`/withdrawals?page=${page}&page_size=${pageSize}`);
}

// ==================== 用户地址管理 API ====================

// 加密货币地址模型
export interface CryptoAddress {
  id: number;
  user_id: number;
  chain: string; // TRC20, ERC20
  address: string;
  label: string;
  is_default: number;
  status: number;
  created_at: string;
  updated_at: string;
}

// 银行卡模型
export interface BankCard {
  id: number;
  user_id: number;
  bank_name: string;
  account_name: string;
  account_number: string;
  branch_name: string;
  is_default: number;
  status: number;
  created_at: string;
  updated_at: string;
}

// 添加加密货币地址请求
export interface AddCryptoAddressRequest {
  chain: string; // TRC20, ERC20
  address: string;
  label?: string;
}

// 添加银行卡请求
export interface AddBankCardRequest {
  bank_name: string;
  account_name: string;
  account_number: string;
  branch_name?: string;
}

/**
 * 添加加密货币地址
 */
export async function addCryptoAddress(req: AddCryptoAddressRequest): Promise<ApiResponse<CryptoAddress>> {
  return apiClient.post<CryptoAddress>('/user/crypto-address', req);
}

/**
 * 获取加密货币地址列表
 */
export async function getCryptoAddresses(chain?: string): Promise<ApiResponse<CryptoAddress[]>> {
  const query = chain ? `?chain=${chain}` : '';
  return apiClient.get<CryptoAddress[]>(`/user/crypto-addresses${query}`);
}

/**
 * 设置默认加密货币地址
 */
export async function setCryptoAddressDefault(id: number): Promise<ApiResponse<null>> {
  return apiClient.put<null>(`/user/crypto-address/${id}/default`, {});
}

/**
 * 删除加密货币地址
 */
export async function deleteCryptoAddress(id: number): Promise<ApiResponse<null>> {
  return apiClient.delete<null>(`/user/crypto-address/${id}`);
}

/**
 * 添加银行卡
 */
export async function addBankCard(req: AddBankCardRequest): Promise<ApiResponse<BankCard>> {
  return apiClient.post<BankCard>('/user/bank-card', req);
}

/**
 * 获取银行卡列表
 */
export async function getBankCards(): Promise<ApiResponse<BankCard[]>> {
  return apiClient.get<BankCard[]>('/user/bank-cards');
}

/**
 * 设置默认银行卡
 */
export async function setBankCardDefault(id: number): Promise<ApiResponse<null>> {
  return apiClient.put<null>(`/user/bank-card/${id}/default`, {});
}

/**
 * 删除银行卡
 */
export async function deleteBankCard(id: number): Promise<ApiResponse<null>> {
  return apiClient.delete<null>(`/user/bank-card/${id}`);
}

// ==================== 资金记录 API ====================

// 资金记录模型
export interface FundRecord {
  id: number;
  user_id: number;
  type: string; // deposit, withdraw, buy, sell, fee, staking, redeem, dividend, adjust
  amount: number;
  fee: number;
  balance: number;
  ref_type: string;
  ref_id: number;
  remark: string;
  status: number;
  created_at: string;
}

/**
 * 获取资金记录
 */
export async function getFundRecords(type?: string, page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<FundRecord>>> {
  const typeQuery = type ? `&type=${type}` : '';
  return apiClient.get<PageResponse<FundRecord>>(`/fund-records?page=${page}&page_size=${pageSize}${typeQuery}`);
}

// ==================== 文件上传 API ====================

export interface UploadResponse {
  url: string;
  filename: string;
  size: number;
}

/**
 * 上传图片（表单方式）
 */
export async function uploadImage(file: File): Promise<ApiResponse<UploadResponse>> {
  const formData = new FormData();
  formData.append('file', file);
  
  const token = tokenManager.getToken();
  const response = await fetch(`${API_BASE_URL}${API_PREFIX}/upload/image`, {
    method: 'POST',
    headers: {
      'Authorization': token ? `Bearer ${token}` : '',
    },
    body: formData,
  });
  
  return response.json();
}

/**
 * 上传 base64 图片
 */
export async function uploadBase64Image(base64Image: string, type?: string): Promise<ApiResponse<UploadResponse>> {
  return apiClient.post<UploadResponse>('/upload/base64', { image: base64Image, type });
}

// ==================== 配资杠杆 API ====================

export interface LeverageProduct {
  id: number;
  name: string;
  leverage: number;
  min_margin: number;
  max_margin: number;
  daily_interest_rate: number;
  warning_line: number;
  liquidation_line: number;
  max_position_ratio: number;
  max_holding_days: number;
  allowed_markets: string;
  description: string;
  status: number;
}

export interface LeverageAccount {
  id: number;
  user_id: number;
  product_id: number;
  product_name: string;
  leverage: number;
  margin: number;
  borrowed: number;
  total_assets: number;
  available: number;
  frozen: number;
  position_value: number;
  floating_pl: number;
  realized_pl: number;
  interest_accrued: number;
  interest_paid: number;
  warning_line: number;
  liquidation_line: number;
  risk_ratio: number;
  status: number; // 0-待审批, 1-正常, 2-预警, 3-强平中, 4-已平仓, 5-已结算, 6-已拒绝
  apply_time: string;
  approve_time?: string;
  approve_remark?: string; // 审批备注（拒绝原因等）
  settle_time?: string;
  expire_time?: string;
}

export interface LeveragePosition {
  id: number;
  account_id: number;
  market: string;
  stock_code: string;
  stock_name: string;
  ticker_id: number;
  quantity: number;
  frozen_quantity: number;
  avg_cost: number;
  current_price: number;
  market_value: number;
  floating_pl: number;
  floating_pl_rate: number;
}

export interface LeverageOrder {
  id: number;
  account_id: number;
  market: string;
  stock_code: string;
  stock_name: string;
  ticker_id: number;
  order_type: number;
  side: number;
  price: number;
  quantity: number;
  filled: number;
  amount: number;
  fee: number;
  status: number;
  trade_price?: number;
  trade_time?: string;
  created_at: string;
}

export interface ApplyLeverageRequest {
  product_id: number;
  margin: number;
  trade_password: string;
}

export interface CreateLeverageOrderRequest {
  account_id: number;
  market: string;
  stock_code: string;
  stock_name?: string;
  ticker_id?: number;
  order_type: number; // 1-限价, 2-市价
  side: number; // 1-买入, 2-卖出
  price?: number;
  quantity: number;
  trade_password: string;
}

/**
 * 获取杠杆产品列表
 */
export async function getLeverageProducts(): Promise<ApiResponse<LeverageProduct[]>> {
  return apiClient.get<LeverageProduct[]>('/leverage/products');
}

/**
 * 获取杠杆产品详情
 */
export async function getLeverageProductDetail(id: number): Promise<ApiResponse<LeverageProduct>> {
  return apiClient.get<LeverageProduct>(`/leverage/products/${id}`);
}

/**
 * 申请融资账户
 */
export async function applyLeverageAccount(req: ApplyLeverageRequest): Promise<ApiResponse<LeverageAccount>> {
  return apiClient.post<LeverageAccount>('/leverage/apply', req);
}

/**
 * 获取我的融资账户
 */
export async function getMyLeverageAccount(): Promise<ApiResponse<LeverageAccount | null>> {
  return apiClient.get<LeverageAccount | null>('/leverage/account');
}

/**
 * 获取我的所有融资账户（历史）
 */
export async function getMyLeverageAccounts(page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<LeverageAccount>>> {
  return apiClient.get<PageResponse<LeverageAccount>>(`/leverage/accounts?page=${page}&page_size=${pageSize}`);
}

/**
 * 追加保证金
 */
export async function depositLeverageMargin(accountId: number, amount: number, tradePassword: string): Promise<ApiResponse<void>> {
  return apiClient.post<void>('/leverage/deposit', {
    account_id: accountId,
    amount,
    trade_password: tradePassword
  });
}

/**
 * 结算融资账户
 */
export async function settleLeverageAccount(accountId: number, tradePassword: string): Promise<ApiResponse<void>> {
  return apiClient.post<void>('/leverage/settle', {
    account_id: accountId,
    trade_password: tradePassword
  });
}

/**
 * 创建配资订单
 */
export async function createLeverageOrder(req: CreateLeverageOrderRequest): Promise<ApiResponse<LeverageOrder>> {
  return apiClient.post<LeverageOrder>('/leverage/order', req);
}

/**
 * 取消配资订单
 */
export async function cancelLeverageOrder(orderId: number): Promise<ApiResponse<void>> {
  return apiClient.delete<void>('/leverage/order', { order_id: orderId });
}

/**
 * 获取配资订单列表
 */
export async function getLeverageOrders(accountId: number, status: number = -1, page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<LeverageOrder>>> {
  return apiClient.get<PageResponse<LeverageOrder>>(`/leverage/orders?account_id=${accountId}&status=${status}&page=${page}&page_size=${pageSize}`);
}

/**
 * 获取配资持仓列表
 */
export async function getLeveragePositions(accountId: number): Promise<ApiResponse<LeveragePosition[]>> {
  return apiClient.get<LeveragePosition[]>(`/leverage/positions?account_id=${accountId}`);
}

/**
 * 获取配资成交记录
 */
export async function getLeverageTrades(accountId: number, page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<any>>> {
  return apiClient.get<PageResponse<any>>(`/leverage/trades?account_id=${accountId}&page=${page}&page_size=${pageSize}`);
}

/**
 * 获取配资资金流水
 */
export async function getLeverageFundRecords(accountId: number, type?: string, page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<any>>> {
  let url = `/leverage/fund-records?account_id=${accountId}&page=${page}&page_size=${pageSize}`;
  if (type) url += `&type=${type}`;
  return apiClient.get<PageResponse<any>>(url);
}

// ==================== IPO 新股申购 API ====================

export interface IPOStock {
  id: number;
  stock_code: string;
  stock_name: string;
  market: string;
  issue_price: number;
  total_shares: number;
  min_shares: number;
  max_shares: number;
  apply_start_time: string;
  apply_end_time: string;
  lottery_date: string;
  payment_start_time: string; // 缴款开始时间
  payment_end_time: string;   // 缴款截止时间
  listing_date: string;        // 上市日期
  win_rate: number;
  status: number; // 0-待开始,1-申购中,2-待中签,3-待缴款,4-待上市,5-已上市
  created_at: string;
}

export interface IPOApplication {
  id: number;
  user_id: number;
  ipo_id: number;
  quantity: number;
  amount: number;
  win_quantity: number;        // 中签数量（管理员可手动设置）
  status: number; // 0-待中签,1-已中签待缴款,2-未中签,3-已缴款待上市,4-已上市,5-放弃缴款
  lottery_result: number; // 0-未抽签,1-中签,2-未中签
  payment_status: number; // 0-未缴款,1-已缴款,2-放弃缴款
  payment_time: string;
  payment_amount: number;
  created_at: string;
  // IPO关联信息
  stock_code: string;
  stock_name: string;
  market: string;
  issue_price: number;
}

export interface ApplyIPORequest {
  ipo_id: number;
  quantity: number;
  trade_password: string;
}

export interface PayIPORequest {
  application_id: number;
  trade_password: string;
}

/**
 * 获取IPO列表
 */
export async function getIPOList(status: number = 1, page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<IPOStock>>> {
  return apiClient.get<PageResponse<IPOStock>>(`/ipo/list?status=${status}&page=${page}&page_size=${pageSize}`);
}

/**
 * 获取IPO详情
 */
export async function getIPODetail(id: number): Promise<ApiResponse<IPOStock>> {
  return apiClient.get<IPOStock>(`/ipo/detail?id=${id}`);
}

/**
 * 申购IPO
 */
export async function applyIPO(req: ApplyIPORequest): Promise<ApiResponse<IPOApplication>> {
  return apiClient.post<IPOApplication>('/ipo/apply', req);
}

/**
 * 获取我的IPO申购记录
 */
export async function getMyIPOApplications(page: number = 1, pageSize: number = 20): Promise<ApiResponse<PageResponse<IPOApplication>>> {
  return apiClient.get<PageResponse<IPOApplication>>(`/ipo/applications?page=${page}&page_size=${pageSize}`);
}

/**
 * 中签后缴款
 */
export async function payIPO(req: PayIPORequest): Promise<ApiResponse<any>> {
  return apiClient.post<any>('/ipo/pay', req);
}

// ==================== 导出 ====================

export { apiClient };
export default apiClient;

