/**
 * Render Helpers
 *
 * Wraps React Testing Library's render with common providers
 * (e.g., theme, router context) for consistent test setup.
 */

import { render, RenderOptions, RenderResult } from '@testing-library/react';
import React, { ReactElement } from 'react';

interface WrapperProps {
  children: React.ReactNode;
}

/**
 * Default test wrapper that includes common providers.
 * Extend this as the app adds more context providers.
 */
function TestWrapper({ children }: WrapperProps) {
  return <>{children}</>;
}

/**
 * Render a component with all necessary providers for testing.
 *
 * @example
 * const { getByText } = renderWithProviders(<MyComponent />);
 * expect(getByText('Hello')).toBeInTheDocument();
 */
export function renderWithProviders(
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'>,
): RenderResult {
  return render(ui, { wrapper: TestWrapper, ...options });
}
