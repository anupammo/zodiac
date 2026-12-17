/** 'auto' when the user asked the OS to reduce motion, else 'smooth'. Safe on the server. */
export const scrollBehavior = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
