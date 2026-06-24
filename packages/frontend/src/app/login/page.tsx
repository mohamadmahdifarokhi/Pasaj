'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { AuthForm, AuthLayout, type AuthSubmitResult } from '../../components/auth';
import { Field } from '../../components/ui/Field';
import { Input } from '../../components/ui/Input';
import { SmartLink } from '../../components/ui/SmartLink';

interface AuthUser {
  id?: string;
  username?: string;
  isAdmin?: boolean;
}

interface AuthResponse {
  user?: AuthUser;
  message?: string | string[];
}

/**
 * `/login` — migrated onto the auth shell (Task 9.6).
 *
 * Composes `AuthLayout` (centered `max-w-[480px]` column, no header chrome) +
 * `AuthForm` (OAuth-first ordering when the backend supports providers, the
 * idle→submitting→error/success state machine, in-button spinner + `aria-busy`,
 * duplicate-submit prevention, first-error focus, assertive form-error
 * announcement, and initial focus on the primary input). Each input is wrapped
 * in `<Field>` for label + `aria-describedby`/`aria-invalid` wiring, and the
 * email input is scoped LTR via `ltrValue` so the value renders left-to-right
 * inside the RTL page. All chrome uses design tokens (no hard-coded colors).
 *
 * The backend currently advertises no OAuth providers, so `AuthForm` renders
 * neither the provider buttons nor the divider (Requirement 6.5 is conditional
 * on backend support).
 *
 * Requirements: 6.1, 6.3, 6.7, 6.8
 * Design: Auth_Flows; App Router route-group strategy
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (): Promise<AuthSubmitResult> => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
    const res = await fetch(`${apiUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      credentials: 'include', // sends/receives httpOnly cookies
    });

    const data = (await res.json().catch(() => ({}))) as AuthResponse;

    if (!res.ok) {
      const msg = Array.isArray(data.message) ? data.message[0] : data.message;
      return { ok: false, formErrorFa: msg || 'ایمیل یا رمز عبور نادرست است' };
    }

    // Backend uses httpOnly cookies — store minimal info in sessionStorage for UI.
    if (data.user) {
      sessionStorage.setItem('user', JSON.stringify(data.user));
      sessionStorage.setItem('loggedIn', '1');
      if (data.user.username) sessionStorage.setItem('username', data.user.username);
      if (data.user.id) sessionStorage.setItem('userId', data.user.id);
      if (data.user.isAdmin) sessionStorage.setItem('isAdmin', '1');
    }

    // Redirect: admins go to /admin, regular users go to /dashboard.
    router.push(data.user?.isAdmin ? '/admin' : '/dashboard');
    return { ok: true };
  };

  return (
    <AuthLayout>
      <h1 className="mb-xl text-center text-h3 font-bold text-text-dark">
        ورود به حساب کاربری
      </h1>

      <AuthForm submitLabelFa="ورود" onSubmit={handleSubmit}>
        <Field id="email" labelFa="ایمیل" ltrValue>
          <Input
            data-auth-primary
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="example@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>

        <Field id="password" labelFa="رمز عبور">
          <Input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="رمز عبور خود را وارد کنید"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
      </AuthForm>

      <p className="mt-lg text-center text-sm text-muted-dark">
        حساب ندارید؟{' '}
        <SmartLink href="/register" className="font-bold text-brand-500">
          ثبت‌نام
        </SmartLink>
      </p>
    </AuthLayout>
  );
}
