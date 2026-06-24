'use client';

import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AuthForm, AuthLayout, type AuthSubmitResult } from '../../../components/auth';
import { Field } from '../../../components/ui/Field';
import { Icon } from '../../../components/ui/Icon';
import { Input } from '../../../components/ui/Input';
import { Num } from '../../../components/ui/Num';
import { SmartLink } from '../../../components/ui/SmartLink';

interface AuthUser {
  id?: string;
  username?: string;
}

interface AuthResponse {
  user?: AuthUser;
  message?: string | string[];
}

interface ClaimInfo {
  instagramUsername: string;
  storefrontSlug?: string;
  previewContentCount: number;
  profileSnapshot?: {
    fullName?: string;
    followerCount?: number;
    mediaCount?: number;
    profilePicUrl?: string;
    biography?: string;
  };
  welcomeCreditIRR: number;
  status: 'pending' | 'preview_ready' | 'contacted' | 'claimed' | 'rejected';
  expired: boolean;
}

const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

/**
 * `/claim/[code]` — migrated onto the auth shell (Task 9.6).
 *
 * The activation form composes `AuthLayout` + `AuthForm` + token-based
 * `<Field>`/`<Input>` (email/phone scoped LTR). The surrounding states
 * (loading, invalid link, already-claimed, expired, and the preview hero) use
 * design tokens for all chrome, `<Num context="prose">` for Persian numerals,
 * Lucide icons via `<Icon>` (no emoji), and `<SmartLink>` for navigation.
 *
 * Requirements: 6.1, 6.3, 6.7, 6.8
 * Design: Auth_Flows; App Router route-group strategy
 */
export default function ClaimPage() {
  const router = useRouter();
  const params = useParams<{ code: string }>();
  const searchParams = useSearchParams();
  const code = params?.code ?? '';
  const token = searchParams?.get('token') || '';

  const [info, setInfo] = useState<ClaimInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loadingInfo, setLoadingInfo] = useState(true);

  const [form, setForm] = useState({ email: '', password: '', phone: '' });
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    phone?: string;
    password?: string;
  }>({});

  const set =
    (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  useEffect(() => {
    if (!code) return;
    void (async () => {
      try {
        const res = await fetch(
          `${apiUrl}/marketing/claim/${code}${token ? `?token=${token}` : ''}`,
        );
        const data = (await res.json().catch(() => ({}))) as ClaimInfo & {
          message?: string;
        };
        if (!res.ok) {
          setLoadError(data.message || 'لینک ادعای فروشگاه نامعتبر است');
          return;
        }
        setInfo(data);
      } catch {
        setLoadError('خطا در اتصال به سرور');
      } finally {
        setLoadingInfo(false);
      }
    })();
  }, [code, token]);

  const handleClaim = async (): Promise<AuthSubmitResult> => {
    setFieldErrors({});

    if (form.password.length < 8) {
      const message = 'رمز عبور باید حداقل ۸ کاراکتر باشد.';
      setFieldErrors({ password: message });
      return { ok: false, errors: { password: message }, firstErrorFieldId: 'password' };
    }

    const res = await fetch(`${apiUrl}/marketing/claim/${code}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, ...form }),
      credentials: 'include',
    });
    const data = (await res.json().catch(() => ({}))) as AuthResponse;
    if (!res.ok) {
      const msg = Array.isArray(data.message) ? data.message[0] : data.message;
      return { ok: false, formErrorFa: msg || 'خطا در فعال‌سازی فروشگاه' };
    }

    // Auto-login then go to dashboard.
    const loginRes = await fetch(`${apiUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.email, password: form.password }),
      credentials: 'include',
    });
    if (loginRes.ok) {
      const loginData = (await loginRes.json().catch(() => ({}))) as AuthResponse;
      if (loginData.user) {
        sessionStorage.setItem('user', JSON.stringify(loginData.user));
        sessionStorage.setItem('loggedIn', '1');
        if (loginData.user.username) sessionStorage.setItem('username', loginData.user.username);
        if (loginData.user.id) sessionStorage.setItem('userId', loginData.user.id);
      }
    }
    router.push('/dashboard?claimed=1');
    return { ok: true };
  };

  return (
    <AuthLayout>
      {loadingInfo && (
        <div className="rounded-lg border border-muted-dark/15 bg-surface-1 p-2xl text-center">
          <Icon
            name="Loader2"
            size="lg"
            className="mx-auto animate-spin text-brand-500"
            aria-hidden
          />
          <p className="mt-md text-sm text-muted-dark">
            در حال آماده‌سازی فروشگاه شما…
          </p>
        </div>
      )}

      {!loadingInfo && loadError && (
        <div className="rounded-lg border border-danger/30 bg-surface-1 p-2xl text-center">
          <p className="text-danger">{loadError}</p>
          <SmartLink href="/" className="mt-md inline-block font-bold text-brand-500">
            بازگشت به خانه
          </SmartLink>
        </div>
      )}

      {!loadingInfo && info && info.status === 'claimed' && (
        <div className="rounded-lg border border-success/30 bg-surface-1 p-2xl text-center">
          <p className="text-lg font-bold text-success">
            این فروشگاه قبلاً فعال شده است
          </p>
          {info.storefrontSlug && (
            <SmartLink
              href={`/${info.storefrontSlug}`}
              className="mt-md inline-block font-bold text-brand-500"
            >
              مشاهده فروشگاه
            </SmartLink>
          )}
        </div>
      )}

      {!loadingInfo && info && info.expired && info.status !== 'claimed' && (
        <div className="rounded-lg border border-warning/30 bg-surface-1 p-2xl text-center">
          <p className="font-bold text-warning">مهلت این لینک به پایان رسیده است.</p>
          <p className="mt-sm text-sm text-muted-dark">
            برای دریافت لینک جدید با پشتیبانی پاساژ در ارتباط باشید.
          </p>
        </div>
      )}

      {!loadingInfo && info && !info.expired && info.status !== 'claimed' && (
        <div className="flex flex-col gap-md">
          {/* Preview hero: their store is already built. */}
          <div className="rounded-lg border border-muted-dark/15 bg-surface-1 p-lg">
            <div className="flex items-center gap-md">
              {info.profileSnapshot?.profilePicUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={info.profileSnapshot.profilePicUrl}
                  alt={info.instagramUsername}
                  className="h-16 w-16 rounded-lg object-cover ring-2 ring-brand-500/40"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-surface-2 text-2xl font-bold text-text-dark">
                  {info.instagramUsername.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-bold text-text-dark">
                  {info.profileSnapshot?.fullName || info.instagramUsername}
                </h1>
                <p className="text-sm text-muted-dark" dir="ltr">
                  @{info.instagramUsername}
                </p>
              </div>
            </div>

            <div className="mt-lg rounded-md border border-success/30 bg-success/10 p-md text-center">
              <p className="font-bold text-success">فروشگاه شما آماده‌ست!</p>
              <p className="mt-xs text-sm leading-6 text-muted-dark">
                ما{' '}
                <span className="font-bold text-text-dark">
                  <Num value={info.previewContentCount} context="prose" />
                </span>{' '}
                پست از پیج شما رو از قبل داخل فروشگاه چیدیم. فقط کافیه فعالش کنی.
              </p>
            </div>

            {info.welcomeCreditIRR > 0 && (
              <div className="mt-sm rounded-md border border-warning/30 bg-warning/10 p-sm text-center">
                <p className="text-sm text-warning">
                  هدیه شروع:{' '}
                  <span className="font-bold">
                    <Num value={info.welcomeCreditIRR} context="prose" /> ریال
                  </span>{' '}
                  اعتبار کیف پول
                </p>
              </div>
            )}

            {info.storefrontSlug && (
              <SmartLink
                href={`/${info.storefrontSlug}`}
                className="mt-sm flex items-center justify-center gap-xs text-sm font-bold text-brand-500"
              >
                <Icon name="Eye" size="xs" aria-hidden />
                پیش‌نمایش فروشگاه را ببینید
              </SmartLink>
            )}
          </div>

          {/* Activation form. */}
          <div className="rounded-lg border border-muted-dark/15 bg-surface-1 p-lg">
            <h2 className="text-center text-lg font-bold text-text-dark">
              فعال‌سازی فروشگاه
            </h2>
            <p className="mt-xs mb-lg text-center text-xs text-muted-dark">
              یک ایمیل و رمز عبور بساز تا فروشگاهت برای همیشه مال خودت بشه.
            </p>

            <AuthForm submitLabelFa="فروشگاهم را فعال کن" onSubmit={handleClaim}>
              <Field id="email" labelFa="ایمیل" errorFa={fieldErrors.email} ltrValue>
                <Input
                  data-auth-primary
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  placeholder="example@email.com"
                  value={form.email}
                  onChange={set('email')}
                />
              </Field>

              <Field id="phone" labelFa="شماره موبایل" errorFa={fieldErrors.phone} ltrValue>
                <Input
                  type="tel"
                  name="phone"
                  required
                  autoComplete="tel"
                  placeholder="09xxxxxxxxx"
                  value={form.phone}
                  onChange={set('phone')}
                />
              </Field>

              <Field
                id="password"
                labelFa="رمز عبور"
                helpFa="حداقل ۸ کاراکتر (حروف بزرگ، کوچک و عدد)"
                errorFa={fieldErrors.password}
              >
                <Input
                  type="password"
                  name="password"
                  required
                  autoComplete="new-password"
                  placeholder="حداقل ۸ کاراکتر"
                  value={form.password}
                  onChange={set('password')}
                />
              </Field>
            </AuthForm>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
