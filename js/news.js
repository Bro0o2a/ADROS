// =====================================================================
//  🔔 WHAT'S NEW: news and notifications about the family's changes
// =====================================================================
// The device that makes a change writes one line about it into the cloud document "news"
// (families/{family account id}/state/news → { items: { id: news } }), keeping the newest 30.
// Every device listens to it: news from ANOTHER device pops up (a toast + a phone notification),
// and the 🔔 button counts what this device hasn't looked at yet.
// Many ticks by the same person within 1 minute become one line (and one notification).
const NEWS_MAX = 30;
const NEWS_MINUTE = 60 * 1000;
// What this device remembers: { on: show pop-ups here, init: set up, opened: the news seen when the list was last opened }
const NEWS_KEY = SAVE_KEY + ".news";
function newsPrefs() { try { return { on: true, ...JSON.parse(localStorage.getItem(NEWS_KEY)) }; } catch (e) { return { on: true }; } }
function setNewsPrefs(change) { try { localStorage.setItem(NEWS_KEY, JSON.stringify({ ...newsPrefs(), ...change })); } catch (e) {} }

// ---------- Making news (on the device where the change happened) ----------
// kind = "tick" (ticks and unticks) or "plan" (a saved plan change)
// what = the words after the name ("finished Math ✓"), short = the short form for a group of ticks ("Math ✓")
function newsItem(kind, what, short, by, at) {
  const who = by || me || "", when = at || new Date().toISOString();
  return { id: newId(), kind, by: who, who: exists(who) ? whoText(who) : "🙂 Someone", what, short: short || what,
           list: [short || what], n: 1, at: when, start: new Date().toISOString(), dev: DEVICE };
}
// Activity ticks: what's ticked or unticked now that wasn't before (uses "by" and "at" from points.marks)
function tickNews(before, now) {
  if (!before || before.week !== now.week) return [];   // a new week cleared the ticks: that's not "unticked"
  const was = before.marks || {}, is = now.marks || {}, out = [];
  new Set([...Object.keys(was), ...Object.keys(is)]).forEach(key => {
    if (!!was[key] === !!is[key]) return;
    const [, actId, user] = key.split("|"), act = allActs().find(a => a.id === baseActId(actId)), pact = !act && (data.parentActs || []).find(a => a.id === actId);
    const name = act ? act.name : pact ? `${pactType(pact)[1]} ${pact.title}` : "an activity", by = is[key] ? is[key].by : me;
    const forWho = by !== user ? ` for ${whoText(user)}` : "";
    out.push(is[key]
      ? newsItem("tick", by === user ? `finished ${name} ✓` : `ticked ${name}${forWho} ✓`, `${name} ✓`, by, is[key].at)
      : newsItem("tick", `unticked ${name}${forWho}`, `${name} ✗`, by));
  });
  return out;
}
// Good habit ticks (the last 7 days only: ticks older than 5 weeks are tidied away, that's not news)
function habitNews(before, now) {
  const was = (before && before.marks) || {}, is = now.marks || {}, out = [];
  const recent = new Date(); recent.setDate(recent.getDate() - 7);
  const count = (h, v) => h.kind === "prayers" ? (Array.isArray(v) ? v.filter(Boolean).length : 0)
                        : h.kind === "water" ? (v || 0) : (v === true ? 1 : 0);
  new Set([...Object.keys(was), ...Object.keys(is)]).forEach(key => {
    if (key.slice(0, 10) < ymd(recent) || sameText(was[key]) === sameText(is[key])) return;
    const [, habitId, user] = key.split("|"), h = data.habits.find(x => x.id === habitId);   // (a parent's old "ph-" habit: no news)
    if (!h) return;
    const old = was[key], v = is[key], name = `${h.emoji} ${h.name}`;
    const forWho = me !== user ? ` for ${whoText(user)}` : "";
    let what, short;
    if (count(h, v) < count(h, old)) { what = `unticked ${name}${forWho}`; short = `${name} ✗`; }
    else if (habitDone(h, v)) { what = me === user ? `finished ${name} ✓` : `ticked ${name}${forWho} ✓`; short = `${name} ✓`; }
    else {
      const i = h.kind === "prayers" ? PRAYERS.findIndex((p, k) => v[k] && !(Array.isArray(old) && old[k])) : -1;
      const part = i >= 0 ? ` (${PRAYERS[i]})` : h.kind === "water" ? ` (${v}/${WATER_DROPS})` : "";
      what = `ticked ${name}${part}${forWho}`; short = `${name}${part}`;
    }
    out.push(newsItem("tick", what, short, me));
  });
  return out;
}
// A saved plan change, in words: "added Math · changed School · changed the routines"
function planNews(before, now) {
  const acts = p => [...(p.fixed || []), ...(p.flexible || []),
                     ...(p.parentActs || []).map(a => ({ ...a, name: `${pactType(a)[1]} ${a.title}` })),   // (📅 a parent's own activities too)
                     ...(p.oneDay || []).map(e => ({ ...e, name: `📌 ${e.title}` }))];   // (📌 one-day events too)
  const was = acts(before), is = acts(now), find = (list, id) => list.find(a => a.id === id);
  const few = list => list.slice(0, 3).map(a => a.name).join(", ") + (list.length > 3 ? ` +${list.length - 3} more` : "");
  const added = is.filter(a => !find(was, a.id)), removed = was.filter(a => !find(is, a.id));
  const edited = is.filter(a => find(was, a.id) && sameText(find(was, a.id)) !== sameText(a));
  const parts = [];
  if (added.length) parts.push("added " + few(added));
  if (removed.length) parts.push("removed " + few(removed));
  if (edited.length) parts.push("changed " + few(edited));
  // (a person's own 🕌 prayer choice isn't news for the family)
  const plain = (k, p) => k !== "users" ? p[k] : (p.users || []).map(({ showPrayer, prayerRemind, buddy, buddyAt, sparkName, focus, focusAt, toured, setupAsked, ...u }) => u);   // (🌱 a buddy, ⭐ focus habits, 👋 the tour: not news either)
  // 🏫 v305 (Broo2a): a kid's school / curriculum / year is its own news ("changed the people" was wrong for it)
  const schoolBits = p => (p.users || []).map(u => [u.id, u.school || "", u.curriculum || "", u.year || ""]);
  const noSchool = p => ({ ...p, users: plain("users", p).map(({ school, curriculum, year, ...u }) => u) });
  if (sameText(schoolBits(before)) !== sameText(schoolBits(now))) parts.push("changed the school details");
  [["users", "the people"], ["routines", "the routines"], ["habits", "the good habits"], ["parentHabits", "the parents' habits"], ["features", "the app's features"]].forEach(([k, label]) => {
    if (k === "users" ? sameText(noSchool(before).users) !== sameText(noSchool(now).users) : sameText(plain(k, before)) !== sameText(plain(k, now))) parts.push("changed " + label);
  });
  if (sameText(before.myDay) !== sameText(now.myDay) || before.maxTogether !== now.maxTogether
      || sameText(before.prayer) !== sameText(now.prayer)) parts.push("changed the settings");
  if (!parts.length && sameText(before.plan) !== sameText(now.plan)) parts.push("changed the calendar 📅");
  // Only someone's own 🕌 choice changed: no news ("")
  if (!parts.length && sameText({ ...before, users: plain("users", before) }) === sameText({ ...now, users: plain("users", now) })) return "";
  return parts.length ? parts.join(" · ") : "changed the plan";
}
const newestFirst = (a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0);
const newsSig = it => it.id + ":" + (it.n || 1);   // changes when more ticks join the same line
// Adds news to the cloud list (only the lines that changed are sent, so two phones adding at once don't clash)
function addNews(list) {
  if (!list.length || !feed.ref || !cloud.fb) return;
  const fb = cloud.fb, items = { ...feed.items }, changes = new Map();
  list.forEach(it => {
    // A tick by the same person on this device within 1 minute joins the line that's already there
    const last = it.kind === "tick" && Object.values(items).find(x => x.kind === "tick" && x.dev === DEVICE && x.by === it.by
      && Date.now() - Date.parse(x.start) < NEWS_MINUTE);
    const line = last ? { ...last, n: (last.n || 1) + 1, list: [...(last.list || []), it.short].slice(-10), what: it.what, at: it.at } : it;
    items[line.id] = line;
    changes.set(line.id, line);
  });
  // Keep only the newest 30
  Object.values(items).sort(newestFirst).slice(NEWS_MAX).forEach(x => { delete items[x.id]; changes.set(x.id, null); });
  feed.items = items;
  const args = [];
  changes.forEach((v, id) => args.push(new fb.FieldPath("items", id), v === null ? fb.deleteField() : v));
  pushNews([...changes.values()].filter(Boolean));   // 📲 v280 also to the phones where ADROS is closed
  fb.updateDoc(feed.ref, ...args).catch(err => {
    // The list isn't in the cloud yet: create it
    if (err && err.code === "not-found") fb.setDoc(feed.ref, { items: feed.items }, { merge: true }).catch(e => console.warn("News:", e));
    else console.warn("News:", err);
  });
  drawNews();
}

// ---------- Getting news (from the other devices) ----------
function feedSnap(snap) {
  feed.items = (snap.exists() && snap.data().items) || {};
  const quiet = !feed.live;                    // the first answer = old news: count it, but no pop-ups
  if (!snap.metadata.fromCache) feed.live = true;
  // The very first time on this device: start with nothing new
  if (feed.live && !newsPrefs().init) setNewsPrefs({ init: true, opened: Object.values(feed.items).map(newsSig) });
  const fresh = [];
  Object.values(feed.items).forEach(it => {
    const sig = newsSig(it);
    if (feed.seen.has(sig)) return;
    feed.seen.add(sig);
    if (!quiet && it.dev !== DEVICE) fresh.push(it);
  });
  if (!$("newsModal").hidden) { fresh.forEach(it => feed.fresh.add(newsSig(it))); markNewsOpened(); }
  if (fresh.length) announce(fresh.sort(newestFirst).reverse());
  drawNews();
}
// "🦄 Bana" (or the name saved with the news, if that person was removed)
function newsWho(it) { return exists(it.by) ? whoText(it.by) : it.who || "🙂 Someone"; }
function newsWhat(it) {
  const n = it.n || 1, list = it.list || [];
  return n > 1 ? `made ${n} ticks: ${n > list.length ? "… " : ""}${list.slice(-4).join(", ")}${list.length > 4 ? " …" : ""}` : it.what;
}
const newsLine = it => `${newsWho(it)} ${newsWhat(it)}`;
// 🦉 School results ("school": a 🤖 check, its what = the whole line) are only for the parents (Bro2a's devices)
const newsForMe = it => it.kind === "cm" ? cmFor(it.to) : it.kind !== "school" || isParentId(me);   // (🏡 a post: only who it's for)
// Pop-ups: one for each plan change / school result, and one for all the ticks of the same minute (it's updated, not repeated)
function announce(list) {
  if (!newsPrefs().on) return;
  list = list.filter(newsForMe);
  list.filter(it => it.kind === "school").forEach(it => showNews(it.what, newsAt(it), "school-" + it.id, it));
  list.filter(it => it.kind !== "tick" && it.kind !== "school").forEach(it => showNews(newsLine(it), newsAt(it), "plan-" + it.id, it));
  const ticks = list.filter(it => it.kind === "tick");
  if (!ticks.length) return;
  if (!feed.bundle || Date.now() - feed.bundle.start > NEWS_MINUTE) feed.bundle = { start: Date.now(), items: new Map() };
  ticks.forEach(it => feed.bundle.items.set(it.id, it));
  const all = [...feed.bundle.items.values()], count = all.reduce((sum, it) => sum + (it.n || 1), 0);
  if (all.length === 1) showNews(newsLine(all[0]), newsAt(all[0]), "ticks-" + feed.bundle.start, all[0]);
  else showNews(`${count} new ticks in the family!`, "See the stars grow.", "ticks-" + feed.bundle.start);
}
// 🕘 v253: the time under a pop-up ("🕘 Sun 29 Nov · 9:14 PM")
const newsAt = it => whenText(it.at) ? "🕘 " + whenText(it.at) : "";
// 🎨 v280 (Broo2a's design): the same words as the phone notification ("Bana finished Math!" · "See the stars grow."),
// in a white box with a border at the top of the screen (newsCard). Tap it → the 🔔 list.
function showNews(title, body, tag, it) {
  if (it) [title, body] = pushText(it);
  newsCard(title, body);
  systemNotify(title, body, tag);
}
let newsCardTimer = null;
function newsCard(title, body) {
  let el = $("newsCard");
  if (!el) {
    el = document.createElement("button");
    el.id = "newsCard"; el.className = "nc8"; el.type = "button"; el.hidden = true;
    el.setAttribute("role", "status");
    el.onclick = () => { if (el.dataset.swiped) { delete el.dataset.swiped; return; } el.hidden = true; openNews(); };
    newsCardSwipe(el);
    document.body.appendChild(el);
  }
  el.innerHTML = `<img class="nc8-ic" src="icons/icon-192.png" alt="" draggable="false"><span class="nc8-txt"><span class="nc8-top"><b>ADROS</b><span>now</span></span>
    <b class="nc8-t">${safe(title)}</b>${body ? `<span class="nc8-b">${safe(body)}</span>` : ""}</span>`;
  el.style.transform = el.style.opacity = "";
  el.hidden = true; void el.offsetWidth;   // (restart the slide-in)
  el.hidden = false;
  clearTimeout(newsCardTimer);
  newsCardTimer = setTimeout(() => el.hidden = true, 5000);
}
// v298 (Broo2a): push the box UP (or sideways) with a finger to close it, like a phone notification.
function newsCardSwipe(el) {
  let y0 = null, x0 = 0, dy = 0, dx = 0;
  el.addEventListener("pointerdown", e => { y0 = e.clientY; x0 = e.clientX; dy = dx = 0; el.style.transition = "none"; try { el.setPointerCapture(e.pointerId); } catch (_) {} });
  el.addEventListener("pointermove", e => {
    if (y0 === null) return;
    dy = Math.min(0, e.clientY - y0); dx = e.clientX - x0;
    const side = Math.abs(dx) > Math.abs(dy) ? dx : 0, up = side ? 0 : dy;
    el.style.transform = `translate(calc(-50% + ${side}px), ${up}px)`;
    el.style.opacity = String(Math.max(.2, 1 - (Math.abs(up) + Math.abs(side)) / 160));
  });
  const end = () => {
    if (y0 === null) return;
    y0 = null; el.style.transition = "transform .2s, opacity .2s";
    if (dy < -25 || Math.abs(dx) > 70) {          // a real swipe: close, and don't count it as a tap
      el.dataset.swiped = "1"; setTimeout(() => delete el.dataset.swiped, 400);
      el.style.transform = dy < -25 ? "translate(-50%, -140%)" : `translate(calc(-50% + ${dx > 0 ? 120 : -120}vw), 0)`;
      el.style.opacity = "0";
      clearTimeout(newsCardTimer);
      newsCardTimer = setTimeout(() => { el.hidden = true; el.style.transform = el.style.opacity = el.style.transition = ""; }, 200);
    } else { el.style.transform = el.style.opacity = ""; }
  };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
}
// A phone/computer notification. Through the service worker, so it also shows when the app is in the background.
// The same tag replaces the old notification quietly (that's how a minute of ticks stays ONE notification).
async function systemNotify(title, body, tag) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const options = { body, tag, icon: "icons/icon-192.png", badge: "icons/icon-192.png" };
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) await reg.showNotification(title, options);
    else new Notification(title, options);
  } catch (e) { console.warn("Notification:", e); }
}

// ---------- The 🔔 button and the "What's new" list ----------
function unreadNews() {
  const p = newsPrefs();
  if (!p.init) return 0;
  const opened = new Set(p.opened || []);
  return Object.values(feed.items).filter(it => it.dev !== DEVICE && newsForMe(it) && !opened.has(newsSig(it))).length;
}
function drawNews() {
  pushSync();
  appBadge();   // 🔴 v280   // 📲 v280 (only talks to the server when something changed)
  const n = unreadNews();
  document.querySelectorAll("[data-bell]").forEach(b => {
    const num = b.querySelector(".bell-num");
    num.hidden = !n;
    num.textContent = n;
    b.setAttribute("aria-label", n ? `What's new: ${n} new` : "What's new");
  });
  if ($("newsModal").hidden) return;
  const list = Object.values(feed.items).filter(newsForMe).sort(newestFirst);
  $("newsList").innerHTML = list.length ? list.map(it => {
    const u = exists(it.by) ? userById(it.by) : null, saved = (it.who || "🙂 Someone").split(" ");
    return `<li class="news-item ${feed.fresh.has(newsSig(it)) ? "new" : ""}">
      <span class="news-face">${u && charPic(u, "happy") ? `<img src="${charPic(u, "happy")}" alt="">` : u ? letterFace(u) : ""}</span>
      <div>${it.kind === "school" ? safe(it.what) : `<b>${safe(u ? u.name : saved.slice(1).join(" ") || "Someone")}</b> ${safe(newsWhat(it))}`}
        <small class="news-when">${agoText(it.at)}${it.dev === DEVICE ? " · on this device" : ""}</small></div></li>`;
  }).join("") : `<li class="news-empty">Nothing new yet. Ticks and plan changes will show up here.</li>`;
  $("newsNotify").innerHTML = notifyHtml();
}
// 🕘 v253: "🕘 Sun 29 Nov · 9:14 PM" (+ " · 5 min ago" / " · just now" when it's less than an hour ago)
function agoText(iso) {
  const t = Date.parse(iso || ""), when = whenText(iso);
  if (!when) return "";
  const s = (Date.now() - t) / 1000;
  return "🕘 " + when + (s < 0 || s >= 3600 ? "" : s < 60 ? " · just now" : ` · ${Math.floor(s / 60)} min ago`);
}
// Opening the list clears the red number (on this device only)
function openNews() {
  const opened = new Set(newsPrefs().opened || []);
  feed.fresh = new Set(Object.values(feed.items).filter(it => it.dev !== DEVICE && !opened.has(newsSig(it))).map(newsSig));
  markNewsOpened();
  $("newsModal").hidden = false;
  drawNews();
  $("newsModal").querySelector("[data-newsclose]").focus();
}
function markNewsOpened() { setNewsPrefs({ init: true, opened: Object.values(feed.items).map(newsSig) }); }
function closeNews() { $("newsModal").hidden = true; }

// ---------- 🔒 Your privacy (the login screen's "🔒 Privacy" link, and ☰ More) ----------
let privacyFrom = null;   // the button that opened it (it gets the focus back)
function openPrivacy() {
  privacyFrom = document.activeElement;
  $("privacyContact").hidden = !CONTACT;
  $("privacyContact").textContent = CONTACT ? "Questions? Contact: " + CONTACT : "";
  $("privacyDate").textContent = "Last updated: " + PRIVACY_UPDATED;
  $("privacyModal").hidden = false;
  $("privacyModal").querySelector(".pv-card").scrollTop = 0;
  $("privacyModal").querySelector("[data-privacyclose]").focus();
}
function closePrivacy() {
  $("privacyModal").hidden = true;
  if (privacyFrom && privacyFrom.isConnected) privacyFrom.focus();
}

// ---------- 🔔 Notifications on this device (in Settings and in the "What's new" list) ----------
function notifyHtml() {
  const can = "Notification" in window, perm = can ? Notification.permission : "";
  const status = !can ? "This browser can't show notifications. On iPhone or iPad: add the app to the Home Screen, then open it from there."
    : perm === "granted" ? "✅ Notifications are allowed on this device."
    : perm === "denied" ? "🚫 Notifications are blocked. Allow them in this browser's settings for this app, then come back."
    : "Get a message when someone in the family ticks something or changes the plan, and reminders before events. It works even when ADROS is closed.";
  return `<p class="hint">${status}</p>
    ${perm === "default" ? `<button class="primary" data-notifyask>🔔 Allow notifications</button>` : ""}
    <label class="checkline"><input type="checkbox" data-notifyon ${newsPrefs().on ? "checked" : ""}> Show family news on this device</label>
    ${alertsBoxHtml()}`;
}
// ⏰ v335 (Broo2a): start alerts, a few minutes before each person's own session or event (also when ADROS is closed).
// A parent picks the minutes once (Needs you, or here); every kid gets the same, unless a parent changes that kid.
const alertMinOf = id => { const al = data.alerts || {}, w = (al.who || {})[id] || {}; return w.off ? 0 : w.min || al.min || 0; };
const alertChips = (cur, attr) => ALERT_MINS.map(m => `<button type="button" class="${cur === m ? "on" : ""}" ${attr}="${m}">${m} min</button>`).join("");
function alertsBoxHtml() {
  const al = data.alerts;
  if (!exists(me)) return "";
  if (!isParentId(me)) { const m = alertMinOf(me);
    return `<p class="hint al9-kid">⏰ ${m ? `ADROS tells you <b>${m} minutes</b> before your sessions start.` : "Start alerts are off for you."} Your parents can change this.</p>`; }
  const m = al ? al.min : 0;
  return `<div class="al9"><p class="al9-h"><b>⏰ Start alerts</b></p>
    <p class="hint">ADROS tells each person on their own phone a few minutes before their session or event starts.</p>
    <div class="bed-lab">How many minutes before?</div>
    <div class="seg al9-seg">${alertChips(m, "data-alertmin")}<button type="button" class="${al && !m ? "on" : ""}" data-alertmin="0">Off</button></div>
    ${m ? `<div class="bed-lab">Each person <small>(the kids get the same as you, unless you change one)</small></div>
    ${data.users.map(u => { const w = (al.who || {})[u.id] || {};
      return `<div class="al9-row"><label class="checkline"><input type="checkbox" data-alerton="${safe(u.id)}" ${w.off ? "" : "checked"}> ${safe(u.name)}</label>
        <select data-alertpmin="${safe(u.id)}" aria-label="Minutes before for ${safe(u.name)}" ${w.off ? "disabled" : ""}><option value="">Same</option>${
          ALERT_MINS.map(x => `<option value="${x}" ${w.min === x ? "selected" : ""}>${x} min</option>`).join("")}</select></div>`; }).join("")}
    <label class="checkline"><input type="checkbox" data-alertpar ${al.parents ? "checked" : ""}> Parents also get the kids' alerts</label>
    <p class="hint">Not for "any time" or "all day" things. A parent's phone makes the list for the next 2 days, so open ADROS on it at least every 2 days.</p>` : ""}</div>`;
}
function setAlerts(change) {
  data.alerts = { min: 0, ...(data.alerts || {}), ...change };
  keepNow();
  pushSync();
}
// The minutes (Needs you card and Settings). 0 = no start alerts.
function pickAlertMin(n) {
  if (!isParentId(me)) return;
  setAlerts({ min: n });
  toast(n ? `⏰ Start alerts: ${n} minutes before. The kids get the same.` : "🔕 No start alerts. You can turn them on in ⚙️ Settings → Notifications.", 4000);
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-alertmin]");
  if (b) pickAlertMin(Number(b.dataset.alertmin));
});
document.addEventListener("change", e => {
  const t = e.target;
  if (!t.matches || !t.matches("[data-alerton], [data-alertpmin], [data-alertpar]") || !isParentId(me) || !data.alerts) return;
  const who = { ...(data.alerts.who || {}) };
  if (t.matches("[data-alertpar]")) return setAlerts({ parents: t.checked });
  const id = t.dataset.alerton || t.dataset.alertpmin, w = { ...(who[id] || {}) };
  if (t.matches("[data-alerton]")) { if (t.checked) delete w.off; else w.off = true; }
  else { if (t.value) w.min = Number(t.value); else delete w.min; }
  if (Object.keys(w).length) who[id] = w; else delete who[id];
  setAlerts({ who });
});
// Asks the browser only when the button is tapped
async function askNotify() {
  if (!("Notification" in window)) return;
  let answer = Notification.permission;
  try { answer = (await Notification.requestPermission()) || Notification.permission; } catch (e) {}
  if (answer === "granted") {
    setNewsPrefs({ on: true });
    toast("🔔 Notifications are on for this device!");
    pushState.failed = false;
    pushSync();   // 📲 v280 also when ADROS is closed
  } else toast("OK! You can still see the news with the 🔔 button.", 3500);
  render();
}
document.addEventListener("change", e => {
  if (!e.target.matches || !e.target.matches("[data-notifyon]")) return;
  setNewsPrefs({ on: e.target.checked });
  toast(e.target.checked ? "🔔 Family news is on for this device." : "🔕 Family news is off for this device. The 🔔 list still works.", 3500);
  render();
});

// =====================================================================
//  📲 v280 PHONE NOTIFICATIONS EVEN WHEN ADROS IS CLOSED (Firebase Cloud Messaging "web push")
// =====================================================================
// 1) This device gets a push address ("token") from Firebase and gives it to our AI server: POST AI_URL/push/register
//    { token, person (me), parent, news (Show family news on), dev }. Sign out → /push/forget.
// 2) Family news (a tick, a plan change, a school result, a 🏡 post) → /push/now: the server sends it at once to the
//    family's OTHER devices (the same "who sees it" rules as the pop-ups here: newsForMe).
// 3) 🧭 Reminders (a parent's device works them out): "Dentist (Sara) is tomorrow at 4:30 PM" (the day before, 6 PM),
//    "Piano (Bana) ended on Tue 8. Add it again?" (the morning after, 9 AM), "Piano didn't fit this week" (now)
//    → /push/plan: the server keeps the list and sends each one once, at its time (it checks every 10 minutes).
// 4) sw.js shows the notification (its "push" event), also when the app is closed.
// iPhone/iPad: only in the app added to the Home Screen (iOS 16.4+).
const PUSH_VAPID = "BFxYm4wgCbPOMUU9OcmyekGgU76UfZkoSbjssipwT1Bl8UgmNRd2rCpCnZJ9UmHcjB-va-hZNWlDPgBwcSuANAk";   // (public: Firebase → Cloud Messaging → Web Push certificates)
const PUSH_KEY = SAVE_KEY + ".push";   // what this device last told the server: { token, sig, plan }
function pushMeta() { try { return JSON.parse(localStorage.getItem(PUSH_KEY)) || {}; } catch (e) { return {}; } }
function setPushMeta(change) { try { localStorage.setItem(PUSH_KEY, JSON.stringify({ ...pushMeta(), ...change })); } catch (e) {} }
const pushState = { token: null, busy: false, failed: false, timer: null };
const pushCan = () => location.protocol === "https:" && "serviceWorker" in navigator && "PushManager" in window
  && "Notification" in window && Notification.permission === "granted";
// The push address from Firebase (once per app start)
async function pushToken() {
  if (pushState.token) return pushState.token;
  const mod = await import(FIREBASE_URL + "firebase-messaging.js");
  if (!(await mod.isSupported())) return null;
  const reg = await navigator.serviceWorker.ready;
  pushState.token = await mod.getToken(mod.getMessaging(cloud.app), { vapidKey: PUSH_VAPID, serviceWorkerRegistration: reg });
  return pushState.token;
}
async function pushCall(path, body) {
  if (!cloud.user) throw new Error("not signed in");
  const token = await cloud.user.getIdToken();
  const res = await fetch(AI_URL + "/push/" + path, { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
                                                     body: JSON.stringify(body) });
  if (!res.ok) throw new Error("push " + path + " " + res.status);
  return res.json().catch(() => ({}));
}
// Tell the server about this device (only when something changed: the token, who uses it, the news switch)
function pushSync() {
  clearTimeout(pushState.timer);
  pushState.timer = setTimeout(pushSyncNow, 1500);   // (many redraws in a row = one check)
}
async function pushSyncNow() {
  if (pushState.busy || pushState.failed || !cloud.user || !cloud.app || !exists(me) || !pushCan()) return;
  pushState.busy = true;
  try {
    const token = await pushToken();
    if (!token) { pushState.failed = true; return; }
    const meta = pushMeta(), dev = { token, person: me, parent: isParentId(me), news: newsPrefs().on, dev: DEVICE };
    const sig = sameText({ ...dev, fam: cloud.familyId });
    if (meta.sig !== sig) {
      await pushCall("register", { ...dev, old: meta.token && meta.token !== token ? meta.token : undefined });
      setPushMeta({ token, sig });
    }
    if (isParentId(me) && !isKidDevice()) await pushPlan();
  } catch (e) { console.warn("Push:", e); }
  finally { pushState.busy = false; }
}
// Sign out: this device gets no more notifications for the family
async function pushForget() {
  const token = pushMeta().token;
  if (!token) return;
  try { await pushCall("forget", { token }); } catch (e) {}
  try { localStorage.removeItem(PUSH_KEY); } catch (e) {}
}
// Send now to the family's other devices. items = [{ title, body?, tag, to: "all" | "parents" | "kids" | [ids] }]
function pushNow(items) {
  if (!cloud.user || !items.length) return;
  pushCall("now", { dev: DEVICE, items: items.map(it => ({ kind: "news", ...it })) }).catch(e => console.warn("Push:", e));
}
// A news line → a push. 🎨 v280 (Broo2a's design): a short title with no emoji ("Bana finished Math!")
// and a friendly line under it ("See the stars grow."). The phone shows the ADROS icon by itself.
const pushPlain = t => String(t || "").replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "").replace(/\s*[✓✔]\s*$/, "").trim();
function pushText(it) {
  const name = exists(it.by) ? userById(it.by).name : pushPlain(it.who) || "Someone", n = it.n || 1;
  if (it.kind === "tick") return n > 1 ? [`${name} made ${n} ticks!`, "See the stars grow."]
                                       : [`${name} ${pushPlain(it.what)}!`, "See the stars grow."];
  if (it.kind === "plan") return [`${name} ${pushPlain(it.what)}`, "Open ADROS to see what's new."];
  if (it.kind === "school") return [pushPlain(it.what), "Open ADROS to see more."];
  return [`${name}: ${pushPlain(it.what)}`, "Open ADROS to see more."];
}
function pushNews(lines) {
  pushNow(lines.map(it => { const [title, body] = pushText(it);
    return { title, body, tag: it.kind + "-" + it.id, to: it.kind === "school" ? "parents" : it.kind === "cm" ? (it.to || "all") : "all" }; }));
}
// 🧭 The reminders for the parents, from the events with dates (made without "↻ Repeat every week") and the ones that didn't fit
function pushReminders() {
  const out = [], now = new Date(), t = todayYmd(), at = (ds, h) => { const d = fromYmd(ds); d.setHours(h, 0, 0, 0); return d; },
        d1 = ds => `${SHORT[weekdayOf(ds)]} ${fromYmd(ds).getDate()}`, iso = d => (d < now ? now : d).toISOString();
  const evs = [...data.fixed.map(a => ["fx", a]), ...data.flexible.map(a => ["fl", a])].filter(([, a]) => a.dates && a.dates.length);
  evs.forEach(([k, a]) => {
    const who = namesOf(a.users || []), last = a.dates[a.dates.length - 1];
    // 📅 a short one (1-3 dates): the day before, 6 PM
    if (k === "fx" && a.dates.length <= 3) a.dates.forEach(ds => {
      if (ds <= t || ds > addDaysYmd(t, 14)) return;
      const send = at(addDaysYmd(ds, -1), 18);
      out.push({ key: `evsoon-${a.id}-${ds}-${a.start}`, at: iso(send), tag: "evsoon-" + a.id,
                 title: `${a.name} (${who}) is tomorrow${a.allDay || !a.start ? "" : " at " + clock(toMin(a.start), true)}`, body: "Tap to see the calendar." });
    });
    // 🔚 ended: the morning after its last date, 9 AM (only if that's within the last 7 days or the next 14)
    if (last >= addDaysYmd(t, -7) && last <= addDaysYmd(t, 14) && !studyOff(a)) {   // (📚 v332 not for a subject turned off)
      const send = at(addDaysYmd(last, 1), 9);
      out.push({ key: `evend-${a.id}-${last}`, at: iso(send), tag: "evend-" + a.id,
                 title: `${a.name} (${who}) ended on ${d1(last)}`, body: "Add it again for next week?" });
    }
  });
  // ✨ didn't fit this week (now, once a week for each event)
  const wk = addDaysYmd(t, -weekdayOf(t));
  (hasPlan() ? missedSessions() : []).forEach(x => out.push({ key: `nofit-${x.act.id}-${wk}-${x.missing}`, at: now.toISOString(), tag: "nofit-" + x.act.id,
    title: `${x.act.name} (${namesOf(x.act.users || [])}) didn't fit this week`, body: "ADROS has ideas to fix it." }));
  // ⏰ v335 start alerts: each person's own timed sessions and events of the next 2 days, to their own phone.
  //   The server checks every 10 minutes, so each one is planned 5 minutes early: it comes 0-10 minutes before "N min before".
  const al = data.alerts;
  if (al && al.min && hasPlan()) {
    const st = [], until = now.getTime() + 2 * 864e5;
    [t, addDaysYmd(t, 1), addDaysYmd(t, 2)].forEach(ds => [...planDay(ds).items.filter(it => !it.gone && !allDayItem(it)),
        ...(data.parentActs || []).filter(a => a.from && a.type !== "travel" && pactStartOn(a, ds))   // (👤 a parent's own things too)
          .map(a => ({ actId: a.id, name: a.title, start: toMin(a.from), users: [a.by] }))].forEach(it => {
      if (!(it.start >= 0)) return;
      const begin = at(ds, 0); begin.setMinutes(it.start);
      if (begin <= now) return;
      const when = clock(it.start, true), sendAt = m => new Date(begin.getTime() - (m + 5) * 60000);
      (it.users || []).filter(exists).forEach(u => {
        const m = alertMinOf(u), nm = userById(u).name, kid = !isParentId(u);
        if (!m || isDone(ds, it.actId, u) || sendAt(m) > until) return;
        st.push({ key: `start-${it.actId}-${ds}-${it.start}-${u}-${m}`, at: iso(sendAt(m)), tag: `start-${it.actId}-${u}`, to: [u],
                  title: `${it.name} starts at ${when}`, body: kid ? `Get ready, ${nm}. You can do it!` : `Time to get ready, ${nm}.` });
        if (kid && al.parents) st.push({ key: `startp-${it.actId}-${ds}-${it.start}-${u}-${al.min}`, at: iso(sendAt(al.min)), tag: `startp-${it.actId}-${u}`,
                  to: parentsList().map(p => p.id), title: `${nm}: ${it.name} starts at ${when}`, body: `${nm}'s session is about to start.` });
      });
    }));
    st.sort((a, b) => a.at.localeCompare(b.at));
    out.push(...st.slice(0, Math.max(0, 58 - out.length)));   // (the server keeps at most 60 for a family)
  }
  return out;
}
async function pushPlan() {
  const items = pushReminders(), sig = sameText(items.map(({ at, ...rest }) => rest));
  if (pushMeta().plan === sig) return;
  await pushCall("plan", { to: "parents", items });
  setPushMeta({ plan: sig });
}

// 🔴 v280 (Broo2a): the number on the ADROS app icon = what waits for you: parents → the "Needs you" cards,
// kids → news they haven't seen. sw.js adds 1 for each notification that comes while ADROS is closed.
let iconBadgeLast = -1;
function appBadge() {
  if (!("setAppBadge" in navigator) || !exists(me)) return;
  let n = 0;
  try { n = isParentId(me) ? (hid => needsItems().filter(x => !hid[needsSig(x)]).length)(needsHidden()) : unreadNews(); } catch (e) { return; }
  if (n === iconBadgeLast) return;
  iconBadgeLast = n;
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  if ("caches" in window) caches.open("adros-badge").then(c => c.put("count", new Response(String(n)))).catch(() => {});
}
// 📲 v280 Tapping a notification: news → the 🔔 list; a reminder → home ("Needs you" at the top)
function openFromPush(go) {
  if (go === "news") { if (typeof openNews === "function") openNews(); }
  else if (exists(me)) go("home");
}
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.adrosOpen) openFromPush(e.data.adrosOpen); });
