/**
 * 通用弹窗组件 - 精美设计
 */
import React from 'react';
import { X, CheckCircle, AlertCircle, AlertTriangle, Info, Loader2 } from 'lucide-react';
import { cn } from '../utils/cn';

// ==================== 基础弹窗 ====================
interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  position?: 'center' | 'bottom';
  size?: 'sm' | 'md' | 'lg';
  showClose?: boolean;
  closeOnBackdrop?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  children,
  position = 'center',
  size = 'md',
  showClose = true,
  closeOnBackdrop = true,
}) => {
  if (!open) return null;

  const sizeClass = {
    sm: 'max-w-xs',
    md: 'max-w-sm',
    lg: 'max-w-md',
  }[size];

  return (
    <div className="fixed inset-0 z-[100] overflow-hidden">
      {/* 背景遮罩 - 毛玻璃效果 */}
      <div 
        className="absolute inset-0 bg-black/40 backdrop-blur-md transition-opacity"
        onClick={closeOnBackdrop ? onClose : undefined}
      />
      
      {/* 弹窗容器 */}
      <div className={cn(
        "absolute inset-0 flex p-4",
        position === 'center' ? "items-center justify-center" : "items-end justify-center"
      )}>
        <div 
          className={cn(
            "relative w-full bg-gradient-to-b from-background to-background/95",
            "shadow-2xl shadow-black/20",
            "border border-white/10",
            sizeClass,
            position === 'center' 
              ? "rounded-3xl animate-in zoom-in-95 fade-in duration-300" 
              : "rounded-t-3xl animate-in slide-in-from-bottom duration-300 pb-safe"
          )}
          onClick={(e) => e.stopPropagation()}
          style={position === 'bottom' ? { paddingBottom: 'max(env(safe-area-inset-bottom, 24px), 24px)' } : undefined}
        >
          {/* 底部弹窗的拖拽指示器 */}
          {position === 'bottom' && (
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
            </div>
          )}
          
          {/* 关闭按钮 */}
          {showClose && (
            <button 
              onClick={onClose}
              className={cn(
                "absolute z-10 p-2 rounded-xl transition-all",
                "bg-muted/50 hover:bg-muted",
                "text-muted-foreground hover:text-foreground",
                position === 'center' ? "top-4 right-4" : "top-6 right-4"
              )}
            >
              <X size={18} />
            </button>
          )}
          
          {children}
        </div>
      </div>
    </div>
  );
};

// ==================== 确认弹窗 ====================
interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  type?: 'default' | 'danger' | 'warning' | 'success';
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = '确认',
  cancelText = '取消',
  loading = false,
  type = 'default',
  icon,
  children,
}) => {
  const typeConfig = {
    default: {
      iconBg: 'bg-primary/10',
      iconColor: 'text-primary',
      buttonBg: 'bg-primary hover:bg-primary/90',
      DefaultIcon: Info,
    },
    danger: {
      iconBg: 'bg-rose-500/10',
      iconColor: 'text-rose-500',
      buttonBg: 'bg-rose-500 hover:bg-rose-600',
      DefaultIcon: AlertTriangle,
    },
    warning: {
      iconBg: 'bg-amber-500/10',
      iconColor: 'text-amber-500',
      buttonBg: 'bg-amber-500 hover:bg-amber-600',
      DefaultIcon: AlertCircle,
    },
    success: {
      iconBg: 'bg-emerald-500/10',
      iconColor: 'text-emerald-500',
      buttonBg: 'bg-emerald-500 hover:bg-emerald-600',
      DefaultIcon: CheckCircle,
    },
  }[type];

  return (
    <Modal open={open} onClose={onClose} showClose={false}>
      <div className="p-6">
        {/* 图标 */}
        <div className="flex justify-center mb-5">
          <div className={cn(
            "w-16 h-16 rounded-2xl flex items-center justify-center",
            "shadow-lg",
            typeConfig.iconBg
          )}>
            {icon || <typeConfig.DefaultIcon size={32} className={typeConfig.iconColor} />}
          </div>
        </div>
        
        {/* 标题和描述 */}
        <div className="text-center mb-6">
          <h3 className="text-xl font-bold mb-2">{title}</h3>
          {description && (
            <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
          )}
        </div>
        
        {/* 自定义内容 */}
        {children && <div className="mb-6">{children}</div>}
        
        {/* 按钮 */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className={cn(
              "flex-1 py-3.5 rounded-2xl font-semibold transition-all",
              "bg-muted/80 hover:bg-muted text-foreground",
              "active:scale-[0.98]"
            )}
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={cn(
              "flex-1 py-3.5 rounded-2xl font-semibold text-white transition-all",
              "flex items-center justify-center gap-2",
              "active:scale-[0.98]",
              typeConfig.buttonBg,
              loading && "opacity-70"
            )}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                处理中...
              </>
            ) : confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ==================== 结果提示弹窗 ====================
interface ResultModalProps {
  open: boolean;
  onClose: () => void;
  success: boolean;
  title?: string;
  message: string;
  buttonText?: string;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  open,
  onClose,
  success,
  title,
  message,
  buttonText = '确定',
}) => {
  return (
    <Modal open={open} onClose={onClose} showClose={false} size="sm">
      <div className="p-6 text-center">
        {/* 图标 - 带动画 */}
        <div className="flex justify-center mb-5">
          <div className={cn(
            "w-20 h-20 rounded-full flex items-center justify-center",
            "shadow-lg animate-in zoom-in-50 duration-500",
            success 
              ? "bg-gradient-to-br from-emerald-400 to-emerald-600" 
              : "bg-gradient-to-br from-rose-400 to-rose-600"
          )}>
            {success ? (
              <CheckCircle size={40} className="text-white" strokeWidth={2.5} />
            ) : (
              <X size={40} className="text-white" strokeWidth={2.5} />
            )}
          </div>
        </div>
        
        {/* 文字 */}
        <h3 className="text-xl font-bold mb-2">
          {title || (success ? '操作成功' : '操作失败')}
        </h3>
        <p className="text-sm text-muted-foreground mb-6 leading-relaxed">
          {message}
        </p>
        
        {/* 按钮 */}
        <button
          onClick={onClose}
          className={cn(
            "w-full py-3.5 rounded-2xl font-semibold text-white transition-all",
            "active:scale-[0.98]",
            success 
              ? "bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700" 
              : "bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700"
          )}
        >
          {buttonText}
        </button>
      </div>
    </Modal>
  );
};

// ==================== 输入弹窗 ====================
interface InputModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (value: string) => void;
  title: string;
  description?: string;
  placeholder?: string;
  type?: 'text' | 'password' | 'number';
  confirmText?: string;
  loading?: boolean;
  children?: React.ReactNode;
}

export const InputModal: React.FC<InputModalProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  placeholder = '请输入...',
  type = 'text',
  confirmText = '确认',
  loading = false,
  children,
}) => {
  const [value, setValue] = React.useState('');
  
  React.useEffect(() => {
    if (!open) setValue('');
  }, [open]);

  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-6">
        <h3 className="text-xl font-bold mb-2">{title}</h3>
        {description && (
          <p className="text-sm text-muted-foreground mb-4">{description}</p>
        )}
        
        {/* 自定义内容 */}
        {children && <div className="mb-4">{children}</div>}
        
        {/* 输入框 */}
        <div className="mb-6">
          <input
            type={type}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={placeholder}
            className={cn(
              "w-full px-4 py-3.5 rounded-2xl transition-all",
              "bg-muted/50 border-2 border-transparent",
              "focus:border-primary focus:bg-background",
              "outline-none text-center text-lg font-medium tracking-widest",
              "placeholder:text-muted-foreground/50"
            )}
            autoFocus
          />
        </div>
        
        {/* 按钮 */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className={cn(
              "flex-1 py-3.5 rounded-2xl font-semibold transition-all",
              "bg-muted/80 hover:bg-muted text-foreground",
              "active:scale-[0.98]"
            )}
          >
            取消
          </button>
          <button
            onClick={() => onConfirm(value)}
            disabled={loading || !value}
            className={cn(
              "flex-1 py-3.5 rounded-2xl font-semibold text-white transition-all",
              "bg-primary hover:bg-primary/90",
              "flex items-center justify-center gap-2",
              "active:scale-[0.98]",
              (loading || !value) && "opacity-50"
            )}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                处理中...
              </>
            ) : confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
};

// ==================== 底部操作弹窗 ====================
interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  children,
}) => {
  return (
    <Modal open={open} onClose={onClose} position="bottom" size="lg" showClose={!!title}>
      <div className="px-6 pb-6">
        {title && (
          <h3 className="text-lg font-bold mb-4 pr-8">{title}</h3>
        )}
        {children}
      </div>
    </Modal>
  );
};

// ==================== Toast 提示 ====================
interface ToastProps {
  open: boolean;
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info';
  duration?: number;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({
  open,
  message,
  type = 'info',
  duration = 2000,
  onClose,
}) => {
  React.useEffect(() => {
    if (open && duration > 0) {
      const timer = setTimeout(onClose, duration);
      return () => clearTimeout(timer);
    }
  }, [open, duration, onClose]);

  if (!open) return null;

  const config = {
    success: { bg: 'bg-emerald-500', icon: CheckCircle },
    error: { bg: 'bg-rose-500', icon: AlertCircle },
    warning: { bg: 'bg-amber-500', icon: AlertTriangle },
    info: { bg: 'bg-primary', icon: Info },
  }[type];

  return (
    <div className="fixed top-safe left-0 right-0 z-[200] flex justify-center p-4 pointer-events-none">
      <div className={cn(
        "flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl",
        "animate-in slide-in-from-top-2 fade-in duration-300",
        "text-white font-medium",
        config.bg
      )}>
        <config.icon size={20} />
        <span>{message}</span>
      </div>
    </div>
  );
};

