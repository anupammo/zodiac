'use client'
// Runs a heavy astronomy job (./jobs.js) in a shared Web Worker and returns a
// promise. Falls back to the main thread (lazily loaded) when workers are
// missing or fail to start, so results are the same everywhere.

let worker = null
let broken = false
let seq = 0
const pending = new Map()

function getWorker() {
  if (broken || typeof Worker === 'undefined') return null
  if (worker) return worker
  try {
    worker = new Worker(new URL('./sky.worker.js', import.meta.url))
    worker.onmessage = ({ data }) => {
      const p = pending.get(data.id)
      if (!p) return
      pending.delete(data.id)
      if (data.error) p.reject(new Error(data.error))
      else p.resolve(data.result)
    }
    worker.onerror = (e) => {
      // The worker could not load: run everything still waiting on the main thread.
      e.preventDefault?.()
      broken = true
      worker = null
      for (const [id, p] of pending) { pending.delete(id); local(p.fn, p.args).then(p.resolve, p.reject) }
    }
    return worker
  } catch {
    broken = true
    return null
  }
}

const local = (fn, args) => import('./jobs').then(({ jobs }) => jobs[fn](args))

/** runAstro('sky' | 'eclipses' | 'cosmic' | 'profiles' | 'mood', args) → Promise of the job's result. */
export function runAstro(fn, args) {
  const w = getWorker()
  if (!w) return local(fn, args)
  return new Promise((resolve, reject) => {
    const id = ++seq
    pending.set(id, { resolve, reject, fn, args })
    w.postMessage({ id, fn, args })
  })
}
