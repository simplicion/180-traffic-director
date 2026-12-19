'use client';

import React from 'react';

export default function AdminErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full p-8 rounded-3xl bg-[#101117] border border-white/10 text-center space-y-4 shadow-2xl">
        <h2 className="text-xl font-bold text-white tracking-tight">Something went wrong</h2>
        <p className="text-xs text-zinc-400">{error?.message || 'Unexpected admin portal error.'}</p>
        <button
          type="button"
          onClick={() => reset()}
          className="w-full py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-xs transition cursor-pointer"
        >
          Retry
        </button>
      </div>
    </div>
  );
}
