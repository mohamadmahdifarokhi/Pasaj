import { render, screen } from '@testing-library/react';
import React, { createRef } from 'react';

import { Input } from './Input';

describe('Input', () => {
  it('applies the dir attribute to the rendered input', () => {
    const { container } = render(<Input dir="ltr" defaultValue="a@b.com" />);
    const input = container.querySelector('input')!;
    expect(input).toHaveAttribute('dir', 'ltr');
  });

  it('keeps text-align: start regardless of dir', () => {
    const { container } = render(<Input dir="ltr" />);
    const input = container.querySelector('input')!;
    expect(input.style.textAlign).toBe('start');
  });

  it('forwards the ref to the underlying input element', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input ref={ref} />);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
  });

  it('wires labelFa to the input via htmlFor/id', () => {
    render(<Input labelFa="ایمیل" dir="ltr" />);
    const input = screen.getByLabelText('ایمیل');
    expect(input.tagName).toBe('INPUT');
    expect(input).toHaveAttribute('dir', 'ltr');
  });

  it('passes through standard input props', () => {
    const { container } = render(
      <Input type="email" placeholder="email@example.com" name="email" />,
    );
    const input = container.querySelector('input')!;
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toHaveAttribute('name', 'email');
    expect(input).toHaveAttribute('placeholder', 'email@example.com');
  });
});
