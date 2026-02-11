/**
 * 协议文章查看页面
 */
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Loader2, AlertCircle } from 'lucide-react';
import './AgreementPage.css';

interface AgreementPageProps {
  onBack: () => void;
  type: 'privacy' | 'terms' | 'about';
}

interface Article {
  id: number;
  type: string;
  title: string;
  content: string;
  language: string;
  version: string;
  updated_at: string;
}

export const AgreementPage: React.FC<AgreementPageProps> = ({ onBack, type }) => {
  const [article, setArticle] = useState<Article | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadArticle();
  }, [type]);

  const loadArticle = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';
      const response = await fetch(
        `${API_BASE_URL}/api/v1/client/agreement?type=${type}&language=zh-CN`
      );
      
      const res = await response.json();
      
      if (res.code === 0 && res.data) {
        setArticle(res.data);
      } else {
        setError(res.message || '加载失败');
      }
    } catch (e) {
      console.error('加载文章失败', e);
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const getTitle = () => {
    const titles = {
      privacy: '隐私政策',
      terms: '用户服务协议',
      about: '关于我们'
    };
    return titles[type] || '文章';
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex items-center p-4 border-b border-border/50">
          <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-base ml-2">{getTitle()}</h1>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 size={32} className="animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex items-center p-4 border-b border-border/50">
          <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-base ml-2">{getTitle()}</h1>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <AlertCircle size={48} className="text-red-500 mb-4" />
          <p className="text-muted-foreground">{error}</p>
          <button
            onClick={loadArticle}
            className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-xl text-sm"
          >
            重试
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border/50">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base">{article?.title || getTitle()}</h1>
        <div className="w-8" />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 pb-32">
        {article && (
          <>
            {/* 版本信息 */}
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-border/30">
              <span className="text-xs text-muted-foreground">
                版本 {article.version}
              </span>
              <span className="text-xs text-muted-foreground">
                更新于 {new Date(article.updated_at).toLocaleDateString('zh-CN')}
              </span>
            </div>

            {/* 文章内容 */}
            <div 
              className="article-content prose prose-sm max-w-none"
              dangerouslySetInnerHTML={{ __html: article.content }}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default AgreementPage;

