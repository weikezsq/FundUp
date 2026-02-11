/**
 * 公告详情页面 - 全屏显示
 */
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Clock, Megaphone } from 'lucide-react';
import { getAnnouncement, Announcement } from '../services/api';
import { useI18n } from '../i18n';

const AnnouncementDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [loading, setLoading] = useState(true);

  // 加载公告详情
  useEffect(() => {
    const loadAnnouncement = async () => {
      if (!id) return;
      
      try {
        setLoading(true);
        const res = await getAnnouncement(parseInt(id));
        if (res.code === 0 && res.data) {
          setAnnouncement(res.data);
        }
      } catch (error) {
        console.error('加载公告失败:', error);
      } finally {
        setLoading(false);
      }
    };

    loadAnnouncement();
  }, [id]);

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

  if (!announcement) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex flex-col items-center justify-center flex-1 text-muted-foreground">
          <div className="text-6xl mb-4">📢</div>
          <p>公告不存在</p>
          <button
            onClick={() => navigate(-1)}
            className="mt-4 px-6 py-2 bg-primary text-primary-foreground rounded-lg"
          >
            返回
          </button>
        </div>
      </div>
    );
  }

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
          <h1 className="text-base font-semibold">公告详情</h1>
          <div className="w-10" /> {/* 占位，保持标题居中 */}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
          {/* 公告标识 */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10">
              <Megaphone size={14} className="text-primary" />
              <span className="text-sm font-medium text-primary">
                系统公告
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock size={14} />
              <span>{formatTime(announcement.created_at)}</span>
            </div>
          </div>

          {/* 公告标题 */}
          <div className="space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground leading-tight">
              {announcement.title}
            </h2>
            <div className="h-px bg-gradient-to-r from-border via-border to-transparent" />
          </div>

          {/* 公告内容 */}
          <div className="prose prose-slate max-w-none">
            <div className="text-base sm:text-lg leading-relaxed text-foreground/90 whitespace-pre-wrap">
              {announcement.content}
            </div>
          </div>

          {/* 底部占位 */}
          <div className="h-20" />
        </div>
      </div>
    </div>
  );
};

export default AnnouncementDetailPage;

