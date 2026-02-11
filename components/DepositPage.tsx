/**
 * 充值页面 - 获取真实充值地址
 */
import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Copy, Info, ChevronDown, QrCode, Check, Loader2, AlertCircle, Plus, X } from 'lucide-react';
import { cn } from '../utils/cn';
import { useI18n } from '../i18n';
import { getPaymentConfigs, createDeposit, uploadImage, PaymentChannel } from '../services/api';

interface DepositPageProps {
  onBack: () => void;
}

export const DepositPage: React.FC<DepositPageProps> = ({ onBack }) => {
  const { t } = useI18n();
  const [configs, setConfigs] = useState<PaymentChannel[]>([]);
  const [selectedConfig, setSelectedConfig] = useState<PaymentChannel | null>(null);
  const [amount, setAmount] = useState('');
  const [txHash, setTxHash] = useState('');
  const [certificateFile, setCertificateFile] = useState<File | null>(null);
  const [certificatePreview, setCertificatePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    loadConfigs();
  }, []);

  const loadConfigs = async () => {
    setLoading(true);
    try {
      const res = await getPaymentConfigs();
      if (res.code === 0 && res.data) {
        setConfigs(res.data);
        if (res.data.length > 0) {
          setSelectedConfig(res.data[0]);
        }
      }
    } catch (e) {
      console.error('加载支付配置失败:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!selectedConfig) return;
    try {
      await navigator.clipboard.writeText(selectedConfig.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('复制失败:', e);
    }
  };

  const handleCertificateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(t('deposit.voucherImageOnly'));
      return;
    }
    setError('');
    setCertificateFile(file);
    const url = URL.createObjectURL(file);
    setCertificatePreview(url);
    e.target.value = '';
  };

  const handleRemoveCertificate = () => {
    if (certificatePreview) URL.revokeObjectURL(certificatePreview);
    setCertificateFile(null);
    setCertificatePreview(null);
  };

  const handleSubmit = async () => {
    if (!selectedConfig || !amount) {
      setError(t('deposit.pleaseEnterAmount'));
      return;
    }

    if (!certificateFile) {
      setError(t('deposit.pleaseUploadVoucher'));
      return;
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError(t('staking.invalidAmount'));
      return;
    }

    if (amountNum < selectedConfig.min_amount) {
      setError(`${t('deposit.minAmountRequired')} $${selectedConfig.min_amount}`);
      return;
    }

    if (selectedConfig.max_amount > 0 && amountNum > selectedConfig.max_amount) {
      setError(`${t('deposit.maxAmountRequired')} $${selectedConfig.max_amount}`);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const uploadRes = await uploadImage(certificateFile);
      if (uploadRes.code !== 0 || !uploadRes.data?.url) {
        setError(uploadRes.message || t('deposit.uploadVoucherFailed'));
        setSubmitting(false);
        return;
      }

      const res = await createDeposit({
        amount: amountNum,
        currency: selectedConfig.currency,
        chain: selectedConfig.chain,
        tx_hash: txHash || undefined,
        voucher_url: uploadRes.data.url,
      });
      if (res.code === 0) {
        setSuccess(true);
        setAmount('');
        setTxHash('');
        handleRemoveCertificate();
      } else {
        setError(res.message || t('deposit.submitFailed'));
      }
    } catch (e) {
      setError(t('errors.networkError'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col h-full bg-background items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
        <span className="text-sm text-muted-foreground">{t('common.loading')}</span>
      </div>
    );
  }

  if (configs.length === 0) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex items-center justify-between p-4 border-b border-border/50">
          <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-base">{t('deposit.title')}</h1>
          <div className="w-10" />
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <AlertCircle className="w-16 h-16 text-muted-foreground/30 mb-4" />
          <h3 className="font-semibold text-lg mb-2">{t('deposit.noChannel')}</h3>
          <p className="text-sm text-muted-foreground">{t('deposit.contactSupport')}</p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex items-center justify-between p-4 border-b border-border/50">
          <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
            <ArrowLeft size={20} />
          </button>
          <h1 className="font-bold text-base">{t('deposit.title')}</h1>
          <div className="w-10" />
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="w-20 h-20 rounded-full bg-trade-up/20 flex items-center justify-center mb-6">
            <Check className="w-10 h-10 text-trade-up" />
          </div>
          <h3 className="font-semibold text-xl mb-2">{t('deposit.submitSuccess')}</h3>
          <p className="text-sm text-muted-foreground mb-8">
            {t('deposit.submitSuccessDesc')}<br />
          </p>
          <button
            onClick={() => setSuccess(false)}
            className="px-8 py-3 bg-primary text-primary-foreground rounded-xl font-medium"
          >
            {t('deposit.continueDeposit')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background animate-in slide-in-from-right duration-300">
      {/* Navbar */}
      <div className="flex items-center justify-between p-4 border-b border-border/50">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base">{t('deposit.title')} {selectedConfig?.currency}</h1>
        <div className="w-10" />
      </div>

      <div
        className="p-6 bg-panel flex-1 overflow-y-auto pb-32 rounded-[17.5px] ml-4 mr-4 mb-8"
      >
        {/* Network Selector */}
        <div className="mb-6">
          <label className="text-xs text-muted-foreground font-medium mb-2 block">{t('deposit.selectNetwork')}</label>
          <div className="relative">
            <select 
              value={selectedConfig?.chain || ''}
              onChange={(e) => {
                const config = configs.find(c => c.chain === e.target.value);
                if (config) setSelectedConfig(config);
              }}
              className="w-full appearance-none bg-muted/40 border border-border rounded-xl px-4 py-3.5 font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 text-foreground"
            >
              {configs.map(config => (
                <option key={config.id} value={config.chain}>
                  {config.chain} ({config.currency})
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={18} />
          </div>
          <div className="mt-2 flex items-start gap-2 text-[11px] text-amber-600 dark:text-amber-400 bg-amber-500/10 p-2.5 rounded-lg">
            <Info size={14} className="shrink-0 mt-0.5" />
            <span>{t('deposit.networkTip')}</span>
          </div>
        </div>

        {/* QR Code Area */}
        {selectedConfig?.qr_code ? (
          <div className="flex flex-col items-center justify-center mb-6">
            <div className="w-48 h-48 bg-white p-2 rounded-xl shadow-sm border border-border/50 mb-4">
              <img src={selectedConfig.qr_code} alt="QR Code" className="w-full h-full object-contain" />
            </div>
            <div className="text-xs text-muted-foreground">{t('deposit.scanQR')}</div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center mb-6">
            <div className="w-48 h-48 bg-muted/30 p-4 rounded-xl border border-border/50 mb-4 flex items-center justify-center">
              <QrCode size={120} className="text-muted-foreground/50" />
            </div>
            <div className="text-xs text-muted-foreground">{t('deposit.copyAddress')}</div>
          </div>
        )}

        {/* Address Card */}
        <div className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1.5 block">{t('deposit.depositAddress')}</label>
            <div className="flex items-center gap-2 bg-muted/40 p-1 rounded-xl border border-border">
              <div className="flex-1 font-mono text-sm px-3 truncate font-medium text-foreground">
                {selectedConfig?.address || '-'}
              </div>
              <button 
                onClick={handleCopy}
                className={cn(
                  "p-2.5 rounded-lg shadow-sm transition-all",
                  copied 
                    ? "bg-trade-up text-white" 
                    : "bg-background border border-border hover:bg-muted active:scale-95 text-primary"
                )}
              >
                {copied ? <Check size={18} /> : <Copy size={18} />}
              </button>
            </div>
          </div>

          {/* Amount Input */}
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1.5 block">{t('deposit.depositAmount')}</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">$</span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={t('deposit.amountPlaceholder', { min: selectedConfig?.min_amount || 10 })}
                className="w-full py-3.5 pl-8 pr-4 rounded-xl bg-muted/40 border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-foreground transition-all"
              />
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {selectedConfig && (
                <>
                  {t('deposit.minLabel')}: ${selectedConfig.min_amount}
                  {selectedConfig.max_amount > 0 && ` | ${t('deposit.maxLabel')}: $${selectedConfig.max_amount}`}
                </>
              )}
            </div>
          </div>

          {/* Transfer voucher - required */}
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1.5 block">
              {t('deposit.transferVoucher')} <span className="text-red-500">*</span>
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleCertificateChange}
            />
            {certificatePreview ? (
              <div className="relative inline-block">
                <div className="w-24 h-24 rounded-xl border border-border bg-muted/30 overflow-hidden">
                  <img
                    src={certificatePreview}
                    alt={t('deposit.transferVoucher')}
                    className="w-full h-full object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRemoveCertificate}
                  className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-muted border border-border flex items-center justify-center text-muted-foreground hover:bg-destructive hover:text-destructive-foreground hover:border-destructive transition-colors"
                >
                  <X size={14} />
                </button>
                <p className="mt-1.5 text-xs text-muted-foreground">{t('deposit.clickToReplaceVoucher')}</p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "w-24 h-24 rounded-xl border-2 border-dashed border-border bg-muted/20",
                  "flex flex-col items-center justify-center gap-1 text-muted-foreground",
                  "hover:border-primary/50 hover:bg-muted/30 hover:text-foreground/80 transition-colors"
                )}
              >
                <Plus size={28} strokeWidth={2} />
                <span className="text-[11px]">{t('deposit.uploadVoucher')}</span>
              </button>
            )}
          </div>

          {/* TxHash Input (Optional) */}
          <div>
            <label className="text-xs text-muted-foreground font-medium mb-1.5 block">{t('deposit.txHashPlaceholder')}</label>
            <input
              type="text"
              value={txHash}
              onChange={(e) => setTxHash(e.target.value)}
              placeholder={t('deposit.txHashPlaceholder')}
              className="w-full py-3.5 px-4 rounded-xl bg-muted/40 border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-foreground text-sm transition-all"
            />
          </div>

          {/* 重要提示 */}
          <div className="mt-4 flex items-start gap-2 text-xs bg-primary/10 text-primary-foreground/90 p-3 rounded-xl border border-primary/20">
            <AlertCircle size={16} className="shrink-0 mt-0.5 text-amber-500" />
            <div>
              <span className="font-medium">{t('deposit.importantNote')}</span>
              {selectedConfig != null && t('deposit.importantNoteBody', { amount: `$${selectedConfig.min_amount}` })}
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-600 dark:text-red-400 flex items-center gap-2">
            <AlertCircle size={16} />
            {error}
          </div>
        )}
      </div>

      {/* Submit Button - Fixed at Bottom */}
      <div className="absolute bottom-0 left-0 right-0 p-4 bg-background border-t border-border/50">
        <button
          onClick={handleSubmit}
          disabled={submitting || !amount || !certificateFile}
          className={cn(
            "w-full py-4 rounded-xl font-semibold transition-all flex items-center justify-center gap-2",
            submitting || !amount || !certificateFile
              ? "bg-muted text-muted-foreground cursor-not-allowed"
              : "bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:opacity-90"
          )}
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {t('deposit.submitting')}
            </>
          ) : (
            t('deposit.submitDeposit')
          )}
        </button>
      </div>
    </div>
  );
};
