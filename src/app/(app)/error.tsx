'use client';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <h1 className="h1 mb-2">Алдаа гарлаа</h1>
      <p className="mb-4 text-sm text-soft">{error.message || 'Түр зуурын алдаа. Дахин оролдоно уу.'}</p>
      <button type="button" className="btn btn-primary" onClick={reset}>
        Дахин оролдох
      </button>
    </div>
  );
}
