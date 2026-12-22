// Every stylesheet the site uses, in cascade order. Imported first by both
// documents (app/[locale]/layout.js and app/global-not-found.js), so they share one
// CSS chunk in this order and a 404 is styled exactly like any other page.
// Vendor CSS first (purged of unused rules at build time), then the app's own.
import 'bootstrap/dist/css/bootstrap.min.css'
import '@fortawesome/fontawesome-free/css/all.min.css'
import '@/app/globals.css'
// Fonts are self-hosted (Fontsource), so there is no render-blocking request to
// Google. Each file is split by unicode range: a page downloads only the scripts
// it actually shows (Latin, Devanagari, Bengali).
import '@fontsource/cinzel/400.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import '@fontsource/nunito/300.css'
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import '@fontsource/noto-sans-devanagari/400.css'
import '@fontsource/noto-sans-devanagari/600.css'
import '@fontsource/noto-sans-devanagari/700.css'
import '@fontsource/noto-sans-bengali/400.css'
import '@fontsource/noto-sans-bengali/600.css'
import '@fontsource/noto-sans-bengali/700.css'
// The 404 page's own rules (components/lost/LostPage.js), last so they sit after the site's.
// About 9 KB in the shared sheet; a 404 is bundled into every route anyway (see LostPage.js).
import '@/components/lost/lost.css'
