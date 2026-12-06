// Makes the Android project for ADROS from twa-manifest.json (used by the "Android app" GitHub workflow).
// Usage: node make-project.mjs <out-folder> [site-url]   (site-url is only for testing; default = live site)
import fs from 'fs';
import path from 'path';
import {TwaManifest, TwaGenerator, ConsoleLog} from '@bubblewrap/core';

const out = path.resolve(process.argv[2] || 'build');
const site = process.argv[3];
const here = path.dirname(new URL(import.meta.url).pathname);
const json = JSON.parse(fs.readFileSync(path.join(here, 'twa-manifest.json'), 'utf8'));
// Version code can be set from the workflow (each store upload needs a bigger number).
if (process.env.VERSION_CODE) json.appVersionCode = Number(process.env.VERSION_CODE);
if (process.env.VERSION_NAME) json.appVersionName = json.appVersion = process.env.VERSION_NAME;
if (site) {
  json.iconUrl = site + '/icons/icon-512.png';
  json.maskableIconUrl = site + '/icons/icon-maskable-512.png';
  json.webManifestUrl = site + '/manifest.json';
}
const manifest = new TwaManifest(json);
const problem = manifest.validate();
if (problem) { console.error('twa-manifest.json problem: ' + problem); process.exit(1); }
fs.mkdirSync(out, {recursive: true});
await new TwaGenerator().createTwaProject(out, manifest, new ConsoleLog('adros'));
// Google Play asks new apps to aim at the newest Android (API 36 = Android 16).
const gradleFile = path.join(out, 'app', 'build.gradle');
fs.writeFileSync(gradleFile, fs.readFileSync(gradleFile, 'utf8').replace(/targetSdkVersion \d+/, 'targetSdkVersion 36'));
// ☀️ ADROS is ALWAYS light (Broo2a 29 Nov): the browser must not follow the phone's dark theme.
// The helper library opens the app with "follow the phone" (COLOR_SCHEME_SYSTEM); we change that to LIGHT,
// so the phone's night mode never reaches the app (no dark page, no dark bars).
const launcher = path.join(out, 'app', 'src', 'main', 'java', ...json.packageId.split('.'), 'LauncherActivity.java');
let la = fs.readFileSync(launcher, 'utf8');
la = la.replace(/(package [^;]+;)/, `$1

import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;
import com.google.androidbrowserhelper.trusted.TwaLauncher;
import com.google.androidbrowserhelper.trusted.splashscreens.SplashScreenStrategy;`);
la = la.replace(/\}\s*$/, `
    // Always open ADROS in the LIGHT look, whatever the phone's theme is.
    @Override
    protected TwaLauncher createTwaLauncher() {
        // Open in Chrome when the phone has it: Samsung Internet paints every page dark in dark mode
        // and ignores "always light"; Chrome keeps ADROS light.
        String browser = null;
        for (String p : new String[] {"com.android.chrome", "com.chrome.beta"}) {
            try { getPackageManager().getPackageInfo(p, 0); browser = p; break; } catch (Exception e) { }
        }
        return new TwaLauncher(this, browser) {
            @Override
            public void launch(TrustedWebActivityIntentBuilder twaBuilder,
                               CustomTabsCallback customTabsCallback,
                               SplashScreenStrategy splashScreenStrategy,
                               Runnable completionCallback,
                               TwaLauncher.FallbackStrategy fallbackStrategy) {
                twaBuilder.setColorScheme(CustomTabsIntent.COLOR_SCHEME_LIGHT);
                super.launch(twaBuilder, customTabsCallback, splashScreenStrategy,
                        completionCallback, fallbackStrategy);
            }
        };
    }
}
`);
// (Android 11+ only lets the app see Chrome if it says so here)
const mf = path.join(out, 'app', 'src', 'main', 'AndroidManifest.xml');
let mx = fs.readFileSync(mf, 'utf8');
if (!mx.includes('com.android.chrome')) mx = mx.replace(/(<application\b)/, `<queries>
        <package android:name="com.android.chrome" />
        <package android:name="com.chrome.beta" />
    </queries>

    $1`);
fs.writeFileSync(mf, mx);
if (!la.includes('COLOR_SCHEME_LIGHT')) { console.error('Could not add the always-light code to LauncherActivity.java'); process.exit(1); }
fs.writeFileSync(launcher, la);
fs.writeFileSync(path.join(out, 'twa-manifest.json'), JSON.stringify(manifest.toJson(), null, 2));
console.log('Android project ready in ' + out + ' (version ' + json.appVersionName + ', code ' + json.appVersionCode + ')');
