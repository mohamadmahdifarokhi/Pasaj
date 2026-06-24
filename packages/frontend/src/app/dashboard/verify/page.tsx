'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import { AuthLayout } from '../../../components/auth';
import { Button } from '../../../components/ui/Button';
import { Icon, type IconName } from '../../../components/ui/Icon';
import { Input } from '../../../components/ui/Input';
import { SmartLink } from '../../../components/ui/SmartLink';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

interface MeResponse {
  phone?: string;
  email?: string;
  phoneVerified?: boolean;
  emailVerified?: boolean;
}

interface OtpResponse {
  target?: string;
  cooldownSeconds?: number;
  message?: string;
}

type Channel = 'phone' | 'email';

interface ChannelState {
  verified: boolean;
  sending: boolean;
  verifying: boolean;
  codeSent: boolean;
  code: string;
  masked: string;
  cooldown: number;
  error: string;
}

const initialChannel = (): ChannelState => ({
  verified: false,
  sending: false,
  verifying: false,
  codeSent: false,
  code: '',
  masked: '',
  cooldown: 0,
  error: '',
});

/**
 * `/dashboard/verify` — migrated onto the auth shell (Task 9.6).
 *
 * Per the design, this route uses the AuthLayout shape even though it lives
 * under the `/dashboard` segment (the dashboard layout passes it through
 * untouched via `isDashboardRoute`). It is an OTP verification flow with two
 * independent channels (phone, email) rather than a single-submit form, so it
 * composes `AuthLayout` directly with token-based chrome, `<Input>` for the
 * code field, `<Button>` for the send/verify actions, and Lucide `<Icon>`s in
 * place of the previous emoji glyphs. All chrome uses design tokens.
 *
 * Requirements: 6.1, 6.3, 6.7, 6.8
 * Design: Auth_Flows; App Router route-group strategy
 */
export default function VerifyAccountPage() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [states, setStates] = useState<Record<Channel, ChannelState>>({
    phone: initialChannel(),
    email: initialChannel(),
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionStorage.getItem('loggedIn')) {
      router.push('/login');
      return;
    }
    void loadStatus();
  }, [router]);

  // Cooldown ticker.
  useEffect(() => {
    const t = setInterval(() => {
      setStates((prev) => {
        let changed = false;
        const next = { ...prev };
        (['phone', 'email'] as Channel[]).forEach((ch) => {
          if (next[ch].cooldown > 0) {
            next[ch] = { ...next[ch], cooldown: next[ch].cooldown - 1 };
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const loadStatus = async () => {
    try {
      const res = await fetch(`${API}/auth/me`, { credentials: 'include' });
      if (res.ok) {
        const me = (await res.json()) as MeResponse;
        setPhone(me.phone || '');
        setEmail(me.email || '');
        setStates((prev) => ({
          phone: { ...prev.phone, verified: !!me.phoneVerified },
          email: { ...prev.email, verified: !!me.emailVerified },
        }));
      }
    } catch {
      /* ignore — keep defaults */
    } finally {
      setLoading(false);
    }
  };

  const getCsrf = () =>
    document.cookie.split('; ').find((r) => r.startsWith('csrf_token='))?.split('=')[1] || '';

  const patch = (ch: Channel, p: Partial<ChannelState>) =>
    setStates((prev) => ({ ...prev, [ch]: { ...prev[ch], ...p } }));

  const sendCode = async (ch: Channel) => {
    patch(ch, { sending: true, error: '' });
    try {
      const res = await fetch(`${API}/auth/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCsrf() },
        credentials: 'include',
        body: JSON.stringify({ channel: ch }),
      });
      const data = (await res.json().catch(() => ({}))) as OtpResponse;
      if (res.ok) {
        patch(ch, { codeSent: true, masked: data.target || '', cooldown: data.cooldownSeconds || 60 });
      } else {
        patch(ch, { error: data.message || 'خطا در ارسال کد' });
      }
    } catch {
      patch(ch, { error: 'خطا در اتصال' });
    } finally {
      patch(ch, { sending: false });
    }
  };

  const verifyCode = async (ch: Channel) => {
    const code = states[ch].code.trim();
    if (!code) return;
    patch(ch, { verifying: true, error: '' });
    try {
      const res = await fetch(`${API}/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': getCsrf() },
        credentials: 'include',
        body: JSON.stringify({ channel: ch, code }),
      });
      const data = (await res.json().catch(() => ({}))) as OtpResponse;
      if (res.ok) {
        patch(ch, { verified: true, codeSent: false, code: '' });
      } else {
        patch(ch, { error: data.message || 'کد نادرست است' });
      }
    } catch {
      patch(ch, { error: 'خطا در اتصال' });
    } finally {
      patch(ch, { verifying: false });
    }
  };

  const channels: { id: Channel; label: string; icon: IconName; value: string }[] = [
    { id: 'phone', label: 'شماره موبایل', icon: 'Smartphone', value: phone },
    { id: 'email', label: 'ایمیل', icon: 'Mail', value: email },
  ];

  if (loading) {
    return (
      <AuthLayout>
        <div className="grid place-items-center py-2xl">
          <Icon name="Loader2" size="lg" className="animate-spin text-brand-500" aria-hidden />
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="mb-lg text-center">
        <SmartLink
          href="/dashboard"
          className="mb-md inline-flex items-center gap-xs text-sm text-muted-dark"
        >
          <Icon name="ArrowRight" size="xs" directional aria-hidden />
          داشبورد
        </SmartLink>
        <h1 className="text-h3 font-bold text-text-dark">تأیید موبایل و ایمیل</h1>
        <p className="mt-sm text-sm text-muted-dark">
          برای فعال‌سازی کامل حساب، شماره موبایل و ایمیل خود را با کد یک‌بار مصرف تأیید کنید
        </p>
      </div>

      <div className="flex flex-col gap-md">
        {channels.map((c) => {
          const s = states[c.id];
          return (
            <div
              key={c.id}
              className={`rounded-lg border bg-surface-1 p-md transition-colors duration-base ease-soft ${
                s.verified ? 'border-success/40' : 'border-muted-dark/15'
              }`}
            >
              <div className="flex items-center gap-md">
                <div className="flex h-12 w-12 items-center justify-center rounded-md bg-surface-2 text-brand-500">
                  <Icon name={c.icon} size="md" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-sm">
                    <p className="font-bold text-text-dark">{c.label}</p>
                    {s.verified && (
                      <span className="inline-flex items-center gap-xs text-xs text-success">
                        <Icon name="CheckCircle2" size="xs" aria-hidden />
                        تأیید شده
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-dark" dir="ltr">
                    {c.value || '—'}
                  </p>
                </div>
                {!s.verified && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void sendCode(c.id)}
                    disabled={s.sending || s.cooldown > 0 || !c.value}
                  >
                    {s.sending
                      ? '...'
                      : s.cooldown > 0
                        ? `${s.cooldown}s`
                        : s.codeSent
                          ? 'ارسال مجدد'
                          : 'دریافت کد'}
                  </Button>
                )}
              </div>

              {!s.verified && s.codeSent && (
                <div className="mt-md border-t border-muted-dark/15 pt-md">
                  <p className="mb-sm text-xs text-muted-dark">
                    کد ارسال‌شده به {s.masked || c.value} را وارد کنید:
                  </p>
                  <div className="flex gap-sm">
                    <Input
                      type="text"
                      inputMode="numeric"
                      dir="ltr"
                      aria-label={`کد تأیید ${c.label}`}
                      value={s.code}
                      onChange={(e) =>
                        patch(c.id, { code: e.target.value.replace(/\D/g, '').slice(0, 8) })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void verifyCode(c.id);
                      }}
                      placeholder="------"
                      className="flex-1 text-center font-mono tracking-[0.5em]"
                    />
                    <Button
                      onClick={() => void verifyCode(c.id)}
                      disabled={s.verifying || !s.code.trim()}
                    >
                      {s.verifying ? '...' : 'تأیید'}
                    </Button>
                  </div>
                </div>
              )}

              {s.error && (
                <p role="alert" className="mt-sm flex items-center gap-xs text-xs text-danger">
                  <Icon name="AlertCircle" size="xs" className="shrink-0" aria-hidden />
                  {s.error}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-lg rounded-lg border border-muted-dark/15 bg-surface-1 p-md">
        <h2 className="mb-sm text-sm font-bold text-text-dark">شبکه‌های اجتماعی</h2>
        <p className="mb-md text-xs text-muted-dark">
          برای تأیید تلگرام، واتساپ، بله و ایتا به صفحه شبکه‌های اجتماعی بروید.
        </p>
        <SmartLink
          href="/dashboard/social"
          className="inline-flex items-center gap-xs rounded-md border border-muted-dark/15 bg-surface-2 px-md py-sm text-xs text-text-dark"
        >
          <Icon name="MessageCircle" size="xs" aria-hidden />
          تأیید شبکه‌های اجتماعی
          <Icon name="ArrowRight" size="xs" directional aria-hidden />
        </SmartLink>
      </div>
    </AuthLayout>
  );
}
