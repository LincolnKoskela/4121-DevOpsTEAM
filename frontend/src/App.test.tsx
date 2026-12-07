import { render, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import App from './App';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('unauthenticated users are presented with a login form', async () => {
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.includes('/auth/csrf')) {
      return new Response(
        JSON.stringify({ csrfToken: 'synthetic-test-token' }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }));

  const { container } = render(<App />);

  await waitFor(() => {
    expect(
      container.querySelector('input[type="password"]')
    ).toBeInTheDocument();
  });
});
