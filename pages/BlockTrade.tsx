/**
 * 大宗交易页面 V2.0 - 密钥授权模式
 * 支持亮色/暗色主题
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, Building2, TrendingUp, TrendingDown, Clock, 
  CheckCircle, XCircle, Search, Key, RefreshCw, Loader2, 
  FileText, DollarSign, Package, AlertCircle, Calendar, 
  Percent, ShieldCheck, Sparkles
} from 'lucide-react';
import { cn, formatCurrency } from '../utils/cn';
import { Toast, ResultModal } from '../components/Modal';
import {
  getBlockTradeList,
  getBlockTradeOffers,
  getAccount,
  validateBlockTradeCode,
  executeBlockTrade,
  BlockTrade,
  BlockTradeOffer,
  Account,
  ValidateCodeResponse
} from '../services/api';
import { getRealtimeQuotes, RealtimeQuote } from '../services/marketApi';

// 状态标签 (0-待审核,1-已通过/已成交,2-已拒绝,3-已成交,4-已取消)
const statusConfig: Record<number, { label: string; color: string; icon: React.ReactNode; bg: string }> = {
  0: { 
    label: '待审核', 
    color: 'text-amber-600 dark:text-amber-400', 
    bg: 'bg-amber-100 dark:bg-amber-500/20',
    icon: <Clock className="w-3 h-3" /> 
  },
  1: { 
    label: '已成交', 
    color: 'text-emerald-600 dark:text-emerald-400', 
    bg: 'bg-emerald-100 dark:bg-emerald-500/20',
    icon: <CheckCircle className="w-3 h-3" /> 
  },
  2: { 
    label: '已拒绝', 
    color: 'text-red-600 dark:text-red-400', 
    bg: 'bg-red-100 dark:bg-red-500/20',
    icon: <XCircle className="w-3 h-3" /> 
  },
  3: { 
    label: '已成交', 
    color: 'text-emerald-600 dark:text-emerald-400', 
    bg: 'bg-emerald-100 dark:bg-emerald-500/20',
    icon: <CheckCircle className="w-3 h-3" /> 
  },
  4: { 
    label: '已取消', 
    color: 'text-muted-foreground', 
    bg: 'bg-muted',
    icon: <XCircle className="w-3 h-3" /> 
  },
};

const BlockTradePage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'offers' | 'history'>('offers');
  const [offers, setOffers] = useState<BlockTradeOffer[]>([]);
  const [trades, setTrades] = useState<BlockTrade[]>([]);
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  // 存储交易记录的真实股票代码（通过 ticker_id 获取）
  const [tradeRealCodes, setTradeRealCodes] = useState<Record<number, string>>({});

  // 每个 offer 的交易状态（展开的卡片ID，数量，密钥，执行中状态）
  const [expandedOfferId, setExpandedOfferId] = useState<number | null>(null);
  const [offerInputs, setOfferInputs] = useState<Record<number, { quantity: string; code: string }>>({});
  const [executingOfferId, setExecutingOfferId] = useState<number | null>(null);
  
  // 存储每个 offer 的市价和真实股票代码
  const [offerPrices, setOfferPrices] = useState<Record<number, number>>({});
  const [offerRealCodes, setOfferRealCodes] = useState<Record<number, string>>({});
  
  // Toast 和结果弹窗状态
  const [toast, setToast] = useState<{ open: boolean; message: string; type: 'success' | 'error' | 'warning' | 'info' }>({ open: false, message: '', type: 'info' });
  const [resultModal, setResultModal] = useState<{ open: boolean; success: boolean; title?: string; message: string }>({ open: false, success: true, message: '' });
  
  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    setToast({ open: true, message, type });
  };
  
  const showResult = (success: boolean, message: string, title?: string) => {
    setResultModal({ open: true, success, message, title });
  };

  useEffect(() => {
    loadData();
  }, []);

  // 加载 offers 的市价
  useEffect(() => {
    if (offers.length > 0) {
      loadOfferPrices();
    }
  }, [offers]);

  // 加载交易记录的真实股票代码
  useEffect(() => {
    if (trades.length > 0) {
      loadTradeRealCodes();
    }
  }, [trades]);

  const loadOfferPrices = async () => {
    if (offers.length === 0) return;
    
    console.log('🔍 Loading prices for offers:', offers);
    
    const prices: Record<number, number> = {};
    const validOffers = offers.filter(o => o.ticker_id && o.ticker_id > 0);
    
    if (validOffers.length === 0) {
      console.warn('⚠️ No valid ticker_ids found in offers (all are 0 or null)');
      console.log('Offers with ticker_id = 0:', offers.filter(o => !o.ticker_id || o.ticker_id === 0));
      return;
    }
    
    const tickerIds = validOffers
      .map(o => o.ticker_id.toString())
      .filter((id, index, arr) => arr.indexOf(id) === index); // 去重
    
    console.log(`📊 Fetching prices for ${tickerIds.length} ticker(s):`, tickerIds);
    
    try {
      const startTime = Date.now();
      const quotes = await Promise.race([
        getRealtimeQuotes(tickerIds.join(',')),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Timeout after 10s')), 10000)
        )
      ]) as RealtimeQuote[];
      
      const loadTime = Date.now() - startTime;
      console.log(`✅ Received ${quotes?.length || 0} quotes in ${loadTime}ms:`, quotes);
      
      if (quotes && quotes.length > 0) {
        const realCodes: Record<number, string> = {};
        quotes.forEach((quote: RealtimeQuote) => {
          // tickerId 可能是数字或字符串，统一处理
          const quoteTickerId = typeof quote.tickerId === 'number' 
            ? quote.tickerId 
            : parseInt(quote.tickerId);
          
          // 价格在 close 字段，是字符串，需要转换
          const price = parseFloat(quote.close);
          
          const matchingOffers = offers.filter(o => o.ticker_id === quoteTickerId);
          console.log(`  → Quote for ticker ${quoteTickerId}: symbol=${quote.symbol}, price=${price}, matched ${matchingOffers.length} offer(s)`);
          
          matchingOffers.forEach(offer => {
            prices[offer.id] = price;            // 保存价格（数字）
            realCodes[offer.id] = quote.symbol;  // 保存真实的股票代码
          });
        });
        console.log('💰 Final mapped prices:', prices);
        console.log('📝 Real stock codes:', realCodes);
        setOfferRealCodes(realCodes);
      } else {
        console.warn('⚠️ No quotes returned from API');
      }
    } catch (error) {
      console.error('❌ Failed to load prices:', error);
      if (error instanceof Error) {
        console.error('Error details:', error.message);
      }
    }
    
    setOfferPrices(prices);
  };

  // 加载交易记录的真实股票代码
  const loadTradeRealCodes = async () => {
    if (trades.length === 0) return;
    
    console.log('📋 Loading real codes for trades:', trades);
    
    const realCodes: Record<number, string> = {};
    const validTrades = trades.filter(t => t.ticker_id && t.ticker_id > 0);
    
    if (validTrades.length === 0) {
      console.warn('⚠️ No valid ticker_ids in trades');
      return;
    }
    
    const tickerIds = validTrades
      .map(t => t.ticker_id.toString())
      .filter((id, index, arr) => arr.indexOf(id) === index);
    
    try {
      const quotes = await getRealtimeQuotes(tickerIds.join(','));
      
      if (quotes && quotes.length > 0) {
        quotes.forEach((quote: RealtimeQuote) => {
          const quoteTickerId = typeof quote.tickerId === 'number' 
            ? quote.tickerId 
            : parseInt(quote.tickerId);
          
          const matchingTrades = trades.filter(t => t.ticker_id === quoteTickerId);
          matchingTrades.forEach(trade => {
            realCodes[trade.id] = quote.symbol;
          });
        });
        console.log('📝 Trade real codes:', realCodes);
        setTradeRealCodes(realCodes);
      }
    } catch (error) {
      console.error('Failed to load trade codes:', error);
    }
  };

  const loadData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    else setRefreshing(true);
    
    try {
      const [offersRes, tradesRes, accountRes] = await Promise.all([
        getBlockTradeOffers(1, 50),
        getBlockTradeList(-1, 1, 50),
        getAccount()
      ]);

      if (offersRes.code === 0) {
        setOffers(offersRes.data?.list || []);
      }
      if (tradesRes.code === 0) {
        setTrades(tradesRes.data?.list || []);
      }
      if (accountRes.code === 0) {
        setAccount(accountRes.data);
      }
    } catch (error) {
      console.error('加载数据失败:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // 直接购买（从折扣机会卡片）
  const handleDirectPurchase = async (offer: BlockTradeOffer) => {
    const input = offerInputs[offer.id];
    if (!input?.quantity || !input?.code) {
      showToast('请输入数量和密钥', 'warning');
      return;
    }

    const qty = parseInt(input.quantity);
    
    // 验证数量
    if (qty <= 0 || isNaN(qty)) {
      showToast('请输入有效数量', 'warning');
      return;
    }
    if (qty > offer.quantity) {
      showToast(`数量超过限制，最多可交易 ${offer.quantity.toLocaleString()} 股`, 'warning');
      return;
    }
    if (offer.min_quantity && qty < offer.min_quantity) {
      showToast(`数量不足，最少需要 ${offer.min_quantity.toLocaleString()} 股`, 'warning');
      return;
    }
    if (offer.max_quantity && qty > offer.max_quantity) {
      showToast(`数量超过单次限制，最多 ${offer.max_quantity.toLocaleString()} 股`, 'warning');
      return;
    }

    // 买入时检查余额
    if (offer.side === 1) {
      const marketPrice = offerPrices[offer.id] || 0;
      const tradePrice = marketPrice * offer.discount_rate;
      const totalCost = tradePrice * qty;
      if (account && totalCost > account.balance) {
        showToast(`可用余额不足，需要 ${formatCurrency(totalCost)}`, 'error');
        return;
      }
    }

    setExecutingOfferId(offer.id);
    try {
      const res = await executeBlockTrade({
        code: input.code.trim(),
        quantity: qty
      });

      if (res.code === 0) {
        const tradeData = res.data;
        showResult(
          true, 
          `${offer.side === 1 ? '买入' : '卖出'} ${tradeData?.stock_name || offer.stock_code} ${qty.toLocaleString()} 股\n成交价: $${tradeData?.trade_price?.toFixed(2)}\n成交金额: ${formatCurrency(tradeData?.amount || 0)}`,
          '交易成功'
        );
        // 清空输入
        setOfferInputs(prev => ({ ...prev, [offer.id]: { quantity: '', code: '' } }));
        setExpandedOfferId(null);
        loadData(false);
        setActiveTab('history');
      } else {
        showToast(res.message || '交易失败', 'error');
      }
    } catch (error) {
      showToast('交易失败，请稍后重试', 'error');
    } finally {
      setExecutingOfferId(null);
    }
  };

  // 更新输入
  const updateOfferInput = (offerId: number, field: 'quantity' | 'code', value: string) => {
    setOfferInputs(prev => ({
      ...prev,
      [offerId]: {
        ...prev[offerId],
        quantity: prev[offerId]?.quantity || '',
        code: prev[offerId]?.code || '',
        [field]: value
      }
    }));
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="flex items-center justify-between px-4 py-4">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 hover:bg-muted rounded-full transition-colors">
            <ArrowLeft className="w-5 h-5 text-foreground" />
          </button>
          <h1 className="text-lg font-semibold text-foreground">大宗交易</h1>
          <button 
            onClick={() => loadData(false)}
            disabled={refreshing}
            className="p-2 -mr-2 hover:bg-muted rounded-full transition-colors"
          >
            <RefreshCw className={cn("w-5 h-5 text-muted-foreground", refreshing && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* Info Banner */}
      <div className="mx-4 mt-4 p-4 rounded-2xl bg-gradient-to-r from-violet-500/10 to-purple-500/10 border border-border">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center shrink-0">
            <Key className="w-5 h-5 text-violet-600 dark:text-violet-400" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground mb-1">密钥授权交易</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              使用专属密钥享受折扣价格交易，密钥由管理员分配，一次性使用。
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex px-4 mt-6 gap-2">
        <button
          onClick={() => setActiveTab('offers')}
          className={cn(
            'flex-1 py-3 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2',
            activeTab === 'offers'
              ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          )}
        >
          <Percent className="w-4 h-4" />
          折扣机会
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={cn(
            'flex-1 py-3 rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2',
            activeTab === 'history'
              ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
          )}
        >
          <Clock className="w-4 h-4" />
          交易记录
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 px-4 mt-4 pb-8 overflow-y-auto">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-primary animate-spin mb-3" />
            <span className="text-sm text-muted-foreground">加载中...</span>
          </div>
        ) : activeTab === 'offers' ? (
          // 浏览机会列表
          <div className="space-y-4">
            {offers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <Package className="w-16 h-16 opacity-30 mb-4" />
                <p>暂无折扣机会</p>
                <p className="text-xs mt-2">请联系客服获取最新机会</p>
              </div>
            ) : (
              offers.map((offer) => {
                const now = new Date();
                const endTime = new Date(offer.end_time);
                const daysLeft = Math.ceil((endTime.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                const isExpiringSoon = daysLeft <= 3;
                const marketPrice = offerPrices[offer.id] || 0;
                const discountPrice = marketPrice * offer.discount_rate;
                const savedAmount = marketPrice - discountPrice;
                const isExpanded = expandedOfferId === offer.id;
                const input = offerInputs[offer.id] || { quantity: '', code: '' };
                const isExecuting = executingOfferId === offer.id;
                // 优先使用从市场 API 获取的真实股票代码，否则使用 offer 中的
                const displayCode = offerRealCodes[offer.id] || offer.stock_code;
                
                return (
                  <div
                    key={offer.id}
                    className={cn(
                      "p-5 rounded-2xl bg-card border transition-all",
                      isExpanded ? "border-primary shadow-lg shadow-primary/10" : "border-border hover:border-primary/30"
                    )}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={cn(
                            "text-xs font-semibold px-2 py-0.5 rounded",
                            offer.side === 1 
                              ? "bg-trade-up/20 text-trade-up" 
                              : "bg-trade-down/20 text-trade-down"
                          )}>
                            {offer.side === 1 ? '折扣买入' : '折扣卖出'}
                          </span>
                          {isExpiringSoon && (
                            <span className="text-xs font-medium px-2 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {daysLeft}天
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-lg text-foreground">{displayCode}</h3>
                        <p className="text-sm text-muted-foreground">{offer.stock_name || offer.market}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-primary">
                          {((1 - offer.discount_rate) * 100).toFixed(0)}% OFF
                        </div>
                        <div className="text-xs text-muted-foreground">{(offer.discount_rate * 100).toFixed(0)}折</div>
                      </div>
                    </div>

                    {/* 价格对比 */}
                    <div className="grid grid-cols-2 gap-4 py-4 px-4 rounded-xl bg-muted/30 mb-4">
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">当前市价</div>
                        <div className="text-lg font-bold text-foreground tabular-nums">
                          {marketPrice > 0 ? `$${marketPrice.toFixed(2)}` : <Loader2 className="w-4 h-4 animate-spin inline" />}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">折扣价格</div>
                        <div className="text-lg font-bold text-primary tabular-nums">
                          {marketPrice > 0 ? `$${discountPrice.toFixed(2)}` : '-'}
                        </div>
                      </div>
                      {marketPrice > 0 && (
                        <div className="col-span-2 pt-3 border-t border-border/50">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">每股节省</span>
                            <span className="text-sm font-semibold text-trade-up">
                              ${savedAmount.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 数量信息 */}
                    <div className="grid grid-cols-3 gap-3 py-3 border-t border-border/50 text-sm">
                      <div>
                        <div className="text-muted-foreground text-xs mb-1">可用数量</div>
                        <div className="font-semibold text-foreground tabular-nums">{offer.quantity.toLocaleString()}</div>
                      </div>
                      {offer.min_quantity > 0 && (
                        <div>
                          <div className="text-muted-foreground text-xs mb-1">最少</div>
                          <div className="font-semibold text-foreground tabular-nums">{offer.min_quantity.toLocaleString()}</div>
                        </div>
                      )}
                      {offer.max_quantity > 0 && (
                        <div>
                          <div className="text-muted-foreground text-xs mb-1">最多</div>
                          <div className="font-semibold text-foreground tabular-nums">{offer.max_quantity.toLocaleString()}</div>
                        </div>
                      )}
                    </div>

                    {offer.remark && (
                      <div className="mt-3 pt-3 border-t border-border/50">
                        <p className="text-xs text-muted-foreground">{offer.remark}</p>
                      </div>
                    )}

                    {/* 展开购买表单 */}
                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-border/50 space-y-3">
                        {/* 数量输入 */}
                        <div>
                          <label className="block text-sm font-medium text-foreground mb-2">购买数量</label>
                          <input
                            type="number"
                            value={input.quantity}
                            onChange={(e) => updateOfferInput(offer.id, 'quantity', e.target.value)}
                            placeholder={offer.min_quantity > 0 ? `最少 ${offer.min_quantity}` : "输入数量"}
                            className="w-full py-3 px-4 rounded-xl bg-muted border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-foreground"
                          />
                          {input.quantity && marketPrice > 0 && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              预计成交金额: {formatCurrency(discountPrice * parseInt(input.quantity || '0'))}
                            </p>
                          )}
                        </div>

                        {/* 密钥输入 */}
                        <div>
                          <label className="block text-sm font-medium text-foreground mb-2">交易密钥</label>
                          <div className="relative">
                            <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <input
                              type="text"
                              value={input.code}
                              onChange={(e) => updateOfferInput(offer.id, 'code', e.target.value.toUpperCase())}
                              placeholder="输入您的专属密钥"
                              className="w-full py-3 pl-11 pr-4 rounded-xl bg-muted border border-border focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-foreground font-mono tracking-wider"
                            />
                          </div>
                        </div>

                        {/* 操作按钮 */}
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              setExpandedOfferId(null);
                              setOfferInputs(prev => ({ ...prev, [offer.id]: { quantity: '', code: '' } }));
                            }}
                            className="flex-1 py-3 rounded-xl bg-muted text-foreground font-medium hover:bg-muted/80 transition-colors"
                          >
                            取消
                          </button>
                          <button
                            onClick={() => handleDirectPurchase(offer)}
                            disabled={isExecuting || !input.quantity || !input.code}
                            className={cn(
                              "flex-1 py-3 rounded-xl font-semibold transition-all flex items-center justify-center gap-2",
                              isExecuting || !input.quantity || !input.code
                                ? "bg-muted text-muted-foreground cursor-not-allowed"
                                : offer.side === 1
                                  ? "bg-trade-up text-white shadow-lg shadow-trade-up/25 hover:opacity-90"
                                  : "bg-trade-down text-white shadow-lg shadow-trade-down/25 hover:opacity-90"
                            )}
                          >
                            {isExecuting ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                处理中...
                              </>
                            ) : (
                              <>
                                {offer.side === 1 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                                立即{offer.side === 1 ? '买入' : '卖出'}
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* 购买按钮（未展开时） */}
                    {!isExpanded && (
                      <button
                        onClick={() => setExpandedOfferId(offer.id)}
                        className={cn(
                          "w-full mt-4 py-3 rounded-xl font-medium transition-colors flex items-center justify-center gap-2",
                          offer.side === 1
                            ? "bg-trade-up/10 hover:bg-trade-up/20 text-trade-up"
                            : "bg-trade-down/10 hover:bg-trade-down/20 text-trade-down"
                        )}
                      >
                        {offer.side === 1 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                        立即{offer.side === 1 ? '买入' : '卖出'}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          // 交易记录列表
          <div className="space-y-4">
            {trades.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                <FileText className="w-16 h-16 opacity-30 mb-4" />
                <p>暂无交易记录</p>
                <button 
                  onClick={() => setActiveTab('offers')}
                  className="mt-4 text-primary font-medium"
                >
                  去查看折扣机会 →
                </button>
              </div>
            ) : (
              trades.map((trade) => {
                // 优先使用从市场 API 获取的真实代码
                const displayTradeCode = tradeRealCodes[trade.id] || trade.stock_code;
                
                return (
                <div
                  key={trade.id}
                  className="p-5 rounded-2xl bg-card border border-border"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={cn(
                          "text-xs font-semibold px-2 py-0.5 rounded",
                          trade.side === 1 
                            ? "bg-trade-up/20 text-trade-up" 
                            : "bg-trade-down/20 text-trade-down"
                        )}>
                          {trade.side === 1 ? '买入' : '卖出'}
                        </span>
                        <h3 className="font-semibold text-foreground">{displayTradeCode}</h3>
                      </div>
                      <p className="text-sm text-muted-foreground">{trade.stock_name}</p>
                    </div>
                    <span className={cn(
                      'text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 font-medium',
                      statusConfig[trade.status]?.bg,
                      statusConfig[trade.status]?.color
                    )}>
                      {statusConfig[trade.status]?.icon}
                      {statusConfig[trade.status]?.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-4 py-3 border-t border-border/50 text-sm">
                    <div>
                      <div className="text-muted-foreground text-xs mb-1">数量</div>
                      <div className="font-semibold text-foreground tabular-nums">{trade.quantity.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-1">成交价</div>
                      <div className="font-semibold text-foreground tabular-nums">${trade.trade_price || trade.price}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-1">金额</div>
                      <div className="font-semibold text-foreground tabular-nums">{formatCurrency(trade.amount)}</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-border/50 text-xs">
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Calendar className="w-3 h-3" />
                      {formatDate(trade.trade_time || trade.created_at)}
                    </span>
                    <div className="flex items-center gap-2">
                      {trade.fee > 0 && (
                        <span className="text-muted-foreground">手续费: ${trade.fee.toFixed(2)}</span>
                      )}
                      {trade.side === 1 && trade.status === 1 && (
                        <button
                          onClick={() => navigate(`/trade/${trade.ticker_id}`)}
                          className="px-3 py-1.5 bg-trade-down/10 hover:bg-trade-down/20 text-trade-down font-medium rounded-lg transition-colors flex items-center gap-1"
                        >
                          <TrendingDown className="w-3.5 h-3.5" />
                          卖出
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>
        )}
      </div>
      
      {/* Toast 提示 */}
      <Toast
        open={toast.open}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast(prev => ({ ...prev, open: false }))}
      />
      
      {/* 结果弹窗 */}
      <ResultModal
        open={resultModal.open}
        success={resultModal.success}
        title={resultModal.title}
        message={resultModal.message}
        onClose={() => setResultModal(prev => ({ ...prev, open: false }))}
      />
    </div>
  );
};

export default BlockTradePage;
