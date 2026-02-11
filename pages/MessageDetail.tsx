/**
 * 消息详情页面 - 全屏显示
 */
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2, Loader2, Clock, Tag } from 'lucide-react';
import { getMessageDetail, markMessageAsRead, deleteMessage, Message } from '../services/api';
import { useI18n } from '../i18n';
import { cn } from '../utils/cn';

const MessageDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const [message, setMessage] = useState<Message | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  // 加载消息详情
  useEffect(() => {
    const loadMessage = async () => {
      if (!id) return;
      
      try {
        setLoading(true);
        const res = await getMessageDetail(parseInt(id));
        if (res.code === 0 && res.data) {
          setMessage(res.data);
          // 标记为已读
          if (res.data.is_read === 0) {
            await markMessageAsRead(parseInt(id));
          }
        }
      } catch (error) {
        console.error('加载消息失败:', error);
      } finally {
        setLoading(false);
      }
    };

    loadMessage();
  }, [id]);

  // 删除消息
  const handleDelete = async () => {
    if (!message) return;
    
    try {
      await deleteMessage(message.id);
      navigate('/messages', { replace: true });
    } catch (error) {
      console.error('删除失败:', error);
    }
  };

  // 获取消息类型标签
  const getTypeInfo = (type: string) => {
    const types: Record<string, { label: string; color: string; bgColor: string }> = {
      system: { label: t('messages.systemMessage'), color: 'text-blue-600', bgColor: 'bg-blue-50' },
      trade: { label: t('messages.tradeMessage'), color: 'text-green-600', bgColor: 'bg-green-50' },
      notice: { label: t('messages.noticeMessage'), color: 'text-orange-600', bgColor: 'bg-orange-50' },
    };
    return types[type] || types.system;
  };

  // 格式化时间
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex items-center justify-center flex-1">
          <Loader2 size={32} className="animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!message) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex flex-col items-center justify-center flex-1 text-muted-foreground">
          <div className="text-6xl mb-4">📭</div>
          <p>{t('messages.notFound')}</p>
          <button
            onClick={() => navigate('/messages')}
            className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-lg"
          >
            {t('common.back')}
          </button>
        </div>
      </div>
    );
  }

  const typeInfo = getTypeInfo(message.type);

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-md border-b border-border">
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 hover:bg-muted rounded-full transition-colors -ml-2"
          >
            <ArrowLeft size={24} />
          </button>
          <h1 className="text-base font-semibold">{t('messages.messageDetail')}</h1>
          <button
            onClick={() => setDeleteConfirm(true)}
            className="p-2 hover:bg-destructive/10 text-muted-foreground hover:text-destructive rounded-full transition-colors -mr-2"
          >
            <Trash2 size={20} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
          {/* 消息类型标签 */}
          <div className="flex items-center gap-3">
            <div className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-full",
              typeInfo.bgColor
            )}>
              <Tag size={14} className={typeInfo.color} />
              <span className={cn("text-sm font-medium", typeInfo.color)}>
                {typeInfo.label}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock size={14} />
              <span>{formatTime(message.created_at)}</span>
            </div>
          </div>

          {/* 消息标题 */}
          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground leading-tight">
              {message.title}
            </h2>
            <div className="h-px bg-gradient-to-r from-border via-border to-transparent" />
          </div>

          {/* 消息内容 */}
          <div className="prose prose-slate max-w-none">
            <div className="text-base sm:text-lg leading-relaxed text-foreground/90 whitespace-pre-wrap">
              {message.content}
            </div>
          </div>

          {/* 底部占位 */}
          <div className="h-20" />
        </div>
      </div>

      {/* 删除确认弹窗 */}
      {deleteConfirm && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in px-4"
          onClick={() => setDeleteConfirm(false)}
        >
          <div 
            className="bg-card border border-border rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-4 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
                <Trash2 size={24} className="text-destructive" />
              </div>
              <h3 className="text-lg font-bold text-foreground">{t('messages.confirmDelete')}</h3>
              <p className="text-sm text-muted-foreground">
                删除后将无法恢复，确定要删除这条消息吗？
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(false)}
                className="flex-1 px-4 py-2.5 bg-white dark:bg-gray-800 text-foreground rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-all active:scale-95 font-medium border-2 border-border"
              >
                取消
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl hover:bg-primary/90 transition-all active:scale-95 font-medium shadow-lg"
              >
                删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MessageDetailPage;

