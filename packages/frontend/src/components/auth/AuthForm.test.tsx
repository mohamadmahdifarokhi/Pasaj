import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { AuthForm, type AuthSubmitResult } from './AuthForm';
import type { OAuthProvider } from './OAuthButtons';

const PROVIDERS: OAuthProvider[] = [
  { id: 'google', labelFa: 'ورود با گوگل', iconName: 'Globe' },
];

function renderForm(
  onSubmit: (form: HTMLFormElement) => Promise<AuthSubmitResult> | AuthSubmitResult,
  opts: { providers?: OAuthProvider[]; onOAuthSelect?: (id: string) => void } = {},
) {
  return render(
    <AuthForm
      oauthProviders={opts.providers}
      onOAuthSelect={opts.onOAuthSelect}
      submitLabelFa="ورود"
      onSubmit={onSubmit}
    >
      <input data-auth-primary aria-label="ایمیل" id="email" name="email" />
    </AuthForm>,
  );
}

describe('AuthForm', () => {
  it('focuses the primary input on mount', () => {
    renderForm(() => ({ ok: true }));
    expect(document.activeElement).toBe(screen.getByLabelText('ایمیل'));
  });

  it('does NOT render OAuth buttons or divider when no providers are supplied', () => {
    renderForm(() => ({ ok: true }));
    expect(screen.queryByText('یا')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /ورود با گوگل/ }),
    ).not.toBeInTheDocument();
  });

  it('renders OAuth buttons ABOVE the form with the "یا" divider when providers exist', () => {
    const onOAuthSelect = vi.fn();
    renderForm(() => ({ ok: true }), { providers: PROVIDERS, onOAuthSelect });

    const oauthBtn = screen.getByRole('button', { name: /ورود با گوگل/ });
    const submitBtn = screen.getByRole('button', { name: 'ورود' });
    expect(screen.getByText('یا')).toBeInTheDocument();

    // OAuth button precedes the submit button in document order (OAuth-first).
    expect(
      oauthBtn.compareDocumentPosition(submitBtn) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(oauthBtn);
    expect(onOAuthSelect).toHaveBeenCalledWith('google');
  });

  it('sets aria-busy on the submit button while submitting and prevents duplicate submits', async () => {
    let resolve!: (r: AuthSubmitResult) => void;
    const onSubmit = vi.fn(
      () => new Promise<AuthSubmitResult>((r) => (resolve = r)),
    );
    renderForm(onSubmit);

    const submit = screen.getByRole('button', { name: 'ورود' });
    fireEvent.click(submit);

    await waitFor(() => expect(submit).toHaveAttribute('aria-busy', 'true'));

    // Second click while in flight must be ignored.
    fireEvent.click(submit);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    resolve({ ok: true });
    await waitFor(() => expect(submit).not.toHaveAttribute('aria-busy'));
  });

  it('moves focus to the first errored field on failure', async () => {
    const onSubmit = vi.fn(
      (): AuthSubmitResult => ({
        ok: false,
        errors: { email: 'ایمیل نامعتبر است' },
        firstErrorFieldId: 'email',
      }),
    );
    renderForm(onSubmit);

    fireEvent.click(screen.getByRole('button', { name: 'ورود' }));

    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText('ایمیل')),
    );
  });

  it('announces a form-level error assertively', async () => {
    const onSubmit = vi.fn(
      (): AuthSubmitResult => ({ ok: false, formErrorFa: 'ورود ناموفق بود' }),
    );
    renderForm(onSubmit);

    fireEvent.click(screen.getByRole('button', { name: 'ورود' }));

    const region = await screen.findByText('ورود ناموفق بود');
    expect(region.closest('[aria-live]')).toHaveAttribute(
      'aria-live',
      'assertive',
    );
  });
});
