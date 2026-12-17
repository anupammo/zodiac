'use client'
// Last-resort error screen, used only when the root layout itself fails.
// No providers or stylesheets are available here, so styles and copy are inline
// (English, Hindi and Bengali, the same words as messages/*.json "errors").
import { useEffect, useState } from 'react'
import { reportClientError } from '@/components/ErrorReporter'

const COPY = [
  { lang: 'en', title: 'Something went wrong', body: 'Your data is safe on this phone. Please try again.', retry: 'Try again', reload: 'Reload' },
  { lang: 'hi', title: 'कुछ गड़बड़ हो गई', body: 'आपका डेटा इस फ़ोन पर सुरक्षित है। कृपया फिर से कोशिश करें।', retry: 'फिर से कोशिश करें', reload: 'रीलोड करें' },
  { lang: 'bn', title: 'কিছু একটা ভুল হয়েছে', body: 'আপনার তথ্য এই ফোনে নিরাপদ। অনুগ্রহ করে আবার চেষ্টা করুন।', retry: 'আবার চেষ্টা করুন', reload: 'রিলোড করুন' },
]

const page = { margin: 0, minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px', background: '#0d0221', color: '#f3eefe', fontFamily: 'Nunito, "Noto Sans Devanagari", "Noto Sans Bengali", system-ui, sans-serif', lineHeight: 1.5, colorScheme: 'dark' }
const card = { maxWidth: 520, width: '100%', textAlign: 'center', padding: '28px 22px', borderRadius: 22, border: '1px solid rgba(255,255,255,0.12)', background: 'linear-gradient(180deg, rgba(108,63,197,0.22), rgba(108,63,197,0.08))' }
const btn = { minHeight: 44, padding: '10px 22px', borderRadius: 999, fontSize: 16, fontWeight: 700, cursor: 'pointer', margin: 6, fontFamily: 'inherit' }
const gold = { ...btn, border: 0, background: '#d4af37', color: '#1a0533' }
const outline = { ...btn, border: '1px solid rgba(255,255,255,0.35)', background: 'transparent', color: '#f3eefe' }

// English first (the same on server and client, so hydration matches), then the
// language in the address bar once the screen is running.
function pick() {
  const seg = window.location.pathname.split('/')[1]
  return COPY.find((c) => c.lang === seg) || COPY[0]
}

export default function GlobalError({ error, reset }) {
  useEffect(() => { reportClientError(error) }, [error])
  const [main, setMain] = useState(COPY[0])
  useEffect(() => { setMain(pick()) }, [])
  const others = COPY.filter((c) => c !== main)
  return (
    <html lang={main.lang}>
      <body style={page}>
        <main style={card} role="alert">
          <h1 style={{ fontSize: 24, margin: '0 0 8px' }}>{main.title}</h1>
          <p style={{ margin: '0 0 20px', color: '#c9bfe0' }}>{main.body}</p>
          <div>
            <button type="button" style={gold} onClick={() => reset()}>{main.retry}</button>
            <button type="button" style={outline} onClick={() => window.location.reload()}>{main.reload}</button>
          </div>
          {others.map((c) => (
            <p key={c.lang} lang={c.lang} style={{ margin: '18px 0 0', fontSize: 14, color: '#9b8fba' }}>{c.title}. {c.body}</p>
          ))}
        </main>
      </body>
    </html>
  )
}
