/**
 * 货币工具函数
 */

// 货币符号映射
export const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  HKD: 'HK$',
  CNY: '¥',
  KRW: '₩',
  INR: '₹',
};

// 货币名称映射
export const CURRENCY_NAMES: Record<string, string> = {
  USD: 'US Dollar',
  HKD: 'Hong Kong Dollar',
  CNY: 'Chinese Yuan',
  KRW: 'Korean Won',
  INR: 'Indian Rupee',
};

// 货币中文名称
export const CURRENCY_NAMES_ZH: Record<string, string> = {
  USD: '美元',
  HKD: '港币',
  CNY: '人民币',
  KRW: '韩元',
  INR: '印度卢比',
};

// 货币阿拉伯语名称
export const CURRENCY_NAMES_AR: Record<string, string> = {
  USD: 'دولار أمريكي',
  HKD: 'دولار هونغ كونغ',
  CNY: 'يوان صيني',
  KRW: 'وون كوري',
  INR: 'روبية هندية',
};

/**
 * 格式化货币金额
 * @param amount 金额
 * @param currency 货币代码
 * @param locale 语言环境
 */
export function formatCurrency(
  amount: number,
  currency: string = 'USD',
  locale: string = 'en-US'
): string {
  const symbol = CURRENCY_SYMBOLS[currency] || currency;
  
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

  return `${symbol}${formatted}`;
}

/**
 * 格式化货币（简短版，用于列表）
 * @param amount 金额
 * @param currency 货币代码
 */
export function formatCurrencyShort(amount: number, currency: string = 'USD'): string {
  const symbol = CURRENCY_SYMBOLS[currency] || currency;
  
  if (amount >= 1000000) {
    return `${symbol}${(amount / 1000000).toFixed(2)}M`;
  }
  if (amount >= 1000) {
    return `${symbol}${(amount / 1000).toFixed(2)}K`;
  }
  
  return `${symbol}${amount.toFixed(2)}`;
}

/**
 * 格式化双货币显示
 * @param amount 原始金额
 * @param currency 原始货币
 * @param amountUSD 美元等值
 * @param showUSD 是否显示美元等值
 */
export function formatDualCurrency(
  amount: number,
  currency: string,
  amountUSD?: number,
  showUSD: boolean = true
): string {
  const main = formatCurrency(amount, currency);
  
  if (!showUSD || !amountUSD || currency === 'USD') {
    return main;
  }
  
  return `${main} (≈ $${amountUSD.toFixed(2)})`;
}

/**
 * 获取货币符号
 */
export function getCurrencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency] || currency;
}

/**
 * 获取货币名称
 */
export function getCurrencyName(currency: string, lang: string = 'en'): string {
  if (lang === 'zh' || lang === 'zh-CN' || lang === 'zh-TW') {
    return CURRENCY_NAMES_ZH[currency] || currency;
  }
  if (lang === 'ar' || lang.startsWith('ar-')) {
    return CURRENCY_NAMES_AR[currency] || currency;
  }
  return CURRENCY_NAMES[currency] || currency;
}

/**
 * 格式化汇率
 */
export function formatExchangeRate(rate: number, from: string, to: string = 'USD'): string {
  return `1 ${from} = ${rate.toFixed(6)} ${to}`;
}

/**
 * 计算美元等值 (如果未提供)
 */
export function calculateUSD(amount: number, currency: string, exchangeRate: number): number {
  if (currency === 'USD') {
    return amount;
  }
  return amount * exchangeRate;
}

