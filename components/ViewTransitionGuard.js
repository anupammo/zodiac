// Cross-document view transitions (globals.css @view-transition) are skipped by the
// browser in some cases: an error page that streams in without the stylesheet, or a
// page from another build. The skip rejects the transition's promises, which shows as
// an uncaught error; sometimes on a transition the page never gets a handle to. Catch
// them before the first frame, so the fade just doesn't happen. Inline: it must run
// before any script file loads.
const GUARD = "(function(){var n=function(){},r=/Transition was (aborted|skipped)/;function q(e){var v=e.viewTransition;if(!v)return;['ready','finished','updateCallbackDone'].forEach(function(k){if(v[k]&&v[k].catch)v[k].catch(n)})}addEventListener('pagereveal',q);addEventListener('pageswap',q);addEventListener('unhandledrejection',function(e){var x=e.reason;if(x&&x.name&&/^(InvalidStateError|AbortError)$/.test(x.name)&&r.test(x.message||''))e.preventDefault()})})()"

export default function ViewTransitionGuard() {
  return <script dangerouslySetInnerHTML={{ __html: GUARD }} />
}
