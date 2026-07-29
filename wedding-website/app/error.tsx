'use client';

// Root error boundary for the public site (/, /rsvp, /vendor-rsvp, /login).
// Admin routes have their own boundary (app/admin/error.tsx). We intentionally
// don't surface the raw error message to guests — just a friendly retry.
export default function RootError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      padding: '2rem',
      fontFamily: 'Georgia, "Times New Roman", serif',
      background: '#f7f9fc',
      color: '#1a2844',
    }}>
      <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>💍</div>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 600, marginBottom: '0.75rem' }}>
        Something went wrong
      </h1>
      <p style={{ color: '#5b6b82', marginBottom: '1.75rem', lineHeight: 1.6, maxWidth: '32rem' }}>
        We hit an unexpected hiccup loading this page. Please try again — if it keeps
        happening, reach out to the couple directly.
      </p>
      <button
        onClick={reset}
        style={{
          padding: '0.75rem 1.75rem',
          background: '#1a2844',
          color: 'white',
          border: 'none',
          borderRadius: '9999px',
          fontSize: '1rem',
          cursor: 'pointer',
        }}
      >
        Try Again
      </button>
    </div>
  );
}
