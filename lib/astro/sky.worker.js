// Web Worker: keeps astronomy-engine work (thousands of position look-ups)
// off the main thread so taps and scrolling stay smooth.
import { jobs } from './jobs'

self.onmessage = ({ data: { id, fn, args } }) => {
  try {
    self.postMessage({ id, result: jobs[fn](args) })
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e) })
  }
}
