"use client";

import { useEffect } from "react";

/**
 * Route-level error boundary: if one widget throws, show a recoverable panel
 * inside the app shell instead of Next.js's blank "Application error" page.
 */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="stadium-card p-8 max-w-xl mx-auto mt-10 text-center space-y-4" role="alert">
      <h1 className="text-xl font-bold">Something went wrong on this page</h1>
      <p className="text-sm text-[var(--text-secondary)]">
        The rest of PitchIQ still works. Try again, or pick another page from the menu.
      </p>
      <button
        type="button"
        onClick={reset}
        className="min-h-[44px] px-5 rounded-xl bg-neongreen text-void font-bold"
      >
        Try again
      </button>
    </div>
  );
}
