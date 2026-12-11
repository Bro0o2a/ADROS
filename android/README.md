# ADROS Android app (.aab for Google Play / Galaxy Store)

The Android app is a small "wrapper" (Trusted Web Activity) that opens the live web app
https://adrosapp.com/ full screen. Normal app changes go live by themselves:
no new .aab is needed. Make a new .aab only when the store asks, or the name/icon changes.

- `twa-manifest.json` — app id `com.adros.app` (never change it after the first store upload), name, colours, version.
- `make-project.mjs` — turns it into an Android project (Bubblewrap). GitHub runs it; you don't need to.
- Build: GitHub → Actions → **Android app** → **Run workflow** → type the version code (+1 every upload).
  The files are on the run's page (Artifacts) and in a draft Release.

## The link file (no address bar)
Android hides the browser address bar only when https://adrosapp.com/.well-known/assetlinks.json lists the app's
signing key. It is in this repo at `.well-known/assetlinks.json` (`.nojekyll` makes GitHub Pages serve that folder).
After the first upload to Google Play: Play Console → Test and release → App integrity → App signing →
copy the **SHA-256 certificate fingerprint** of the "App signing key" and add it as a 2nd line in that file
(keep the first one: it is our own upload key, used for the test .apk).
