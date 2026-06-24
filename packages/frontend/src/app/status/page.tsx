'use client';

import { useEffect, useState } from 'react';

import InfoPageLayout from '../../components/InfoPageLayout';
import { formatJalali } from '../../lib/i18n/jalali';

type Health = { status: string; redis?: string; timestamp?: string } | null;

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export default function StatusPage() {
  const [health, setHealth] = useState<Health>(null);
  const [loading, setLoading] = useState(true);
  const [reachable, setReachable] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const res = await fetch(`${API}/health`, { cache: 'no-store' });
        if (!active) return;
        if (res.ok) {
          setHealth(await res.json());
          setReachable(true);
        } else {
          setReachable(false);
        }
      } catch {
        if (active) setReachable(false);
      } finally {
        if (active) setLoading(false);
      }
    };
    check();
    const t = setInterval(check, 30000);
    return () => { active = false; clearInterval(t); };
  }, []);

  const apiOk = reachable && health?.status === 'ok';
  const redisOk = reachable && health?.redis === 'connected';

  const services = [
    { label: 'وب‌سایت', ok: true },
    { label: 'سرویس API', ok: apiOk },
    { label: 'پایگاه داده و کش', ok: redisOk },
  ];

  const allOk = services.every(s => s.ok);

  return (
    <InfoPageLayout titleFa="وضعیت سرویس">
      <p>وضعیت لحظه‌ای سرویس‌های پاساژ. این صفحه هر ۳۰ ثانیه به‌روزرسانی می‌شود.</p>

      {/* Overall status banner */}
      <div
        className={`not-prose flex items-center gap-sm rounded-md p-md mb-xl border ${
          loading
            ? 'bg-surface-1 border-surface-2'
            : allOk
              ? 'bg-surface-1 border-success'
              : 'bg-surface-1 border-warning'
        }`}
      >
        <span
          className={`w-3 h-3 rounded-pill ${
            loading ? 'bg-muted-dark' : allOk ? 'bg-success animate-pulse' : 'bg-warning animate-pulse'
          }`}
        />
        <p className={`font-bold text-sm ${loading ? 'text-muted-dark' : allOk ? 'text-success' : 'text-warning'}`}>
          {loading ? 'در حال بررسی وضعیت...' : allOk ? 'همه سیستم‌ها عملیاتی هستند' : 'برخی سرویس‌ها با اختلال مواجه‌اند'}
        </p>
      </div>

      {/* Per-service status */}
      <div className="not-prose space-y-2.5">
        {services.map(s => (
          <div key={s.label} className="flex items-center justify-between p-3.5 bg-surface-1 border border-surface-2 rounded-md">
            <span className="text-text-dark text-sm">{s.label}</span>
            {loading ? (
              <span className="text-muted-dark text-xs">در حال بررسی...</span>
            ) : (
              <span className={`flex items-center gap-1.5 text-xs ${s.ok ? 'text-success' : 'text-warning'}`}>
                <span className={`w-2 h-2 rounded-pill ${s.ok ? 'bg-success' : 'bg-warning'}`} />
                {s.ok ? 'عملیاتی' : 'اختلال'}
              </span>
            )}
          </div>
        ))}
      </div>

      {health?.timestamp && (
        <p className="not-prose text-muted-dark text-xs mt-xl text-center">
          آخرین بررسی: {formatJalali(health.timestamp, { withTime: true })}
        </p>
      )}
    </InfoPageLayout>
  );
}
