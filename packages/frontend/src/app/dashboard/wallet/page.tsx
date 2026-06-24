'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, useRef, Suspense } from 'react';

import { Icon } from '../../../components/ui/Icon';
import { Num } from '../../../components/ui/Num';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface Transaction {
  _id: string;
  type: 'charge' | 'topup' | 'refund';
  amount: number;
  balanceAfter: number;
  description?: string;
  fileSizeBytes?: number;
  createdAt: string;
}

interface PricingTier {
  label: string;
  minSizeMB: number;
  maxSizeMB?: number;
  pricePerMB: number;
}

const PRESET_AMOUNTS = [
  { value: 50000, label: '۵۰,۰۰۰' },
  { value: 100000, label: '۱۰۰,۰۰۰' },
  { value: 200000, label: '۲۰۰,۰۰۰' },
  { value: 500000, label: '۵۰۰,۰۰۰' },
];

function WalletPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [balance, setBalance] = useState(0);
  const [totalCharged, setTotalCharged] = useState(0);
  const [totalTopUp, setTotalTopUp] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pricing, setPricing] = useState<PricingTier[]>([]);
  const [loading, setLoading] = useState(true);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [topping, setTopping] = useState(false);
  const [total, setTotal] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<'success' | 'failed' | null>(null);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const statusChecked = useRef(false);

  // Check URL params for payment return status
  useEffect(() => {
    if (statusChecked.current) return;
    statusChecked.current = true;

    const status = searchParams.get('status');
    const amount = searchParams.get('amount');

    if (status === 'success') {
      setPaymentStatus('success');
      setPaymentAmount(parseInt(amount || '0'));
      // Clean URL
      window.history.replaceState({}, '', '/dashboard/wallet');
    } else if (status === 'failed') {
      setPaymentStatus('failed');
      window.history.replaceState({}, '', '/dashboard/wallet');
    }
  }, [searchParams]);

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) { router.push('/login'); return; }
    loadData();
  }, [router]);

  const getCsrfToken = () =>
    document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';

  const loadData = async () => {
    setLoading(true);
    try {
      const [walletRes, txRes, pricingRes] = await Promise.allSettled([
        fetch(`${API}/wallet`, { credentials: 'include' }),
        fetch(`${API}/wallet/transactions?page=1&limit=20`, { credentials: 'include' }),
        fetch(`${API}/wallet/pricing`, { credentials: 'include' }),
      ]);

      if (walletRes.status === 'fulfilled' && walletRes.value.ok) {
        const w = await walletRes.value.json();
        setBalance(w.balance || 0);
        setTotalCharged(w.totalCharged || 0);
        setTotalTopUp(w.totalTopUp || 0);
      }
      if (txRes.status === 'fulfilled' && txRes.value.ok) {
        const t = await txRes.value.json();
        setTransactions(t.transactions || []);
        setTotal(t.total || 0);
      }
      if (pricingRes.status === 'fulfilled' && pricingRes.value.ok) {
        const p = await pricingRes.value.json();
        setPricing(p.integrationPricingTiers || []);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  };

  const handleTopUp = async () => {
    const amount = parseInt(topUpAmount);
    if (!amount || amount < 10000) return;
    setTopping(true);
    try {
      const res = await fetch(`${API}/wallet/topup/request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-csrf-token': getCsrfToken(),
        },
        credentials: 'include',
        body: JSON.stringify({ amount }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.gatewayUrl) {
          // Redirect to ZarinPal gateway
          window.location.href = data.gatewayUrl;
          return;
        }
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || 'خطا در ایجاد درخواست پرداخت');
      }
    } catch {
      alert('خطا در اتصال به سرور');
    } finally {
      setTopping(false);
    }
  };

  const txIcon = (type: string) => ({ charge: '💸', topup: '💰', refund: '↩️' }[type] || '💳');
  const txColor = (type: string) => ({ charge: 'text-red-400', topup: 'text-emerald-400', refund: 'text-sky-400' }[type] || 'text-gray-400');
  const txLabel = (type: string) => ({ charge: 'برداشت', topup: 'شارژ', refund: 'بازگشت' }[type] || type);

  return (
    <div className="mx-auto max-w-5xl space-y-6">

        {/* Breadcrumb + title */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <nav className="flex items-center gap-2 text-sm text-gray-500 font-vazir mb-1">
              <a href="/dashboard" className="hover:text-pink-400 transition-colors">داشبورد</a>
              <span>›</span>
              <span className="text-gray-300">کیف پول</span>
            </nav>
            <h1 className="text-2xl font-black font-iransans text-gradient-candy">کیف پول</h1>
          </div>
        </div>

        {/* Payment status banner */}
        {paymentStatus === 'success' && (
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 flex items-center gap-3">
            <span className="text-2xl"><Icon name="CircleCheck" aria-hidden /></span>
            <div>
              <p className="text-emerald-300 font-iransans font-bold text-sm">پرداخت موفق</p>
              <p className="text-emerald-400/70 font-vazir text-xs mt-0.5">
                مبلغ {paymentAmount.toLocaleString('fa-IR')} ریال به کیف پول شما اضافه شد
              </p>
            </div>
            <button onClick={() => setPaymentStatus(null)} className="me-auto text-gray-500 hover:text-white">✕</button>
          </div>
        )}
        {paymentStatus === 'failed' && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex items-center gap-3">
            <span className="text-2xl"><Icon name="CircleX" aria-hidden /></span>
            <div>
              <p className="text-red-300 font-iransans font-bold text-sm">پرداخت ناموفق</p>
              <p className="text-red-400/70 font-vazir text-xs mt-0.5">
                پرداخت انجام نشد. در صورت کسر مبلغ از حساب، طی ۷۲ ساعت بازگشت داده می‌شود.
              </p>
            </div>
            <button onClick={() => setPaymentStatus(null)} className="me-auto text-gray-500 hover:text-white">✕</button>
          </div>
        )}

        {/* Balance card */}
        <div className="relative overflow-hidden rounded-2xl p-6 bg-gradient-to-br from-fuchsia-600 via-purple-600 to-indigo-600 shadow-glow-purple">
          <div className="pointer-events-none absolute -top-8 -start-8 w-32 h-32 rounded-full bg-white/15 blur-2xl" />
          <div className="relative z-10">
            <p className="text-white/80 font-vazir text-sm mb-2">موجودی کیف پول</p>
            <p className="text-4xl font-black text-white font-iransans drop-shadow">
              {balance.toLocaleString('fa-IR')}
              <span className="text-lg font-normal text-white/70 me-2">ریال</span>
            </p>
            <div className="flex gap-6 mt-4">
              <div>
                <p className="text-white/70 font-vazir text-[11px]">کل شارژ</p>
                <p className="text-emerald-300 font-iransans text-sm font-bold">{totalTopUp.toLocaleString('fa-IR')}</p>
              </div>
              <div>
                <p className="text-white/70 font-vazir text-[11px]">کل مصرف</p>
                <p className="text-amber-200 font-iransans text-sm font-bold">{totalCharged.toLocaleString('fa-IR')}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Top up with ZarinPal */}
          <div className="glass-card rounded-2xl p-5">
            <h2 className="text-base font-bold font-iransans mb-1 text-gradient-aurora">شارژ کیف پول</h2>
            <p className="text-gray-500 font-vazir text-xs mb-4">پرداخت از طریق درگاه زرین‌پال</p>

            {/* Preset amounts */}
            <div className="grid grid-cols-2 gap-2 mb-3">
              {PRESET_AMOUNTS.map(amt => (
                <button
                  key={amt.value}
                  onClick={() => setTopUpAmount(String(amt.value))}
                  className={`py-2.5 rounded-xl text-xs font-vazir transition-all ${topUpAmount === String(amt.value) ? 'bg-violet-600 text-white font-bold' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
                >
                  {amt.label} ریال
                </button>
              ))}
            </div>

            {/* Custom amount */}
            <div className="relative mb-3">
              <input
                type="number"
                value={topUpAmount}
                onChange={e => setTopUpAmount(e.target.value)}
                placeholder="مبلغ دلخواه (ریال)..."
                min="10000"
                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-violet-500"
              />
              {topUpAmount && (
                <span className="absolute start-3 top-1/2 -translate-y-1/2 text-gray-500 text-[10px] font-vazir">
                  ≈ {(parseInt(topUpAmount) / 10).toLocaleString('fa-IR')} تومان
                </span>
              )}
            </div>

            <button
              onClick={handleTopUp}
              disabled={!topUpAmount || parseInt(topUpAmount) < 10000 || topping}
              className="w-full bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-400 hover:to-yellow-500 text-black py-3 rounded-xl font-vazir text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {topping ? (
                <>
                  <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                  در حال انتقال به درگاه...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z" />
                  </svg>
                  پرداخت با زرین‌پال
                </>
              )}
            </button>

            <p className="text-[10px] text-gray-600 font-vazir mt-2 text-center">
              حداقل مبلغ: ۱۰,۰۰۰ ریال • درگاه امن زرین‌پال
            </p>
          </div>

          {/* Pricing info + sync cost */}
          <div className="glass-card rounded-2xl p-5">
            <h2 className="text-base font-bold font-iransans mb-4 text-gradient-candy">هزینه سینک اینستاگرام</h2>

            <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-4 mb-4">
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-4 h-4 text-pink-400" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069z" />
                </svg>
                <span className="text-xs text-gray-300 font-vazir">هزینه هر درخواست سینک</span>
              </div>
              <p className="text-xl font-black text-white font-iransans">
                ۱,۲۰۰ <span className="text-sm font-normal text-gray-400">ریال</span>
              </p>
              <p className="text-[10px] text-gray-600 font-vazir mt-1">
                هر پست اینستاگرام ≈ ۱ درخواست API
              </p>
            </div>

            {pricing.length > 0 && (
              <>
                <h3 className="text-xs font-bold text-gray-400 font-vazir mb-2">تعرفه آپلود فایل</h3>
                <div className="space-y-1.5">
                  {pricing.map((tier, i) => (
                    <div key={i} className="flex items-center justify-between p-2.5 bg-white/[0.02] rounded-xl">
                      <span className="text-[11px] text-gray-300 font-vazir">{tier.label}</span>
                      <span className="text-[11px] text-sky-400 font-iransans font-bold">
                        <Num value={tier.pricePerMB} context="tabular" /> ریال/MB
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Transactions */}
        <div className="glass-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold font-iransans text-gradient-aurora">تاریخچه تراکنش‌ها</h2>
            <span className="text-xs text-gray-500 font-vazir"><Num value={total} context="prose" /> تراکنش</span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1,2,3].map(i => <div key={i} className="h-14 bg-white/[0.03] rounded-xl animate-pulse" />)}
            </div>
          ) : transactions.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-4xl mb-2"><Icon name="Inbox" aria-hidden /></div>
              <p className="font-vazir text-sm">هنوز تراکنشی ثبت نشده</p>
              <p className="font-vazir text-xs text-gray-600 mt-1">بعد از شارژ کیف پول، تراکنش‌ها اینجا نمایش داده می‌شوند</p>
            </div>
          ) : (
            <div className="space-y-2">
              {transactions.map(tx => (
                <div key={tx._id} className="flex items-center gap-3 p-3 bg-white/[0.02] rounded-xl hover:bg-white/[0.04] transition-colors">
                  <span className="text-xl">{txIcon(tx.type)}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-xs font-iransans truncate">{tx.description || txLabel(tx.type)}</p>
                    <p className="text-gray-500 text-[10px] font-vazir mt-0.5">
                      {new Date(tx.createdAt).toLocaleDateString('fa-IR')}
                      {tx.fileSizeBytes && ` · ${(tx.fileSizeBytes / 1024 / 1024).toFixed(1)} MB`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-bold font-iransans ${txColor(tx.type)}`}>
                      {tx.type === 'charge' ? '-' : '+'}<Num value={tx.amount} context="tabular" />
                    </p>
                    <p className="text-[10px] text-gray-600 font-vazir"><Num value={tx.balanceAfter} context="tabular" /></p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
    </div>
  );
}

export default function WalletPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0a0a12]" />}>
      <WalletPageInner />
    </Suspense>
  );
}
