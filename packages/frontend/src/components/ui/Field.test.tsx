import { render, screen } from '@testing-library/react';
import React from 'react';

import { Field } from './Field';

describe('Field', () => {
  it('wires the label to the input via htmlFor/id', () => {
    render(
      <Field id="email" labelFa="ایمیل">
        <input type="email" />
      </Field>,
    );
    const input = screen.getByLabelText('ایمیل');
    expect(input).toHaveAttribute('id', 'email');
  });

  it('references only the help node when there is no error', () => {
    render(
      <Field id="email" labelFa="ایمیل" helpFa="ایمیل کاری خود را وارد کنید">
        <input type="email" />
      </Field>,
    );
    const input = screen.getByLabelText('ایمیل');
    expect(input).toHaveAttribute('aria-describedby', 'email-help');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('sets aria-invalid and references the error node whose text equals errorFa', () => {
    const errorFa = 'ایمیل نامعتبر است';
    render(
      <Field id="email" labelFa="ایمیل" errorFa={errorFa}>
        <input type="email" />
      </Field>,
    );
    const input = screen.getByLabelText('ایمیل');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    const describedBy = input.getAttribute('aria-describedby') ?? '';
    const errorNodeId = describedBy.split(' ').pop() ?? '';
    const errorNode = document.getElementById(errorNodeId);
    expect(errorNode).toHaveTextContent(errorFa);
  });

  it('references both help and error nodes when both are present', () => {
    render(
      <Field
        id="email"
        labelFa="ایمیل"
        helpFa="راهنما"
        errorFa="خطا"
      >
        <input type="email" />
      </Field>,
    );
    const input = screen.getByLabelText('ایمیل');
    expect(input).toHaveAttribute('aria-describedby', 'email-help email-error');
  });

  it('injects dir="ltr" and text-align start when ltrValue is set', () => {
    render(
      <Field id="email" labelFa="ایمیل" ltrValue>
        <input type="email" />
      </Field>,
    );
    const input = screen.getByLabelText<HTMLInputElement>('ایمیل');
    expect(input).toHaveAttribute('dir', 'ltr');
    expect(input.style.textAlign).toBe('start');
  });

  it('does not inject dir when ltrValue is not set', () => {
    render(
      <Field id="email" labelFa="ایمیل">
        <input type="email" />
      </Field>,
    );
    const input = screen.getByLabelText('ایمیل');
    expect(input).not.toHaveAttribute('dir');
  });
});
