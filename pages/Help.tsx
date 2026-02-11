/**
 * 帮助中心页面 - 多语言支持
 */
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useI18n } from '../i18n';

// interface FAQItem {
//   question: string;
//   answer: string;
// }

// interface FAQCategory {
//   id: string;
//   titleKey: string;
//   icon: React.ReactNode;
//   itemKeys: { q: string; a: string }[];
// }

// FAQ数据结构 - 使用翻译key
// const faqStructure: FAQCategory[] = [
//   { id: 'account', titleKey: 'help.categoryAccount', icon: <Shield className="w-5 h-5" />, itemKeys: [{ q: 'help.q1', a: 'help.a1' }, ...] },
//   { id: 'deposit', ... },
//   { id: 'trading', ... },
//   { id: 'ipo', ... },
//   { id: 'staking', ... },
// ];

const HelpPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useI18n();
  // const [searchQuery, setSearchQuery] = useState('');
  // const [expandedCategory, setExpandedCategory] = useState<string | null>('account');
  // const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);

  // 将FAQ结构转换为带翻译的数据
  // const faqData = useMemo(() => { ... }, [t]);
  // 搜索过滤
  // const filteredCategories = useMemo(() => { ... }, [searchQuery, faqData]);

  return (
    <div className="h-full flex flex-col bg-background">
      {/* Header */}
      <div className="flex-shrink-0 bg-background border-b border-border">
        <div className="flex items-center justify-between px-4 py-3">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-accent rounded-lg">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold">{t('help.title')}</h1>
          <div className="w-9" />
        </div>
      </div>

      {/* 搜索框 - 已注释
      <div className="px-4 py-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder={t('help.searchPlaceholder')} className="w-full pl-10 pr-4 py-3 bg-muted rounded-xl outline-none focus:ring-2 focus:ring-primary/20" />
        </div>
      </div>
      */}

      {/* 内容区域 */}
      <div className="flex-1 overflow-y-auto px-4 pb-8">
        {/* 添加客服二维码 */}
        <div className="mb-6">
          <div className="bg-card border border-border rounded-xl p-4">
            <h3 className="font-medium text-sm mb-4">{t('help.qrSectionTitle')}</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col items-center">
                <img
                  src="/static/kefu.png"
                  alt="WeChat"
                  className="w-full max-w-[140px] aspect-square object-contain bg-white rounded-lg border border-border"
                />
                <span className="text-sm mt-2">{t('help.wechat')}</span>
              </div>
              <div className="flex flex-col items-center">
                <img
                  src="/static/kefu.png"
                  alt="Telegram"
                  className="w-full max-w-[140px] aspect-square object-contain bg-white rounded-lg border border-border"
                />
                <span className="text-sm mt-2">{t('help.telegram')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* FAQ - 账号相关等 - 已注释
        <div className="space-y-3">
          {filteredCategories.length === 0 ? (
            <div className="text-center py-12">...</div>
          ) : (
            filteredCategories.map((category) => (
              <div key={category.id}>...</div>
            ))
          )}
        </div>

        底部提示 - 已注释
        <div className="mt-8 p-4 bg-amber-50 ...">...</div>
        */}
      </div>
    </div>
  );
};

export default HelpPage;
