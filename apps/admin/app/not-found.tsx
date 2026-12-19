import Link from 'next/link';

export default function AdminNotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#090a0f] text-white p-4">
      <h1 className="text-4xl font-black mb-2">404 - Page Not Found</h1>
      <p className="text-zinc-400 text-sm mb-6">
        The operations portal route you requested does not exist.
      </p>
      <Link
        href="/"
        className="px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 font-bold text-sm transition-colors"
      >
        Back to Overview
      </Link>
    </div>
  );
}
