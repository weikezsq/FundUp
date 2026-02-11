// 客户端配置文件

// 环境变量
const ENV = import.meta.env.VITE_APP_ENV || 'development'
const IS_DEV = ENV === 'development'
const IS_PROD = ENV === 'production'

// API 配置
export const API_CONFIG = {
  // 主服务 API 地址
  baseURL: import.meta.env.VITE_API_URL || (IS_DEV ? 'http://localhost:8080' : 'https://stock-api.pypy.app'),
  // 行情服务 API 地址
  marketURL: import.meta.env.VITE_MARKET_API_URL || (IS_DEV ? 'http://localhost:9090' : 'https://stock-api.pypy.app'),
  // API 前缀
  prefix: '/api/v1/client',
  // 请求超时时间
  timeout: 30000,
}

// 应用配置
export const APP_CONFIG = {
  title: import.meta.env.VITE_APP_TITLE || 'FundUp',
  env: ENV,
  isDev: IS_DEV,
  isProd: IS_PROD,
}

// 开发环境配置
export const DEV_CONFIG = {
  // 主服务地址
  backendURL: 'http://localhost:8080',
  // 行情服务地址
  marketURL: 'http://localhost:9090',
}

// 生产环境配置
export const PROD_CONFIG = {
  // 生产环境地址
  backendURL: 'https://stock-api.pypy.app',
  // 行情服务地址（生产环境通过主服务代理）
  marketURL: 'https://stock-api.pypy.app',
}

// 获取当前环境的配置
export function getCurrentConfig() {
  return IS_DEV ? DEV_CONFIG : PROD_CONFIG;
}

// 获取完整图片URL
export function getFullImageUrl(path: string): string {
  if (!path) return '';
  // 如果已经是完整URL，直接返回
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  // 拼接基础URL
  const config = getCurrentConfig();
  return `${config.backendURL}${path}`;
}

// 获取完整API URL
export function getApiURL(path: string = ''): string {
  return `${API_CONFIG.baseURL}${API_CONFIG.prefix}${path}`;
}

// 获取行情API URL
export function getMarketApiURL(path: string = ''): string {
  return `${API_CONFIG.marketURL}${path}`;
}

// 导出配置对象
export default {
  api: API_CONFIG,
  app: APP_CONFIG,
  dev: DEV_CONFIG,
  prod: PROD_CONFIG,
  getCurrentConfig,
  getFullImageUrl,
  getApiURL,
  getMarketApiURL,
}

