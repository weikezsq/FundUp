/**
 * 地址管理页面 - 管理加密货币地址和银行卡
 */
import React, { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Trash2, Check, Wallet, CreditCard, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '../utils/cn';
import {
  getCryptoAddresses,
  getBankCards,
  addCryptoAddress,
  addBankCard,
  setCryptoAddressDefault,
  setBankCardDefault,
  deleteCryptoAddress,
  deleteBankCard,
  CryptoAddress,
  BankCard,
  tokenManager
} from '../services/api';

interface AddressManagePageProps {
  onBack: () => void;
}

type TabType = 'crypto' | 'bank';

export const AddressManagePage: React.FC<AddressManagePageProps> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<TabType>('crypto');
  const [loading, setLoading] = useState(true);
  
  // 加密货币地址
  const [cryptoAddresses, setCryptoAddresses] = useState<CryptoAddress[]>([]);
  
  // 银行卡
  const [bankCards, setBankCards] = useState<BankCard[]>([]);
  
  // 添加弹窗
  const [showAddModal, setShowAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  // Toast 提示
  const [toast, setToast] = useState<{ show: boolean; message: string; type: 'success' | 'error' }>({
    show: false,
    message: '',
    type: 'success'
  });
  
  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast({ show: false, message: '', type: 'success' });
    }, 3000);
  };
  
  // 加密货币地址表单
  const [cryptoForm, setCryptoForm] = useState({
    chain: 'TRC20',
    address: '',
    label: ''
  });
  
  // 银行卡表单
  const [bankForm, setBankForm] = useState({
    bank_name: '',
    account_name: '',
    account_number: '',
    branch_name: ''
  });

  // 加载数据
  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    if (!tokenManager.isLoggedIn()) {
      setLoading(false);
      return;
    }
    
    setLoading(true);
    try {
      if (activeTab === 'crypto') {
        const res = await getCryptoAddresses();
        if (res.code === 0) {
          setCryptoAddresses(res.data || []);
        }
      } else {
        const res = await getBankCards();
        if (res.code === 0) {
          setBankCards(res.data || []);
        }
      }
    } catch (e) {
      console.error('加载失败', e);
    } finally {
      setLoading(false);
    }
  };

  // 添加地址/银行卡
  const handleAdd = async () => {
    setSubmitting(true);
    try {
      if (activeTab === 'crypto') {
        if (!cryptoForm.address) {
          showToast('请输入钱包地址', 'error');
          setSubmitting(false);
          return;
        }
        const res = await addCryptoAddress(cryptoForm);
        if (res.code === 0) {
          showToast('添加成功', 'success');
          setShowAddModal(false);
          setCryptoForm({ chain: 'TRC20', address: '', label: '' });
          loadData();
        } else {
          showToast(res.message || '添加失败', 'error');
        }
      } else {
        if (!bankForm.bank_name || !bankForm.account_name || !bankForm.account_number) {
          showToast('请填写完整信息', 'error');
          setSubmitting(false);
          return;
        }
        const res = await addBankCard(bankForm);
        if (res.code === 0) {
          showToast('添加成功', 'success');
          setShowAddModal(false);
          setBankForm({ bank_name: '', account_name: '', account_number: '', branch_name: '' });
          loadData();
        } else {
          showToast(res.message || '添加失败', 'error');
        }
      }
    } catch (e) {
      showToast('操作失败', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // 设置默认
  const handleSetDefault = async (id: number) => {
    try {
      const res = activeTab === 'crypto' 
        ? await setCryptoAddressDefault(id)
        : await setBankCardDefault(id);
      
      if (res.code === 0) {
        showToast('设置成功', 'success');
        loadData();
      } else {
        showToast(res.message || '设置失败', 'error');
      }
    } catch (e) {
      showToast('操作失败', 'error');
    }
  };

  // 删除确认
  const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; id: number }>({ show: false, id: 0 });

  // 删除
  const handleDelete = (id: number) => {
    setDeleteConfirm({ show: true, id });
  };

  const confirmDelete = async () => {
    const id = deleteConfirm.id;
    setDeleteConfirm({ show: false, id: 0 });
    
    try {
      const res = activeTab === 'crypto'
        ? await deleteCryptoAddress(id)
        : await deleteBankCard(id);
      
      if (res.code === 0) {
        showToast('删除成功', 'success');
        loadData();
      } else {
        showToast(res.message || '删除失败', 'error');
      }
    } catch (e) {
      showToast('操作失败', 'error');
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border/50">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-full">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-base">地址管理</h1>
        <button
          onClick={() => setShowAddModal(true)}
          className="p-2 -mr-2 hover:bg-muted rounded-full text-primary"
        >
          <Plus size={20} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border/50">
        <button
          onClick={() => setActiveTab('crypto')}
          className={cn(
            "flex-1 py-3 text-sm font-medium transition-colors relative",
            activeTab === 'crypto' ? "text-primary" : "text-muted-foreground"
          )}
        >
          <Wallet size={16} className="inline mr-1" />
          加密货币地址
          {activeTab === 'crypto' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
          )}
        </button>
        <button
          onClick={() => setActiveTab('bank')}
          className={cn(
            "flex-1 py-3 text-sm font-medium transition-colors relative",
            activeTab === 'bank' ? "text-primary" : "text-muted-foreground"
          )}
        >
          <CreditCard size={16} className="inline mr-1" />
          银行卡
          {activeTab === 'bank' && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
          )}
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 pb-32">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={24} className="animate-spin text-primary" />
          </div>
        ) : (
          <>
            {activeTab === 'crypto' ? (
              cryptoAddresses.length === 0 ? (
                <div className="text-center py-12 pb-40 text-muted-foreground">
                  <Wallet size={48} className="mx-auto mb-4 opacity-30" />
                  <p>暂无加密货币地址</p>
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="mt-4 px-6 py-3 bg-primary text-primary-foreground rounded-xl text-sm font-medium shadow-lg shadow-primary/20"
                  >
                    添加地址
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pb-16">
                  {cryptoAddresses.map(addr => (
                    <div
                      key={addr.id}
                      className="bg-muted/30 rounded-xl p-4 border border-border/50"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium px-2 py-1 bg-primary/10 text-primary rounded">
                            {addr.chain}
                          </span>
                          {addr.is_default === 1 && (
                            <span className="text-xs px-2 py-1 bg-green-500/10 text-green-500 rounded flex items-center gap-1">
                              <Check size={12} />
                              默认
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => handleDelete(addr.id)}
                          className="p-1 hover:bg-muted rounded text-red-500"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      {addr.label && (
                        <div className="text-sm font-medium mb-1">{addr.label}</div>
                      )}
                      <div className="text-xs text-muted-foreground font-mono break-all mb-3">
                        {addr.address}
                      </div>
                      {addr.is_default !== 1 && (
                        <button
                          onClick={() => handleSetDefault(addr.id)}
                          className="text-xs text-primary hover:underline"
                        >
                          设为默认
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : (
              bankCards.length === 0 ? (
                <div className="text-center py-12 pb-32 text-muted-foreground">
                  <CreditCard size={48} className="mx-auto mb-4 opacity-30" />
                  <p>暂无银行卡</p>
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="mt-4 px-6 py-3 bg-primary text-primary-foreground rounded-xl text-sm font-medium shadow-lg shadow-primary/20"
                  >
                    添加银行卡
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pb-16">
                  {bankCards.map(card => (
                    <div
                      key={card.id}
                      className="bg-muted/30 rounded-xl p-4 border border-border/50"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{card.bank_name}</span>
                          {card.is_default === 1 && (
                            <span className="text-xs px-2 py-1 bg-green-500/10 text-green-500 rounded flex items-center gap-1">
                              <Check size={12} />
                              默认
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => handleDelete(card.id)}
                          className="p-1 hover:bg-muted rounded text-red-500"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="text-sm mb-1">{card.account_name}</div>
                      <div className="text-xs text-muted-foreground font-mono mb-1">
                        {card.account_number}
                      </div>
                      {card.branch_name && (
                        <div className="text-xs text-muted-foreground mb-2">
                          {card.branch_name}
                        </div>
                      )}
                      {card.is_default !== 1 && (
                        <button
                          onClick={() => handleSetDefault(card.id)}
                          className="text-xs text-primary hover:underline"
                        >
                          设为默认
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )
            )}
          </>
        )}
      </div>

      {/* 添加弹窗 */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
          <div className="relative bg-background rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[75vh] flex flex-col animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
            {/* 内容区域 - 可滚动 */}
            <div className="flex-1 overflow-y-auto p-6">
              <h3 className="text-lg font-bold mb-4">
                {activeTab === 'crypto' ? '添加加密货币地址' : '添加银行卡'}
              </h3>

              {activeTab === 'crypto' ? (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-2 block">链类型</label>
                    <select
                      value={cryptoForm.chain}
                      onChange={(e) => setCryptoForm({ ...cryptoForm, chain: e.target.value })}
                      className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
                    >
                      <option value="TRC20">TRC20</option>
                      <option value="ERC20">ERC20</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-2 block">钱包地址</label>
                    <input
                      type="text"
                      value={cryptoForm.address}
                      onChange={(e) => setCryptoForm({ ...cryptoForm, address: e.target.value })}
                      placeholder="请输入钱包地址"
                      className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl font-mono text-sm focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-2 block">备注（可选）</label>
                    <input
                      type="text"
                      value={cryptoForm.label}
                      onChange={(e) => setCryptoForm({ ...cryptoForm, label: e.target.value })}
                      placeholder="例如：我的主钱包"
                      className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="bg-orange-500/10 rounded-lg p-3 flex items-start gap-2 text-xs text-orange-500">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>请确保地址正确，错误的地址可能导致资产损失</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-2 block">开户银行</label>
                    <input
                      type="text"
                      value={bankForm.bank_name}
                      onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })}
                      placeholder="例如：中国工商银行"
                      className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-2 block">开户姓名</label>
                    <input
                      type="text"
                      value={bankForm.account_name}
                      onChange={(e) => setBankForm({ ...bankForm, account_name: e.target.value })}
                      placeholder="请输入开户姓名"
                      className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-2 block">银行卡号</label>
                    <input
                      type="text"
                      value={bankForm.account_number}
                      onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })}
                      placeholder="请输入银行卡号"
                      className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl font-mono focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground mb-2 block">开户支行（可选）</label>
                    <input
                      type="text"
                      value={bankForm.branch_name}
                      onChange={(e) => setBankForm({ ...bankForm, branch_name: e.target.value })}
                      placeholder="例如：北京朝阳支行"
                      className="w-full h-12 px-4 bg-muted/40 border border-border rounded-xl focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div className="bg-blue-500/10 rounded-lg p-3 flex items-start gap-2 text-xs text-blue-500">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>请确保银行卡信息准确，开户姓名需与实名认证一致</span>
                  </div>
                </div>
              )}
            </div>

            {/* 按钮区域 - 固定在底部 */}
            <div className="border-t border-border/50 p-4 bg-background">
              <div className="flex gap-3 pb-32">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-3 rounded-xl bg-muted text-foreground font-medium active:scale-95 transition-transform"
                >
                  取消
                </button>
                <button
                  onClick={handleAdd}
                  disabled={submitting}
                  className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground font-medium disabled:opacity-50 flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  {submitting && <Loader2 size={16} className="animate-spin" />}
                  确认添加
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast 提示 */}
      {toast.show && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] animate-in slide-in-from-top-2 duration-200">
          <div className={cn(
            "px-6 py-3 rounded-xl shadow-lg backdrop-blur-sm flex items-center gap-2 min-w-[200px] justify-center",
            toast.type === 'success' 
              ? "bg-green-500/90 text-white" 
              : "bg-red-500/90 text-white"
          )}>
            {toast.type === 'success' ? (
              <Check size={18} />
            ) : (
              <AlertCircle size={18} />
            )}
            <span className="font-medium">{toast.message}</span>
          </div>
        </div>
      )}

      {/* 删除确认对话框 */}
      {deleteConfirm.show && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDeleteConfirm({ show: false, id: 0 })} />
          <div className="relative bg-background rounded-2xl p-6 w-full max-w-sm animate-in zoom-in-95 duration-200">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
                <AlertCircle size={32} className="text-red-500" />
              </div>
              <h3 className="text-lg font-bold mb-2">确认删除</h3>
              <p className="text-muted-foreground text-sm mb-6">
                确定要删除这个{activeTab === 'crypto' ? '地址' : '银行卡'}吗？此操作无法撤销。
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirm({ show: false, id: 0 })}
                  className="flex-1 py-3 rounded-xl bg-muted text-foreground font-medium"
                >
                  取消
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 py-3 rounded-xl bg-red-500 text-white font-medium"
                >
                  确认删除
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddressManagePage;

