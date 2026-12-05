'use client';

import { useEffect, useState } from 'react';

const GLOBAL_RELOAD_GUARD_KEY = 'nexativa_global_reload_at';
const GLOBAL_REDIRECT_GUARD_KEY = 'nexativa_global_redirect_at';
const GUARD_WINDOW_MS = 15000;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [fallbackReady, setFallbackReady] = useState(false);

  useEffect(() => {
    console.error('Nexativa Global Error:', error);
    if (typeof window === 'undefined') return;

    const now = Date.now();
    try {
      const lastReload = Number(window.sessionStorage.getItem(GLOBAL_RELOAD_GUARD_KEY) || '0');
      if (!Number.isFinite(lastReload) || now - lastReload > GUARD_WINDOW_MS) {
        window.sessionStorage.setItem(GLOBAL_RELOAD_GUARD_KEY, String(now));
        window.location.reload();
        return;
      }

      const lastRedirect = Number(window.sessionStorage.getItem(GLOBAL_REDIRECT_GUARD_KEY) || '0');
      if (
        window.location.pathname !== '/' &&
        (!Number.isFinite(lastRedirect) || now - lastRedirect > GUARD_WINDOW_MS)
      ) {
        window.sessionStorage.setItem(GLOBAL_REDIRECT_GUARD_KEY, String(now));
        window.location.replace('/');
        return;
      }
    } catch {
      window.location.reload();
      return;
    }

    setFallbackReady(true);
  }, [error]);

  return (
    <html lang="es">
      <body className="min-h-screen bg-white text-neutral-900 flex items-center justify-center p-6">
        {fallbackReady ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-neutral-600">
              Redirigiendo a la portada de Nexativa News...
            </p>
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
        ) : null}
      </body>
    </html>
  );
}
