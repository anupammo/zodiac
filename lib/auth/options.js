// Sign-in with Google (NextAuth v4). Sessions are signed, http-only cookies
// (JWT strategy, 90 days, renewed on use); users live in our own `users` table.
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import { upsertUser, testLoginEnabled } from '@/lib/account/server'

const DAY = 24 * 60 * 60

function providers() {
  const list = []
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    list.push(GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      // Basic scopes only (name, email, photo): no Google app review needed.
      authorization: { params: { scope: 'openid email profile', prompt: 'select_account' } },
    }))
  }
  // Local end-to-end tests only (AUTH_TEST_LOGIN=1, never on Vercel).
  if (testLoginEnabled()) {
    list.push(CredentialsProvider({
      id: 'test', name: 'Test',
      credentials: { sub: { type: 'text' }, name: { type: 'text' }, email: { type: 'text' } },
      authorize: (c) => (c?.sub ? { id: `test-${c.sub}`, name: c.name || 'Test user', email: c.email || `${c.sub}@example.test` } : null),
    }))
  }
  return list
}

export const authOptions = {
  providers: providers(),
  secret: process.env.NEXTAUTH_SECRET || (testLoginEnabled() ? 'local-test-only-secret' : undefined),
  session: { strategy: 'jwt', maxAge: 90 * DAY, updateAge: DAY },
  pages: { signIn: '/account', error: '/account' },
  callbacks: {
    async jwt({ token, account, profile, user }) {
      // First sign-in: create or refresh our user row and keep only its id in the token.
      if (account) {
        const sub = account.provider === 'google' ? `google:${profile?.sub || account.providerAccountId}` : `test:${user.id}`
        const u = await upsertUser({ sub, email: profile?.email || user?.email, name: profile?.name || user?.name, image: profile?.picture || user?.image })
        return { uid: u.id, tv: u.tokenVersion, name: token.name, email: token.email, picture: token.picture }
      }
      return token
    },
    async session({ session, token }) {
      session.user = { id: token.uid, name: token.name || null, email: token.email || null, image: token.picture || null }
      return session
    },
    async redirect({ url, baseUrl }) {
      // Only ever return to our own site.
      if (url.startsWith('/')) return `${baseUrl}${url}`
      try { if (new URL(url).origin === baseUrl) return url } catch { /* fall through */ }
      return baseUrl
    },
  },
}
