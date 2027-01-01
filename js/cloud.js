// =====================================================================
//  ☁️ FAMILY CLOUD (Firebase): the whole family shares the same data, live
// =====================================================================
// Where the data lives in the cloud (Cloud Firestore): families/{family account id}/state/…
//   plan   → people, activities, routines, My day, settings, the planned week, the habits list
//   points → activity ticks, points history, stars   ({ week, since, marks, history, log })
//   habits → good-habit ticks                        ({ marks })
//   news   → the last 30 changes for 🔔 "What's new"  ({ items }, see "WHAT'S NEW" below)
//   (the plan also says who saved it last: change = { by, at, what })
// A tick changes ONLY its own field in the cloud, so two phones ticking at the same time don't overwrite each other.
// Every phone listens for changes (onSnapshot) and redraws within seconds.
// Firestore also keeps its own offline copy: changes made without internet upload when you're back online.
// (This config is not a secret: it only says WHICH Firebase project to use. The Firestore rules protect the data.)
const firebaseConfig = {
  apiKey: "AIzaSyBArJ3-WFiUO_G9g32V6pKURCfzHH0LqX4",
  authDomain: "ani-family-plan.firebaseapp.com",
  projectId: "ani-family-plan",
  storageBucket: "ani-family-plan.firebasestorage.app",
  messagingSenderId: "662014356182",
  appId: "1:662014356182:web:1a46b5b4ded3b34ac33777",
  measurementId: "G-7J9Z81YL1D"
};
const FIREBASE_URL = "https://www.gstatic.com/firebasejs/10.14.1/";   // Firebase JS SDK v10 (modular)
// What this device remembers about the cloud: { uid: the family account it synced with, dirty: changes made before connecting }
const CLOUD_META = SAVE_KEY + ".cloud";
function cloudMeta() { try { return JSON.parse(localStorage.getItem(CLOUD_META)) || {}; } catch (e) { return {}; } }
function setCloudMeta(change) { try { localStorage.setItem(CLOUD_META, JSON.stringify({ ...cloudMeta(), ...change })); } catch (e) {} }

// The data split into the 3 cloud documents (copies), and put back together.
// 🎒 In the app, the school pages are part of "habits" (next to "marks"). In the cloud (v303) they have their own
// documents, one per kid and big part (see "each kid's school data" below), and a kid ticking homework changes only that one item.
function splitData(d) {
  const { points, habitMarks, school, ...plan } = JSON.parse(JSON.stringify(d));
  return { plan, points, habits: { marks: habitMarks || {}, school: school || {} } };
}
function joinData(plan, points, habits) {
  return { ...plan, points: points || {}, habitMarks: (habits && habits.marks) || {}, school: (habits && habits.school) || {} };
}
// The same data always gives the same text (the cloud may return the keys in another order), so we can compare
function sameText(v) {
  return JSON.stringify(v, (k, x) => x && typeof x === "object" && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])) : x);
}

// ---------- 🎒 v303: each kid's school data in its own cloud documents (families/{id}/school/…) ----------
// It used to be ONE "school" field inside the habits document, and a Firestore document holds at most 1 MiB (ours was
// ~730 KB in Nov 2026, growing every day). Now: school/<kid> (the small parts) and school/<kid>~<part> for each big part.
// The app itself still sees data.school = { kid: { part: … } } as before: only the cloud layout changed.
// An OLD app version (not updated yet) may still write habits.school: those "leftovers" only fill in what the new
// documents don't have, and the first new-version phone that sees them moves them across (see schoolMoveOld).
const SCHOOL_BIG = ["learn", "curr", "files", "grades", "wsScores"];
const schoolDocId = (kid, part) => SCHOOL_BIG.includes(part) ? kid + "~" + part : kid;
const schoolKidOf = id => String(id).split("~")[0];
const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
const schoolRef = id => cloud.fb.doc(cloud.db, "families", cloud.familyId, "school", id);
// { kid: { part: … } } → { docId: { part: … } } (every kid always has its main document)
function schoolToDocs(school) {
  const out = {};
  Object.entries(isObj(school) ? school : {}).forEach(([kid, s]) => {
    if (!okId(kid) || !isObj(s)) return;
    out[kid] = out[kid] || {};
    Object.entries(s).forEach(([part, v]) => { const id = schoolDocId(kid, part); (out[id] = out[id] || {})[part] = v; });
  });
  return out;
}
// The school documents in the cloud → { kid: { part: … } }
function schoolFromSnap(snap) {
  const school = {};
  if (snap) snap.forEach(d => { const kid = schoolKidOf(d.id); if (okId(kid)) school[kid] = { ...(school[kid] || {}), ...d.data() }; });
  return school;
}
// The new documents, plus what only an old app version's habits.school has (the new documents win)
function schoolWithOld(fresh, old) {
  const out = JSON.parse(JSON.stringify(fresh || {}));
  Object.entries(isObj(old) ? old : {}).forEach(([kid, s]) => {
    if (!isObj(s)) return;
    if (!isObj(out[kid])) return (out[kid] = JSON.parse(JSON.stringify(s)));
    Object.entries(s).forEach(([part, v]) => {
      const x = out[kid][part];
      if (x === undefined) out[kid][part] = v;
      else if (isObj(x) && isObj(v)) Object.keys(v).forEach(id => { if (!hasOwn(x, id)) x[id] = v[id]; });
    });
  });
  return out;
}
// The habits document as the app knows it: { marks, …, school } (the school part put together from the school documents)
function habitsNow() {
  const s = cloud.snaps, raw = s.habits && s.habits.exists() ? s.habits.data() : {};
  return { ...raw, school: schoolWithOld(schoolFromSnap(s.school), raw.school) };
}
// The habits document as it goes to the cloud: never with "school" inside any more
function habitsForCloud(h) { const { school, ...rest } = h || {}; return rest; }
// 🚚 Leftovers in habits.school (the first time after the update, or written by an old app version): move them to the
// school documents, then take them out of the habits document. One batch: both happen, or neither.
// (🧒 a kid's device moves only that kid's own school data)
function schoolMoveOld() {
  const s = cloud.snaps, fb = cloud.fb;
  if (!cloud.ready || !s.habits || !s.school || s.habits.metadata.fromCache || s.school.metadata.fromCache || !s.habits.exists()) return;
  const old = s.habits.data().school;
  if (old === undefined) return;
  const kid = isKidDevice() ? kidDeviceId() : null;
  if (!isObj(old) || !Object.keys(old).length) {   // (an empty or odd "school" field: just remove it)
    if (!kid) fb.updateDoc(cloud.refs.habits, { school: fb.deleteField() }).catch(cloudError);
    return;
  }
  const kids = Object.keys(old).filter(k => okId(k) && (!kid || k === kid));
  if (!kids.length) return;
  const sign = sameText(kids.map(k => old[k]));
  if (cloud.schoolMoving === sign) return;   // (already on its way)
  cloud.schoolMoving = sign;
  const all = habitsNow().school, batch = fb.writeBatch(cloud.db);
  kids.forEach(k => {
    if (isObj(all[k])) Object.entries(schoolToDocs({ [k]: all[k] })).forEach(([id, doc]) => batch.set(schoolRef(id), doc, { merge: true }));
    batch.update(cloud.refs.habits, new fb.FieldPath("school", k), fb.deleteField());
  });
  batch.commit().then(() => console.info("🎒 School data moved to its own documents: " + kids.join(", ")))
    .catch(err => { cloud.schoolMoving = null; cloudError(err); });
}
// 🎒 Upload what changed in the school data: one document per kid (and per big part), only the items that changed
// (🧒 a kid's device: only that kid's own documents)
function schoolCloudSend(was, is) {
  if (sameText(was || {}) === sameText(is || {})) return;
  const fb = cloud.fb, kid = isKidDevice() ? kidDeviceId() : null, a = schoolToDocs(was), b = schoolToDocs(is);
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach(id => {
    const k = schoolKidOf(id), x = a[id], y = b[id], ref = schoolRef(id);
    if ((kid && k !== kid) || sameText(x) === sameText(y)) return;
    if (!y) { if (!isObj(is) || !hasOwn(is, k)) fb.deleteDoc(ref).catch(cloudError); return; }   // (only when the kid itself was removed)
    if (!x) return fb.setDoc(ref, y, { merge: true }).catch(cloudError);
    const changes = [], path = (...p) => new fb.FieldPath(...p);
    // (like before: a part only goes away when the whole kid does, so an older version never deletes a newer version's part)
    Object.keys(y).forEach(part => {
      const p = x[part], q = y[part];
      if (sameText(p) === sameText(q)) return;
      if (part === "info" || !isObj(p) || !isObj(q)) return changes.push(path(part), q);
      new Set([...Object.keys(p), ...Object.keys(q)]).forEach(item => {
        if (sameText(p[item]) !== sameText(q[item])) changes.push(path(part, item), hasOwn(q, item) ? q[item] : fb.deleteField());
      });
    });
    if (changes.length) fb.updateDoc(ref, ...changes).catch(err => err && err.code === "not-found" ? fb.setDoc(ref, y, { merge: true }).catch(cloudError) : cloudError(err));
  });
}
// Replace all the school documents (first upload, "Replace cloud", Import backup …): kids that are gone lose their documents
function schoolCloudSetAll(school) {
  const fb = cloud.fb, docs = schoolToDocs(school);
  Object.entries(docs).forEach(([id, doc]) => fb.setDoc(schoolRef(id), doc).catch(cloudError));
  if (cloud.snaps.school) cloud.snaps.school.forEach(d => { if (!hasOwn(docs, d.id)) fb.deleteDoc(d.ref).catch(cloudError); });
}

// ---------- 📊 ANALYTICS (Google Analytics for Firebase): how many people use the app, and which pages they open ----------
// Only when the app is opened over https (not as a file). It sends ONLY: the automatic page_view / session events,
// a "screen_view" with the page's fixed English name (Today, Calendar, School …) and the user property role = parent | kid.
// NEVER names, emails, family ids, kid codes, school work, moods or anything the family typed: no setUserId, and the
// page_view gets a neutral title and the address without ?… / #… . No Google signals or ad personalisation.
// (The measurementId is in firebaseConfig; without one the SDK would fetch it by itself.)
const ANALYTICS_SCREENS = { home: "Today", mine: "Calendar", school: "School", points: "Points", me: "Profile", report: "Kids report",
                            diary: "My day", settings: "Settings", family: "Family", add: "Add activities", extra: "More pages",
                            setup: "Setup", start: "Who are you" };
let an = null, anScreen = null;   // { mod, a } once it's ready · the last screen sent
async function startAnalytics(app) {
  if (location.protocol !== "https:" || an || isKidDevice()) return;   // (👧 never on a kid's device)
  try {
    const mod = await import(FIREBASE_URL + "firebase-analytics.js");
    if (!(await mod.isSupported())) return;
    const a = mod.initializeAnalytics(app, { config: { page_title: "ADROS", page_location: location.origin + location.pathname,
                                                      allow_google_signals: false, allow_ad_personalization_signals: false } });
    an = { mod, a };
    sendAnalyticsRole();
    trackScreen(screen);
  } catch (e) { console.warn("Analytics:", e); }   // (blocked by the browser or no internet: the app works the same)
}
function trackScreen(name) {
  if (!an || name === anScreen) return;
  anScreen = name;
  const label = ANALYTICS_SCREENS[name] || "Other";   // (a fixed name, never anything from the family's data)
  try { an.mod.logEvent(an.a, "screen_view", { firebase_screen: label, firebase_screen_class: label }); } catch (e) {}
}
function sendAnalyticsRole() {
  if (!an || !cloud.user) return;
  try { an.mod.setUserProperties(an.a, { role: isKidDevice() ? "kid" : "parent" }); } catch (e) {}
}

// ---------- Starting: load Firebase, then wait for the family login ----------
async function startCloud() {
  if (!cloud.enabled) return showSync();          // opened as a file: this device only
  if (cloud.fb || cloud.loading) return;
  cloud.loading = true;
  if (!cloudMeta().uid) showLogin("Connecting…", true);   // never signed in here: the login comes first
  showSync();
  try {
    const [app, auth, store] = await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"]
      .map(file => import(FIREBASE_URL + file)));
    cloud.fb = { ...app, ...auth, ...store };
  } catch (e) {
    // No internet (or Firebase is blocked): keep working on this device, and try again when the internet is back.
    console.warn("Firebase didn't load:", e);
    cloud.loading = false;
    cloud.fbFailed = true;   // (📴 the pill may say Offline now, see showSync)
    window.addEventListener("online", startCloud, { once: true });
    if (!cloudMeta().uid) showLogin("No internet. Connect to the internet to sign in the first time.", true);
    return showSync();
  }
  cloud.loading = false;
  cloud.fbFailed = false;
  const fb = cloud.fb, app = fb.initializeApp(firebaseConfig);
  cloud.app = app;                // (📊 Analytics starts once we know this is a parent's device: see applyRole)
  cloud.auth = fb.getAuth(app);   // remembers the login on this device (until "Sign out")
  try {
    // Offline persistence: Firestore keeps a copy on the device and queues changes until you're online again
    cloud.db = fb.initializeFirestore(app, { ignoreUndefinedProperties: true,
      localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
  } catch (e) {
    console.warn("Offline copy not available:", e);
    cloud.db = fb.getFirestore(app);
  }
  fb.onAuthStateChanged(cloud.auth, user => user ? cloudSignedIn(user) : cloudSignedOut());
}

// ---------- The first screen: 👨‍👩‍👧 I'm a parent (sign in / new family / parent code) · 🧒 I'm a kid (a code) ----------
let lgMode = "signin";
// 🔒 v305 (Broo2a): while the sign-in page shows, the app behind it is "inert": screen readers and Tab can't reach
// its buttons (they found "Sign out" there). Only the app's pages: pop-ups the sign-in page opens (🔒 Privacy, Terms) still work.
function loginInert(on) { document.querySelectorAll("body > section.screen, body > header, #kidBarAll").forEach(el => el.inert = on); }
function showLogin(message, busy) {
  $("loginScreen").hidden = false; loginInert(true);
  $("loginHint").textContent = message || "Who is using this phone?";
  $("loginBtn").disabled = $("kidBtn").disabled = !!busy;
  showSync();
}
function hideLogin() { $("loginScreen").hidden = true; loginInert(false); $("loginErr").textContent = $("kidErr").textContent = ""; $("loginPass").value = ""; }
// step: "choose" | "parent" | "kid"
function loginStep(step) {
  $("lgChoose").hidden = step !== "choose";
  $("loginForm").hidden = step !== "parent";
  $("kidForm").hidden = step !== "kid";
  if (step === "parent") loginMode(lgMode);
  if (step === "kid") $("kidCode").focus();
  // (🔑 v340 retest report: Back to the start clears the code, so the next person on this phone doesn't see it)
  if (step === "choose") { document.querySelectorAll(".lg3-box").forEach(x => x.value = ""); $("kidCode").value = ""; $("kidErr").textContent = ""; }
}
const LG_MODES = {
  signin: ["Sign in", "Sign in with Google, Apple or your parent email.", "Sign in"],
  create: ["New family", "Make a family account. You'll add your kids next.", "Create a family account"],
  code:   ["Parent code", "Another parent gave you a code? Type the code, then sign up with Google, Apple or your own email.", "Join the family"]
};
function loginMode(mode) {
  // (🔐 v317 QA report: the phone's saved sign-in never fills New family / Parent code: empty boxes, a new password)
  if (mode !== "signin" && lgMode !== mode) { $("loginEmail").value = ""; $("loginPass").value = ""; }
  $("loginEmail").autocomplete = mode === "signin" ? "username" : "off";
  lgMode = mode;
  const [title, hint, btn] = LG_MODES[mode];
  $("lgTitle").textContent = title;
  $("lgModeHint").textContent = hint;
  $("loginBtn").textContent = btn;
  $("lgFamilyRow").hidden = mode !== "create";
  $("lgNameRow").hidden = mode === "signin";
  $("lgCodeRow").hidden = mode !== "code";
  $("lgAdultRow").hidden = mode === "signin";
  $("lgForgot").hidden = mode !== "signin";
  $("loginPass").autocomplete = mode === "signin" ? "current-password" : "new-password";
  document.querySelectorAll("[data-lgmode]").forEach(b => { b.classList.toggle("on", b.dataset.lgmode === mode); b.setAttribute("aria-selected", b.dataset.lgmode === mode); });
  $("loginErr").textContent = "";
  $("loginErr").classList.remove("ok");
}
$("loginScreen").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.lg === "parent") return loginStep("parent");
  if (b.dataset.lg === "kid") return loginStep("kid");
  if (b.dataset.lg === "back") return loginStep("choose");
  if (b.dataset.lgmode) return loginMode(b.dataset.lgmode);
  if (b.dataset.lg === "forgot") return forgotPassword();
  if (b.dataset.lgsocial) return socialSignIn(b.dataset.lgsocial);
});
// 📱 Inside the iPhone app (Capacitor) a web pop-up can't open (and Google blocks sign-in in an app's web view).
// v344: an iPhone app build with the FirebaseAuthentication plugin opens the REAL iPhone Google / Apple sign-in instead
// (nativeCredential below). An older build without it: email only (buttons hidden).
const inIosApp = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const hasNativeAuth = () => inIosApp() && typeof window.Capacitor.nativePromise === "function"
  && (window.Capacitor.PluginHeaders || []).some(h => h && h.name === "FirebaseAuthentication");
if (inIosApp() && !hasNativeAuth()) $("lgSocial").hidden = true;
// 🍎 Turn to true once Apple is switched on in Firebase (Authentication → Sign-in method → Apple): until then no button that fails
const APPLE_SIGNIN_ON = true;
if (!APPLE_SIGNIN_ON) document.querySelector('[data-lgsocial="apple"]').hidden = true;
// A code as typed → "ABC234" (spaces gone, capitals; O → 0 is not a code letter, so it stays and fails)
const typedCode = id => $(id).value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
// Friendly words for Firebase's error codes (no developer words: a family sees these)
const helpLine = () => CONTACT ? ` If it keeps happening, email ${CONTACT}.` : "";
function loginError(err) {
  const code = (err && err.code) || "";
  if (/invalid-credential|wrong-password|user-not-found|invalid-login-credentials/.test(code)) return "That email or password isn't right. Please try again.";
  if (code.includes("invalid-email")) return "That doesn't look like an email address. Please check it.";
  if (code.includes("missing-password")) return "Please type the password.";
  if (code.includes("too-many-requests")) return "Too many tries. Please wait a few minutes, then try again.";
  if (code.includes("network-request-failed")) return "No internet. Connect to the internet and try again.";
  if (code.includes("weak-password")) return "The password needs 6 or more letters or numbers.";
  if (code.includes("email-already-in-use")) return "This email already has an account. Tap “Sign in” and use its password.";
  if (code.includes("popup-blocked")) return "The phone blocked the sign-in window. Please allow pop-ups for ADROS and try again.";
  if (code.includes("account-exists-with-different-credential")) return "This email already has an ADROS account. Sign in with your email and password.";
  if (code.includes("user-mismatch")) return "That's a different account. Please choose the account you signed in with.";
  if (code.includes("user-disabled")) return "This account is turned off." + helpLine();
  if (code.includes("operation-not-allowed") || code.includes("unauthorized-domain")) return "Signing in isn't working right now." + helpLine();
  return "Couldn't sign in. Please try again." + (code ? ` (${code})` : "");
}
// 👨‍👩‍👧 Parent: sign in, or create the account (new family / parent code). Then cloudSignedIn() → resolveMember() takes over.
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("loginEmail").value.trim(), pass = $("loginPass").value, fb = cloud.fb, mode = lgMode;
  $("loginErr").classList.remove("ok");
  if (!email || !pass) return $("loginErr").textContent = "Please type the email and the password.";
  const pending = lgPending(mode);
  if (pending === false) return;
  $("loginBtn").disabled = true;
  $("loginBtn").textContent = "One moment…";
  $("loginErr").textContent = "";
  cloud.pending = pending;
  try {
    if (mode === "signin") await fb.signInWithEmailAndPassword(cloud.auth, email, pass);
    else {
      // A new account. (Already has one? Then sign in with it.)
      try { await fb.createUserWithEmailAndPassword(cloud.auth, email, pass); }
      catch (err) {
        if (!(err.code || "").includes("email-already-in-use")) throw err;
        // Wrong password for that email: say the email already has an account (not just "isn't right")
        await fb.signInWithEmailAndPassword(cloud.auth, email, pass).catch(() => { throw err; });
      }
    }
  } catch (err) { cloud.pending = null; $("loginErr").classList.remove("ok"); $("loginErr").textContent = loginError(err); }
  $("loginBtn").disabled = false;
  $("loginBtn").textContent = LG_MODES[lgMode][2];   // (only the button: loginMode() would also wipe the error message)
});
// New family / Parent code: check the boxes, and say what to make after the sign-in. false = something is missing (the message is shown).
function lgPending(mode) {
  const familyName = $("lgFamily").value.trim().slice(0, 40), parentName = $("lgName").value.trim().slice(0, 30), code = typedCode("lgPCode");
  const say = text => { $("loginErr").textContent = text; return false; };
  if (mode === "create" && !familyName) return say("Please type your family name.");
  if (mode === "code" && !isCode(code)) return say("Please type the 6-character parent code.");
  if (mode !== "signin" && !$("lgAdult").checked) return say("Please tick the box to say you are the parent and 18 or older.");
  if (!cloud.fb) return say("No internet yet. Connect to the internet and try again.");
  return mode === "create" ? { kind: "create", familyName, parentName } : mode === "code" ? { kind: "parentcode", code, parentName } : null;
}
// 🔑 v333 Google / Apple: a pop-up asks which account, then cloudSignedIn() → resolveMember() takes over (same as email).
// Sign in with an account that has no family yet → "This account isn't in a family yet" (it never makes a family by itself).
function socialProvider(kind) {
  const fb = cloud.fb;
  if (kind === "apple") { const p = new fb.OAuthProvider("apple.com"); p.addScope("email"); p.addScope("name"); return p; }
  const p = new fb.GoogleAuthProvider();
  p.setCustomParameters({ prompt: "select_account" });   // (always asks which Google account: handy on a shared phone)
  return p;
}
// The user closed the pop-up (or tapped twice): no error message
const socialCancelled = err => /popup-closed-by-user|cancelled-popup-request|user-cancelled/.test((err && err.code) || "")
  || (hasNativeAuth() && /cancel|error 1001\b/i.test((err && err.message) || ""));   // (iPhone sheet closed: "canceled" / Apple error 1001)
let socialBusy = false;
async function socialSignIn(kind) {
  if (socialBusy) return;
  $("loginErr").classList.remove("ok");
  const pending = lgPending(lgMode);
  if (pending === false) return;
  socialBusy = true;
  $("loginErr").textContent = "";
  cloud.pending = pending;
  try {
    if (hasNativeAuth()) {
      const got = await nativeCredential(kind);
      if (got.name && pending && !pending.parentName) pending.parentName = firstNameOf({ displayName: got.name });
      await cloud.fb.signInWithCredential(cloud.auth, got.cred);
    } else await cloud.fb.signInWithPopup(cloud.auth, socialProvider(kind));
  }
  catch (err) {
    cloud.pending = null;
    if (!socialCancelled(err)) $("loginErr").textContent = loginError(err);
  } finally { socialBusy = false; }
}
// 🔐 Signed in with a password? (Google / Apple accounts have none: they confirm with their pop-up instead)
const hasPassword = user => !!user && !user.isAnonymous &&
  (user.providerData && user.providerData.length ? user.providerData.some(p => p.providerId === "password") : !!user.email);
const socialName = user => (user && (user.providerData || []).some(p => p.providerId === "apple.com")) ? "Apple" : "Google";
// A fresh sign-in before something only a parent may do (🤖 AI OK, 🗑️ delete): the password, or the Google / Apple pop-up
function reauthParent(pass) {
  const fb = cloud.fb, user = cloud.user;
  if (hasPassword(user)) return fb.reauthenticateWithCredential(user, fb.EmailAuthProvider.credential(user.email, pass));
  const kind = socialName(user) === "Apple" ? "apple" : "google";
  if (hasNativeAuth()) return nativeCredential(kind).then(got => fb.reauthenticateWithCredential(user, got.cred));
  return fb.reauthenticateWithPopup(user, socialProvider(kind));
}
// 📱 v344 iPhone app: the iPhone's own Google / Apple sheet (plugin, skipNativeAuth) gives a ticket (id token);
// Firebase on the page then signs in with it, so everything after is the same as on the website.
async function nativeCredential(kind) {
  const fb = cloud.fb;
  const res = await window.Capacitor.nativePromise("FirebaseAuthentication", kind === "apple" ? "signInWithApple" : "signInWithGoogle",
    kind === "apple" ? { skipNativeAuth: true, scopes: ["email", "name"] } : { skipNativeAuth: true });
  const c = res && res.credential;
  if (!c || !c.idToken) throw { code: "auth/user-cancelled" };
  const cred = kind === "apple" ? new fb.OAuthProvider("apple.com").credential({ idToken: c.idToken, rawNonce: c.nonce })
    : fb.GoogleAuthProvider.credential(c.idToken, c.accessToken || null);
  return { cred, name: res.user && res.user.displayName };
}
// 📧 "We sent a link" is written in the sign-in card itself: a toast sits BEHIND the sign-in screen, so nobody saw it before v230
function resetSentNote(email) {
  const el = $("loginErr");
  el.textContent = "📧 Done! If " + email + " has an ADROS account, we emailed it a link to choose a new password. Check your inbox and your spam/junk folder. The email comes from noreply@ani-family-plan.firebaseapp.com.";
  el.classList.add("ok");
}
// 🔑 Forgot password: Firebase emails a link to choose a new one (same answer whether or not the email has an account)
async function forgotPassword() {
  const email = $("loginEmail").value.trim(), fb = cloud.fb;
  $("loginErr").classList.remove("ok");
  if (!email) { $("loginErr").textContent = "Type your email above first, then tap “Forgot password?” again."; return $("loginEmail").focus(); }
  if (!fb) return $("loginErr").textContent = "No internet yet. Connect to the internet and try again.";
  try {
    $("lgForgot").disabled = true;
    await fb.sendPasswordResetEmail(cloud.auth, email);
    resetSentNote(email);
  } catch (err) {
    const code = (err && err.code) || "";
    if (code.includes("user-not-found")) return resetSentNote(email);
    $("loginErr").textContent = loginError(err);
  } finally { $("lgForgot").disabled = false; }
}
// 🧒 Kid: the code → signed in without an email (anonymous), as that kid. This device remembers it.
$("kidForm").addEventListener("submit", async e => {
  e.preventDefault();
  const code = typedCode("kidCode");
  if (!isCode(code)) return $("kidErr").textContent = "Your code has 6 letters and numbers. Ask your parent for your code.";
  if ($("kidBtn").disabled) return;   // (already checking)
  // (⏳ v317 QA report "a kid's code needed 2 taps": say so at once, and wait up to 15 s for the cloud part to load instead of failing the 1st tap)
  $("kidBtn").disabled = true;
  $("kidErr").textContent = "⏳ Checking your code…";
  for (let i = 0; i < 30 && !cloud.fb; i++) await new Promise(r => setTimeout(r, 500));
  const fb = cloud.fb;
  if (!fb) { $("kidBtn").disabled = false; return $("kidErr").textContent = "No internet. Connect to the internet and try again."; }
  cloud.pending = { kind: "kid", code };
  try { await fb.signInAnonymously(cloud.auth); }
  catch (err) {
    cloud.pending = null;
    $("kidErr").textContent = (err.code || "").includes("operation-not-allowed") ? "Kid sign-in isn't working right now. Please ask your parent." : loginError(err);
  }
  $("kidBtn").disabled = false;
});

// ---------- Who is this account? members/{uid} = { familyId, role: "parent" | "kid", kidId?, code?, name? } ----------
// Made here the first time: a new family (familyId = the new uid), a kid's code, a 2nd parent's code,
// or our first family account (it becomes that family's parent). Throws "badcode" / "nofamily" / a Firestore error.
// The first name Google / Apple gave (email accounts: none)
const firstNameOf = user => ((user && user.displayName) || "").trim().split(/\s+/)[0].slice(0, 30);
async function resolveMember(user) {
  const fb = cloud.fb, ref = fb.doc(cloud.db, "members", user.uid), pending = cloud.pending;
  cloud.pending = null;
  let snap;
  try { snap = await fb.getDoc(ref); }
  catch (err) {
    // The Firestore rules from before families (no "members" yet): our family's account works exactly as before
    if (user.uid === OLD_FAMILY_UID) return { familyId: user.uid, role: "parent" };
    throw err;
  }
  if (snap.exists()) {
    // "New family" / "Parent code" with an email that is already in a family: open that family, and say so
    if (pending && (pending.kind === "create" || pending.kind === "parentcode")) cloud.alreadyNote = true;
    return snap.data();
  }
  if (user.uid === OLD_FAMILY_UID) {
    const m = { familyId: user.uid, role: "parent" };
    await fb.setDoc(ref, m).catch(err => console.warn("Member:", err));
    return m;
  }
  if (!pending) throw new Error("nofamily");
  if (pending.kind === "create") {
    const m = { familyId: user.uid, role: "parent", name: pending.parentName || firstNameOf(user) };
    await fb.setDoc(ref, m);
    await fb.setDoc(fb.doc(cloud.db, "families", user.uid), { name: pending.familyName, createdBy: user.uid, createdAt: new Date().toISOString() }, { merge: true });
    cloud.fresh = pending;
    return m;
  }
  // A code: a kid's (kidId = that kid), or a 2nd parent's (kidId = "parent")
  const codeRef = fb.doc(cloud.db, "codes", pending.code), c = await fb.getDoc(codeRef).catch(() => null);
  const code = c && c.exists() ? c.data() : null, forParent = pending.kind === "parentcode";
  if (!code || !code.familyId || (code.kidId === "parent") !== forParent) throw new Error("badcode");
  const m = forParent ? { familyId: code.familyId, role: "parent", name: pending.parentName || firstNameOf(user), code: pending.code }
                      : { familyId: code.familyId, role: "kid", kidId: code.kidId, code: pending.code };
  await fb.setDoc(ref, m);
  if (forParent) fb.deleteDoc(codeRef).catch(() => {});   // a parent code works once
  return m;
}
const isKidDevice = () => (cloud.role || cloudMeta().role) === "kid";
const kidDeviceId = () => cloud.kidId || cloudMeta().kidId || null;

// Signed in: find the family, then listen to its 3 documents. Every change (from any phone) arrives here.
async function cloudSignedIn(user) {
  if (cloud.user && cloud.user.uid === user.uid) { hideLogin(); return showSync(); }
  const known = cloudMeta().member, turn = cloud.turn = (cloud.turn || 0) + 1,
        wasKid = (cloud.pending && cloud.pending.kind === "kid") || (!cloud.pending && !!known && known.role === "kid");
  if (!known || known.uid !== user.uid) showLogin("Signing in…", true);
  let m = null;
  try { m = await resolveMember(user); }
  catch (err) {
    if (turn !== cloud.turn) return;
    const sure = err.message === "badcode" || err.message === "nofamily" || err.code === "permission-denied";
    // No internet (or the cloud is slow): use what this device already knows about this account, and keep it signed in
    if (!sure && known && known.uid === user.uid) m = known;
    else if (!sure) {
      showLogin("No internet? Connect to the internet, then open the app again.", false);
      window.addEventListener("online", () => { cloud.user = null; cloudSignedIn(user); }, { once: true });
      return;
    } else {
      // Wrong code / no family / not allowed: signed out again, with a friendly message on the right step
      const msg = err.message === "badcode" ? (wasKid ? "That code isn't right. Ask your parent to check it: Family members → your name → 👁 Show (or 🔁 New code)." : "That parent code isn't right. Ask the other parent for a new one.")
        : err.message === "nofamily" && wasKid ? "A parent signed this phone out. Type your code to come back."
        : err.message === "nofamily" ? "This account isn't in a family yet. Tap “New family”, or “Parent code”."
        : "The cloud said no to this account." + helpLine();
      if (user.isAnonymous) fb_deleteQuietly(user); else cloud.fb.signOut(cloud.auth).catch(() => {});
      showLogin();
      loginStep(wasKid ? "kid" : "parent");
      $(wasKid ? "kidErr" : "loginErr").textContent = msg;
      return;
    }
  }
  if (turn !== cloud.turn) return;
  hideLogin();
  cloud.user = user;
  cloud.familyId = m.familyId;
  cloud.role = m.role === "kid" ? "kid" : "parent";
  cloud.kidId = cloud.role === "kid" ? m.kidId : null;
  setCloudMeta({ role: cloud.role, kidId: cloud.kidId, member: { uid: user.uid, familyId: m.familyId, role: cloud.role, kidId: cloud.kidId,
                 ...(typeof m.person === "string" ? { person: m.person } : {}), ...(typeof m.name === "string" ? { name: m.name } : {}) } });   // (👤 who this account is)
  applyRole();
  appErrors.forEach(sendAppError);   // ⚠️ problems from before the sign-in
  if (cloud.alreadyNote) { cloud.alreadyNote = false; toast("ℹ️ This email already has a family, so we opened it.", 5000); }
  // 🆕 A new family: this device starts with only the parent (then "Add your kids")
  if (cloud.fresh) {
    data = freshFamilyData(cloud.fresh.parentName);
    savedJson = JSON.stringify(data);
    storeLocal();
    me = DAD;
  }
  const fb = cloud.fb, ref = name => fb.doc(cloud.db, "families", cloud.familyId, "state", name);
  cloud.refs = { plan: ref("plan"), points: ref("points"), habits: ref("habits"),
                 school: fb.collection(cloud.db, "families", cloud.familyId, "school") };   // (🎒 v303: the kids' school documents)
  cloud.schoolMoving = null;
  cloud.snaps = {};
  cloud.ready = false;
  clearTimeout(cloud.cacheTimer); cloud.cacheTimer = null; cloud.cacheOk = false;   // (see cloudFirstSync)
  cloud.base = savedJson;   // this device's data now: changes made before the cloud answers are kept (see keepEarlyChanges)
  cloud.unsub = [];
  Object.keys(cloud.refs).forEach(name => cloudListen(name, turn));
  // 🔔 The family's news list (a 4th document, kept apart from the data)
  feed.ref = ref("news");
  feed.items = {};
  feed.live = false;
  cloud.unsub.push(fb.onSnapshot(feed.ref, { includeMetadataChanges: true }, feedSnap, err => console.warn("News:", err)));
  // 🤖 The worksheets and explanations (each its own document, see AI HELP)
  aiListen();
  if (cloud.role === "kid") cloud.unsub.push(fb.onSnapshot(fb.doc(cloud.db, "members", user.uid), kidSignedOutWatch, () => {}));
  showSync();
  if (screen === "settings") render();
}
// 👂 Listen to one of the 3 documents. v246: when the cloud stops the listening because of an error (the internet dropped,
// the cloud said no for a moment …), it used to stay stopped until the app was closed, so other phones' changes never came.
// Now it starts listening again by itself (after 5 s, then longer, at most every 60 s), while the same account is signed in.
function cloudListen(name, turn, wait = 5000) {
  if (turn !== cloud.turn || !cloud.user || !cloud.refs || !cloud.refs[name]) return;
  let heard = false;
  cloud.unsub.push(cloud.fb.onSnapshot(cloud.refs[name], { includeMetadataChanges: true },
    snap => { heard = true; cloudSnap(name, snap); },
    err => {
      cloudError(err);
      setTimeout(() => cloudListen(name, turn, heard ? 5000 : Math.min(60000, wait * 2)), wait);
    }));
}
// 🚪 A parent signed this kid's phone out (Family → the kid → "Sign out X's phone"): forget everything here, back to the login
const KID_OUT = "adros-kid-signed-out";
async function kidSignedOutWatch(snap) {
  if (snap.exists() || snap.metadata.fromCache || !cloud.user) return;
  cloud.unsub.forEach(stop => stop()); cloud.unsub = []; cloud.ready = false;
  try { Object.keys(localStorage).filter(k => k.startsWith(SAVE_KEY)).forEach(k => localStorage.removeItem(k)); localStorage.removeItem(CLOUD_META); localStorage.setItem(KID_OUT, "1"); } catch (e) {}
  await soLimit(cloud.user.isAnonymous ? cloud.fb.deleteUser(cloud.user) : cloud.fb.signOut(cloud.auth), 3000);
  await soLimit((async () => { await cloud.fb.terminate(cloud.db); await cloud.fb.clearIndexedDbPersistence(cloud.db); })(), 3000);
  location.reload();
}
// A kid's wrong code: the empty no-email account is removed again
function fb_deleteQuietly(user) { cloud.fb.deleteUser(user).catch(() => cloud.fb.signOut(cloud.auth).catch(() => {})); }
// A new family's first data: only the parent (the family's admin, like Bro2a in ours)
function freshFamilyData(parentName) {
  const d = emptyData();
  d.users = [{ id: DAD, name: parentName || "Parent", emoji: "🦸‍♂️", color: "blue" }];
  return d;
}
// 🧒 / 👨‍👩‍👧 The device's role: a kid's device hides Settings, Switch user, backups and deleting (see the kid-device CSS)
function applyRole() {
  document.body.classList.toggle("kid-device", isKidDevice());
  // 📊 Analytics: parents' devices only, never a kid's (kids' privacy). A device that becomes a kid's stops counting.
  if (!isKidDevice() && cloud.app) startAnalytics(cloud.app);
  if (isKidDevice() && an) { try { an.mod.setAnalyticsCollectionEnabled(an.a, false); } catch (e) {} an = null; }
  sendAnalyticsRole();   // 📊 role = parent (nothing else about the person)
  if (isKidDevice() && exists(kidDeviceId())) { me = kidDeviceId(); if (screen === "start") go("home"); }
}
function cloudSignedOut() {
  me = null;   // (👤 signed out: the next sign-in decides who this device is)
  setCloudMeta({ devicePerson: null });   // (the "Which parent are you?" pick on this device is forgotten too)
  cloud.turn = (cloud.turn || 0) + 1;
  cloud.unsub.forEach(stop => stop());
  cloud.unsub = [];
  cloud.user = null;
  cloud.familyId = cloud.role = cloud.kidId = null;
  setCloudMeta({ role: null, kidId: null, member: null });   // nobody is signed in: not a kid's device any more
  document.body.classList.remove("kid-device");
  cloud.ready = false;
  cloud.snaps = {};
  feed.ref = null;
  aiDocs.worksheets = {}; aiDocs.explanations = {};
  showLogin();
  let kidOut = false;
  try { kidOut = localStorage.getItem(KID_OUT) === "1"; localStorage.removeItem(KID_OUT); } catch (e) {}
  if (kidOut) { loginStep("kid"); $("kidErr").textContent = "A parent signed this phone out. Type your code to come back."; }
}

// A new copy of one document arrived (from the cloud, or our own change coming back)
function cloudSnap(name, snap) {
  cloud.snaps[name] = snap;
  showSync();
  if (!cloud.ready) return cloudFirstSync();
  if (name === "habits" || name === "school") {   // (🎒 both make up the app's habits part)
    // (a moment later, so when one change touches both, e.g. moving the school data, the app sees them together)
    clearTimeout(cloud.habitsTimer);
    cloud.habitsTimer = setTimeout(() => {
      if (!cloud.ready || !cloud.snaps.habits) return;
      if (cloud.snaps.habits.exists() || cloud.snaps.school) cloudApply("habits", habitsNow());
      schoolMoveOld();
    }, 150);
    return;
  }
  if (snap.exists()) cloudApply(name, snap.data());
  else if (name === "plan" && !snap.metadata.fromCache && !snap.metadata.hasPendingWrites) familyMaybeGone();
}
// 🗑️ The family's plan vanished while this phone was open: was the family account deleted (on another phone)?
// Then this phone forgets everything too (and a kid's code login is removed), instead of putting the data back.
async function familyMaybeGone() {
  if (!cloud.user || cloud.user.uid === OLD_FAMILY_UID) return;
  let gone = false;
  try { gone = !(await cloud.fb.getDoc(cloud.fb.doc(cloud.db, "members", cloud.user.uid))).exists(); } catch (e) { return; }
  if (!gone) return;
  cloud.unsub.forEach(stop => stop()); cloud.unsub = []; cloud.ready = false;
  if (cloud.user.isAnonymous) await cloud.fb.deleteUser(cloud.user).catch(() => {});
  try { await cloud.fb.signOut(cloud.auth); } catch (e) {}
  accountGone("🗑️ This family account was deleted. Thank you for using ADROS.");
}

// ---------- The first time (on this device, since opening the app): match up the cloud and this device ----------
function cloudFirstSync() {
  const s = cloud.snaps;
  if (!s.plan || !s.points || !s.habits || !s.school || cloud.asking) return;
  const cloudHasData = s.plan.exists(), cached = [s.plan, s.points, s.habits, s.school].some(x => x.metadata.fromCache);
  // Not in the offline copy yet: wait for the cloud's real answer before deciding it's empty
  if (!cloudHasData && cached) return;
  // ⚠️ Only this phone's OLD offline copy so far (e.g. a phone not opened for days): wait for the cloud's real answer,
  // so old activities are never taken as the family's plan. No answer in 10 s (no internet): go on with the copy,
  // but the plan is not sent up until the cloud has really answered (see cloudUpload).
  if (cached && !cloud.cacheOk) {
    if (!cloud.cacheTimer) cloud.cacheTimer = setTimeout(() => { cloud.cacheOk = true; if (!cloud.ready) cloudFirstSync(); }, 10000);
    return;
  }
  // 1) The cloud is empty: upload everything from this device
  if (!cloudHasData) {
    cloudUploadAll();
    cloudReady();
    // 🆕 A new family: "Add your kids" first
    if (cloud.fresh) { cloud.fresh = null; me = DAD; familySetup = true; return go("family"); }
    return toast("☁️ Your data is now in the family cloud. Sign in on the other phones to see it.", 5000);
  }
  const remote = cloudData(), local = JSON.parse(savedJson), meta = cloudMeta();
  const nothingHere = !local.fixed.length && !local.flexible.length && !local.routines.length
    && !Object.keys(local.points.marks).length && !Object.keys(local.habitMarks).length && !Object.keys(local.school || {}).length;
  // 2) Same data, nothing on this device yet, or this device was already in sync (the cloud is just newer): use the cloud
  // (a 🧒 kid's device never replaces the family's data, and neither does a device that was with ANOTHER family)
  if (sameText(remote) === sameText(local) || nothingHere || isKidDevice() || (meta.uid && meta.uid !== cloud.familyId)
      || (meta.uid === cloud.familyId && !meta.dirty))
    return cloudUseCloud(true);
  // 3) Both have different data: ask
  const count = d => `${d.users.length} people, ${d.fixed.length + d.flexible.length} activities, ` +
    `${Object.keys(d.points.marks).length + Object.keys(d.habitMarks).length} ticks`;
  $("syncInfo").innerHTML = `This device has different data from the family cloud.<br><br>
    <b>Cloud:</b> ${count(remote)}<br><b>This device:</b> ${count(local)}`;
  cloud.asking = true;
  $("syncModal").hidden = false;
  $("syncModal").querySelector("[data-sync=cloud]").focus();
}
// The cloud's data, cleaned up like any saved data
function cloudData() {
  const s = cloud.snaps, val = snap => snap && snap.exists() ? snap.data() : {};
  return cleanData(joinData(val(s.plan), val(s.points), habitsNow()));
}
async function answerSync(choice) {
  if (choice === "local" && !await askSure("Replace the family's cloud data with this device's data?\n\nAll the family's phones will then show this device's data.")) return;
  $("syncModal").hidden = true;
  if (choice === "local") {
    cloudUploadAll();
    cloudReady();
    toast("☁️ The family cloud now has this device's data.", 4000);
  } else {
    cloudUseCloud();
    toast("☁️ Using the family data from the cloud.", 4000);
  }
}
// keepEarly = also keep the ticks/changes made on this device while waiting for the cloud's first answer
function cloudUseCloud(keepEarly) {
  const s = cloud.snaps, raw = snap => snap.exists() ? snap.data() : {};
  cloud.sent = { plan: raw(s.plan), points: raw(s.points), habits: habitsNow() };
  data = keepEarly && cloud.base ? keepEarlyChanges(cloudData(), JSON.parse(cloud.base), JSON.parse(savedJson)) : cloudData();
  cloud.stash = null;
  finishPlanAfterLoad();
  newWeek();
  if (me && !exists(me)) me = null;
  resetFixedForm(); resetFlexForm(); resetUserForm(); closeRoutineForm(); resetHabitForm();
  cloudReady();
  { const dm = deviceMe(); if (dm) me = dm; }   // 👤 always the signed-in person
  if (!me && screen !== "start" && screen !== "view") go("start"); else if (me && screen === "start") go("home"); else render();
}
// The cloud's data + what changed on this device (from base to local) in the first seconds:
// ticks added or removed are copied over one by one; a saved plan change wins as a whole.
function keepEarlyChanges(remote, base, local) {
  if (sameText(base) === sameText(local)) return remote;
  const b = splitData(base), l = splitData(local), r = splitData(remote), kid = isKidDevice() ? kidDeviceId() : null;
  if (sameText(b.plan) !== sameText(l.plan)) {
    // ⚠️ This device's plan may win ONLY when: not a kid's device, the plan it started from had real activities, and this
    // device was already synced with this same family. (An emptied device, e.g. right after signing out and in with a code,
    // must never replace the family's activities and week plan.) Otherwise: the cloud's plan, plus this device's first-time picks.
    const mayWin = !isKidDevice() && planSize(b.plan) > 0 && cloudMeta().uid === cloud.familyId;
    if (mayWin) {
      const cloudPlan = r.plan;
      r.plan = { ...l.plan, users: (l.plan.users || []).map(u => ({ ...u })) };
      mergePicks(r.plan, cloudPlan);   // 🌱 👋 ⭐ (a buddy, the tour, habits chosen on another phone aren't lost)
    } else mergePicks(r.plan, l.plan);   // (the cloud's plan stays; only 🌱 👋 ⭐ picks made here are added)
  }
  ["points", "habits"].forEach(part => {
    const bm = b[part].marks || {}, lm = l[part].marks || {}, rm = r[part].marks = r[part].marks || {};
    new Set([...Object.keys(bm), ...Object.keys(lm)]).forEach(key => {
      if (sameText(bm[key]) === sameText(lm[key])) return;
      if (kid && key.split("|").pop() !== kid) return;   // (🧒 a kid's device: only their own ticks)
      if (hasOwn(lm, key)) rm[key] = lm[key]; else delete rm[key];
    });
  });
  // 📚 Study session results made here in those first seconds win too (🧒 a kid's device: only their own)
  // (⭐ free study points too)
  ["sessions", "free", "picks"].forEach(part => {
    const bs = b.points[part] || {}, ls = l.points[part] || {}, rs = r.points[part] = r.points[part] || {};
    new Set([...Object.keys(bs), ...Object.keys(ls)]).forEach(key => {
      if (sameText(bs[key]) === sameText(ls[key]) || (kid && key.split("|").pop() !== kid)) return;
      if (hasOwn(ls, key)) rs[key] = ls[key]; else delete rs[key];
    });
  });
  // 🎒 School changes made here in those first seconds win (🧒 a kid's device: only that kid's own school data)
  if (sameText(b.habits.school) !== sameText(l.habits.school)) {
    if (!kid) r.habits.school = l.habits.school;
    else if (l.habits.school && hasOwn(l.habits.school, kid)) r.habits.school = { ...(r.habits.school || {}), [kid]: l.habits.school[kid] };
  }
  return cleanData(joinData(r.plan, r.points, r.habits));
}
// How much real plan there is: fixed + flexible activities + routines (0 = an empty plan)
const planSize = p => ((p && p.fixed) || []).length + ((p && p.flexible) || []).length + ((p && p.routines) || []).length;
// How many items a saved week plan has (📅 by date, or the older plan.days[0–6]): 0 = none
const planItemCount = wp => !wp || typeof wp !== "object" ? 0
  : [...Object.values(wp.dates || {}), ...(Array.isArray(wp.days) ? wp.days : [])].reduce((n, day) => n + ((day && Array.isArray(day.items)) ? day.items.length : 0), 0);
// 🗑️ A parent deleted activities on purpose in the activities editor (on a parent's device): the only time an empty plan may be sent
let planWipeOk = false;
// From now on every change goes to the cloud right away
function cloudReady() {
  cloud.ready = true;
  cloud.asking = false;
  setCloudMeta({ uid: cloud.familyId, dirty: false });   // (uid = the family this device synced with)
  writeData("auto");   // stores it here, and uploads anything the app tidied up (e.g. a new week)
  applyRole();         // 🧒 a kid's device: open as that kid now that their family's people are here
  uploadPhotos();      // 📥 Seesaw photos added before the cloud was ready
  uploadFiles();       // 🎒 school files too
  topicsFromAllWorksheets();   // 📚 the worksheets' topics into 📚 My topics (the ones already done too: once, no doubles)
  schoolMoveOld();     // 🎒 v303: school data still in the habits document → its own documents
  showSync();
}

// ---------- Uploading ----------
// The plan document also says who changed it last: change = { by, at, what, dev } (so others know who changed what).
// planOnly() is the plan without that note.
function planOnly(p) { const { change, ...rest } = p || {}; return rest; }
function changeNote(what) { return { by: me || "", at: new Date().toISOString(), what, dev: DEVICE }; }
// Everything: replaces the 3 cloud documents (first upload, "Replace cloud", Import backup, Clear everything)
// told = someone did it on purpose (Import backup, Clear everything, Load example): tell the family
function cloudUploadAll(told) {
  if (isKidDevice()) return console.warn("☁️ Not sent: a kid's device never replaces the family's cloud data.");
  const parts = splitData(data);
  // ⚠️ Safety net: an empty plan never replaces a cloud plan that has activities (unless a parent deleted them on purpose)
  if (cloud.sent && planSize(planOnly(cloud.sent.plan)) > 0 && planSize(parts.plan) === 0 && !(planWipeOk && isParentDevice())) {
    console.warn("☁️ Plan NOT replaced: it has no activities or routines, but the family's cloud plan has some. The cloud copy is kept.");
    parts.plan = planOnly(cloud.sent.plan);
  }
  if (told) {
    const what = "replaced all the family data";
    parts.plan.change = changeNote(what);
    addNews([newsItem("plan", what)]);
  }
  cloud.sent = JSON.parse(JSON.stringify(parts));
  ["plan", "points"].forEach(name => cloud.fb.setDoc(cloud.refs[name], parts[name]).catch(cloudError));
  cloud.fb.setDoc(cloud.refs.habits, habitsForCloud(parts.habits)).catch(cloudError);   // (🎒 v303: school in its own documents)
  schoolCloudSetAll(parts.habits.school);
}
// Only what changed since the last upload.
// how = "auto": the app tidied up by itself (a new week, planned again after an update) — that isn't news.
function cloudUpload(how) {
  const now = splitData(data), told = how !== "auto", news = [];
  // The plan document is sent whole (it only changes with 💾 Save, "Plan my week", adding a person …)
  const before = planOnly(cloud.sent.plan);
  // 🧒 A kid's device never removes or replaces activities, the week plan or other people's data: from its plan only the
  // kid's OWN profile (name, emoji, colour, birthday, picks, school basics …) goes up; everything else stays as the cloud has it.
  const kid = isKidDevice() ? kidDeviceId() : null;
  if (kid) {
    const own = (now.plan.users || []).find(u => u.id === kid), list = Array.isArray(before.users) ? before.users : null;
    now.plan = list && own && list.some(u => u.id === kid) ? { ...before, users: list.map(u => u.id === kid ? own : u) } : before;
    // 🙋 v246: the kid's OWN questions to a parent (data.asks, see askParent) go up too: they never left the kid's phone before.
    // The other kids' questions stay as the cloud has them.
    const cloudAsks = Array.isArray(before.asks) ? before.asks : [], mine = (data.asks || []).filter(a => a && a.by === kid);
    const asks = [...cloudAsks.filter(a => a && a.by !== kid), ...mine];
    if (sameText(asks) !== sameText(cloudAsks)) now.plan = { ...now.plan, asks };
  }
  // ⚠️ Safety net (📅 the move to dates too): never send a week plan with no items over a cloud plan that has some while there
  // are still activities (that would be a plan that got lost, not one a parent emptied): the cloud's week plan is kept
  if (planItemCount(before.plan) > 0 && planItemCount(now.plan.plan) === 0 && planSize(now.plan) > 0 && !planWipeOk) {
    console.warn("☁️ The week plan was NOT sent: it has no items, but the family's cloud plan has some. The cloud copy is kept.");
    now.plan = { ...now.plan, plan: before.plan };
  }
  // ⚠️ Safety net: the plan only goes up after the cloud has really answered (not from this phone's old offline copy):
  // an old phone must never put back old activities over the family's plan
  const planFromCache = cloud.snaps.plan && cloud.snaps.plan.metadata.fromCache;
  if (planFromCache && sameText(now.plan) !== sameText(before))
    console.warn("☁️ The plan was NOT sent yet: this phone hasn't heard from the cloud (old offline copy).");
  else if (sameText(now.plan) !== sameText(before)) {
    // ⚠️ Safety net: never send a plan with 0 activities and 0 routines over a cloud plan that has some
    // (only a parent deleting them on purpose in the activities editor, on a parent's device, may do that)
    if (planSize(before) > 0 && planSize(now.plan) === 0 && !(planWipeOk && isParentDevice() && !kid)) {
      console.warn("☁️ Plan NOT sent: it has no activities or routines, but the family's cloud plan has " + planSize(before)
        + ". The cloud copy is kept (only a parent deleting them in the activities editor may empty it).");
    } else {
      planWipeOk = false;
      const what = planNews(before, now.plan);   // ("" = only someone's own prayer choice: not news)
      const change = told && what ? changeNote(what) : (cloud.sent.plan || {}).change;
      cloud.sent.plan = change ? { ...now.plan, change } : now.plan;
      cloud.fb.setDoc(cloud.refs.plan, cloud.sent.plan).catch(cloudError);
      if (told && what) news.push(newsItem("plan", what));
    }
  }
  // Ticks and unticks (worked out before cloud.sent is updated below)
  if (told) news.push(...tickNews(cloud.sent.points, now.points), ...habitNews(cloud.sent.habits, now.habits));
  cloudUpdateFields("points", now.points);
  cloudUpdateFields("habits", now.habits);
  addNews(news);
}
// Points and habits: update only the fields that changed (one tick = one field, e.g. marks."2|math|mody")
function cloudUpdateFields(name, now) {
  const fb = cloud.fb, before = cloud.sent[name] || {}, changes = [];
  // Ticks, 👨‍👩‍👧 auto points, 🎁 prizes, 🧩 riddles and answers: one field per item (so two phones don't overwrite each other)
  const BY_ITEM = ["marks", "auto", "prizes", "riddles", "riddleAns", "diary", "lifetime", "levels", "duties", "wishes",
                   "meeting", "screen", "quran", "quranHeard", "chores", "want", "notes", "study", "prizeMsg", "reach", "when", "hall", "community", "cmReact", "cmDone",
                   "sessions", "studyWeeks", "free", "picks"];   // (📚 study session results, each past week's study, ⭐ free study, 📚 subject picks)
  const kid = isKidDevice() ? kidDeviceId() : null;   // (🧒 a kid's device: only their own ticks, 📚 sessions and their own school data go up)
  BY_ITEM.filter(k => now[k] && typeof now[k] === "object").forEach(k => {
    let was = before[k] && typeof before[k] === "object" ? before[k] : {};
    const is = now[k], cloudKey = {};
    // 📅 Older ticks in the cloud are "day|activity|person" (day 0–6 of the points week). Only a parent's device moves them to dates
    // (its first upload after cleanData). A kid's device compares with them AS dates, so it never sends that change, and an untick
    // removes the cloud's own (older) key.
    if (k === "marks" && kid) {
      const w = {};
      Object.entries(was).forEach(([key, m]) => { const [day, ...rest] = key.split("|"), nk = [markDateOf(day, before.week || now.week), ...rest].join("|");
        w[nk] = m; if (nk !== key) cloudKey[nk] = key; });
      was = w;
    }
    new Set([...Object.keys(was), ...Object.keys(is)]).forEach(key => {
      if (kid && ["marks", "sessions", "studyWeeks", "free", "picks"].includes(k) && key.split("|").pop() !== kid) return;
      if (!hasOwn(is, key)) changes.push(new fb.FieldPath(k, cloudKey[key] || key), fb.deleteField());   // unticked
      else if (sameText(was[key]) !== sameText(is[key])) changes.push(new fb.FieldPath(k, key), is[key]);
    });
  });
  // The other fields (week, history …) only change on a new week.
  // 🎒 v303: "school" (habits part) goes to the kids' own school documents, never into the habits document
  if (name === "habits" && sameText(before.school) !== sameText(now.school)) {
    schoolCloudSend(before.school, now.school);
    cloud.sent[name] = { ...(cloud.sent[name] || {}), school: now.school };
  }
  Object.keys(now).forEach(k => {
    if (BY_ITEM.includes(k) || k === "school" && name === "habits" || sameText(before[k]) === sameText(now[k])) return;
    changes.push(k, now[k]);
  });
  if (!changes.length) return;
  cloud.sent[name] = now;
  fb.updateDoc(cloud.refs[name], ...changes).catch(err => {
    // The document isn't in the cloud yet: create it with everything
    // (🧒 never from a kid's device: it would write the whole document)
    if (err && err.code === "not-found" && !kid) { const whole = splitData(data)[name]; fb.setDoc(cloud.refs[name], name === "habits" ? habitsForCloud(whole) : whole).catch(cloudError); }
    else if (err && err.code === "not-found") console.warn("☁️ Not sent: a kid's device doesn't create the family's " + name + " document.");
    else cloudError(err);
  });
}

// ---------- A change from another phone ----------
function cloudApply(name, remote) {
  if (sameText(remote) === sameText(cloud.sent[name])) return;   // nothing new (e.g. our own change coming back)
  // You're in the middle of changes (not saved yet): show the other phone's plan after you Save or Cancel
  if (name === "plan" && hasDraft()) {
    if (cloud.stash && sameText(cloud.stash) === sameText(remote)) return;
    cloud.stash = remote;
    // 🌱 👋 ⭐ First-time choices made on another phone join right away (in the draft AND in what counts as saved), so 💾 Save never drops them
    const saved = JSON.parse(savedJson);
    if (mergePicks(data, remote) | mergePicks(saved, remote)) { savedJson = JSON.stringify(saved); storeLocal(); render(); }
    return toast("☁️ The plan was changed on another phone. “Cancel changes” shows it · 💾 Save keeps yours.", 6000);
  }
  cloud.sent[name] = remote;
  const parts = splitData(data);
  parts[name] = remote;
  const fresh = cleanData(joinData(parts.plan, parts.points, parts.habits));
  if (name === "plan") {
    // 🌱 👋 ⭐ A first-time choice this phone has but the cloud lost (an older phone saved over it): keep it, and send it back up
    const lostBuddy = mergePicks(fresh, data);
    Object.keys(fresh).forEach(k => { if (k !== "points" && k !== "habitMarks") data[k] = fresh[k]; });
    const replanned = finishPlanAfterLoad();
    savedJson = JSON.stringify(data);
    if (replanned || lostBuddy) cloudUpload("auto");
    if (me && !exists(me)) me = null;   // your person was removed on another phone
  } else {
    // Ticks: change them in the data AND in what counts as "saved", so a draft you're working on stays a draft
    // (the habits document also has the 🎒 school pages)
    const keys = name === "points" ? ["points"] : ["habitMarks", "school"];
    const saved = JSON.parse(savedJson);
    keys.forEach(key => {
      data[key] = fresh[key];
      saved[key] = JSON.parse(JSON.stringify(fresh[key]));
    });
    savedJson = JSON.stringify(saved);
  }
  storeLocal();
  if (!me) { const dm = deviceMe(); if (dm) me = dm; }   // 👤 always the signed-in person
  if (!me && screen !== "start" && screen !== "view") go("start"); else if (me && screen === "start") go("home"); else render();
}

function cloudError(err) {
  console.warn("Cloud:", err);
  const code = err && err.code;
  if (code === "permission-denied") toast("⚠ The cloud said no to this change. Changes are kept on this device." + helpLine(), 6000);
  else if (code === "resource-exhausted") toast("⚠ The cloud is busy (daily limit reached). Changes are kept on this device.", 6000);
  // 🩺 v198: the cloud said no to a change for another reason (e.g. a document too big): never silent any more.
  // It goes in ⚙️ Settings → Backup → App problems with the cloud's own words, so we can see what happened.
  else if (code === "invalid-argument" || /index entries|maximum|too (big|large)/i.test(String(err && err.message || ""))) {
    console.error("Cloud didn't save a change: " + code + " " + String(err.message || "").slice(0, 150));
    // (v200: the cloud's own reason in the message too, so a parent can send a screenshot of it)
    toast("⚠ The cloud didn't save the last change. Please tell a parent. (" + String(err.message || code).replace(/\s+/g, " ").slice(0, 120) + ")", 9000);
  }
  showSync();
}

// ---------- The tiny "☁️ Synced / 📴 Offline" sign ----------
// ⏳ v317 (QA report: "numbers move on their own"): while the phone's older copy shows and the cloud's fresh one is on its way,
// Home says "Updating…" and its numbers look faded; offline it says they are the last saved ones. (At most 8 s faded: never stuck.)
let numsWaitSince = 0;
function showNumsState(wait, off) {
  if (wait && !numsWaitSince) { numsWaitSince = Date.now(); setTimeout(showSync, 8100); }
  if (!wait) numsWaitSince = 0;
  const fade = wait && Date.now() - numsWaitSince < 8000, note = $("numsNote");
  document.body.classList.toggle("nums-wait", fade);
  note.hidden = !fade && !off;
  note.textContent = off ? "📴 Offline: showing the last saved numbers." : fade ? "⏳ Updating…" : "";
}
function showSync() {
  const pill = $("syncPill");
  if (!cloud.enabled) { showNumsState(false, false); pill.hidden = false; pill.textContent = "💾 This device only"; return; }
  if (cloud.fb && !cloud.user) { showNumsState(false, false); pill.hidden = true; return; }   // the login screen is showing
  const snaps = Object.values(cloud.snaps);
  // 📴 Offline only when it really is: no internet, or the cloud part didn't load. Still starting, or the phone's saved copy
  // showing while the cloud's fresh copy is on its way: 🔄 Syncing… (v241: it used to say Offline then, online too)
  const offline = !navigator.onLine || (!cloud.fb && !!cloud.fbFailed);
  const busy = !cloud.fb || !cloud.ready || snaps.some(s => s.metadata.hasPendingWrites || s.metadata.fromCache);
  pill.hidden = !offline && !busy;   // (v257: all saved = no sign at all, so it never sits on top of the page; it shows only while syncing or offline)
  pill.textContent = offline ? "📴 Offline" : busy ? "🔄 Syncing…" : "☁️ Synced";
  pill.classList.toggle("off", offline);
  showNumsState(!offline && (!cloud.fb || !cloud.ready || snaps.some(s => s.metadata.fromCache)), offline);
}
window.addEventListener("online", showSync);
window.addEventListener("offline", showSync);

// ---------- Sign out (Settings, Bro2a only) ----------
// 🚪 Sign out from this phone (👤 My profile, ☰ More, ⚙️ Settings). The family's data stays in the cloud: nothing is deleted there.
// A kid comes back with their 6-character code (it keeps working); a parent with the family email and password.
$("signOutBtn").onclick = () => signOutDevice();
// The app's own pop-up (not the phone's grey OK/Cancel box, which some phones and the Android app handle badly)
function signOutDevice() {
  if (!cloud.user) return toast("This phone isn't signed in to a family.", 3000);
  const waiting = Object.values(cloud.snaps).some(s => s.metadata.hasPendingWrites);
  $("soHint").textContent = isKidDevice() ? "You can come back with your 6-character code." : "You'll need the family email and password to come back.";
  $("soWarn").textContent = waiting
    ? "⚠ Some changes haven't reached the cloud yet (no internet?). If you sign out now, they'll be lost."
    : "The family's data stays safe in the cloud.";
  $("soGo").disabled = $("soCancel").disabled = false;
  $("soGo").textContent = "🚪 Sign out";
  $("signOutModal").hidden = false;
}
const closeSignOut = () => { if (!$("soCancel").disabled) $("signOutModal").hidden = true; };
$("soCancel").onclick = closeSignOut;
$("signOutModal").addEventListener("click", e => { if (e.target === $("signOutModal")) closeSignOut(); });
// A step that may never finish (slow phone, bad internet, the app open in a 2nd tab): stop waiting after ms
const soLimit = (promise, ms) => Promise.race([Promise.resolve(promise).catch(() => {}), new Promise(ok => setTimeout(ok, ms))]);
$("soGo").onclick = async () => {
  $("soGo").disabled = $("soCancel").disabled = true;
  $("soGo").textContent = "⏳ Signing out…";
  const fb = cloud.fb;
  cloud.unsub.forEach(stop => stop());
  cloud.unsub = [];
  cloud.ready = false;
  await soLimit(pushForget(), 3000);   // 📲 v280 no more phone notifications here
  await soLimit(fb.signOut(cloud.auth), 3000);
  // Forget the family's data on this device (it stays in the cloud), then start fresh at the login
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(CLOUD_META); } catch (e) {}
  await soLimit((async () => { await fb.terminate(cloud.db); await fb.clearIndexedDbPersistence(cloud.db); })(), 3000);
  location.reload();   // → the first screen
};

// 🛟 Never stuck on "Opening your family plan…": after 8 s on that page, nobody signed in → the login opens;
// signed in but still loading → "Taking longer than usual" with 🔄 Try again + 🚪 Sign out.
let startWaitS = 0;
function startWatch() {
  const waiting = cloud.enabled && screen === "start" && $("loginScreen").hidden && !$("scr-start").hidden;
  if (!waiting) { startWaitS = 0; $("startStuck").hidden = true; return; }
  startWaitS += 2;
  if (startWaitS < 8) return;
  if (cloud.fb && !cloud.user) { startWaitS = 0; return showLogin(); }
  $("startStuck").hidden = false;
}
setInterval(startWatch, 2000);
$("ssRetry").onclick = () => location.reload();
$("ssOut").onclick = () => cloud.user ? signOutDevice() : showLogin();

// ---------- 🗑️ DELETE THE FAMILY ACCOUNT (the stores ask for this; ⚙️ Settings → ☁️ Family account, parents only) ----------
// The family's main login (it made the family: its uid is the family id) deletes EVERYTHING: families/{id} and all of its
// documents (state/*: plan, points, habits, news, photos, errors, reports · files/* · worksheets/* · explanations/*), the kids'
// codes, every member's "who is who" (members/*, so no phone can open the family any more) and then its own login.
// Another parent deletes only their own login (the family stays). Needs the password (Firebase asks for a fresh sign-in)
// and the word DELETE. Nothing is sent anywhere else.
const FAMILY_COLS = ["state", "files", "worksheets", "explanations", "school"];
const delMain = () => !!cloud.user && cloud.user.uid === cloud.familyId;
function openDeleteAccount() {
  if (!cloud.user || cloud.user.isAnonymous || isKidDevice()) return;
  const pw = hasPassword(cloud.user);
  $("daPass").hidden = $("daPassLbl").hidden = !pw;   // (Google / Apple: their pop-up asks instead of a password)
  $("daHint").textContent = delMain()
    ? "This deletes your WHOLE family account: the calendar, plans, points, stars, school files, photos, worksheets, " +
      "explanations, the kids' codes and every login of the family. All phones are signed out. This can't be undone. " +
      "Tip: tap Backup → Save a copy first."
    : "This deletes YOUR login only (" + (cloud.user.email || socialName(cloud.user)) + "). The family's data stays for the other parent. " +
      "This can't be undone.";
  if (!pw) $("daHint").textContent += " After you tap Delete, " + socialName(cloud.user) + " asks you to confirm it's you.";
  $("daPass").value = ""; $("daWord").value = ""; $("daErr").textContent = "";
  $("daDel").disabled = true;
  $("delAcctModal").hidden = false;
  $(pw ? "daPass" : "daWord").focus();
}
const delReady = () => (!!$("daPass").value || !hasPassword(cloud.user)) && $("daWord").value.trim().toUpperCase() === "DELETE";
["daPass", "daWord"].forEach(id => $(id).addEventListener("input", () => $("daDel").disabled = !delReady()));
const closeDeleteAccount = () => { $("delAcctModal").hidden = true; $("daPass").value = ""; };
$("daCancel").onclick = closeDeleteAccount;
$("delAcctModal").addEventListener("click", e => { if (e.target === $("delAcctModal")) closeDeleteAccount(); });
$("delAcctBtn").onclick = openDeleteAccount;
$("daDel").onclick = async () => {
  if (!delReady() || !cloud.user) return;
  if (!navigator.onLine) return $("daErr").textContent = "🔌 Deleting needs the internet.";
  $("daDel").disabled = true; $("daErr").textContent = "One moment…";
  const fb = cloud.fb, user = cloud.user;
  try { await reauthParent($("daPass").value); }
  catch (err) { $("daDel").disabled = false; return $("daErr").textContent = socialCancelled(err) ? "" : /wrong-password|invalid-credential|invalid-login/.test(err.code || "") ? "That password isn't right." : loginError(err); }
  try { await deleteAccountNow(); }
  catch (err) {
    console.warn("Delete account:", err);
    $("daDel").disabled = false;
    return $("daErr").textContent = "⚠ Not everything was deleted (" + (err.code || err.message || "error") + "). Please try again, or email us.";
  }
  closeDeleteAccount();
  accountGone("🗑️ Your account was deleted. Thank you for using ADROS.");
};
// The deleting itself (after the password). Throws if a step fails, so it can be tried again: each step can run twice.
async function deleteAccountNow() {
  const fb = cloud.fb, db = cloud.db, fid = cloud.familyId, uid = cloud.user.uid, main = delMain();
  errSent = ERR_SEND_MAX;   // (⚠️ no more App problems sent: they would make state/errors again)
  // Stop listening and saving first, so this phone never puts anything back
  cloud.unsub.forEach(stop => stop()); cloud.unsub = []; cloud.ready = false;
  const del = async refs => { for (let i = 0; i < refs.length; i += 400) { const b = fb.writeBatch(db); refs.slice(i, i + 400).forEach(r => b.delete(r)); await b.commit(); } };
  if (main) {
    for (const col of FAMILY_COLS) { const snap = await fb.getDocs(fb.collection(db, "families", fid, col)); const refs = []; snap.forEach(d => refs.push(d.ref)); await del(refs); }
    // Who is in the family (to remove their codes and their "who is who"), then the codes, the others, the family, and me last
    const ms = await fb.getDocs(fb.query(fb.collection(db, "members"), fb.where("familyId", "==", fid))), others = [], codes = new Set();
    ms.forEach(d => { if (d.id !== uid) others.push(d.ref); const c = d.data().code; if (typeof c === "string" && c) codes.add(c); });
    data.users.forEach(u => { if (u.code) codes.add(u.code); });
    if (famParentCode) codes.add(famParentCode);
    for (const c of codes) await fb.deleteDoc(fb.doc(db, "codes", c)).catch(() => {});   // (a code already used up is gone already)
    await del(others);
    await fb.deleteDoc(fb.doc(db, "families", fid));
  }
  await fb.deleteDoc(fb.doc(db, "members", uid));
  await fb.deleteUser(cloud.user);
}
// Done: forget everything on this phone, then the first screen
async function accountGone(text) {
  try { Object.keys(localStorage).filter(k => k.startsWith(SAVE_KEY)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  await soLimit((async () => { await cloud.fb.terminate(cloud.db); await cloud.fb.clearIndexedDbPersistence(cloud.db); })(), 3000);
  alert(text);
  location.reload();
}

// ---------- ⚠️ APP PROBLEMS → the family's own cloud: families/{familyId}/state/errors = { items: { id: problem } } ----------
// (see noteAppError in core.js: only the error, never the family's data; no outside company gets it)
const errRef = () => cloud.fb.doc(cloud.db, "families", cloud.familyId, "state", "errors");
function sendAppError(item) {
  if (!cloud.fb || !cloud.db || !cloud.familyId || !item || errSent >= ERR_SEND_MAX) return;
  errSent++;
  cloud.fb.setDoc(errRef(), { items: { [item.id]: item } }, { merge: true }).catch(() => {});
}
// Every phone's problems (newest first), or only this phone's when there's no cloud
async function allAppErrors() {
  let items = {};
  try { if (cloud.fb && cloud.db && cloud.familyId) { const snap = await cloud.fb.getDoc(errRef()); items = (snap.exists() && snap.data().items) || {}; } } catch (e) {}
  appErrors.forEach(x => { if (!items[x.id] || String(items[x.id].last) < x.last) items[x.id] = x; });
  return Object.values(items).filter(x => x && x.id).sort((a, b) => String(b.last).localeCompare(String(a.last))).slice(0, ERR_MAX);
}
async function clearAppErrors() {
  appErrors = [];
  try { localStorage.removeItem(ERR_KEY); } catch (e) {}
  try { if (cloud.fb && cloud.db && cloud.familyId) await cloud.fb.setDoc(errRef(), { items: {} }); } catch (e) {}
}
// 🎨 v233 the 6 code boxes on the first screen: a letter → the next box · ⌫ on an empty box → the one before · paste fills them all;
// "Join my family" puts the code in the kid form and sends it (that step shows, so a wrong code says why)
(() => {
  const boxes = () => [...document.querySelectorAll(".lg3-box")];
  const fill = (from, text) => { const bs = boxes(); [...text.toUpperCase().replace(/[^A-Z0-9]/g, "")].slice(0, 6 - from).forEach((ch, i) => bs[from + i].value = ch);
    const next = bs.find(x => !x.value); (next || bs[5]).focus(); };
  document.addEventListener("input", e => { const bs = boxes(), i = bs.indexOf(e.target); if (i < 0) return;
    const v = e.target.value; e.target.value = ""; fill(i, v); });
  document.addEventListener("keydown", e => { const bs = boxes(), i = bs.indexOf(e.target); if (i < 0) return;
    if (e.key === "Backspace" && !e.target.value && i > 0) { bs[i - 1].value = ""; bs[i - 1].focus(); e.preventDefault(); }
    if (e.key === "Enter") document.querySelector("[data-lgjoin]").click(); });
  document.addEventListener("paste", e => { const bs = boxes(), i = bs.indexOf(e.target); if (i < 0) return;
    e.preventDefault(); fill(i, (e.clipboardData || window.clipboardData).getData("text")); });
  document.addEventListener("click", e => { const hb = e.target.closest && e.target.closest("[data-lgcodehelp]"); if (!hb) return;   // (🔑 v317 QA report: real help, not another code box)
    const box = $("lgCodeHelp"); box.hidden = !box.hidden; hb.setAttribute("aria-expanded", String(!box.hidden)); });
  document.addEventListener("click", e => { if (!(e.target.closest && e.target.closest("[data-lgjoin]"))) return;
    const code = boxes().map(x => x.value).join("");
    loginStep("kid"); $("kidCode").value = code;
    if (code.length === 6) $("kidForm").requestSubmit(); else $("kidErr").textContent = "Type all 6 letters and numbers of your code.";
  });
})();
