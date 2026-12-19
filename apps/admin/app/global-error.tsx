'use client';

import React from 'react';

export default function AdminGlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body className="min-h-screen flex items-center justify-center bg-[#090a0f] text-white p-4">
        <div className="max-w-md w-full p-8 rounded-3xl bg-[#101117] border border-white/10 text-center space-y-4">
          <h2 className="text-xl font-bold">Portal Error</h2>
          <p className="text-xs text-zinc-400">{error?.message || 'Unexpected error.'}</p>
          <button
            type="button"
            onClick={() => reset()}
            className="w-full py-2.5 rounded-xl bg-primary-600 text-white font-semibold text-xs cursor-pointer"
          >
            Reload Portal
          </button>
        </div>
      </body>
    </html>
  );
}
