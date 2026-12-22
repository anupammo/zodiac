import 'bootstrap/dist/css/bootstrap.min.css'
import '@fortawesome/fontawesome-free/css/all.min.css'
import './globals.css'
import ViewTransitionGuard from '@/components/ViewTransitionGuard'

// Fallback for paths outside any locale (the middleware handles almost everything).
export default function GlobalNotFound() {
  return (
    <html lang="en" data-bs-theme="dark">
      <head><ViewTransitionGuard /></head>
      <body style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-heading)' }}>404</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>This page drifted out of orbit.</p>
          <a href="/" className="btn btn-cosmic px-4">Return Home</a>
        </div>
      </body>
    </html>
  )
}
