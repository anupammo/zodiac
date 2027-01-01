// Runs before the page paints (inline, like ViewTransitionGuard): marks <html> when a
// sign is remembered, so CSS can reserve space for "my sign" blocks (home card) or fold
// the sign list (horoscope, phones) without anything moving once React starts.
// The key is lib/mySign.js MY_SIGN_KEY (not imported: that module is client-only).
// Same test as getMySign: a value with another `sys` is not a saved sign.
const SCRIPT = "try{var v=JSON.parse(localStorage.getItem('zs.mySign'));if(v&&v.slug&&(v.sys==null||v.sys==='tropical'))document.documentElement.setAttribute('data-mysign','1')}catch(e){}"

export default function MySignScript() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
}
