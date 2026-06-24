/**
 * The auth submission state machine (Design: "Submission state machine").
 *
 * A small, pure reducer so the transition logic is unit/property testable in
 * isolation from React. The same shape is exported from the design's helper
 * catalogue as `AuthFormState`.
 *
 * States:
 * - `idle`       — nothing in flight; the form accepts a submit.
 * - `submitting` — a request is in flight; further submits are rejected
 *                  (duplicate-submit prevention).
 * - `error`      — validation/server failure; carries the id of the first
 *                  errored field (for focus) and the per-field error messages.
 * - `success`    — the request resolved successfully; the caller navigates.
 *
 * Requirements: 6.6, 6.9
 */
export type AuthFormState =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'error'; firstErrorFieldId: string; errors: Record<string, string> }
  | { kind: 'success' };

/** Events that drive the state machine. */
export type AuthFormEvent =
  | { type: 'SUBMIT' }
  | { type: 'ERROR'; firstErrorFieldId: string; errors: Record<string, string> }
  | { type: 'SUCCESS' }
  | { type: 'RESET' };

/** The canonical initial state. */
export const initialAuthFormState: AuthFormState = { kind: 'idle' };

/**
 * Pure transition function for the auth submission state machine.
 *
 * Allowed transitions (any other event is a no-op that returns the current
 * state unchanged — this is what guarantees duplicate-submit prevention while
 * `submitting`):
 *
 * - `idle      --SUBMIT-->  submitting`
 * - `error     --SUBMIT-->  submitting`   (retry after a failure)
 * - `submitting --ERROR-->  error`
 * - `submitting --SUCCESS-> success`
 * - `* --RESET--> idle`
 */
export function authFormReducer(
  state: AuthFormState,
  event: AuthFormEvent,
): AuthFormState {
  switch (event.type) {
    case 'SUBMIT':
      // Only idle or a prior error can start a (re)submit. A SUBMIT while
      // already `submitting` is ignored so a second click cannot fire a
      // duplicate request. `success` is terminal until RESET.
      if (state.kind === 'idle' || state.kind === 'error') {
        return { kind: 'submitting' };
      }
      return state;

    case 'ERROR':
      // Only a request that is actually in flight can fail.
      if (state.kind === 'submitting') {
        return {
          kind: 'error',
          firstErrorFieldId: event.firstErrorFieldId,
          errors: event.errors,
        };
      }
      return state;

    case 'SUCCESS':
      // Only a request that is actually in flight can succeed.
      if (state.kind === 'submitting') {
        return { kind: 'success' };
      }
      return state;

    case 'RESET':
      return initialAuthFormState;

    default:
      return state;
  }
}

/** Whether a submit is currently in flight (drives `aria-busy` + button spinner). */
export function isSubmitting(state: AuthFormState): boolean {
  return state.kind === 'submitting';
}

/**
 * Whether the form should reject a new submit right now. True only while a
 * request is in flight; an errored or idle form may (re)submit.
 */
export function isSubmitLocked(state: AuthFormState): boolean {
  return state.kind === 'submitting';
}
