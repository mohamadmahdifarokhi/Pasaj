'use client';

import {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  type FormEvent,
  type JSX,
  type ReactNode,
} from 'react';

import { Button } from '../ui/Button';
import { LiveRegion } from '../ui/LiveRegion';

import { AuthDivider } from './AuthDivider';
import {
  authFormReducer,
  initialAuthFormState,
  isSubmitLocked,
  isSubmitting,
  type AuthFormState,
} from './authFormState';
import { OAuthButtons, type OAuthProvider } from './OAuthButtons';

/**
 * The result a caller's `onSubmit` resolves to.
 *
 * - `ok: true`  → the request succeeded; the machine moves to `success` and the
 *   caller is expected to navigate (e.g. `router.push`).
 * - `ok: false` → the request failed; `errors` maps field id → Persian message
 *   and `firstErrorFieldId` (optional) selects the field to focus. When
 *   `firstErrorFieldId` is omitted, the first key of `errors` is used. A
 *   non-field (form-level) error is conveyed via `formErrorFa`.
 */
export interface AuthSubmitFailure {
  ok: false;
  errors?: Record<string, string>;
  firstErrorFieldId?: string;
  /** Form-level (non-field) error, announced assertively via LiveRegion. */
  formErrorFa?: string;
}

export interface AuthSubmitSuccess {
  ok: true;
}

export type AuthSubmitResult = AuthSubmitSuccess | AuthSubmitFailure;

export interface AuthFormProps {
  /**
   * OAuth providers supported by the backend at runtime (Requirement 6.5).
   * When empty, neither the provider buttons nor the divider are rendered.
   */
  oauthProviders?: OAuthProvider[];
  /** Invoked when an OAuth provider button is activated. */
  onOAuthSelect?: (providerId: string) => void;
  /**
   * The form fields (rendered below the OAuth section + divider). The primary
   * input should carry `data-auth-primary` (or be the first focusable input) so
   * it receives focus on mount.
   */
  children: ReactNode;
  /** Persian label for the primary submit button. */
  submitLabelFa: string;
  /**
   * Submit handler. Receives the native form element so the caller can read
   * values; returns (a promise of) the submit result that drives the machine.
   */
  onSubmit: (form: HTMLFormElement) => Promise<AuthSubmitResult> | AuthSubmitResult;
  /** Optional extra classes for the `<form>`. */
  className?: string;
}

/** Selects the input to focus on mount: the marked primary, else the first focusable. */
function findPrimaryInput(form: HTMLFormElement | null): HTMLElement | null {
  if (!form) return null;
  const marked = form.querySelector<HTMLElement>('[data-auth-primary]');
  if (marked) return marked;
  return form.querySelector<HTMLElement>(
    'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])',
  );
}

/**
 * `AuthForm` — orchestrates the shared auth submission UX:
 *
 * - **OAuth-first ordering** (Req 6.5): renders `<OAuthButtons>` above the form
 *   and a labelled `<AuthDivider>` ("یا") between them, both conditional on the
 *   backend providing at least one provider.
 * - **Submission state machine** (Req 6.6): `idle → submitting → error|success`
 *   via a pure reducer. While `submitting` the primary `<Button>` shows the
 *   in-button `Loader2` spinner and `aria-busy="true"`, and duplicate submits
 *   are rejected.
 * - **First-error focus** (Req 6.6): on failure, focus moves to the
 *   `firstErrorFieldId`'s element (`document.getElementById(id)?.focus()`).
 * - **Assertive announcements** (Req 6.6): form-level (non-field) errors are
 *   announced via an assertive `<LiveRegion>`.
 * - **Initial focus** (Req 6.9): the primary input receives focus on mount via
 *   `focus({ preventScroll: true })`; this is intentionally not gated on
 *   `prefers-reduced-motion` (focusing is not a motion effect).
 *
 * Requirements: 6.5, 6.6, 6.9
 * Design: OAuth-first ordering, Submission state machine, Initial-focus behavior
 */
export function AuthForm({
  oauthProviders = [],
  onOAuthSelect,
  children,
  submitLabelFa,
  onSubmit,
  className,
}: AuthFormProps): JSX.Element {
  const [state, dispatch] = useReducer(authFormReducer, initialAuthFormState);
  const formRef = useRef<HTMLFormElement>(null);

  // Initial-focus behavior (Req 6.9): focus the primary input on mount.
  useEffect(() => {
    findPrimaryInput(formRef.current)?.focus({ preventScroll: true });
  }, []);

  // First-error focus (Req 6.6): when the machine enters `error`, move focus to
  // the first errored field. Done as an effect so the DOM has the error wiring.
  useEffect(() => {
    if (state.kind === 'error' && state.firstErrorFieldId) {
      document.getElementById(state.firstErrorFieldId)?.focus({
        preventScroll: true,
      });
    }
  }, [state]);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      // Duplicate-submit prevention (Req 6.6): ignore submits while in flight.
      if (isSubmitLocked(state)) return;

      const form = event.currentTarget;
      dispatch({ type: 'SUBMIT' });

      try {
        const result = await onSubmit(form);
        if (result.ok) {
          dispatch({ type: 'SUCCESS' });
          return;
        }

        const errors = result.errors ?? {};
        const firstErrorFieldId =
          result.firstErrorFieldId ?? Object.keys(errors)[0] ?? '';
        dispatch({
          type: 'ERROR',
          firstErrorFieldId,
          // Stash the form-level message under a reserved key so the LiveRegion
          // can surface it without colliding with field ids.
          errors: result.formErrorFa
            ? { ...errors, __form__: result.formErrorFa }
            : errors,
        });
      } catch {
        dispatch({
          type: 'ERROR',
          firstErrorFieldId: '',
          errors: { __form__: 'خطایی رخ داد. لطفاً دوباره تلاش کنید.' },
        });
      }
    },
    [onSubmit, state],
  );

  const busy = isSubmitting(state);
  const formError = getFormError(state);
  const showOAuth = oauthProviders.length > 0;

  return (
    <div className="flex flex-col">
      {/* OAuth-first ordering: providers + divider render ABOVE the form. */}
      {showOAuth ? (
        <>
          <OAuthButtons
            providers={oauthProviders}
            onSelect={(id) => onOAuthSelect?.(id)}
            disabled={busy}
          />
          <AuthDivider />
        </>
      ) : null}

      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className={className ?? 'flex flex-col gap-md'}
      >
        {children}

        <Button type="submit" size="lg" loading={busy} className="w-full">
          {submitLabelFa}
        </Button>
      </form>

      {/* Assertive announcement for non-field (form-level) errors (Req 6.6). */}
      <LiveRegion politeness="assertive" message={formError ?? ''} />
    </div>
  );
}

/** Extracts the reserved form-level error message from an `error` state. */
function getFormError(state: AuthFormState): string | null {
  if (state.kind === 'error' && state.errors.__form__) {
    return state.errors.__form__;
  }
  return null;
}

export default AuthForm;
