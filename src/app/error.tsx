'use client';

import { useEffect, useState } from 'react';

const RELOAD_GUARD_KEY = 'nexativa_error_reload_at';
const REDIRECT_GUARD_KEY = 'nexativa_error_redirect_at';
const GUARD_WINDOW_MS = 15000;

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [fallbackReady, setFallbackReady] = useState(false);

  useEffect(() => {
    console.error('Nexativa Client Error:', error);
    if (typeof window === 'undefined') return;

    const now = Date.now();
    try {
      const lastReload = Number(window.sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
      if (!Number.isFinite(lastReload) || now - lastReload > GUARD_WINDOW_MS) {
        window.sessionStorage.setItem(RELOAD_GUARD_KEY, String(now));
        window.location.reload();
        return;
      }

      const lastRedirect = Number(window.sessionStorage.getItem(REDIRECT_GUARD_KEY) || '0');
      if (
        window.location.pathname !== '/' &&
        (!Number.isFinite(lastRedirect) || now - lastRedirect > GUARD_WINDOW_MS)
      ) {
        window.sessionStorage.setItem(REDIRECT_GUARD_KEY, String(now));
        window.location.replace('/');
        return;
      }
    } catch {
      window.location.reload();
      return;
    }

    setFallbackReady(true);
  }, [error]);

  if (!fallbackReady) {
    return null;
  }

  return (
    <div className="min-h-[40vh] flex items-center justify-center p-6 text-center">
      <div className="space-y-3">
        <p className="text-sm text-neutral-600">
          Restaurando la vista de Nexativa News...
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.replace('/');
              } else {
                reset();
              }
            }}
            className="rounded-md bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
          >
            Ir a la Portada
          </button>
        </div>
      </div>
    </div>
  );
}
