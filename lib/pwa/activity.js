// What the person has done on this page, tracked from the first script run, so automatic
// actions (an update reload, a launch from the home-screen icon) never throw away typing.
let touched = false
let typed = false

if (typeof window !== 'undefined') {
  const mark = () => { touched = true }
  window.addEventListener('pointerdown', mark, { capture: true, once: true, passive: true })
  window.addEventListener('keydown', mark, { capture: true, once: true })
  // Something typed into a form: an automatic reload or navigation would lose it.
  window.addEventListener('input', () => { typed = true }, { capture: true, passive: true })
  window.addEventListener('submit', () => { typed = false }, { capture: true })
}

export const hasTouched = () => touched
export const hasTyped = () => typed
/** The page moved on (client-side navigation): what was typed on the last screen is gone. */
export const clearTyped = () => { typed = false }
