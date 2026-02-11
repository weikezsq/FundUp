/**
 * 行情服务API封装
 */

import { API_CONFIG } from '../config';

const MARKET_API_BASE = `${API_CONFIG.marketURL}/api`;

// 股票数据
export interface Stock {
  id: number;
  market: string;
  code: string;  // tickerId
  name: string;
  name_en: string;
  status: number;
}

// 实时行情（完整版）
export interface RealtimeQuote {
  // === 基本信息 ===
  tickerId: number;
  exchangeId: number;
  type: number;
  secType: number[];
  securitySubType?: number;
  regionId: number;
  regionCode: string;
  currencyId: number;
  currencyCode?: string;
  name: string;
  symbol: string;
  disSymbol: string;
  disExchangeCode: string;
  exchangeCode: string;
  listStatus: number;
  listDate?: string;
  template: string;
  status: string;
  timeZone: string;
  tzName: string;

  // === 价格数据 ===
  close: string;        // 最新价
  change: string;       // 涨跌额
  changeRatio: string;  // 涨跌幅
  preClose: string;     // 昨收
  open: string;         // 开盘价
  high: string;         // 最高价
  low: string;          // 最低价
  vibrateRatio?: string; // 振幅

  // === 盘前/盘后数据 ===
  pPrice?: string;   // 盘前/盘后价格
  pChange?: string;  // 盘前/盘后涨跌额
  pChRatio?: string; // 盘前/盘后涨跌幅
  pHigh?: string;    // 盘前/盘后最高
  pLow?: string;     // 盘前/盘后最低
  pVolume?: string;  // 盘前/盘后成交量

  // === 成交量数据 ===
  volume: string;        // 成交量
  mkVolume?: string;     // 市场成交量
  avgVol10D?: string;    // 10日平均成交量
  avgVol3M?: string;     // 3个月平均成交量
  turnoverRate: string;  // 换手率

  // === 市值/股本 ===
  marketValue: string;        // 总市值
  negMarketValue?: string;    // 流通市值
  totalShares?: string;       // 总股本
  outstandingShares?: string; // 流通股
  lotSize?: string;           // 最小交易单位

  // === 估值指标 ===
  pe: string;           // 市盈率
  peTtm?: string;       // 滚动市盈率
  forwardPe?: string;   // 预期市盈率
  indicatedPe?: string; // 指示市盈率
  pb: string;           // 市净率
  ps?: string;          // 市销率
  eps?: string;         // 每股收益
  epsTtm?: string;      // 滚动每股收益
  bps?: string;         // 每股净资产
  yield?: string;       // 股息率

  // === 52周数据 ===
  fiftyTwoWkHigh: string; // 52周最高
  fiftyTwoWkLow: string;  // 52周最低

  // === 财报相关 ===
  estimateEarningsDate?: string; // 预计财报日期
  latestEarningsDate?: string;   // 最近财报日期
  latestDividendDate?: string;   // 最近分红日期

  // === 交易状态 ===
  tradeTime?: string;    // 交易时间
  mkTradeTime?: string;  // 市场交易时间
  tradeStatus: string;   // 交易状态

  // === 标志位 ===
  isAdr?: number;             // 是否ADR
  isPTP?: number;             // 是否PTP
  overnight?: number;         // 隔夜交易
  nightTradeSession?: number; // 夜间交易
  greyTradeFlag?: number;     // 灰色市场
}

// MiniK线
export interface MicroTrendData {
  tickerId: number;
  type: number;
  timestamp: number;
  preClose: string;
  current: number;
  count: number;
  data: string[];  // ["index,price", ...]
}

export type MicroTrend = MicroTrendData;

// K线数据
export interface KlineData {
  timestamp: number;
  open: number;
  close: number;
  high: number;
  low: number;
  volume: number;
}

export interface KlineResponse {
  ticker_id: number;
  timezone: string;
  type: string;
  count: number;
  data: KlineData[];
}

/**
 * 获取股票列表
 */
export async function getStockList(market: string, page: number = 1, size: number = 50): Promise<{ total: number; list: Stock[] }> {
  const response = await fetch(`${MARKET_API_BASE}/stocks?market=${market}&page=${page}&size=${size}`);
  const result = await response.json();
  if (result.code === 200) {
    return result.data;
  }
  throw new Error(result.message);
}

/**
 * 搜索股票
 */
export async function searchStocks(keyword: string): Promise<Stock[]> {
  const response = await fetch(`${MARKET_API_BASE}/search?keyword=${encodeURIComponent(keyword)}`);
  const result = await response.json();
  if (result.code === 200) {
    return result.data;
  }
  throw new Error(result.message);
}

/**
 * 获取实时行情（批量）
 */
export async function getRealtimeQuotes(ids: string): Promise<RealtimeQuote[]> {
  console.log(`[API] 请求实时行情: ${MARKET_API_BASE}/realtime?ids=${ids}`);
  
  try {
    const response = await fetch(`${MARKET_API_BASE}/realtime?ids=${ids}`);
    console.log(`[API] 行情响应状态: ${response.status}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log(`[API] 行情数据接收:`, data);
    
    return data;
  } catch (error) {
    console.error('[API] 实时行情请求失败:', error);
    throw error;
  }
}

/**
 * 获取MiniK线
 */
export async function getMicroTrend(ids: string): Promise<MicroTrendData[]> {
  const response = await fetch(`${MARKET_API_BASE}/microtrend?ids=${ids}`);
  return await response.json();
}

/**
 * 获取K线数据
 */
export async function getKline(ticker: string, type: string = 'd1', count: number = 800): Promise<KlineResponse> {
  console.log(`[API] 请求K线数据: ${MARKET_API_BASE}/kline?ticker=${ticker}&type=${type}&count=${count}`);
  
  try {
    const response = await fetch(`${MARKET_API_BASE}/kline?ticker=${ticker}&type=${type}&count=${count}`);
    console.log(`[API] K线响应状态: ${response.status}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log(`[API] K线数据接收:`, data);
    
    return data;
  } catch (error) {
    console.error('[API] K线数据请求失败:', error);
    throw error;
  }
}

/**
 * 获取分时数据
 */
export async function getMinutes(ticker: string, period: string = 'd1'): Promise<any> {
  console.log(`[API] 请求分时数据: ${MARKET_API_BASE}/minutes?ticker=${ticker}&period=${period}`);
  
  try {
    const response = await fetch(`${MARKET_API_BASE}/minutes?ticker=${ticker}&period=${period}`);
    console.log(`[API] 分时响应状态: ${response.status}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log(`[API] 分时数据接收:`, data);
    
    return data;
  } catch (error) {
    console.error('[API] 分时数据请求失败:', error);
    throw error;
  }
}

/**
 * 格式化工具函数
 */
export function formatPrice(price: string | number, decimals: number = 2): string {
  return '$' + parseFloat(price.toString()).toFixed(decimals);
}

export function formatChange(change: string | number): string {
  const val = parseFloat(change.toString());
  const sign = val >= 0 ? '+' : '';
  return sign + '$' + Math.abs(val).toFixed(4);
}

export function formatChangeRatio(ratio: string | number): string {
  const val = parseFloat(ratio.toString());
  const sign = val >= 0 ? '+' : '';
  return sign + val.toFixed(2) + '%';
}

export function formatVolume(volume: string | number): string {
  const vol = parseInt(volume.toString());
  if (vol >= 1e9) return (vol / 1e9).toFixed(2) + 'B';
  if (vol >= 1e6) return (vol / 1e6).toFixed(2) + 'M';
  if (vol >= 1e3) return (vol / 1e3).toFixed(2) + 'K';
  return vol.toString();
}

export function getChangeColor(change: string | number): string {
  const val = parseFloat(change.toString());
  if (val > 0) return '#00c853';
  if (val < 0) return '#ff1744';
  return '#666666';
}

export function isUp(change: string | number): boolean {
  return parseFloat(change.toString()) >= 0;
}

