export type AuthUser = {
  id: string | number;
  username: string;
  role: string;
  first_name?: string;
  last_name?: string;
  display_name?: string;
};

type AuthResponse = {
  user: AuthUser;
  csrfToken: string;
};



async function readJson(response: Response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      typeof data.error === 'string'
        ? data.error
        : `Request failed (HTTP ${response.status})`;

    throw new Error(message);
  }

  return data;
}

export async function initializeCsrf(): Promise<string> {
  const response = await fetch('/auth/csrf', {
    credentials: 'same-origin',
    cache: 'no-store'
  });

  const data = await readJson(response);

  if (typeof data.csrfToken !== 'string') {
    throw new Error('CSRF token missing from response');
  }

  return data.csrfToken;
}

export async function login(
  username: string,
  password: string
): Promise<AuthUser> {
  const token = await initializeCsrf();

  const response = await fetch('/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': token
    },
    body: JSON.stringify({ username, password })
  });

  const data = (await readJson(response)) as AuthResponse;

  return data.user;
}

export async function currentUser(): Promise<AuthUser | null> {
  const response = await fetch('/auth/me', {
    credentials: 'same-origin',
    cache: 'no-store'
  });

  if (response.status === 401) {
    return null;
  }

  const data = await readJson(response);
  return data.user as AuthUser;
}

export async function logout(): Promise<void> {
  const token = await initializeCsrf();

  const response = await fetch('/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'X-CSRF-Token': token
    }
  });

  await readJson(response);
}

// Authenticated API mutations with CSRF protection.
export async function apiWrite<T = unknown>(
  path: string,
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  body?: unknown
): Promise<T> {
  if (!path.startsWith('/api/')) {
    throw new Error('Invalid API path');
  }

  const token = await initializeCsrf();

  const response = await fetch(path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': token
    },
    body: body === undefined
      ? undefined
      : JSON.stringify(body)
  });

  return await readJson(response) as T;
}
