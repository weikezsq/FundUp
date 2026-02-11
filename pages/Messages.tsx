/**
 * 站内消息页面
 */
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Trash2, CheckCheck, Loader2 } from 'lucide-react';
import { getMessages, markMessageAsRead, markAllMessagesAsRead, deleteMessage, Message } from '../services/api';
import { useI18n } from '../i18n';
import { cn } from '../utils/cn';

const MessagesPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  // 加载消息列表
  const loadMessages = async (pageNum: number = 1) => {
    try {
      setLoading(true);
      const res = await getMessages(pageNum, 20);
      if (res.code === 0 && res.data) {
        const newMessages = res.data.list || [];
        if (pageNum === 1) {
          setMessages(newMessages);
        } else {
          setMessages(prev => [...prev, ...newMessages]);
        }
        setHasMore(newMessages.length === 20);
        setPage(pageNum);
      }
    } catch (error) {
      console.error('加载消息失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages(1);
  }, []);

  // 标记为已读
  const handleMarkAsRead = async (id: number) => {
    try {
      await markMessageAsRead(id);
      setMessages(prev => prev.map(msg => 
        msg.id === id ? { ...msg, is_read: 1 } : msg
      ));
    } catch (error) {
      console.error('标记失败:', error);
    }
  };

  // 标记全部已读
  const handleMarkAllAsRead = async () => {
    try {
      await markAllMessagesAsRead();
      setMessages(prev => prev.map(msg => ({ ...msg, is_read: 1 })));
    } catch (error) {
      console.error('标记失败:', error);
    }
  };

  // 删除消息
  const handleDelete = async (id: number) => {
    try {
      await deleteMessage(id);
      setMessages(prev => prev.filter(msg => msg.id !== id));
      setDeleteConfirm(null);
    } catch (error) {
      console.error('删除失败:', error);
    }
  };

  // 查看消息详情
  const handleViewMessage = (msg: Message) => {
    navigate(`/messages/${msg.id}`);
  };

  // 获取消息类型标签
  const getTypeLabel = (type: string) => {
    const types: Record<string, { label: string; color: string }> = {
      system: { label: t('messages.system'), color: 'bg-blue-500' },
      trade: { label: t('messages.trade'), color: 'bg-green-500' },
      notice: { label: t('messages.notice'), color: 'bg-orange-500' },
    };
    return types[type] || types.system;
  };

  // 格式化时间
  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) {
      const hours = Math.floor(diff / (1000 * 60 * 60));
      if (hours === 0) {
        const minutes = Math.floor(diff / (1000 * 60));
        return minutes === 0 ? t('messages.justNow') : t('messages.minutesAgo', { n: minutes });
      }
      return `${hours}小时前`;
    }
    if (days === 1) return t('messages.yesterday');
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
  };

  const unreadCount = messages.filter(msg => msg.is_read === 0).length;

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background border-b border-border">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(-1)}
              className="p-1 hover:bg-muted rounded-full transition-colors"
            >
              <ArrowLeft size={24} />
            </button>
            <div>
              <h1 className="text-lg font-bold">{t('messages.title')}</h1>
              {unreadCount > 0 && (
                <p className="text-xs text-muted-foreground">{t('messages.unreadCount', { count: unreadCount })}</p>
              )}
            </div>
          </div>
          
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllAsRead}
              className="flex items-center gap-1 text-sm text-primary hover:text-primary/80 transition-colors"
            >
              <CheckCheck size={18} />
              <span>{t('messages.markAllRead')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto">
        {loading && page === 1 ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={32} className="animate-spin text-primary" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <div className="text-6xl mb-4">📭</div>
            <p>{t('messages.noMessages')}</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {messages.map((msg) => {
              const typeInfo = getTypeLabel(msg.type);
              return (
                <div
                  key={msg.id}
                  className={cn(
                    "px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors",
                    msg.is_read === 0 && "bg-primary/5"
                  )}
                  onClick={() => handleViewMessage(msg)}
                >
                  <div className="flex items-start gap-3">
                    {/* 未读标记 */}
                    <div className="pt-1.5">
                      {msg.is_read === 0 ? (
                        <div className="w-2 h-2 rounded-full bg-primary" />
                      ) : (
                        <div className="w-2 h-2" />
                      )}
                    </div>

                    {/* 消息内容 */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={cn(
                          "text-xs px-2 py-0.5 rounded text-white",
                          typeInfo.color
                        )}>
                          {typeInfo.label}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatTime(msg.created_at)}
                        </span>
                      </div>
                      <h3 className={cn(
                        "text-sm mb-1",
                        msg.is_read === 0 ? "font-bold" : "font-medium"
                      )}>
                        {msg.title}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {msg.content}
                      </p>
                    </div>

                    {/* 删除按钮 */}
                    <div className="relative flex-shrink-0">
                      {deleteConfirm === msg.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(msg.id);
                            }}
                            className="px-3 py-1.5 text-xs bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors font-medium shadow-sm"
                          >
                            确认
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirm(null);
                            }}
                            className="px-3 py-1.5 text-xs bg-white dark:bg-gray-800 text-foreground rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors font-medium border-2 border-border"
                          >
                            取消
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteConfirm(msg.id);
                          }}
                          className="p-2 hover:bg-muted rounded-full transition-colors text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 加载更多 */}
        {hasMore && messages.length > 0 && (
          <div className="py-4 text-center">
            <button
              onClick={() => loadMessages(page + 1)}
              disabled={loading}
              className="text-sm text-primary hover:text-primary/80 transition-colors disabled:opacity-50"
            >
              {loading ? t('common.loading') : t('messages.loadMore')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MessagesPage;

