import React, { useState, useEffect } from 'react';
import { ArrowLeft, ShieldCheck, CheckCircle2, XCircle, Clock, Camera, Upload, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '../utils/cn';
import { submitKYC, getKYCInfo, KYCRecord, tokenManager, uploadImage, getFullImageUrl } from '../services/api';

type KYCStatus = 'unsubmitted' | 'pending' | 'approved' | 'rejected';

interface FormData {
  real_name: string;
  id_type: 'idcard' | 'passport';
  id_number: string;
  front_image: string;
  back_image: string;
}

export const KYCPage: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [view, setView] = useState<'intro' | 'form' | 'status'>('intro');
  const [kycStatus, setKycStatus] = useState<KYCStatus>('unsubmitted');
  const [kycRecord, setKycRecord] = useState<KYCRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<FormData>({
    real_name: '',
    id_type: 'idcard',
    id_number: '',
    front_image: '',
    back_image: ''
  });

  // 加载KYC状态
  useEffect(() => {
    const loadKYCStatus = async () => {
      try {
        const user = tokenManager.getUser();
        if (user) {
          // 根据用户kyc_status判断状态
          if (user.kyc_status === 0) {
            setKycStatus('unsubmitted');
            setView('intro');
          } else {
            // 获取详细KYC信息
            const res = await getKYCInfo();
            if (res.code === 0 && res.data) {
              setKycRecord(res.data);
              switch (res.data.status) {
                case 0:
                  setKycStatus('pending');
                  setView('status');
                  break;
                case 1:
                  setKycStatus('approved');
                  setView('status');
                  break;
                case 2:
                  setKycStatus('rejected');
                  setView('status');
                  break;
                default:
                  setKycStatus('unsubmitted');
                  setView('intro');
              }
            } else {
              setKycStatus('unsubmitted');
              setView('intro');
            }
          }
        }
      } catch (err) {
        console.error('Failed to load KYC status:', err);
      } finally {
        setLoading(false);
      }
    };

    loadKYCStatus();
  }, []);

  // 处理提交KYC
  const handleSubmit = async () => {
    setError(null);
    
    // 验证表单
    if (!formData.real_name.trim()) {
      setError('请输入真实姓名');
      return;
    }
    if (!formData.id_number.trim()) {
      setError('请输入证件号码');
      return;
    }
    if (!formData.front_image) {
      setError('请上传证件正面照片');
      return;
    }
    if (formData.id_type === 'idcard' && !formData.back_image) {
      setError('请上传证件背面照片');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitKYC({
        real_name: formData.real_name,
        id_type: formData.id_type,
        id_number: formData.id_number,
        front_image: formData.front_image,
        back_image: formData.back_image
      });

      if (res.code === 0) {
        setKycStatus('pending');
        setView('status');
      } else {
        setError(res.message || '提交失败，请重试');
      }
    } catch (err) {
      setError('网络错误，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const [uploading, setUploading] = useState<'front' | 'back' | null>(null);
  
  // 图片上传
  const handleImageUpload = async (field: 'front_image' | 'back_image') => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/jpg,image/webp';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        // 检查文件大小（最大5MB）
        if (file.size > 5 * 1024 * 1024) {
          setError('图片大小不能超过 5MB');
          return;
        }
        
        setUploading(field === 'front_image' ? 'front' : 'back');
        setError(null);
        
        try {
          const res = await uploadImage(file);
          if (res.code === 0 && res.data) {
            setFormData(prev => ({
              ...prev,
              [field]: res.data.url
            }));
          } else {
            setError(res.message || '图片上传失败');
          }
        } catch (err) {
          setError('图片上传失败，请重试');
        } finally {
          setUploading(null);
        }
      }
    };
    input.click();
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // 状态页面
  if (view === 'status') {
    return (
      <div className="flex flex-col h-full bg-background animate-in slide-in-from-right duration-300">
        <div className="flex items-center p-4">
          <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-base ml-2">身份认证</h1>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-6">
          {kycStatus === 'pending' && (
            <>
              <div className="w-20 h-20 rounded-full bg-yellow-500/10 flex items-center justify-center mb-4">
                <Clock size={40} className="text-yellow-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">审核中</h2>
              <p className="text-sm text-muted-foreground text-center">
                您的认证申请正在审核中，请耐心等待
              </p>
              <p className="text-xs text-muted-foreground mt-2">
                通常1-3个工作日内完成审核
              </p>
            </>
          )}

          {kycStatus === 'approved' && (
            <>
              <div className="w-20 h-20 rounded-full bg-green-500/10 flex items-center justify-center mb-4">
                <CheckCircle2 size={40} className="text-green-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">认证通过</h2>
              <p className="text-sm text-muted-foreground text-center">
                您已完成身份认证，可以使用全部功能
              </p>
              {kycRecord && (
                <div className="mt-6 w-full max-w-xs bg-muted/20 p-4 rounded-xl">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-muted-foreground">姓名</span>
                    <span className="font-medium">{kycRecord.real_name}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">证件类型</span>
                    <span className="font-medium">
                      {kycRecord.id_type === 'idcard' ? '身份证' : '护照'}
                    </span>
                  </div>
                </div>
              )}
            </>
          )}

          {kycStatus === 'rejected' && (
            <>
              <div className="w-20 h-20 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
                <XCircle size={40} className="text-red-500" />
              </div>
              <h2 className="text-xl font-bold mb-2">认证失败</h2>
              <p className="text-sm text-muted-foreground text-center mb-2">
                很抱歉，您的认证未通过审核
              </p>
              {kycRecord?.reason && (
                <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 w-full max-w-xs">
                  <p className="text-sm text-red-500">原因：{kycRecord.reason}</p>
                </div>
              )}
              <button 
                onClick={() => {
                  setFormData({
                    real_name: '',
                    id_type: 'idcard',
                    id_number: '',
                    front_image: '',
                    back_image: ''
                  });
                  setView('form');
                }}
                className="mt-6 bg-primary text-primary-foreground px-8 py-3 rounded-xl font-bold"
              >
                重新提交
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // 表单页面
  if (view === 'form') {
    return (
      <div className="flex flex-col h-full bg-background animate-in slide-in-from-right duration-300">
        <div className="flex items-center p-4">
          <button onClick={() => setView('intro')} className="p-2 -ml-2 hover:bg-muted rounded-full">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-base ml-2">填写认证信息</h1>
        </div>

        <div className="flex-1 overflow-y-auto p-6 pb-32">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-6 flex items-center gap-3">
              <AlertCircle size={18} className="text-red-500 shrink-0" />
              <p className="text-sm text-red-500">{error}</p>
            </div>
          )}

          <div className="space-y-6">
            {/* 证件类型 */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground">证件类型</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setFormData(prev => ({ ...prev, id_type: 'idcard' }))}
                  className={cn(
                    "p-4 rounded-xl border-2 transition-all",
                    formData.id_type === 'idcard' 
                      ? "border-primary bg-primary/5" 
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <span className="font-medium text-sm">身份证</span>
                </button>
                <button
                  onClick={() => setFormData(prev => ({ ...prev, id_type: 'passport' }))}
                  className={cn(
                    "p-4 rounded-xl border-2 transition-all",
                    formData.id_type === 'passport' 
                      ? "border-primary bg-primary/5" 
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <span className="font-medium text-sm">护照</span>
                </button>
              </div>
            </div>

            {/* 真实姓名 */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground">真实姓名</label>
              <input
                type="text"
                placeholder="请输入证件上的姓名"
                value={formData.real_name}
                onChange={(e) => setFormData(prev => ({ ...prev, real_name: e.target.value }))}
                className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>

            {/* 证件号码 */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-muted-foreground">证件号码</label>
              <input
                type="text"
                placeholder={formData.id_type === 'idcard' ? '请输入18位身份证号' : '请输入护照号码'}
                value={formData.id_number}
                onChange={(e) => setFormData(prev => ({ ...prev, id_number: e.target.value }))}
                className="w-full bg-muted/40 border border-border rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>

            {/* 证件照片 */}
            <div className="space-y-4">
              <label className="text-xs font-semibold text-muted-foreground">
                {formData.id_type === 'idcard' ? '身份证照片' : '护照照片'}
              </label>
              
              {/* 正面 */}
              <div 
                onClick={() => !uploading && handleImageUpload('front_image')}
                className={cn(
                  "relative aspect-[3/2] rounded-xl border-2 border-dashed transition-all overflow-hidden",
                  uploading ? "cursor-wait" : "cursor-pointer",
                  formData.front_image 
                    ? "border-primary bg-primary/5" 
                    : "border-border hover:border-primary/50 bg-muted/20"
                )}
              >
                {uploading === 'front' ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-muted/50">
                    <Loader2 size={32} className="text-primary animate-spin mb-2" />
                    <span className="text-sm text-muted-foreground">上传中...</span>
                  </div>
                ) : formData.front_image ? (
                  <img 
                    src={getFullImageUrl(formData.front_image)} 
                    alt="证件正面" 
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <Upload size={32} className="text-muted-foreground mb-2" />
                    <span className="text-sm text-muted-foreground">
                      {formData.id_type === 'idcard' ? '上传身份证正面' : '上传护照信息页'}
                    </span>
                  </div>
                )}
              </div>

              {/* 背面（仅身份证需要） */}
              {formData.id_type === 'idcard' && (
                <div 
                  onClick={() => !uploading && handleImageUpload('back_image')}
                  className={cn(
                    "relative aspect-[3/2] rounded-xl border-2 border-dashed transition-all overflow-hidden",
                    uploading ? "cursor-wait" : "cursor-pointer",
                    formData.back_image 
                      ? "border-primary bg-primary/5" 
                      : "border-border hover:border-primary/50 bg-muted/20"
                  )}
                >
                  {uploading === 'back' ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-muted/50">
                      <Loader2 size={32} className="text-primary animate-spin mb-2" />
                      <span className="text-sm text-muted-foreground">上传中...</span>
                    </div>
                  ) : formData.back_image ? (
                    <img 
                      src={getFullImageUrl(formData.back_image)} 
                      alt="证件背面" 
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <Upload size={32} className="text-muted-foreground mb-2" />
                      <span className="text-sm text-muted-foreground">上传身份证背面</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 提示信息 */}
            <div className="bg-muted/20 p-4 rounded-xl">
              <h4 className="text-xs font-bold mb-2 text-muted-foreground">拍照要求</h4>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• 证件边框完整，字迹清晰可辨</li>
                <li>• 避免强光或阴影遮挡</li>
                <li>• 不得进行任何修改</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="fixed bottom-0 left-0 right-0 p-6 bg-background border-t border-border/50 max-w-md mx-auto">
          <button 
            onClick={handleSubmit}
            disabled={submitting}
            className={cn(
              "w-full py-3.5 rounded-xl font-bold transition-all",
              submitting 
                ? "bg-muted text-muted-foreground" 
                : "bg-primary text-primary-foreground active:scale-[0.98]"
            )}
          >
            {submitting ? '提交中...' : '提交认证'}
          </button>
        </div>
      </div>
    );
  }

  // 介绍页面
  return (
    <div className="flex flex-col h-full bg-background animate-in slide-in-from-right duration-300">
      <div className="flex items-center p-4">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base ml-2">身份认证</h1>
      </div>

      <div className="p-6 overflow-y-auto pb-24">
        <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 text-center mb-8">
          <ShieldCheck size={48} className="text-primary mx-auto mb-3" />
          <h2 className="font-bold text-lg mb-1">标准认证</h2>
          <p className="text-sm text-muted-foreground">完成身份认证，解锁全部功能</p>
        </div>

        <h3 className="text-sm font-bold mb-4 uppercase text-muted-foreground tracking-wider">认证要求</h3>
        <div className="space-y-4">
          <div className="flex gap-4 items-start">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0 font-bold text-sm">1</div>
            <div>
              <div className="font-medium text-sm">个人信息</div>
              <div className="text-xs text-muted-foreground mt-0.5">真实姓名、证件号码</div>
            </div>
          </div>
          <div className="flex gap-4 items-start">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0 font-bold text-sm">2</div>
            <div>
              <div className="font-medium text-sm">有效证件</div>
              <div className="text-xs text-muted-foreground mt-0.5">身份证或护照</div>
            </div>
          </div>
          <div className="flex gap-4 items-start">
            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0 font-bold text-sm">3</div>
            <div>
              <div className="font-medium text-sm">证件照片</div>
              <div className="text-xs text-muted-foreground mt-0.5">证件正反面照片</div>
            </div>
          </div>
        </div>

        <div className="mt-8 bg-muted/20 p-4 rounded-xl">
          <h3 className="font-bold text-sm mb-2">认证权益</h3>
          <ul className="space-y-2">
            <li className="flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 size={14} className="text-green-500" />
              每日充值额度提升至 $50,000
            </li>
            <li className="flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 size={14} className="text-green-500" />
              每日提现额度提升至 $50,000
            </li>
            <li className="flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 size={14} className="text-green-500" />
              解锁配资交易功能
            </li>
          </ul>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-6 bg-background border-t border-border/50 max-w-md mx-auto">
        <button 
          onClick={() => setView('form')}
          className="w-full bg-primary text-primary-foreground py-3.5 rounded-xl font-bold active:scale-[0.98] transition-transform"
        >
          开始认证
        </button>
      </div>
    </div>
  );
};
