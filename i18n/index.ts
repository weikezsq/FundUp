/**
 * 国际化配置
 */
import { create } from 'zustand';
import en from './locales/en';
import zh from './locales/zh';
import ar from './locales/ar';

// 支持的语言类型
export type Locale = 'en' | 'zh' | 'ar';

// 语言包类型
export type Messages = typeof en;

// 语言包映射
const messages: Record<Locale, Messages> = {
  en,
  zh,
  ar,
};

// 语言显示名称
export const localeNames: Record<Locale, string> = {
  en: 'English',
  zh: '中文',
  ar: 'العربية',
};

// 本地存储 key
const LOCALE_STORAGE_KEY = 'nova_locale';

// 支持的语言列表（用于校验存储值）
const SUPPORTED_LOCALES: Locale[] = ['en', 'zh', 'ar'];

// 获取默认语言（系统默认英文，仅在有存储时沿用用户选择）
const getDefaultLocale = (): Locale => {
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  if (stored && SUPPORTED_LOCALES.includes(stored as Locale)) {
    return stored as Locale;
  }
  return 'en';
};

// i18n Store 状态
interface I18nState {
  locale: Locale;
  messages: Messages;
  setLocale: (locale: Locale) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

// 创建 i18n Store
export const useI18n = create<I18nState>((set, get) => ({
  locale: getDefaultLocale(),
  messages: messages[getDefaultLocale()],
  
  setLocale: (locale: Locale) => {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    set({
      locale,
      messages: messages[locale],
    });
  },
  
  // 翻译函数
  t: (key: string, params?: Record<string, string | number>): string => {
    const { messages } = get();
    
    // 支持嵌套 key，如 'auth.login'
    const keys = key.split('.');
    let value: any = messages;
    
    for (const k of keys) {
      if (value && typeof value === 'object' && k in value) {
        value = value[k];
      } else {
        // 找不到翻译，返回 key
        return key;
      }
    }
    
    if (typeof value !== 'string') {
      return key;
    }
    
    // 替换参数 {name} -> value
    if (params) {
      return value.replace(/\{(\w+)\}/g, (_, paramKey) => {
        return params[paramKey]?.toString() ?? `{${paramKey}}`;
      });
    }
    
    return value;
  },
}));

// 导出便捷函数
export const t = (key: string, params?: Record<string, string | number>): string => {
  return useI18n.getState().t(key, params);
};

export const setLocale = (locale: Locale): void => {
  useI18n.getState().setLocale(locale);
};

export const getLocale = (): Locale => {
  return useI18n.getState().locale;
};

export default useI18n;

