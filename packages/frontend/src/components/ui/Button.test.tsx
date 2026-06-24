import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, it, expect, vi } from 'vitest';

import { Button } from './Button';

describe('Button', () => {
  it('renders a native button with the label', () => {
    render(<Button>ذخیره</Button>);
    expect(screen.getByRole('button', { name: 'ذخیره' })).toBeInTheDocument();
  });

  it('fires onClick once on mouse click', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>برو</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Enter activation matches click activation (one call each)', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>برو</Button>);
    const btn = screen.getByRole('button');
    fireEvent.click(btn);
    fireEvent.keyDown(btn, { key: 'Enter' });
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('Space activation fires the handler exactly once', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>برو</Button>);
    fireEvent.keyDown(screen.getByRole('button'), { key: ' ' });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        برو
      </Button>,
    );
    const btn = screen.getByRole('button');
    fireEvent.click(btn);
    fireEvent.keyDown(btn, { key: 'Enter' });
    expect(onClick).not.toHaveBeenCalled();
  });

  it('sets aria-busy and blocks activation while loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        برو
      </Button>,
    );
    const btn = screen.getByRole('button');
    expect(btn).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(btn);
    fireEvent.keyDown(btn, { key: ' ' });
    expect(onClick).not.toHaveBeenCalled();
  });

  it('applies focus-ring and cursor-pointer', () => {
    render(<Button>برو</Button>);
    const btn = screen.getByRole('button');
    expect(btn).toHaveClass('focus-ring');
    expect(btn).toHaveClass('cursor-pointer');
  });

  it('forwards its ref to the underlying button element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref}>برو</Button>);
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
  });
});
