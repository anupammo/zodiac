# Android app (Google Play)

The Play Store app is a **Trusted Web Activity (TWA)**: a thin Android shell that
opens the live site full screen. Every web deploy updates the app instantly; a new
Play release is only needed to change the icon, name or shortcuts.

## One-time setup (about an hour)

1. Install Node 20+, JDK 17 and Android command-line tools, then:
   ```bash
   npm i -g @bubblewrap/cli
   ```
2. **Domain first.** If the brand domain is live, replace `zodiac-ruddy.vercel.app`
   in `twa-manifest.json` with it. Changing the host later means a new app update.
3. Build:
   ```bash
   cd android
   bubblewrap init --manifest https://<your-domain>/manifests/en.webmanifest
   bubblewrap build
   ```
   `init` reads the settings from `twa-manifest.json` and creates an upload
   keystore (`zodiacsign-upload.keystore`). **Back it up and never commit it**
   (it is in `.gitignore`).
4. Create the app in Play Console (₹2,000 one-time developer fee), upload
   `app-release-bundle.aab` to Internal testing, and turn on Play App Signing.
5. Copy the **App signing key SHA-256** from Play Console → Setup → App integrity,
   and in Vercel add (Production):
   - `ANDROID_PACKAGE` = `app.zodiacsign.twa`
   - `ANDROID_CERT_SHA256` = the fingerprint (add the upload key's too, comma
     separated, so local test builds also open without a browser bar)
6. Redeploy, then check `https://<your-domain>/.well-known/assetlinks.json`
   lists the fingerprint. Test with:
   ```bash
   adb shell am start -a android.intent.action.VIEW -d "https://<your-domain>/today"
   ```
   No URL bar at the top = verified.

## Shortcuts and icons

The long-press shortcuts (Today, Daily Horoscope, Compatibility) and their icons
(`public/icons/sc-*-96.png`) match the web manifest. TWA shortcuts are fixed in
the app at build time and are English only; the installed web app shows them in
the install language. Regenerate the icons and iOS launch images with
`node scripts/pwa-assets.js` after changing the app icon.

## TODO before the first Play release (owner)

- [ ] **assetlinks.json is still `[]`.** It needs the SHA-256 fingerprint of the
      Play app signing key, which only exists once the app is created in Play
      Console. Set `ANDROID_PACKAGE` and `ANDROID_CERT_SHA256` in Vercel (step 5).
      Do not put a placeholder fingerprint anywhere: a wrong one is worse than none.
- [ ] The web manifest already lists the Play app in `related_applications`
      (`app.zodiacsign.twa`). If you choose a different package id, change it in
      `app/manifests/[file]/route.js` and in `twa-manifest.json`. Once the app is
      installed, Chrome on Android lets the site see it (`getInstalledRelatedApps`)
      and the web install banner stays hidden, so nobody ends up with two apps.

## Store listing

- Category: Lifestyle. Content rating: Everyone. Data safety: no data collected
  that identifies the user; push tokens are "app functionality"; optional
  feedback contact is "user-provided".
- Listing languages: English, Hindi, Bengali (reuse the meta descriptions and
  the install screenshots in `public/screenshots/`).
- Privacy policy URL: `https://<your-domain>/privacy`.
