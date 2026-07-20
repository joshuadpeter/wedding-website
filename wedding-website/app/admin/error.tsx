'use client';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div style={{
      maxWidth: '600px',
      margin: '3rem auto',
      padding: '2rem',
      textAlign: 'center',
      background: 'white',
      borderRadius: '12px',
      boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
      border: '1px solid #f3f4f6',
    }}>
      <h2 style={{ fontSize: '1.5rem', fontWeight: 600, color: '#111827', marginBottom: '1rem' }}>
        Something went wrong
      </h2>
      <p style={{ color: '#6b7280', marginBottom: '1.5rem', lineHeight: 1.6 }}>
        {error.message || 'An unexpected error occurred while loading the admin panel.'}
      </p>
      <button
        onClick={reset}
        style={{
          padding: '0.75rem 1.5rem',
          background: 'var(--color-accent, #b08d57)',
          color: 'white',
          border: 'none',
          borderRadius: '9999px',
          fontSize: '1rem',
          cursor: 'pointer',
          transition: 'opacity 0.2s',
        }}
      >
        Try Again
      </button>
    </div>
  );
}
