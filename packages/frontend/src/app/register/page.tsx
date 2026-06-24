'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AuthForm, AuthLayout, type AuthSubmitResult } from '../../components/auth';
import { Field } from '../../components/ui/Field';
import { Input } from '../../components/ui/Input';
import { SmartLink } from '../../components/ui/SmartLink';

interface AuthUser {
  id?: string;
  username?: string;
}

interface AuthResponse {
  user?: AuthUser;
  message?: string | string[];
}

/**
 * `/register` — migrated onto the auth shell (Task 9.6).
 *
 * Composes `AuthLayout` + `AuthForm` + token-based `<Field>`/`<Input>`. Email
 * and phone inputs are scoped LTR via `ltrValue`. Client-side validation
 * (password length) surfaces as a per-field error routed through the submit
 * result so `AuthForm`'s state machine moves focus to the first errored field;
 * server errors surface as an assertive form-level announcement.
 *
 * Requirements: 6.1, 6.3, 6.7, 6.8
 * Design: Auth_Flows; App Router route-group strategy
 */
export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '', phone: '' });
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    phone?: string;
    password?: string;
  }>({});
  const [refCode, setRefCode] = useState('');

  // Capture referral code from ?ref= so we can attribute the signup.
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get('ref');
    if (ref) setRefCode(ref.toUpperCase().trim());
  }, []);

  const set =
    (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (): Promise<AuthSubmitResult> => {
    setFieldErrors({});

    if (form.password.length < 8) {
      const message = 'رمز عبور باید حداقل ۸ کاراکتر باشد.';
      setFieldErrors({ password: message });
      return { ok: false, errors: { password: message }, firstErrorFieldId: 'password' };
    }

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

    // Register.
    const res = await fetch(`${apiUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.email, password: form.password, phone: form.phone }),
      credentials: 'include',
    });

    const data = (await res.json().catch(() => ({}))) as AuthResponse;

    if (!res.ok) {
      const msg = Array.isArray(data.message) ? data.message[0] : data.message;
      return { ok: false, formErrorFa: msg || 'خطا در ثبت‌نام. لطفاً دوباره تلاش کنید.' };
    }

    // Auto-login after register.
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

      // Attribute the referral, if any (non-blocking).
      if (refCode) {
        const csrf =
          document.cookie
            .split('; ')
            .find((r) => r.startsWith('csrf_token='))
            ?.split('=')[1] || '';
        void fetch(`${apiUrl}/marketing/referral/apply`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrf },
          credentials: 'include',
          body: JSON.stringify({ code: refCode }),
        }).catch(() => {});
      }

      router.push('/dashboard');
    } else {
      router.push('/login?registered=1');
    }

    return { ok: true };
  };

  return (
    <AuthLayout>
      <h1 className="mb-lg text-center text-h3 font-bold text-text-dark">
        ایجاد حساب کاربری
      </h1>

      {refCode && (
        <p className="mb-lg rounded-md border border-success/30 bg-success/10 px-md py-sm text-center text-sm text-success">
          با کد دعوت{' '}
          <span className="font-bold" dir="ltr">
            {refCode}
          </span>{' '}
          ثبت‌نام می‌کنی — اعتبار هدیه در راهه!
        </p>
      )}

      <AuthForm submitLabelFa="ثبت‌نام" onSubmit={handleSubmit}>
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

      <p className="mt-lg text-center text-sm text-muted-dark">
        قبلاً حساب دارید؟{' '}
        <SmartLink href="/login" className="font-bold text-brand-500">
          ورود
        </SmartLink>
      </p>
    </AuthLayout>
  );
}
