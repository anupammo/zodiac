// Test-only preload: moves this process's clock by LOAD_CLOCK_OFFSET_MS (Date.now() and new Date()
// without arguments). wake-http.mjs uses it to put a local `next start` on another day of the month,
// so the monthly account retention on the push cron can be checked without waiting for the 2nd.
// Never loaded by the app itself.
const off = Number(process.env.LOAD_CLOCK_OFFSET_MS || 0)
if (off) {
  const Real = Date
  function Shifted(...a) {
    if (!new.target) return new Real(Real.now() + off).toString()
    return a.length ? new Real(...a) : new Real(Real.now() + off)
  }
  Shifted.prototype = Real.prototype
  Shifted.now = () => Real.now() + off
  Shifted.UTC = Real.UTC
  Shifted.parse = Real.parse
  globalThis.Date = Shifted
}
