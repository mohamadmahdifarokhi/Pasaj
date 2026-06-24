import { describe, it, expect } from 'vitest';

import {
  authFormReducer,
  initialAuthFormState,
  isSubmitLocked,
  isSubmitting,
} from './authFormState';

describe('authFormReducer', () => {
  it('starts idle', () => {
    expect(initialAuthFormState).toEqual({ kind: 'idle' });
  });

  it('idle --SUBMIT--> submitting', () => {
    expect(authFormReducer({ kind: 'idle' }, { type: 'SUBMIT' })).toEqual({
      kind: 'submitting',
    });
  });

  it('ignores SUBMIT while submitting (duplicate-submit prevention)', () => {
    const state = authFormReducer({ kind: 'submitting' }, { type: 'SUBMIT' });
    expect(state).toEqual({ kind: 'submitting' });
  });

  it('submitting --ERROR--> error with firstErrorFieldId and errors', () => {
    const state = authFormReducer(
      { kind: 'submitting' },
      { type: 'ERROR', firstErrorFieldId: 'email', errors: { email: 'نامعتبر' } },
    );
    expect(state).toEqual({
      kind: 'error',
      firstErrorFieldId: 'email',
      errors: { email: 'نامعتبر' },
    });
  });

  it('submitting --SUCCESS--> success', () => {
    expect(authFormReducer({ kind: 'submitting' }, { type: 'SUCCESS' })).toEqual(
      { kind: 'success' },
    );
  });

  it('error --SUBMIT--> submitting (retry after failure)', () => {
    const errored = {
      kind: 'error' as const,
      firstErrorFieldId: 'email',
      errors: { email: 'نامعتبر' },
    };
    expect(authFormReducer(errored, { type: 'SUBMIT' })).toEqual({
      kind: 'submitting',
    });
  });

  it('ignores ERROR/SUCCESS when not submitting', () => {
    expect(
      authFormReducer(
        { kind: 'idle' },
        { type: 'ERROR', firstErrorFieldId: 'x', errors: {} },
      ),
    ).toEqual({ kind: 'idle' });
    expect(authFormReducer({ kind: 'idle' }, { type: 'SUCCESS' })).toEqual({
      kind: 'idle',
    });
  });

  it('RESET returns to idle from any state', () => {
    expect(authFormReducer({ kind: 'success' }, { type: 'RESET' })).toEqual({
      kind: 'idle',
    });
  });

  it('isSubmitting/isSubmitLocked are true only while submitting', () => {
    expect(isSubmitting({ kind: 'submitting' })).toBe(true);
    expect(isSubmitLocked({ kind: 'submitting' })).toBe(true);
    expect(isSubmitting({ kind: 'idle' })).toBe(false);
    expect(isSubmitLocked({ kind: 'success' })).toBe(false);
  });
});
