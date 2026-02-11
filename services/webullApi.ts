/**
 * Webull 市场数据 API（通过后端代理）
 */

// 后端代理地址
import { API_CONFIG } from '../config';

// 行情服务 API（开发环境使用9090端口）
const MARKET_API_BASE = `${API_CONFIG.marketURL}/api`;

// 类型定义
export interface MarketIndex {
  tickerId: number;
  name: string;
  symbol: string;
  disSymbol: string;
  close: string;
  change: string;
  changeRatio: string;
  preClose: string;
  volume?: string;
}

export interface StockTicker {
  tickerId: number;
  name: string;
  symbol: string;
  disSymbol: string;
  disExchangeCode: string;
  close: string;
  change: string;
  changeRatio: string;
  volume: string;
  marketValue?: string;
  preClose: string;
  open?: string;
  high?: string;
  low?: string;
}

export interface AdSpread {
  declinedNum: number;
  advancedNum: number;
  flatNum: number;
  totalNum: number;
}

export interface MarketOverview {
  indices: MarketIndex[];
  adSpread: AdSpread | null;
  gainers: StockTicker[];
  losers: StockTicker[];
  actives: StockTicker[];
}

/**
 * 获取美股市场概览数据（通过后端代理）
 */
export async function getMarketOverview(): Promise<MarketOverview> {
  try {
    const response = await fetch(`${MARKET_API_BASE}/market/overview?regionId=6&pageSize=10`);
    const data = await response.json();
    
    const result: MarketOverview = {
      indices: [],
      adSpread: null,
      gainers: [],
      losers: [],
      actives: [],
    };
    
    if (!data.groups) return result;
    
    for (const group of data.groups) {
      switch (group.id) {
        case 'index':
          // 市场指数
          result.indices = (group.data || []).map((item: any) => ({
            tickerId: item.tickerId,
            name: item.name,
            symbol: item.symbol,
            disSymbol: item.disSymbol,
            close: item.close,
            change: item.change,
            changeRatio: item.changeRatio,
            preClose: item.preClose,
            volume: item.volume,
          }));
          break;
          
        case 'adSpread':
          // 涨跌分布
          if (group.data) {
            result.adSpread = {
              declinedNum: group.data.declinedNum,
              advancedNum: group.data.advancedNum,
              flatNum: group.data.flatNum,
              totalNum: group.data.totalNum,
            };
          }
          break;
          
        case 'gainers':
          // 涨幅榜
          result.gainers = (group.data || []).slice(0, 5).map((item: any) => ({
            tickerId: item.ticker?.tickerId,
            name: item.ticker?.name,
            symbol: item.ticker?.symbol,
            disSymbol: item.ticker?.disSymbol,
            disExchangeCode: item.ticker?.disExchangeCode,
            close: item.ticker?.close,
            change: item.ticker?.change,
            changeRatio: item.ticker?.changeRatio,
            volume: item.ticker?.volume,
            marketValue: item.ticker?.marketValue,
            preClose: item.ticker?.preClose,
            open: item.ticker?.open,
            high: item.ticker?.high,
            low: item.ticker?.low,
          }));
          break;
          
        case 'losers':
          // 跌幅榜
          result.losers = (group.data || []).slice(0, 5).map((item: any) => ({
            tickerId: item.ticker?.tickerId,
            name: item.ticker?.name,
            symbol: item.ticker?.symbol,
            disSymbol: item.ticker?.disSymbol,
            disExchangeCode: item.ticker?.disExchangeCode,
            close: item.ticker?.close,
            change: item.ticker?.change,
            changeRatio: item.ticker?.changeRatio,
            volume: item.ticker?.volume,
            marketValue: item.ticker?.marketValue,
            preClose: item.ticker?.preClose,
          }));
          break;
          
        case 'actives':
          // 活跃榜
          result.actives = (group.data || []).slice(0, 5).map((item: any) => ({
            tickerId: item.ticker?.tickerId,
            name: item.ticker?.name,
            symbol: item.ticker?.symbol,
            disSymbol: item.ticker?.disSymbol,
            disExchangeCode: item.ticker?.disExchangeCode,
            close: item.ticker?.close,
            change: item.ticker?.change,
            changeRatio: item.ticker?.changeRatio,
            volume: item.ticker?.volume,
            marketValue: item.ticker?.marketValue,
            preClose: item.ticker?.preClose,
          }));
          break;
      }
    }
    
    return result;
  } catch (error) {
    console.error('获取市场数据失败:', error);
    return {
      indices: [],
      adSpread: null,
      gainers: [],
      losers: [],
      actives: [],
    };
  }
}

/**
 * 格式化价格变动百分比
 */
export function formatChange(changeRatio: string): string {
  const num = parseFloat(changeRatio) * 100;
  const sign = num >= 0 ? '+' : '';
  return `${sign}${num.toFixed(2)}%`;
}

/**
 * 判断是否上涨
 */
export function isPositive(changeRatio: string): boolean {
  return parseFloat(changeRatio) >= 0;
}

