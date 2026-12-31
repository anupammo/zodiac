// Runs before the page paints (inline, like components/kit/MySignScript.js): marks <html>
// when this phone has saved profiles, so Today and Family can server-render the new
// visitor's screen (its text paints with the page) while someone with profiles sees the
// loading skeleton instead, with no flash of the wrong one (globals.css .pre-new,
// .pre-returning). The key is lib/wellness/store.js KEY (not imported: client-only).
const SCRIPT = "try{var r=localStorage.getItem('zodiacsign.wellness'),m=r&&JSON.parse(r).members;if(m&&m.length)document.documentElement.setAttribute('data-profiles','1')}catch(e){}"

export default function ProfilesScript() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
}
