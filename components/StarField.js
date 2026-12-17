// Static starry background (plan 5.8): a single element painted with CSS
// gradients, no client JavaScript and no per-star animations.
//   density="dense"  hero bands (home, sign pages)
//   density="sparse" everything else
export default function StarField({ density = 'sparse' }) {
  return <div className={`starfield starfield--${density}`} aria-hidden="true" />
}
