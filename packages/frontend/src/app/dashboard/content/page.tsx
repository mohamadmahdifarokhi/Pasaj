'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback, useRef } from 'react';

import InstaVideoPlayer from '../../../components/InstaVideoPlayer';
import { Icon } from '../../../components/ui/Icon';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface ContentItem {
  id?: string;
  _id?: string;
  type: string;
  title?: string;
  description?: string;
  status: string;
  visibility: string;
  source?: string;
  /** API returns media as object with thumbnail/original */
  media?: {
    thumbnail?: string;
    original?: { url?: string; cdnUrl?: string };
  } | Array<{ url: string; type: string; thumbnail?: string }>;
  products?: Array<{ productId: string; name?: string }>;
  createdAt: string;
  metadata?: { size?: number };
}

interface Product {
  _id: string;
  name: string;
  price: number;
  images?: string[];
  category?: string;
}

interface WalletInfo {
  balance: number;
  totalCharged: number;
}

/** Product link modal */
function LinkProductModal({
  contentId,
  currentProducts,
  onClose,
  onLinked,
}: {
  contentId: string;
  currentProducts: Array<{ productId: string; name?: string }>;
  onClose: () => void;
  onLinked: () => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [linking, setLinking] = useState(false);
  const [selected, setSelected] = useState<string[]>(currentProducts.map(p => p.productId));
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newLink, setNewLink] = useState('');
  const [creating, setCreating] = useState(false);

  const getCsrfToken = () =>
    document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';

  const searchProducts = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/products?limit=20&q=${encodeURIComponent(q)}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || data.items || []);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { searchProducts(''); }, [searchProducts]);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const body: any = {
        name: newName.trim(),
        price: parseInt(newPrice) || 0,
        description: newName.trim(),
        category: 'عمومی',
        status: 'active',
      };
      if (newLink.trim()) {
        body.purchaseLinks = [{ label: 'خرید', url: newLink.trim(), platform: 'other' }];
      }
      const res = await fetch(`${API}/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCsrfToken() },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      if (res.ok) {
        const data = await res.json();
        const newId = data._id || data.id || data.product?._id;
        if (newId) setSelected(prev => [...prev, newId]);
        setShowCreate(false);
        setNewName(''); setNewPrice(''); setNewLink('');
        searchProducts(query);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || 'خطا در ساخت محصول');
      }
    } catch { alert('خطا در اتصال'); }
    finally { setCreating(false); }
  };

  const handleSave = async () => {
    setLinking(true);
    try {
      const csrf = getCsrfToken();
      for (const productId of selected) {
        if (!currentProducts.find(p => p.productId === productId)) {
          await fetch(`${API}/products/${productId}/link`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
            credentials: 'include',
            body: JSON.stringify({ contentId }),
          });
        }
      }
      onLinked();
      onClose();
    } catch { /* silent */ }
    finally { setLinking(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" dir="rtl">
      <div className="bg-[#0c1826] border border-white/10 rounded-2xl w-full max-w-md shadow-2xl">
        <div className="p-5 border-b border-white/[0.07] flex items-center justify-between">
          <h3 className="text-white font-bold font-iransans">لینک کردن به محصول</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">✕</button>
        </div>
        <div className="p-5">
          <input
            type="text"
            value={query}
            onChange={e => { setQuery(e.target.value); searchProducts(e.target.value); }}
            placeholder="جستجوی محصول..."
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-500 font-vazir text-sm outline-none focus:border-sky-500 mb-4"
          />
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {loading ? (
              <div className="text-center py-4 text-gray-400 font-vazir text-sm">در حال بارگذاری...</div>
            ) : products.length === 0 ? (
              <div className="text-center py-4 text-gray-500 font-vazir text-sm">محصولی یافت نشد — از پایین محصول جدید بسازید</div>
            ) : products.map(p => (
              <label key={p._id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.includes(p._id)}
                  onChange={e => setSelected(prev => e.target.checked ? [...prev, p._id] : prev.filter(id => id !== p._id))}
                  className="w-4 h-4 accent-sky-500"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-iransans truncate">{p.name}</p>
                  <p className="text-gray-400 text-xs font-vazir">{p.price?.toLocaleString('fa-IR')} ریال</p>
                </div>
              </label>
            ))}
          </div>

          {/* Create new product inline */}
          <div className="mt-4 border-t border-white/[0.07] pt-4">
            {!showCreate ? (
              <button onClick={() => setShowCreate(true)}
                className="w-full py-2.5 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs font-vazir transition-colors">
                + ساخت محصول جدید
              </button>
            ) : (
              <div className="space-y-3">
                <p className="text-gray-400 text-xs font-vazir">محصول جدید:</p>
                <input type="text" value={newName} onChange={e => setNewName(e.target.value)}
                  placeholder="نام محصول *" className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-sm font-vazir outline-none focus:border-emerald-500 placeholder-gray-600" />
                <input type="number" value={newPrice} onChange={e => setNewPrice(e.target.value)}
                  placeholder="قیمت (ریال)" className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-sm font-vazir outline-none focus:border-emerald-500 placeholder-gray-600" dir="ltr" />
                <input type="url" value={newLink} onChange={e => setNewLink(e.target.value)}
                  placeholder="لینک خرید (دیجیکالا، سایت شخصی، ...)" className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-sm font-vazir outline-none focus:border-emerald-500 placeholder-gray-600" dir="ltr" />
                <div className="flex gap-2">
                  <button onClick={handleCreate} disabled={!newName.trim() || creating}
                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-vazir transition-colors disabled:opacity-50">
                    {creating ? '...' : 'ساخت'}
                  </button>
                  <button onClick={() => setShowCreate(false)}
                    className="px-3 py-2 bg-white/5 hover:bg-white/10 text-gray-400 rounded-lg text-xs font-vazir transition-colors">لغو</button>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="p-5 border-t border-white/[0.07] flex gap-3">
          <button
            onClick={handleSave}
            disabled={linking || selected.length === 0}
            className="flex-1 bg-sky-600 hover:bg-sky-500 text-white py-2.5 rounded-xl font-vazir text-sm transition-colors disabled:opacity-50"
          >
            {linking ? 'در حال ذخیره...' : `ذخیره (${selected.length} محصول)`}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-vazir text-sm transition-colors">
            انصراف
          </button>
        </div>
      </div>
    </div>
  );
}

/** Upload modal for standard subscribers */
function UploadModal({
  onClose,
  onUploaded,
  walletBalance,
}: {
  onClose: () => void;
  onUploaded: () => void;
  walletBalance: number;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [costPreview, setCostPreview] = useState<{ cost: number; tier: string } | null>(null);
  const [uploadType, setUploadType] = useState<'direct' | 'integration'>('direct');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (f: File) => {
    setFile(f);
    if (uploadType === 'integration') {
      try {
        const res = await fetch(`${API}/wallet/preview-cost?sizeBytes=${f.size}`, { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          setCostPreview({ cost: data.cost, tier: data.tier });
        }
      } catch { /* silent */ }
    }
  };

  const handleUpload = async () => {
    if (!file || !title.trim()) return;
    setUploading(true);
    setProgress(0);
    try {
      // Step 1: Initiate upload session
      const initRes = await fetch(`${API}/upload/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ filename: file.name, fileSize: file.size, mimeType: file.type }),
      });
      if (!initRes.ok) throw new Error('خطا در شروع آپلود');
      const { sessionId } = await initRes.json();

      // Step 2: Upload chunks
      const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB
      const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
      for (let i = 0; i < totalChunks; i++) {
        const chunk = file.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        const formData = new FormData();
        formData.append('chunk', chunk);
        await fetch(`${API}/upload/chunk/${sessionId}/${i}`, {
          method: 'POST',
          credentials: 'include',
          body: formData,
        });
        setProgress(Math.round(((i + 1) / totalChunks) * 90));
      }

      // Step 3: Complete
      await fetch(`${API}/upload/complete/${sessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ title }),
      });
      setProgress(100);
      setTimeout(() => { onUploaded(); onClose(); }, 500);
    } catch (err: any) {
      alert(err.message || 'خطا در آپلود');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" dir="rtl">
      <div className="bg-[#0c1826] border border-white/10 rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="p-5 border-b border-white/[0.07] flex items-center justify-between">
          <h3 className="text-white font-bold font-iransans">آپلود محتوا</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">✕</button>
        </div>
        <div className="p-5 space-y-4">
          {/* Upload type */}
          <div className="flex gap-2">
            <button
              onClick={() => setUploadType('direct')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-vazir transition-all ${uploadType === 'direct' ? 'bg-sky-600 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
            >
              آپلود مستقیم (رایگان)
            </button>
            <button
              onClick={() => setUploadType('integration')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-vazir transition-all ${uploadType === 'integration' ? 'bg-violet-600 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
            >
              از طریق اینتگریشن
            </button>
          </div>

          {uploadType === 'integration' && (
            <div className="bg-violet-500/10 border border-violet-500/20 rounded-xl p-3 text-xs text-violet-300 font-vazir">
              هزینه آپلود از کیف پول کسر می‌شود. موجودی: {walletBalance.toLocaleString('fa-IR')} ریال
            </div>
          )}

          {/* Title */}
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="عنوان محتوا..."
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-500 font-vazir text-sm outline-none focus:border-sky-500"
          />

          {/* File picker */}
          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-white/10 hover:border-sky-500/50 rounded-xl p-8 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={e => e.target.files?.[0] && handleFileChange(e.target.files[0])}
            />
            {file ? (
              <div>
                <p className="text-white font-iransans text-sm">{file.name}</p>
                <p className="text-gray-400 text-xs font-vazir mt-1">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
              </div>
            ) : (
              <div>
                <div className="text-4xl mb-2"><Icon name="Folder" aria-hidden /></div>
                <p className="text-gray-400 font-vazir text-sm">کلیک کنید یا فایل را اینجا بکشید</p>
                <p className="text-gray-600 text-xs font-vazir mt-1">تصویر یا ویدیو</p>
              </div>
            )}
          </div>

          {/* Cost preview */}
          {costPreview && uploadType === 'integration' && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
              <p className="text-amber-300 text-xs font-vazir">
                هزینه تخمینی: <strong>{costPreview.cost.toLocaleString('fa-IR')} ریال</strong> ({costPreview.tier})
              </p>
            </div>
          )}

          {/* Progress */}
          {uploading && (
            <div>
              <div className="flex justify-between text-xs text-gray-400 font-vazir mb-1">
                <span>در حال آپلود...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-sky-500 transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
        </div>
        <div className="p-5 border-t border-white/[0.07] flex gap-3">
          <button
            onClick={handleUpload}
            disabled={!file || !title.trim() || uploading}
            className="flex-1 bg-sky-600 hover:bg-sky-500 text-white py-2.5 rounded-xl font-vazir text-sm transition-colors disabled:opacity-50"
          >
            {uploading ? 'در حال آپلود...' : 'آپلود'}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 rounded-xl font-vazir text-sm transition-colors">
            انصراف
          </button>
        </div>
      </div>
    </div>
  );
}

/** Instagram Sync Panel */
function InstagramSyncPanel({ username, onSynced }: { username: string; onSynced: () => void }) {
  const [postCount, setPostCount] = useState(20);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<{
    success: boolean;
    message: string;
    errorCode?: string;
    imported?: number;
    updated?: number;
    totalCostIRR?: number;
    requestsUsed?: number;
  } | null>(null);
  const [igVerified, setIgVerified] = useState(false);
  const [igUsername, setIgUsername] = useState('');
  // Change username mode
  const [changingUsername, setChangingUsername] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [changingLoading, setChangingLoading] = useState(false);
  // Background job progress
  const [jobId, setJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState<{
    status: string;
    totalPosts: number;
    processedPosts: number;
    importedPosts: number;
    updatedPosts: number;
    errorPosts: number;
    requestsUsed: number;
    totalCostIRR: number;
    percentage: number;
    progressLog: Array<{ title: string; action: string; cost: number }>;
    errorMessage?: string;
  } | null>(null);
  const pollRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadIgStatus();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const loadIgStatus = async () => {
    try {
      const res = await fetch(`${API}/auth/me`, { credentials: 'include' });
      if (res.ok) {
        const me = await res.json();
        if (me.instagram?.username) {
          setIgUsername(me.instagram.username);
          setIgVerified(me.instagram.verified === true);
          return;
        }
      }
    } catch {}
    try {
      const saved = JSON.parse(localStorage.getItem('ig_verification') || 'null');
      if (saved?.instagramUsername) {
        setIgUsername(saved.instagramUsername);
        setIgVerified(saved.step === 'verified');
      }
    } catch {}
  };

  const pollProgress = async (id: string) => {
    try {
      const res = await fetch(`${API}/api/imports/sync/progress/${id}`, { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.success) return;

      setProgress({
        status: data.status,
        totalPosts: data.totalPosts || 0,
        processedPosts: data.processedPosts || 0,
        importedPosts: data.importedPosts || 0,
        updatedPosts: data.updatedPosts || 0,
        errorPosts: data.errorPosts || 0,
        requestsUsed: data.requestsUsed || 0,
        totalCostIRR: data.totalCostIRR || 0,
        percentage: data.percentage || 0,
        progressLog: data.progressLog || [],
        errorMessage: data.errorMessage,
      });

      // Stop polling when done
      if (data.status === 'completed' || data.status === 'failed') {
        if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
        setSyncing(false);
        if (data.status === 'completed') {
          setSyncResult({
            success: true,
            message: `سینک کامل شد: ${data.importedPosts} جدید، ${data.updatedPosts} آپدیت`,
            imported: data.importedPosts,
            updated: data.updatedPosts,
            totalCostIRR: data.totalCostIRR,
            requestsUsed: data.requestsUsed,
          });
          setTimeout(() => { onSynced(); }, 2000);
        } else {
          setSyncResult({ success: false, message: data.errorMessage || 'خطا در سینک' });
        }
      }
    } catch { /* silent */ }
  };

  const handleSync = async () => {
    setSyncing(true);
    setSyncResult(null);
    setProgress(null);
    setJobId(null);
    try {
      const csrf = document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';
      const res = await fetch(`${API}/api/imports/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
        credentials: 'include',
        body: JSON.stringify({ instagramUsername: igUsername, maxPosts: postCount }),
      });
      const data = await res.json();

      if (data.errorCode === 'PRIVATE_OR_EMPTY') {
        setSyncResult({ success: false, errorCode: 'PRIVATE_OR_EMPTY', message: data.message });
        setSyncing(false);
      } else if (data.errorCode === 'INSUFFICIENT_BALANCE') {
        setSyncResult({ success: false, errorCode: 'INSUFFICIENT_BALANCE', message: data.message });
        setSyncing(false);
      } else if (data.success && data.jobId) {
        // Background job started — poll for progress
        setJobId(data.jobId);
        setProgress({ status: 'queued', totalPosts: 0, processedPosts: 0, importedPosts: 0, updatedPosts: 0, errorPosts: 0, requestsUsed: 0, totalCostIRR: 0, percentage: 0, progressLog: [] });
        // Start polling every 2 seconds
        pollRef.current = setInterval(() => pollProgress(data.jobId), 2000);
      } else if (!data.success) {
        setSyncResult({ success: false, message: data.message || 'خطا در سینک' });
        setSyncing(false);
      }
    } catch (err: any) {
      setSyncResult({ success: false, message: `خطا: ${err.message}` });
      setSyncing(false);
    }
  };

  const handleChangeUsername = async () => {
    const newIg = newUsername.replace('@', '').trim();
    if (!newIg) return;
    setChangingLoading(true);
    try {
      const csrf = document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';

      // Call the change-username endpoint — resets verification + creates new request in DB
      const res = await fetch(`${API}/auth/verification/change-username`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
        credentials: 'include',
        body: JSON.stringify({ instagramUsername: newIg }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        // Update localStorage with new state
        localStorage.setItem('ig_verification', JSON.stringify({
          step: 'send_dm',
          instagramUsername: newIg,
          code: data.verificationCode || '',
          requestId: data.requestId,
        }));
        setIgUsername(newIg);
        setIgVerified(false);
        setChangingUsername(false);
        setNewUsername('');
        setSyncResult(null);
        // Redirect to verification page to send DM
        window.location.href = '/dashboard/instagram';
      } else {
        setSyncResult({
          success: false,
          message: data.message || 'خطا در تغییر نام کاربری',
        });
        setChangingLoading(false);
      }
    } catch (err: any) {
      setSyncResult({ success: false, message: `خطا: ${err.message}` });
      setChangingLoading(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-pink-500/10 to-purple-500/10 border border-pink-500/20 rounded-2xl p-5 mb-6">
      <div className="flex items-start gap-4" dir="rtl">
        {/* Icon */}
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 via-purple-500 to-orange-400 flex items-center justify-center flex-none">
          <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
          </svg>
        </div>

        <div className="flex-1 min-w-0">
          {/* Header row */}
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="text-white font-bold font-iransans text-sm">سینک از اینستاگرام</p>
            {igUsername && (
              <span className="text-xs text-pink-300 font-vazir bg-pink-500/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                @{igUsername}
                {/* Change username button */}
                <button
                  onClick={() => { setChangingUsername(v => !v); setNewUsername(''); setSyncResult(null); }}
                  className="text-pink-400 hover:text-white transition-colors ms-1"
                  title="تغییر نام کاربری"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </button>
              </span>
            )}
            {igVerified && <span className="text-xs text-emerald-400 font-vazir">✓ تایید شده</span>}
          </div>

          {/* Change username form */}
          {changingUsername && (
            <div className="mb-4 p-3 bg-white/[0.04] border border-white/10 rounded-xl">
              <p className="text-gray-400 text-xs font-vazir mb-2">نام کاربری اینستاگرام جدید را وارد کنید:</p>
              <div className="flex gap-2">
                <div className="flex-1 flex items-center gap-1.5 bg-black/30 border border-white/10 rounded-lg px-3 py-2 focus-within:border-pink-500/60 transition-colors">
                  <span className="text-gray-500 text-sm font-bold">@</span>
                  <input
                    type="text"
                    value={newUsername}
                    onChange={e => setNewUsername(e.target.value.replace('@', ''))}
                    onKeyDown={e => { if (e.key === 'Enter') handleChangeUsername(); }}
                    placeholder="username"
                    className="flex-1 bg-transparent text-white text-xs font-vazir outline-none placeholder-gray-600"
                    dir="ltr"
                    autoFocus
                  />
                </div>
                <button
                  onClick={handleChangeUsername}
                  disabled={!newUsername.trim() || changingLoading}
                  className="px-3 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-lg text-xs font-vazir font-bold transition-colors disabled:opacity-50"
                >
                  {changingLoading ? '...' : 'تغییر'}
                </button>
                <button
                  onClick={() => { setChangingUsername(false); setNewUsername(''); }}
                  className="px-3 py-2 bg-white/5 hover:bg-white/10 text-gray-400 rounded-lg text-xs font-vazir transition-colors"
                >
                  انصراف
                </button>
              </div>
              <p className="text-gray-600 text-[10px] font-vazir mt-1.5">
                با تغییر نام کاربری، نیاز به تایید مجدد ادمین دارید.
              </p>
            </div>
          )}

          {/* Private profile error — special UI */}
          {syncResult?.errorCode === 'PRIVATE_OR_EMPTY' && (
            <div className="mb-4 bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <span className="text-2xl flex-none"><Icon name="Lock" aria-hidden /></span>
                <div className="flex-1">
                  <p className="text-amber-300 font-bold font-iransans text-sm mb-1">
                    پروفایل @{igUsername} خصوصی است
                  </p>
                  <p className="text-gray-400 font-vazir text-xs leading-relaxed mb-3">
                    برای سینک پست‌ها، پروفایل اینستاگرام باید عمومی (Public) باشد.
                    یکی از گزینه‌های زیر را انتخاب کنید:
                  </p>
                  <div className="space-y-2">
                    {/* Option 1: Make public */}
                    <a
                      href="https://www.instagram.com/accounts/privacy_and_security/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 w-full px-3 py-2.5 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs font-vazir transition-colors"
                    >
                      <svg className="w-4 h-4 flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
                      </svg>
                      پروفایل را عمومی کنید (در اینستاگرام) ← سپس دوباره سینک کنید
                    </a>
                    {/* Option 2: Change username */}
                    <button
                      onClick={() => { setChangingUsername(true); setSyncResult(null); }}
                      className="flex items-center gap-2 w-full px-3 py-2.5 bg-pink-600/20 hover:bg-pink-600/30 border border-pink-500/30 text-pink-300 rounded-xl text-xs font-vazir transition-colors"
                    >
                      <svg className="w-4 h-4 flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                      تغییر نام کاربری اینستاگرام به یک پروفایل عمومی دیگر
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Insufficient balance error — special UI */}
          {syncResult?.errorCode === 'INSUFFICIENT_BALANCE' && (
            <div className="mb-4 bg-red-500/10 border border-red-500/30 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <span className="text-2xl flex-none"><Icon name="DollarSign" aria-hidden /></span>
                <div className="flex-1">
                  <p className="text-red-300 font-bold font-iransans text-sm mb-1">
                    موجودی کیف پول کافی نیست
                  </p>
                  <p className="text-gray-400 font-vazir text-xs leading-relaxed mb-3">
                    {syncResult.message}
                  </p>
                  <a
                    href="/dashboard/wallet"
                    className="flex items-center gap-2 w-full px-3 py-2.5 bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/30 text-sky-300 rounded-xl text-xs font-vazir transition-colors"
                  >
                    <svg className="w-4 h-4 flex-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                    شارژ کیف پول ←
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Normal state */}
          {!igUsername ? (
            <a href="/dashboard/instagram"
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white rounded-xl text-xs font-vazir font-bold transition-all">
              ابتدا اینستاگرام را متصل کنید ←
            </a>
          ) : !changingUsername && (
            <div className="flex items-center gap-3 flex-wrap">
              {/* Post count */}
              <div className="flex items-center gap-2 bg-black/30 border border-white/10 rounded-xl px-3 py-2">
                <span className="text-gray-400 text-xs font-vazir">تعداد پست:</span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPostCount(Math.max(5, postCount - 5))}
                    className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm flex items-center justify-center">−</button>
                  <span className="text-white font-bold font-iransans text-sm w-8 text-center">{postCount}</span>
                  <button onClick={() => setPostCount(Math.min(100, postCount + 5))}
                    className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm flex items-center justify-center">+</button>
                </div>
              </div>
              {[10, 20, 50].map(n => (
                <button key={n} onClick={() => setPostCount(n)}
                  className={`px-3 py-2 rounded-xl text-xs font-vazir transition-all ${postCount === n ? 'bg-pink-600 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}>
                  {n} پست
                </button>
              ))}
              {/* Sync button */}
              <button onClick={handleSync} disabled={syncing}
                className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white rounded-xl text-xs font-vazir font-bold transition-all disabled:opacity-50">
                {syncing ? (
                  <><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />در حال سینک...</>
                ) : (
                  <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>سینک {postCount} پست آخر</>
                )}
              </button>
            </div>
          )}

          {/* ── Background sync progress ── */}
          {syncing && progress && (
            <div className="mt-4 bg-black/30 border border-white/10 rounded-xl p-4">
              {/* Progress bar */}
              <div className="flex items-center justify-between text-xs text-gray-400 font-vazir mb-2">
                <span>
                  {progress.status === 'queued' ? 'در صف...' : progress.status === 'running' ? 'در حال سینک...' : 'تکمیل شد'}
                </span>
                <span>{progress.percentage}%</span>
              </div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden mb-3">
                <div className="h-full bg-gradient-to-r from-pink-500 to-purple-500 transition-all duration-500" style={{ width: `${progress.percentage}%` }} />
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-4 gap-2 mb-3">
                <div className="text-center">
                  <p className="text-white font-bold font-iransans text-sm">{progress.processedPosts}/{progress.totalPosts || '?'}</p>
                  <p className="text-gray-500 text-[10px] font-vazir">پردازش شده</p>
                </div>
                <div className="text-center">
                  <p className="text-emerald-400 font-bold font-iransans text-sm">{progress.importedPosts}</p>
                  <p className="text-gray-500 text-[10px] font-vazir">جدید</p>
                </div>
                <div className="text-center">
                  <p className="text-sky-400 font-bold font-iransans text-sm">{progress.updatedPosts}</p>
                  <p className="text-gray-500 text-[10px] font-vazir">آپدیت</p>
                </div>
                <div className="text-center">
                  <p className="text-amber-400 font-bold font-iransans text-sm">{progress.totalCostIRR.toLocaleString('fa-IR')}</p>
                  <p className="text-gray-500 text-[10px] font-vazir">ریال هزینه</p>
                </div>
              </div>

              {/* Recent progress log */}
              {progress.progressLog.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1 border-t border-white/[0.06] pt-2">
                  {progress.progressLog.slice(-8).reverse().map((entry, i) => (
                    <div key={i} className="flex items-center gap-2 text-[11px] font-vazir">
                      <span className={`w-1.5 h-1.5 rounded-full flex-none ${
                        entry.action === 'imported' ? 'bg-emerald-400' :
                        entry.action === 'updated' ? 'bg-sky-400' :
                        entry.action === 'error' ? 'bg-red-400' : 'bg-gray-500'
                      }`} />
                      <span className="text-gray-300 truncate flex-1">{entry.title || 'پست'}</span>
                      <span className={`flex-none ${
                        entry.action === 'imported' ? 'text-emerald-400' :
                        entry.action === 'updated' ? 'text-sky-400' :
                        entry.action === 'error' ? 'text-red-400' : 'text-gray-500'
                      }`}>
                        {entry.action === 'imported' ? 'جدید' : entry.action === 'updated' ? 'آپدیت' : entry.action === 'error' ? 'خطا' : 'رد شد'}
                      </span>
                      {entry.cost > 0 && <span className="text-gray-600 flex-none">{entry.cost.toLocaleString('fa-IR')} ﷼</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Success/generic error result */}
          {syncResult && syncResult.errorCode !== 'PRIVATE_OR_EMPTY' && (
            <div className={`mt-3 px-4 py-2.5 rounded-xl text-xs font-vazir ${
              syncResult.success
                ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300'
                : 'bg-red-500/10 border border-red-500/20 text-red-300'
            }`}>
              <p>{syncResult.message}</p>
              {syncResult.success && syncResult.totalCostIRR !== undefined && syncResult.totalCostIRR > 0 && (
                <p className="mt-1 text-gray-400">
                  هزینه: {syncResult.totalCostIRR.toLocaleString('fa-IR')} ریال ({syncResult.requestsUsed} ریکوئست)
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Edit Content Modal */
function EditContentModal({
  item,
  onClose,
  onSaved,
}: {
  item: ContentItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(item.title || '');
  const [description, setDescription] = useState(item.description || '');
  const [visibility, setVisibility] = useState(item.visibility || 'public');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const contentId = item.id || item._id || '';

  const getCsrfToken = () =>
    document.cookie.split('; ').find(r => r.startsWith('csrf_token='))?.split('=')[1] || '';

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${API}/content/${contentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCsrfToken() },
        credentials: 'include',
        body: JSON.stringify({ title, description, visibility }),
      });
      if (res.ok) {
        onSaved();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.message || 'خطا در ذخیره');
      }
    } catch { alert('خطا در اتصال'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!confirm('آیا مطمئنید؟ این عمل قابل بازگشت نیست.')) return;
    setDeleting(true);
    try {
      await fetch(`${API}/content/${contentId}`, {
        method: 'DELETE',
        headers: { 'x-csrf-token': getCsrfToken() },
        credentials: 'include',
      });
      onSaved();
    } catch { alert('خطا'); }
    finally { setDeleting(false); }
  };

  // Get thumbnail
  const m = item.media as any;
  const thumb = Array.isArray(m) ? (m[0]?.thumbnail || m[0]?.url) : (m?.thumbnail || m?.original?.url);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" dir="rtl" onClick={onClose}>
      <div className="bg-[#0c1826] border border-white/10 rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        {/* Header with media preview */}
        <div className="relative">
          {thumb && (
            <div className="h-48 bg-black overflow-hidden rounded-t-2xl">
              {item.type === 'video' && (m?.original?.url || m?.original?.cdnUrl) ? (
                <InstaVideoPlayer
                  src={m?.original?.url || m?.original?.cdnUrl}
                  poster={m?.thumbnail}
                  className="w-full h-full"
                />
              ) : (
                <img src={thumb} alt="" className="w-full h-full object-cover" />
              )}
            </div>
          )}
          <button onClick={onClose} className="absolute top-3 start-3 w-8 h-8 bg-black/60 hover:bg-black/80 rounded-full flex items-center justify-center text-white text-sm">✕</button>
          <div className="absolute top-3 end-3 flex gap-2">
            <span className="text-[10px] bg-black/60 text-white px-2 py-1 rounded-full font-vazir">{item.type === 'video' ? '🎬 ویدیو' : '🖼 تصویر'}</span>
            {item.source === 'instagram' && <span className="text-[10px] bg-pink-500/80 text-white px-2 py-1 rounded-full font-vazir">اینستاگرام</span>}
          </div>
        </div>

        <div className="p-5 space-y-4">
          {/* Title */}
          <div>
            <label className="text-gray-400 text-xs font-vazir mb-1.5 block">عنوان</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500"
              placeholder="عنوان محتوا..."
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-gray-400 text-xs font-vazir mb-1.5 block">توضیحات</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={4}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-gray-600 font-vazir text-sm outline-none focus:border-sky-500 resize-none"
              placeholder="توضیحات محتوا..."
            />
          </div>

          {/* Visibility */}
          <div>
            <label className="text-gray-400 text-xs font-vazir mb-1.5 block">نمایش</label>
            <div className="flex gap-2">
              {[
                { v: 'public', l: 'عمومی', icon: '🌐' },
                { v: 'unlisted', l: 'پنهان', icon: '🔗' },
                { v: 'private', l: 'خصوصی', icon: '🔒' },
              ].map(o => (
                <button key={o.v} onClick={() => setVisibility(o.v)}
                  className={`flex-1 py-2 rounded-xl text-xs font-vazir transition-all ${visibility === o.v ? 'bg-sky-600 text-white' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}>
                  {o.icon} {o.l}
                </button>
              ))}
            </div>
          </div>

          {/* Info */}
          <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 space-y-1">
            <p className="text-gray-500 text-[11px] font-vazir">تاریخ انتشار: {new Date(item.createdAt).toLocaleDateString('fa-IR')}</p>
            {item.source === 'instagram' && (
              <p className="text-pink-400/60 text-[11px] font-vazir">⚠ تغییرات شما در سینک بعدی حفظ می‌شود</p>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="p-5 border-t border-white/[0.07] flex gap-3">
          <button onClick={handleSave} disabled={saving}
            className="flex-1 bg-sky-600 hover:bg-sky-500 text-white py-2.5 rounded-xl font-vazir text-sm transition-colors disabled:opacity-50">
            {saving ? 'در حال ذخیره...' : '💾 ذخیره تغییرات'}
          </button>
          <button onClick={handleDelete} disabled={deleting}
            className="px-4 py-2.5 bg-red-600/20 hover:bg-red-600/40 text-red-400 rounded-xl font-vazir text-xs transition-colors disabled:opacity-50"><Icon name="Trash2" aria-hidden /></button>
        </div>
      </div>
    </div>
  );
}

export default function ContentPage() {
  const router = useRouter();
  const [content, setContent] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [linkingContent, setLinkingContent] = useState<ContentItem | null>(null);
  const [editingContent, setEditingContent] = useState<ContentItem | null>(null);
  const [walletInfo, setWalletInfo] = useState<WalletInfo>({ balance: 0, totalCharged: 0 });
  const [unlinkedCount, setUnlinkedCount] = useState(0);
  const [showUnlinkedBanner, setShowUnlinkedBanner] = useState(false);

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) { router.push('/login'); return; }
    const user = JSON.parse(sessionStorage.getItem('user') || '{}');
    setUsername(user.username || '');
    loadContent(user.username || '');
    loadWallet();
  }, [router]);

  const loadWallet = async () => {
    try {
      const res = await fetch(`${API}/wallet`, { credentials: 'include' });
      if (res.ok) setWalletInfo(await res.json());
    } catch { /* silent */ }
  };

  const loadContent = useCallback(async (uname: string) => {
    if (!uname) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API}/content/user/${uname}?limit=50`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        const items: ContentItem[] = data.content || data.items || [];
        setContent(items);
        // Count unlinked content (only count items that are ready and public)
        const unlinked = items.filter(i => i.status === 'ready' && (!i.products || i.products.length === 0)).length;
        setUnlinkedCount(unlinked);
        if (unlinked > 0 && unlinked < items.length) setShowUnlinkedBanner(true);
      }
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, []);

  const statusLabel = (s: string) => ({ processing: 'در حال پردازش', ready: 'آماده', failed: 'خطا' }[s] || s);
  const statusColor = (s: string) => ({ processing: 'bg-amber-500/20 text-amber-400', ready: 'bg-emerald-500/20 text-emerald-400', failed: 'bg-red-500/20 text-red-400' }[s] || 'bg-gray-500/20 text-gray-400');
  const typeIcon = (t: string) => ({ image: '🖼', video: '🎬', story: '📖' }[t] || '📄');
  const sourceLabel = (s?: string) => ({ upload: 'آپلود مستقیم', instagram: 'اینستاگرام', scrape: 'اسکرپ' }[s || ''] || s || '');

  return (
    <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-black font-iransans text-gradient-candy">محتوا</h1>
            <p className="text-gray-400 text-sm font-vazir mt-1">مدیریت پست‌ها و محتوای شما</p>
          </div>
          <div className="flex items-center gap-3">
            {/* Wallet balance */}
            <div className="bg-gradient-to-r from-fuchsia-500/15 to-purple-500/15 border border-fuchsia-500/25 rounded-xl px-3 py-2 text-xs text-fuchsia-200 font-vazir">
              💰 {walletInfo.balance.toLocaleString('fa-IR')} ریال
            </div>
            <button
              onClick={() => setShowUpload(true)}
              className="flex items-center gap-2 btn-insta text-white px-4 py-2.5 rounded-xl font-vazir text-sm transition-colors shadow-lg shadow-pink-500/30"
            >
              <span>+</span> آپلود محتوا
            </button>
          </div>
        </div>

        {/* Unlinked content banner */}
        {showUnlinkedBanner && unlinkedCount > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 mb-6 flex items-start gap-4">
            <span className="text-2xl flex-shrink-0"><Icon name="AlertTriangle" aria-hidden /></span>
            <div className="flex-1">
              <p className="text-amber-300 font-bold font-iransans text-sm mb-1">
                {unlinkedCount} محتوا به محصولی لینک نشده‌اند
              </p>
              <p className="text-gray-400 font-vazir text-xs leading-relaxed">
                توصیه می‌شود هر محتوا را به یک محصول لینک کنید تا بازدیدکنندگان بتوانند محصولات را مستقیماً خریداری کنند.
              </p>
            </div>
            <button onClick={() => setShowUnlinkedBanner(false)} className="text-gray-500 hover:text-white text-sm">✕</button>
          </div>
        )}

        {/* Instagram Sync Panel */}
        <InstagramSyncPanel username={username} onSynced={() => loadContent(username)} />

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {[1,2,3,4,5,6].map(i => <div key={i} className="bg-[#0c1826] border border-white/[0.07] rounded-2xl aspect-square animate-pulse" />)}
          </div>
        ) : content.length === 0 ? (
          <div className="bg-[#0c1826] border border-white/[0.07] rounded-2xl p-12 text-center">
            <div className="text-5xl mb-4"><Icon name="Inbox" aria-hidden /></div>
            <p className="text-gray-400 font-vazir mb-4">هنوز محتوایی بارگذاری نشده</p>
            <button
              onClick={() => setShowUpload(true)}
              className="bg-sky-600 hover:bg-sky-500 text-white px-6 py-2.5 rounded-xl font-vazir text-sm transition-colors"
            >
              اولین محتوا را آپلود کنید
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {content.map((item, index) => {
              const itemKey = item.id || item._id || `item-${index}`;
              const isUnlinked = !item.products || item.products.length === 0;
              return (
                <div key={itemKey} className={`bg-[#0c1826] border rounded-2xl overflow-hidden transition-colors group cursor-pointer ${isUnlinked ? 'border-amber-500/30 hover:border-amber-400/50' : 'border-white/[0.07] hover:border-white/15'}`}
                onClick={() => setEditingContent(item)}>
                  {/* Media preview */}
                  <div className="aspect-square bg-white/5 flex items-center justify-center relative overflow-hidden">
                    {(() => {
                      // Handle both API formats: object {thumbnail, original} or array [{url}]
                      const m = item.media as any;
                      const thumb = Array.isArray(m)
                        ? (m[0]?.thumbnail || m[0]?.url)
                        : (m?.thumbnail || m?.original?.cdnUrl || m?.original?.url);
                      return thumb ? (
                        <img
                          src={thumb}
                          alt={item.title || ''}
                          className="w-full h-full object-cover"
                          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                      ) : (
                        <span className="text-4xl">{typeIcon(item.type)}</span>
                      );
                    })()}
                    <span className={`absolute top-2 end-2 text-xs px-2 py-0.5 rounded-full font-vazir ${statusColor(item.status)}`}>
                      {statusLabel(item.status)}
                    </span>
                    {item.source && (
                      <span className="absolute top-2 start-2 text-[10px] px-1.5 py-0.5 rounded-full bg-black/60 text-gray-300 font-vazir">
                        {sourceLabel(item.source)}
                      </span>
                    )}
                    {/* Unlinked warning overlay */}
                    {isUnlinked && (
                      <div className="absolute inset-0 bg-amber-500/10 flex items-end justify-center pb-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <span className="text-xs text-amber-300 font-vazir bg-black/70 px-2 py-1 rounded-lg">لینک به محصول</span>
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="text-white text-xs font-iransans line-clamp-2 mb-2">{item.title || item.description || 'بدون عنوان'}</p>
                    {/* Products */}
                    {item.products && item.products.length > 0 ? (
                      <div className="flex flex-wrap gap-1 mb-2">
                        {item.products.slice(0, 2).map((p, i) => (
                          <span key={i} className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-vazir">
                            {p.name || 'محصول'}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-amber-400/70 text-[10px] font-vazir mb-2">⚠ لینک نشده</p>
                    )}
                    <div className="flex items-center justify-between">
                      <p className="text-gray-600 text-xs font-vazir">{new Date(item.createdAt).toLocaleDateString('fa-IR')}</p>
                      <button
                        onClick={() => setLinkingContent(item)}
                        className="text-xs text-sky-400 hover:text-sky-300 font-vazir transition-colors"
                      >
                        {isUnlinked ? '+ لینک محصول' : 'ویرایش'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      {/* Modals */}
      {showUpload && (
        <UploadModal
          onClose={() => setShowUpload(false)}
          onUploaded={() => loadContent(username)}
          walletBalance={walletInfo.balance}
        />
      )}
      {linkingContent && (
        <LinkProductModal
          contentId={linkingContent.id || linkingContent._id || ''}
          currentProducts={linkingContent.products || []}
          onClose={() => setLinkingContent(null)}
          onLinked={() => loadContent(username)}
        />
      )}
      {editingContent && (
        <EditContentModal
          item={editingContent}
          onClose={() => setEditingContent(null)}
          onSaved={() => { setEditingContent(null); loadContent(username); }}
        />
      )}
    </div>
  );
}
