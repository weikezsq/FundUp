/**
 * 市场相关辅助函数
 */

// 市场配置
export const MARKET_CONFIG: Record<string, {
  name: string;
  nameCN: string;
  flag: string;
  color: string;
  bgColor: string;
  currency: string;
  symbol: string;
}> = {
  US: {
    name: 'US Stock',
    nameCN: '美股',
    flag: '🇺🇸',
    color: 'text-blue-600 dark:text-blue-400',
    bgColor: 'bg-blue-500/10',
    currency: 'USD',
    symbol: '$',
  },
  HK: {
    name: 'HK Stock',
    nameCN: '港股',
    flag: '🇭🇰',
    color: 'text-orange-600 dark:text-orange-400',
    bgColor: 'bg-orange-500/10',
    currency: 'HKD',
    symbol: 'HK$',
  },
  CN: {
    name: 'CN Stock',
    nameCN: 'A股',
    flag: '🇨🇳',
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-500/10',
    currency: 'CNY',
    symbol: '¥',
  },
  SH: {
    name: 'Shanghai',
    nameCN: '沪市',
    flag: '🇨🇳',
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-500/10',
    currency: 'CNY',
    symbol: '¥',
  },
  SZ: {
    name: 'Shenzhen',
    nameCN: '深市',
    flag: '🇨🇳',
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-500/10',
    currency: 'CNY',
    symbol: '¥',
  },
};

/**
 * 获取市场配置
 */
export function getMarketConfig(market: string) {
  return MARKET_CONFIG[market] || MARKET_CONFIG['US'];
}

/**
 * 获取市场标签组件属性
 */
export function getMarketBadge(market: string) {
  const config = getMarketConfig(market);
  return {
    label: config.nameCN,
    flag: config.flag,
    color: config.color,
    bgColor: config.bgColor,
  };
}

/**
 * 获取货币符号
 */
export function getCurrencySymbol(currency: string): string {
  const symbols: Record<string, string> = {
    'USD': '$',
    'HKD': 'HK$',
    'CNY': '¥',
    'EUR': '€',
    'JPY': '¥',
    'KRW': '₩',
    'INR': '₹',
  };
  return symbols[currency] || currency;
}

/**
 * 格式化货币金额（带符号）
 */
export function formatCurrencyWithSymbol(amount: number, currency: string = 'USD'): string {
  const symbol = getCurrencySymbol(currency);
  return `${symbol}${amount.toFixed(2)}`;
}

/**
 * 格式化双货币显示
 * @param amount 原始货币金额
 * @param currency 原始货币
 * @param amountUSD 美元等值（可选）
 * @param exchangeRate 汇率（可选）
 */
export function formatDualCurrency(
  amount: number,
  currency: string = 'USD',
  amountUSD?: number,
  exchangeRate?: number
): { primary: string; secondary?: string } {
  const symbol = getCurrencySymbol(currency);
  const primary = `${symbol}${amount.toFixed(2)}`;
  
  if (currency === 'USD' || !amountUSD) {
    return { primary };
  }
  
  const secondary = `≈ $${amountUSD.toFixed(2)} USD`;
  return { primary, secondary };
}

/**
 * 市场Badge React组件
 */
export function MarketBadge({ market, className }: { market: string; className?: string }) {
  const badge = getMarketBadge(market);
  return (
    `<span class="${cn(
      'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold',
      badge.bgColor,
      badge.color,
      className
    )}">
      <span>${badge.flag}</span>
      <span>${badge.label}</span>
    </span>`
  );
}

