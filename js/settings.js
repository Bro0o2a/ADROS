// =====================================================================
//  SETTINGS (Dad only): my day, planning, people, backup
// =====================================================================
function drawSettings() {
  // A kid: only the cards that are for everyone (🕌 Prayer times)
  $("scr-settings").classList.toggle("kid-view", !isParentId(me));
  drawFeatures();   // ⚙️ Features (parents)
  fillMyDay();
  drawFreeTime();
  $("maxTogether").value = data.maxTogether;
  $("starDay").innerHTML = weekOrder().map(i => [DAYS[i], i]).map(([d, i]) => `<option value="${i}" ${i === starTime().day ? "selected" : ""}>${d}</option>`).join("");
  $("starClock").value = starTime().time;
  $("extraLimit").value = String(data.extraLimit || 3);
  $("moodRemind").value = data.moodRemind === undefined ? "18:00" : data.moodRemind;
  // ⚙️ v295 (Broo2a bug 51): a feature that's off hides its settings (📔 My day → mood reminder · 🎒 School coach → extra + preview worksheets)
  $("moodRemind").closest(".ss9-box").hidden = !feat("diary");
  $("extraLimit").closest(".ss9-box").hidden = !feat("coach");
  $("previewDay").closest(".ss9-box").hidden = !feat("coach") || !feat("newsletter");
  const pa = previewAtOf();
  $("previewDay").innerHTML = weekOrder().map(i => [DAYS[i], i]).map(([d, i]) => `<option value="${i}" ${pa && i === pa.day ? "selected" : ""}>${d}</option>`).join("") + `<option value="" ${pa ? "" : "selected"}>Off</option>`;
  $("previewClock").value = pa ? pa.time : "09:00";
  $("previewClock").disabled = !pa;
  drawBedtimes();
  fillPrayer();
  drawUsers();
  drawHabitList();
  $("acctInfo").textContent = cloud.user ? `Signed in ${hasPassword(cloud.user) || cloud.user.isAnonymous ? "" : "with " + socialName(cloud.user) + " "}as ${cloud.user.email || "a kid"}. Everyone's phones share this family's data.`
    : cloud.enabled ? "Not signed in." : "Opened from a file: the cloud only works from a web address (http://…).";
  $("signOutBtn").hidden = $("delAcctBtn").hidden = true;   // (v257: Sign out + Delete family account are once, at the bottom of Settings)
  $("setNotify").innerHTML = notifyHtml();
  settingsMenu();
}
// 🎨 v233 (Broo2a's picture): Settings = a short menu. Each card folds into one row (icon, title, short line, ›); a tap opens it.
// v236 (Broo2a's 2nd picture): the rows sit together in one white box per group: "PLAN and BACKUP" · "MORE SETTINGS" · "APP",
// line icons in soft coloured squares (3D for family, school, week), and a live line on some rows (sync On/Off, how many people …).
const SET_SVG = {
  sync: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 21v-5h-5"/>',
  save: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 19h16"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7"/><path d="M12 17h.01"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  check: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>' };
// [key, icon (3D name, or "svg:name"), colour of the square, title, short line (or a function)]
// ⚙️ v268 (Broo2a): ONE place for each setting, in 5 parts (the same 5 tiles as on the parent's home). A key with "@" = a link row
// (it opens its own pop-up or page, see SET_LINKS).
const SET_GROUPS = [
  ["School", [["@school", "school", "#e1ecfa", "School settings", "School, year, subjects, worksheets"],
    ["@schcal", "c-calendar", "#e1ecfa", "School calendar", () => schoolCalLine()]]],
  ["Calendar", [["bed-set", "k-calendar", "#fbf0d4", "Week settings", "Week, weekend, rest days, bedtimes, school hours"],   // (📌 v295 Broo2a bug 26: one line that never changes)
    ["dayHours", "svg:sun", "#fdeacc", "Day start and end", "When each day starts and ends"],   // (v295 Broo2a bug 51: not "My day", that's 📔 the mood page)
    ["rtSetCard", "c-clock", "#e1ecfa", "Routines", "Meals, shower, bedtime routine"],
    ["maxTogether", "svg:list", "#e1ecfa", "Planning", "How many things at once"],
    ["prMine", "svg:moon", "#e3e0f7", "Prayer times", () => feat("prayer") ? "City and times" : "Off for the family (Features)"]]],
  ["Events", [["@events", "c-day", "#dff0d6", "Your events", "Add, change or delete: times, days, who"]]],
  ["Family", [["@family", "heart", "#fde3ea", "Family members", () => { const n = data.users.length; return `${n} ${n === 1 ? "person" : "people"} · add a kid, sign-in codes, edit, remove`; }],
    ["@profiles", "c-heart", "#fde3ea", "Family profiles", () => `Each one's info${feat("buddy") ? ", Spark" : ""}${feat("wishes") ? ", wishes" : ""}, week`],
    ["kidHabitsCard", "svg:check", "#dff0d6", "Kids' habits", "The daily ticks for each kid"],
    ["starCard", "svg:star", "#fbf0d4", "Shining Star and extras", () => ["Day, time", feat("coach") && "extra worksheets", feat("diary") && "reminders"].filter(Boolean).join(", ")],
    ["@community", "c-news", "#fdeacc", "Our Community", "Family notes and requests"]]],   // (📔 v337 Broo2a: My day moved to the home, next to Calendar + School)
  ["Account", [["@plan", "c-gift", "#efe6fb", "Subscription", "Free while ADROS is new"],
    ["@lang", "c-book", "#efe6fb", "Language", "English"],
    ["acctInfo", "svg:sync", "#dff0d6", "Backup and sync", () => cloud.user ? "Everyone's phones share it" : "This device only · turn on sync to share"],
    ["exportBtn", "svg:save", "#efe6fb", "Save a copy", "Save or bring back a backup file"],
    ["setNotify", "svg:phone", "#f3ebe2", "Notifications", "On this device"],
    ["featCard", "svg:sliders", "#fde3ea", "Features", "Pick what the app shows"],
    ["@news", "svg:bell", "#fde3ea", "News and updates", "What is new in ADROS"],
    ["@help", "svg:help", "#fbf0d4", "Help", "Guides and ask us anything"],
    ["@tour", "svg:help", "#dff0d6", "How the app works", "Show the tour again"],
    ["@privacy", "svg:lock", "#e1ecfa", "Privacy", "Your data stays in the family"]]]];
// The link rows: [what the button does, parents only?, shown?]
const SET_LINKS = { "@family": ['data-go="family"', true], "@school": ['data-schoolset=""', true], "@schcal": ["data-schcal", true], "@events": ['data-go="add"', true],
  "@profiles": ["data-profile", false], "@community": ['data-extra="meeting"', false, () => feat("meeting")], "@myday": ['data-dyopen=""', false, () => feat("diary")],
  "@plan": ['data-soon="Subscriptions"', true], "@lang": ['data-soon="More languages"', false],
  "@news": ["data-bell", false], "@help": ["data-helppop", false], "@tour": ["data-tour", false], "@privacy": ["data-privacy", false] };
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-soon]"); if (b) toast(`⏳ ${b.dataset.soon}: coming soon.`, 2500); });
const SET_INK = { "#dff0d6": "#3f7d3a", "#fde3ea": "#b1455c", "#e1ecfa": "#3d6aa6", "#fbf0d4": "#9a6b12", "#efe6fb": "#6f4fa8", "#fdeacc": "#b0661c", "#e3e0f7": "#5b4fa0", "#f3ebe2": "#7a6656" };
// 🧸 v239 (Broo2a "use all new icons"): the line icons become clay icons too, no coloured square
const SET_CLAY = { sync: "c-shield", save: "c-starbox", sun: "c-clock", list: "c-check", star: "c-star", moon: "c-day", check: "c-check", sliders: "c-pencil", phone: "c-bell" };
const setIcon = (ic, bg) => SET_CLAY[ic.slice(4)] || !ic.startsWith("svg:") ? `<span class="set3-ic set3-clay" style="--sq:${bg || "#f6efe4"}">${ico3d(SET_CLAY[ic.slice(4)] || ic)}</span>` : `<span class="set3-ic" style="background:${bg};color:${SET_INK[bg] || "#5c422b"}">${ic.startsWith("svg:")
  ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SET_SVG[ic.slice(4)]}</svg>` : ico3d(ic)}</span>`;
const setRowInner = (ic, bg, title, sub, extra = "") => `${setIcon(ic, bg)}<span class="set3-t"><b>${title}</b><small>${safe(sub)}</small></span>${extra}<span class="set3-go" aria-hidden="true">›</span>`;
const setOpen = new Set();
function settingsMenu() {
  const scr = $("scr-settings");
  // 🧺 v267 (Broo2a): the Routines list moves here from the Add page (parents only); same form, same 💾 Save bar
  if (!$("rtSetCard") && $("rtCard")) { scr.insertAdjacentHTML("beforeend", `<div class="card" id="rtSetCard"></div>`); const rc = $("rtCard"); rc.classList.remove("card", "add-panel"); rc.hidden = false; $("rtSetCard").appendChild(rc); }
  if ($("rtSetCard")) { $("rtSetCard").hidden = !isParentDevice(); if (isParentDevice()) drawRoutineList(); }
  const cardOf = key => { const el = $(key) || scr.querySelector("." + key); return el && (el.classList.contains("card") ? el : el.closest(".card")); };
  if (!scr.querySelector(".set3-top")) {
    scr.querySelector("h1.page-title").insertAdjacentHTML("afterend", `<div class="set3-top"><h2 id="set3Title">Settings</h2><small id="set3Sub"></small></div><div class="set3-buddy" id="set3Buddy"></div>`
      + SET_GROUPS.map(([g], i) => `<p class="set3-group" id="set3L${i}">${g}</p><div class="set3-grp" id="set3G${i}"></div>`).join("")
      + `<div id="set3Out"><button type="button" class="set3-out" data-signout><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4"/><path d="M14 8l4 4-4 4M18 12H9"/></svg>Sign out</button><button type="button" class="set3-del" data-delacct hidden>🗑️ Delete family account</button><p class="set3-foot">ADROS · made with love for families</p></div>`);
  }
  const parent = isParentDevice(), only = setSec && SET_GROUPS.find(([g]) => g.toLowerCase() === setSec);
  $("set3Title").textContent = only ? `${only[0]} settings` : "Settings";
  $("set3Sub").textContent = only ? "" : "School, calendar, events, family, account";
  // 🗑️ Easy to find (Apple 5.1.1 / Google Play): parents with an email, Google or Apple login, never on a kid's phone
  scr.querySelector("[data-delacct]").hidden = !cloud.user || cloud.user.isAnonymous || isKidDevice();
  $("set3Out").hidden = !!only && only[0] !== "Account";
  SET_GROUPS.forEach(([g, rows], gi) => {
    const box = $("set3G" + gi);
    rows.forEach(([key, ic, bg, title, sub]) => {
      const line = typeof sub === "function" ? sub() : sub;
      if (key[0] === "@") {   // (a link: its own pop-up or page)
        const [attr, parentOnly, shown] = SET_LINKS[key];
        let b = box.querySelector(`[data-setlink="${key}"]`);
        if (!b) { box.insertAdjacentHTML("beforeend", `<button type="button" class="set3-row set3-link set3-solo" data-setlink="${key}" ${attr}></button>`); b = box.lastElementChild; }
        b.innerHTML = setRowInner(ic, bg, title, line, key === "@news" ? `<span class="bell-num" hidden></span>` : "");
        b.hidden = (parentOnly && !parent) || (shown && !shown()); return;
      }
      const card = cardOf(key); if (!card) return;
      if (card.parentNode !== box) box.appendChild(card);
      card.classList.add("set3"); card.dataset.setkey = key; card.classList.toggle("open", setOpen.has(key));
      const extra = key === "acctInfo" ? `<span class="set3-chip${cloud.user ? " on" : ""}">${cloud.user ? "On" : "Off"}</span>` : "";
      const row = card.querySelector(":scope > .set3-row");
      if (row) row.innerHTML = setRowInner(ic, bg, title, line, extra);
      else card.insertAdjacentHTML("afterbegin", `<button type="button" class="set3-row" data-setrow="${key}">${setRowInner(ic, bg, title, line, extra)}</button>`);
    });
    const any = [...box.children].some(c => !c.hidden && getComputedStyle(c).display !== "none");
    box.hidden = $("set3L" + gi).hidden = !any || (!!only && only[0] !== g);
    $("set3L" + gi).hidden = $("set3L" + gi).hidden || !!only;   // (one part open: its name is the page title)
  });
  if (typeof drawNews === "function") drawNews();
  const u = userById(me), pic = charPic(u, "wave");
  $("set3Buddy").innerHTML = `${pic ? `<img src="${pic}" alt="">` : ""}<p>${only ? `Everything about ${only[0] === "Account" ? "your account" : only[0] === "Family" ? "your family" : "the " + only[0].toLowerCase()}, in one place.` : `Everything about your family's plan lives here, ${safe(u ? u.name : "")}.`}</p>`;
}
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-delacct]")) return openDeleteAccount(); });
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-setrow]"); if (!b) return;
  // 📂 v295 (Broo2a bug 24): one section open at a time (opening one closes the others)
  const k = b.dataset.setrow, was = setOpen.has(k); setOpen.clear(); if (!was) setOpen.add(k);
  document.querySelectorAll("#scr-settings .set3.open").forEach(c => c.classList.toggle("open", setOpen.has(c.dataset.setkey)));
  const card = b.closest(".set3"); if (card) { card.classList.toggle("open", setOpen.has(k)); if (!was) requestAnimationFrame(() => card.scrollIntoView({ block: "nearest", behavior: "smooth" })); } });

// ---------- My day ----------
// Puts the saved "My day" hours into the boxes: "Day starts at" / "Day ends at" for each day, Monday … Sunday.
function fillMyDay() {
  const hm = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  // (🎨 v279 Broo2a's design: one table, the two column names once at the top, a dashed line between the days)
  $("dayHours").innerHTML = `<div class="dh-head" aria-hidden="true"><span></span><span>Day starts at</span><span>Day ends at</span></div>` + weekOrder().map(i => [DAYS[i], i]).map(([name, i]) => { const [s, e] = dayWindow(i);
    return `<div class="day-hrow"><b><span class="dh-long">${name}</span><span class="dh-short" aria-hidden="true">${name.slice(0, 3)}</span></b>
      <input type="time" id="dh-s-${i}" value="${hm(s)}" aria-label="${name}: day starts at">
      <input type="time" id="dh-e-${i}" value="${hm(e)}" aria-label="${name}: day ends at"></div>`; }).join("");
  $("dayErr").textContent = "";
}
// Any change in the boxes: check every day, then save (a wrong time: a message, and nothing is saved until it's fixed).
// (The older single day / weekend hours follow Monday and Saturday, for phones that don't have this update yet.)
function saveDayHours() {
  const days = DAYS.map((_, i) => ({ start: $(`dh-s-${i}`).value, end: $(`dh-e-${i}`).value }));
  const bad = days.findIndex(x => !x.start || !x.end || toMin(x.end) <= toMin(x.start));
  if (bad >= 0) return $("dayErr").textContent = `${DAYS[bad]}: the day must end after it starts.`;
  $("dayErr").textContent = "";
  data.myDay = { start: days[0].start, end: days[0].end, weekendOwn: sameText(days[5]) !== sameText(days[0]),
                 weekendStart: days[5].start, weekendEnd: days[5].end, days };
  changed();
}
$("dayHours").addEventListener("change", e => { if (e.target.matches("input[type=time]")) saveDayHours(); });
// 📋 Same for all days: Monday's hours for every day
$("daySame").addEventListener("click", () => {
  for (let i = 1; i < DAYS.length; i++) { $(`dh-s-${i}`).value = $("dh-s-0").value; $(`dh-e-${i}`).value = $("dh-e-0").value; }
  saveDayHours();
  toast("📋 Every day now has Monday's hours.", 2500);
});
// The calculated free time of one person for each day, listed under the "My day" boxes,
// with the flexible activities the SAVED plan put inside it (nothing is re-planned here)
// and the free time left after them (and their get ready / break).
let freeWho = null;   // (v257: starts as the person using the app)   // whose free time is showing (only on this screen, not saved)
function drawFreeTime() {
  if (!data.users.some(u => u.id === freeWho)) freeWho = exists(me) ? me : DAD;
  const who = userById(freeWho);
  $("freeTitle").innerHTML = `Free hours <small>${safe(who.name)}</small>`;
  $("freeWho").innerHTML = data.users.map(x => {
    const c = colorsOf(x);
    return `<button type="button" class="chip ${x.id === freeWho ? "on" : ""}" data-freewho="${safe(x.id)}" style="--soft:${c.soft};--ink:${c.ink}"
      ${x.id === freeWho ? `aria-current="true"` : ""}>${charPic(x) ? `<img class="dy-whopic" src="${charPic(x)}" alt="">` : `<span class="e">${faceHtml(x)}</span>`}${safe(x.name)}</button>`;
  }).join("");
  const days = planDays();   // the saved plan (null = no plan yet)
  // (🎨 v285 Broo2a's theme: a card per day: day pill, "free / planned", big green time LEFT, a time bar (green free, blue planned, striped not free), the planned list)
  const hrs = m => { const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? ":" + String(mm).padStart(2, "0") : ""}${h >= 12 ? "pm" : "am"}`; };
  $("freeRows").innerHTML = `<p class="fh9-sub">The green number is the time left each day</p><p class="fh9-key"><span><i class="fh9-free"></i>Free</span><span><i class="fh9-plan"></i>Planned</span><span><i class="fh9-not"></i>Not free</span></p>`
    + weekOrder().map(i => [DAYS[i], i]).map(([d, i]) => {
    const free = freeFor(i, freeWho), total = totalLength(free);
    if (!total) return `<div class="fh9-day fh9-none"><b class="fh9-pill">${SHORT[i]}</b><small>No free time</small><span class="fh9-dash">—</span></div>`;
    const parts = free.map(([s, e]) => `${showTime(s)}–${showTime(e)}`).join(" · ");
    let acts = [], used = 0;
    if (days) {
      // This person's flexible activities that day that are (at least partly) in their free time
      const inFree = (s, e) => free.some(([a, b]) => s < b && a < e);
      acts = days[i].items.filter(it => !it.fixed && it.people.includes(freeWho) && inFree(it.start, it.end));
      // The time they take, with their get ready / break, counted only where it's inside the free time
      const pieces = acts.flatMap(it => {
        const act = data.flexible.find(a => a.id === baseActId(it.actId)) || {};
        const s = it.start - (act.getReady || 0), e = it.end + (act.breakAfter || 0);
        return free.map(([a, b]) => ({ start: Math.max(a, s), end: Math.min(b, e) })).filter(p => p.end > p.start);
      });
      used = busyMinutes(pieces);
    }
    const left = Math.max(0, total - used);
    const [w0, w1] = dayWindow(i), span = Math.max(1, w1 - w0), pc = m => (Math.min(w1, Math.max(w0, m)) - w0) / span * 100;
    const seg = (s, e, cls) => `<i class="${cls}" style="left:${pc(s).toFixed(2)}%;width:${(pc(e) - pc(s)).toFixed(2)}%"></i>`;
    const ticks = []; for (let t = Math.ceil(w0 / 180) * 180; t < w1 - 60; t += 180) ticks.push(t);
    const bar = `<div class="fh9-bar">${free.map(([s, e]) => seg(s, e, "fh9-free")).join("")}${acts.map(it => seg(it.start, it.end, "fh9-plan")).join("")}</div>
      <div class="fh9-ticks">${[w0, ...ticks.filter(t => t - w0 >= 90), w1].map(t => `<span style="left:${pc(t).toFixed(2)}%">${hrs(t)}</span>`).join("")}</div>`;
    return `<div class="fh9-day"><div class="fh9-top"><b class="fh9-pill">${SHORT[i]}</b><span class="fh9-mid"><small>${showDuration(total)} free</small><small class="fh9-pl">${!days ? "no plan yet" : acts.length ? `${acts.length} ${acts.length === 1 ? "activity" : "activities"} (${showDuration(used)})` : "nothing planned"}</small></span>
      <span class="fh9-left"><small>LEFT</small><b>${showDuration(left)}</b></span></div>${bar}<p class="fh9-parts">Free: ${parts}</p>
      ${acts.length ? `<ul class="fh9-acts">${acts.map(it => `<li><span class="fh9-t">${showTime(it.start)}–${showTime(it.end)}</span><b>${safe(it.name)}</b><span class="fh9-who">${facesOf(it.users)}</span></li>`).join("")}</ul>` : ""}</div>`;
  }).join("") + (days ? "" : `<p class="hint">No plan yet, so nothing is planned in this free time.</p>`);
}
// Tap a person to see their free time and what's planned in it
$("freeWho").addEventListener("click", e => {
  const b = e.target.closest("[data-freewho]");
  if (!b) return;
  freeWho = b.dataset.freewho;
  drawFreeTime();
});
// The "Max activities at the same time" setting (➖➕ v295: the − / + buttons, 1 to 5)
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-mtstep]"); if (!b) return;
  const box = $("maxTogether"), n = Math.min(5, Math.max(1, Number(box.value) + Number(b.dataset.mtstep)));
  if (n !== Number(box.value)) { box.value = n; box.dispatchEvent(new Event("change")); } });
$("maxTogether").addEventListener("change", () => {
  const n = Math.round(Number($("maxTogether").value));
  if (n >= 1 && n <= 5) data.maxTogether = n;   // only accept 1 to 5
  changed();                                    // (if the number was wrong, this puts the old one back)
});

// 📖 v191 Next week preview worksheets: day + time (data.previewAt "6|09:00"; "" = off)
["previewDay", "previewClock"].forEach(id => $(id).addEventListener("change", () => {
  const day = $("previewDay").value, time = $("previewClock").value || "09:00";
  if (day !== "" && !/^\d{2}:\d{2}$/.test(time)) return drawSettings();
  data.previewAt = day === "" ? "" : `${day}|${time}`;
  changed();
  drawSettings();
}));
// 🌟 The Shining Star's announce day + time: the points week then runs from the next day (see pointsWeekOf).
// The week is moved straight away (no star for the part-week): ticks are by date, so nothing is lost.
["starDay", "starClock"].forEach(id => $(id).addEventListener("change", () => {
  const day = Number($("starDay").value), time = $("starClock").value;
  if (!(day >= 0 && day <= 6) || !/^\d{2}:\d{2}$/.test(time)) return drawSettings();
  data.starAt = { day, time };
  data.points.week = pointsWeekOf(new Date());
  changed();
}));

// 🤖 Extra worksheets per kid per day (3–5)
$("moodRemind").addEventListener("change", () => { data.moodRemind = $("moodRemind").value; changed(); });
$("extraLimit").addEventListener("change", () => { const n = Number($("extraLimit").value); if ([3, 4, 5].includes(n)) data.extraLimit = n; changed(); });

// ---------- 🌙 v180 Bedtimes (Broo2a): per kid, school nights (Sun–Thu) and weekend nights (Fri, Sat). "" = no bedtime.
const SLEEP_WORDS = /\b(sleep|sleeping|bed)\b/i;   // (older "😴 Sleep" activities / routines, which the bedtime replaces)
function sleepActs() {
  return [...data.fixed.map(a => ["fixed", a]), ...data.flexible.map(a => ["flex", a]), ...data.routines.map(a => ["rt", a])]
    .filter(([, a]) => SLEEP_WORDS.test(a.name) && !/routine|story|chat/i.test(a.name));
}
// 📅 v213 (Broo2a) CALENDAR SETUP: one box the parent fills once (🔔 Needs you until saved, and ⚙️ Settings):
// 📅 week starts on · 🎉 weekend days (days off) · ☀️ day starts at · 🌙 day ends at (kids: nothing planned after it,
// one time for all, a kid can have own times) · 🏫 school on the calendar (hours + one shorter day). − / + = 15 minutes.
// Nothing is saved until 💾 Save and plan again.
let bedDraft = null;   // the box being changed (see calDraftNow)
const SCHOOL_SHORT = "-short";   // (the shorter school day is its own fixed "School" activity: the main one's id + this)
function schoolActs() {
  const main = data.fixed.find(f => isSchoolName(f.name) && !f.id.endsWith(SCHOOL_SHORT));
  return { main, short: main && data.fixed.find(f => f.id === main.id + SCHOOL_SHORT) };
}
function calDraftNow() {
  if (!bedDraft) {
    const kids = kidsList(), first = kids.find(k => k.bed), off = weekendDaysOf();
    const work = DAYS.map((_, i) => i).find(i => !off.includes(i)), rest = off[0];
    const w = i => (i == null ? null : dayWindow(i)), sc = schoolActs();
    bedDraft = { sec: null, all: { ...(data.bedAll || (first && first.bed) || { wd: "20:30", we: "21:30" }) }, weekend: [...off], open: null, kids: {},
      nights: [...weekendNightsOf()], nightsOwn: Array.isArray(data.weekendNights),   // (🌙 v231 picked by the parents; else they follow the weekend days)
      rest: [...restDaysOf()],   // (🛌 v262 the weekend days the parents ticked as rest days)
      weekStart: calWeekStartOf(),
      start: { wd: clock24(w(work) ? w(work)[0] : 8 * 60), we: clock24(w(rest) ? w(rest)[0] : 8 * 60) },
      school: { on: !!sc.main, start: sc.main ? sc.main.start : "07:30", end: sc.main ? sc.main.end : "14:30",
                short: sc.short ? sc.short.days[0] : null, shortEnd: sc.short ? sc.short.end : "11:30" } };
    kids.forEach(k => { bedDraft.kids[k.id] = k.bed && (k.bed.wd !== bedDraft.all.wd || k.bed.we !== bedDraft.all.we) ? { ...k.bed } : null; });
  }
  return bedDraft;
}
const STEP_LIMITS = { bed: [18 * 60, 23 * 60 + 45], start: [5 * 60, 12 * 60], school: [6 * 60, 18 * 60] };
function calBoxHtml() {
  const d = calDraftNow(), hm = t => clock(toMin(t), true), order = DAYS.map((_, i) => (d.weekStart + i) % 7);
  const step = (key, t) => `<div class="bed-step"><button type="button" class="bed-pm" data-bedstep="${key}|-15" aria-label="15 minutes earlier">−</button>
    <span class="bed-time">${hm(t)}</span><button type="button" class="bed-pm" data-bedstep="${key}|15" aria-label="15 minutes later">+</button></div>`;
  const dayBtns = (attr, on, list = order) => `<div class="bed-days">${list.map(i => `<button type="button" class="bed-day ${on(i) ? "on" : ""}" ${attr}="${i}" aria-pressed="${on(i)}">${SHORT[i]}</button>`).join("")}</div>`;
  const schoolDays = order.filter(i => !d.weekend.includes(i)), names = l => l.map(i => SHORT[i]).join(", ") || "none";
  const nightsOf = we => order.filter(i => d.nights.includes(i) === we);   // (🌙 v231 the weekend nights the parents picked)
  const weekendOrd = order.filter(i => d.weekend.includes(i)), restOrd = weekendOrd.filter(i => d.rest.includes(i));   // (🛌 v262)
  // (🗂️ v213 Broo2a: each part is a title line with its answer; tap it to open, one part open at a time)
  const sec = (key, title, sum, body) => `<div class="bed-sec ${d.sec === key ? "open" : ""}"><button type="button" class="bed-sechead" data-calsec="${key}" aria-expanded="${d.sec === key}">
      <span class="bed-sect">${title}</span><span class="bed-secsum">${sum}</span><span class="bed-chev">${d.sec === key ? "▾" : "›"}</span></button>
      ${d.sec === key ? `<div class="bed-secbody">${body}</div>` : ""}</div>`;
  const owners = kidsList().filter(k => d.kids[k.id]).map(k => k.name);
  const kidRows = kidsList().map(k => { const own = d.kids[k.id], open = d.open === k.id;
      return `<div class="bed-kid"><button type="button" class="bed-kidrow" data-bedkid="${safe(k.id)}" aria-expanded="${open}"><span>${faceHtml(k)} ${safe(k.name)}</span>
        <span class="bed-same">${own ? `own: ${hm(own.wd)} · ${hm(own.we)}` : "same as all"} ${open ? "▾" : "›"}</span></button>
        ${open ? `<div class="bed-own">${own ? `<div class="bed-lab">📚 School nights</div>${step(k.id + "|wd", own.wd)}<div class="bed-lab">🎉 Weekend</div>${step(k.id + "|we", own.we)}
          <button type="button" class="pill small" data-bedsame="${safe(k.id)}">↩️ Same as all</button>`
          : `<button type="button" class="pill small" data-bedown="${safe(k.id)}">✏️ Give ${safe(k.name)} own times</button>`}</div>` : ""}</div>`; }).join("");
  const sc = d.school;
  return `<div class="bed-box"><p class="hint">Tap a line to change it.</p>
    ${sec("week", "📅 Week", `starts ${SHORT[d.weekStart]} · weekend ${names(weekendOrd)} · rest ${names(restOrd)}`,
      `<div class="bed-lab">Week starts on</div>${dayBtns("data-calweek", i => i === d.weekStart)}
       <div class="bed-lab">🎉 Weekend days <small>(days off school)</small></div>${dayBtns("data-bedwe", i => d.weekend.includes(i))}
       <div class="bed-lab">🛌 Rest days <small>(tap one to make it a rest day: no activities planned there)</small></div>
       ${weekendOrd.length ? dayBtns("data-bedrest", i => d.rest.includes(i), weekendOrd) : `<p class="hint">Pick weekend days first.</p>`}`)}
    ${sec("start", "☀️ Day starts", `${hm(d.start.wd)} · weekend ${hm(d.start.we)}`,
      `<div class="bed-lab">📚 School days <small>(${names(schoolDays)})</small></div>${step("start|wd", d.start.wd)}
       <div class="bed-lab">🎉 Weekend days <small>(${names(order.filter(i => d.weekend.includes(i)))})</small></div>${step("start|we", d.start.we)}`)}
    ${sec("end", "🌙 Day ends", `${hm(d.all.wd)} · weekend ${hm(d.all.we)}${owners.length ? ` · own: ${safe(owners.join(", "))}` : ""}`,
      `<p class="hint">Nothing is planned for the kids after this time. The same for every kid; change one kid only if needed.</p>
       <div class="bed-lab">🎉 Which nights are weekend nights? <small>(tap to change)</small></div>${dayBtns("data-bednight", i => d.nights.includes(i))}
       <p class="hint">💡 Weekend nights are the nights your kids may stay up later, usually the night before a day off (with a Sat + Sun weekend: Friday and Saturday nights). On these nights the later bedtime below is used, and nothing is planned after it.</p>
       <div class="bed-lab">📚 School nights <small>(${names(nightsOf(false))})</small></div>${step("all|wd", d.all.wd)}
       <div class="bed-lab">🎉 Weekend nights <small>(${names(nightsOf(true))})</small></div>${step("all|we", d.all.we)}${kidRows}`)}
    ${sec("school", "🏫 School", sc.on ? `${hm(sc.start)}–${hm(sc.end)}${sc.short != null ? ` · ${SHORT[sc.short]} ${hm(sc.shortEnd)}` : ""}` : "not shown",
      `<label class="bed-tick"><input type="checkbox" data-calschool ${sc.on ? "checked" : ""}><span>Show school on the calendar<br><small>Nothing is planned in school time.</small></span></label>
       ${sc.on ? `<div class="bed-lab">Starts at</div>${step("school|start", sc.start)}<div class="bed-lab">Ends at</div>${step("school|end", sc.end)}
         <div class="bed-lab">A shorter day? <small>(tap it; tap again for none)</small></div>${dayBtns("data-calshort", i => i === sc.short, schoolDays)}
         ${sc.short != null ? `<div class="bed-lab">${DAYS[sc.short]} ends at</div>${step("school|shortEnd", sc.shortEnd)}` : ""}` : ""}`)}
    <button type="button" class="save-btn bed-save" data-bedsave>💾 Save and plan again</button></div>`;
}
const bedRowsHtml = () => calBoxHtml();   // (older name)
function redrawBedBox() { document.querySelectorAll(".bed-box").forEach(b => b.outerHTML = calBoxHtml()); }
// 💾 Save: the week, the weekend, every day's start (📅 My day), the kids' bedtimes and the 🏫 School activity
function saveCalBox(d) {
  data.calWeekStart = d.weekStart;
  if (d.weekStart !== calWeekStartOf()) { data.starAt = { ...data.starAt, day: (d.weekStart + 6) % 7 }; data.points.week = pointsWeekOf(new Date()); }   // (v257: one week: the ⭐ is on its last day)
  data.weekendDays = [...d.weekend].sort();
  if (d.nightsOwn) data.weekendNights = [...d.nights].sort(); else delete data.weekendNights;   // 🌙 v231
  data.restDays = d.rest.filter(i => d.weekend.includes(i)).sort();   // 🛌 v262
  const old = data.myDay.days || DAYS.map((_, i) => ({ start: clock24(dayWindow(i)[0]), end: clock24(dayWindow(i)[1]) }));
  const days = old.map((x, i) => { const s = d.weekend.includes(i) ? d.start.we : d.start.wd;
    // (🌙 v257 one day end: the bedtime of that night, the latest one if a kid has their own later time)
    const we = d.nights.includes(i), beds = [d.all, ...Object.values(d.kids).filter(Boolean)].map(b => toMin(we ? b.we : b.wd)).filter(m => m > toMin(s));
    return { start: s, end: beds.length ? clock24(Math.max(...beds)) : toMin(x.end) > toMin(s) ? x.end : "23:00" }; });
  data.myDay = { ...data.myDay, start: days[0].start, end: days[0].end, weekendOwn: days[5].start !== days[0].start || days[5].end !== days[0].end,
                 weekendStart: days[5].start, weekendEnd: days[5].end, days };
  data.bedAll = { ...d.all };
  kidsList().forEach(k => { const u = data.users.find(x => x.id === k.id); if (!u) return; if (d.kids[k.id]) u.bed = { ...d.kids[k.id] }; else delete u.bed; });
  let { main, short } = schoolActs();
  const sch = d.school, schoolDays = DAYS.map((_, i) => i).filter(i => !d.weekend.includes(i));
  if (!sch.on) data.fixed = data.fixed.filter(f => f !== main && f !== short);
  else {
    if (!main) { main = { id: newId(), name: "School", days: [], start: sch.start, end: sch.end, overlapWith: [], users: kidsList().map(k => k.id), helper: "", type: "other" }; data.fixed.push(main); }
    const shortDay = schoolDays.includes(sch.short) ? sch.short : null;
    Object.assign(main, { start: sch.start, end: sch.end, days: schoolDays.filter(i => i !== shortDay) });
    if (shortDay == null) data.fixed = data.fixed.filter(f => f !== short);
    else {
      if (!short) { short = { ...main, id: main.id + SCHOOL_SHORT, overlapWith: [...main.overlapWith] }; data.fixed.push(short); }
      Object.assign(short, { name: main.name, users: [...main.users], start: sch.start, end: toMin(sch.shortEnd) > toMin(sch.start) ? sch.shortEnd : sch.end, days: [shortDay] });
    }
  }
  data.calSetup = true;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-calsec], [data-bedstep], [data-bedwe], [data-bedrest], [data-bednight], [data-calweek], [data-calshort], [data-calschool], [data-bedkid], [data-bedown], [data-bedsame], [data-bedsave]");
  if (!b || !b.closest(".bed-box") || !isParentId(me)) return;
  const d = calDraftNow(), ds = b.dataset;
  if (ds.bedstep) {
    const [who, which, n] = ds.bedstep.split("|");
    const o = who === "all" ? d.all : who === "start" ? d.start : who === "school" ? d.school : d.kids[who]; if (!o) return;
    const [lo, hi] = STEP_LIMITS[who === "start" ? "start" : who === "school" ? "school" : "bed"];
    o[which] = clock24(Math.max(lo, Math.min(hi, toMin(o[which]) + Number(n))));
  }
  if (ds.bedwe) { const i = Number(ds.bedwe); d.weekend = d.weekend.includes(i) ? d.weekend.filter(x => x !== i) : [...d.weekend, i].sort();
    if (!d.nightsOwn) d.nights = DAYS.map((_, n) => n).filter(n => d.weekend.includes((n + 1) % 7));   // (not picked yet: the nights before the days off)
    if (!d.weekend.includes(i)) d.rest = d.rest.filter(x => x !== i); }   // (🛌 not a weekend day any more: not a rest day either)
  if (ds.bedrest) { const i = Number(ds.bedrest); d.rest = d.rest.includes(i) ? d.rest.filter(x => x !== i) : [...d.rest, i].sort(); }
  if (ds.bednight) { const i = Number(ds.bednight); d.nights = d.nights.includes(i) ? d.nights.filter(x => x !== i) : [...d.nights, i].sort(); d.nightsOwn = true; }
  if (ds.calweek) d.weekStart = Number(ds.calweek);
  if (ds.calshort) d.school.short = d.school.short === Number(ds.calshort) ? null : Number(ds.calshort);
  if ("calschool" in ds) d.school.on = b.checked;
  if (ds.calsec) d.sec = d.sec === ds.calsec ? null : ds.calsec;
  if (ds.bedkid) d.open = d.open === ds.bedkid ? null : ds.bedkid;
  if (ds.bedown) d.kids[ds.bedown] = { ...d.all };
  if (ds.bedsame) d.kids[ds.bedsame] = null;
  if ("bedsave" in ds) {
    if (d.weekend.length > 4) return toast("🎉 At most 4 weekend days.", 2500);
    if (d.school.on && toMin(d.school.end) <= toMin(d.school.start)) return toast("🏫 School must end after it starts.", 2500);
    saveCalBox(d);
    bedDraft = null; qePopClose();
    if (!saveChanges()) return;   // (the week is planned again with the new times)
    toast("📅 Saved. The week is planned again.", 3000, "#16a34a");
    return render();
  }
  redrawBedBox();
});
function drawBedtimes() {
  const old = sleepActs();
  $("bedSet").innerHTML = bedRowsHtml(kidsList())
    + (old.length && data.users.some(u => u.bed) ? `<p class="hint" style="margin:8px 0 4px">You still have ${old.length} old 😴 Sleep ${old.length === 1 ? "activity" : "activities"}
      (${safe([...new Set(old.map(([, a]) => a.name))].join(", "))}). The bedtime does their job now.</p>
      <button class="btn small" data-bedclean>🗑️ Remove the old Sleep activities</button>` : "");
}
document.addEventListener("change", e => {
  const v = e.target.dataset && e.target.dataset.bedusual; if (!v || !isParentId(me)) return;
  const [id, which] = v.split("|"), u = data.users.find(x => x.id === id); if (!u) return;
  const t = e.target.value;
  if (!t) delete u.bed;
  else { const b = u.bed || { wd: t, we: t }; b[which] = t; u.bed = b; }   // (the first one picked fills both)
  saveChanges();   // (the week is planned again with the new bedtime)
  if (screen === "home") render();   // (🔔 the Needs you card: the kid's row is done)
});
document.addEventListener("click", async e => {
  if (!e.target.closest("[data-bedclean]") || !isParentId(me)) return;
  const old = sleepActs(), ids = new Set(old.map(([, a]) => a.id));
  if (!await askSure(`Remove ${old.length} old Sleep ${old.length === 1 ? "activity" : "activities"}? The 🌙 bedtimes take their place.`)) return;
  // (📅 like 🗑️ Delete: their items on the days that are gone stay as history)
  if (hasPlan()) Object.entries(data.plan.dates).forEach(([ds, day]) => ds <= todayYmd() && day.items.forEach(it => {
    const hit = old.find(([k, a]) => k !== "rt" && a.id === it.actId && (k === "fixed") === !!it.fixed);
    if (hit) it.gone = { name: hit[1].name, users: [...hit[1].users], people: peopleOf(hit[1]), type: actTypeOf(hit[1]) };
  }));
  allActs().forEach(a => a.overlapWith = a.overlapWith.filter(x => !ids.has(x)));
  data.fixed = data.fixed.filter(a => !ids.has(a.id));
  data.flexible = data.flexible.filter(a => !ids.has(a.id));
  data.routines = data.routines.filter(a => !ids.has(a.id));
  saveChanges();
  toast(`🗑️ ${old.length} old Sleep ${old.length === 1 ? "activity" : "activities"} removed. The 🌙 bedtimes are on the calendar.`, 3500);
});

// ---------- 🕌 Prayer times ----------
// On / Off and the reminder are each person's own choice: kept right away (on all their devices).
// The place is Bro2a's (a draft until 💾 Save, like the rest of Settings).
function fillPrayer() {
  const p = data.prayer, u = userById(me);
  // 🕌 v295 (Broo2a bug 21): the family switch (⚙️ Features) is the boss: off = this row only says so
  const fam = feat("prayer"), on = fam && u.showPrayer === true;
  $("prMine").hidden = $("prRemind").closest("label").hidden = !fam;
  const note = $("prMine").parentNode.querySelector(".pr9-note"); if (note) note.hidden = !fam;
  let offNote = $("prFamOff");
  if (!offNote) { $("prMine").insertAdjacentHTML("beforebegin", `<p class="hint pr9-off" id="prFamOff"></p>`); offNote = $("prFamOff"); }
  offNote.hidden = fam;
  offNote.innerHTML = fam ? "" : `🔕 Off for the family. ${isParentDevice() ? `Turn it on in <button class="linkbtn" data-setupopen>✨ Features</button>.` : `A parent can turn it on.`}`;
  $("prMine").innerHTML = `<button type="button" class="${on ? "on" : ""}" data-prmine="on" aria-pressed="${on}">🕌 On</button>
    <button type="button" class="${on ? "" : "on"}" data-prmine="off" aria-pressed="${!on}">Off</button>`;
  $("prRemind").checked = on && u.prayerRemind !== false;
  $("prRemind").disabled = !on;
  $("prPlace").hidden = !isParentId(me);
  if (document.activeElement !== $("prCity")) $("prCity").value = p.city;
  if (document.activeElement !== $("prLat")) $("prLat").value = p.lat;
  if (document.activeElement !== $("prLng")) $("prLng").value = p.lng;
  // (🎨 v285 Broo2a's theme: "Today in …" then a coloured box per prayer: name, big time, am/pm)
  const pl = on ? prayerTimes(new Date()) : [];
  $("prToday").innerHTML = !on ? "" : pl.length ? `<b class="pr9-day">Today in ${safe(p.city || "our city")}</b><span class="pr9-times">${pl.map((x, i) => { const [t, ap] = clock(x.start, true).split(" ");
    return `<span class="pr9-t pr9-c${i % 5}"><small>${safe(x.name)}</small><b>${t}</b><small>${(ap || "").toLowerCase()}</small></span>`; }).join("")}</span>` : safe(prayerTodayText());
}
// A person's own prayer choice: kept right away. (If other Settings changes aren't saved yet, it's saved with them.)
function setMyPrayer(change) {
  if (!exists(me)) return;
  const draft = hasDraft();
  Object.assign(data.users.find(u => u.id === me), change);
  if (!draft) writeData();
  render();
}
$("prMine").addEventListener("click", e => {
  const b = e.target.closest("[data-prmine]");
  if (!b) return;
  const on = b.dataset.prmine === "on";
  setMyPrayer(on ? { showPrayer: true, prayerRemind: userById(me).prayerRemind !== false } : { showPrayer: false });
  toast(on ? "🕌 Prayer times are on your calendar." : "Prayer times are off.");
});
$("prRemind").addEventListener("change", () => setMyPrayer({ prayerRemind: $("prRemind").checked }));
["prCity", "prLat", "prLng"].forEach(id => $(id).addEventListener("change", () => {
  if (!isParentId(me)) return;
  const lat = Number($("prLat").value), lng = Number($("prLng").value);
  $("prErr").textContent = "";
  if ($("prLat").value === "" || $("prLng").value === "" || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180)
    return $("prErr").textContent = "Latitude is −90 to 90 and longitude is −180 to 180 (Al Barsha: 25.1135, 55.2000).";
  data.prayer = { ...data.prayer, city: $("prCity").value.trim().slice(0, 40), lat, lng };
  changed();
}));
$("prDefault").addEventListener("click", () => {
  if (!isParentId(me)) return;
  data.prayer = { ...data.prayer, city: PRAYER_DEFAULT.city, lat: PRAYER_DEFAULT.lat, lng: PRAYER_DEFAULT.lng };
  $("prErr").textContent = "";
  ["prCity", "prLat", "prLng"].forEach(id => $(id).blur());
  changed();
});

// ---------- 🕌 "Show prayer times on your calendar?" (once per person, the first time after this update) ----------
// Only once the family data is matched up with the cloud, so the answer is never asked twice or lost.
function maybeAskPrayer() {
  const u = exists(me) && userById(me);
  const ready = !cloud.enabled || cloud.ready;
  if (!u || !feat("prayer") || typeof u.showPrayer === "boolean" || !ready || screen === "start" || !$("prayAsk").hidden || !$("charAsk").hidden) return;
  if (!u.toured || firstDayHere() || document.querySelector(".tour")) return;   // (🤫 v261: a new person gets it as the tour's last card)
  if (!$("syncModal").hidden || !$("loginScreen").hidden) return;
  $("prayAsk").hidden = false;
  $("prayYes").focus();
}
function answerPrayer(yes) {
  $("prayAsk").hidden = true;
  setMyPrayer(yes ? { showPrayer: true, prayerRemind: true } : { showPrayer: false });
  toast(yes ? "🕌 Prayer times are on your calendar. You can change it in ⚙️ Settings." : "OK! You can turn them on later in ⚙️ Settings.", 4000);
}
$("prayYes").addEventListener("click", () => answerPrayer(true));
$("prayNo").addEventListener("click", () => answerPrayer(false));

// ---------- 📔 v180 Mood reminder (kids): from data.moodRemind (Dubai, default 6 PM; ⚙️ Settings, parents), when today's mood
// isn't answered yet. Once a day; "Later" asks again an hour later. ----------
const MOOD_ASK_KEY = SAVE_KEY + ".moodAsk.";
function moodAskNeeds() {
  const u = exists(me) && userById(me), at = data.moodRemind === undefined ? "18:00" : data.moodRemind;
  if (!u || isParentId(me) || !at || !feat("diary")) return null;
  if (dubaiMinutes() < toMin(at)) return null;
  // (💌 the weekly wish has no form for kids any more, so only 📔 today's mood is asked)
  return diaryOf(me, todayYmd()) ? null : { mood: true };
}
function maybeAskMood() {
  if (!$("moodAsk").hidden || !$("prayAsk").hidden || !$("charAsk").hidden || screen === "start" || screen === "diary" || (cloud.enabled && !cloud.ready)) return;
  if (firstDayHere()) return;   // (🤫 v261: not on a person's first day here)
  if (rdPop || !$("riddleModal").hidden) return;   // (v186: never on top of the 🧩 riddle pop-up: it asks right after it closes)
  if (!$("syncModal").hidden || !$("loginScreen").hidden || document.querySelector(".tour")) return;
  const need = moodAskNeeds();
  if (!need) return;
  let next = 0; try { next = Number(localStorage.getItem(MOOD_ASK_KEY + me + "." + todayYmd())) || 0; } catch (e) {}
  if (next < 0 || Date.now() < next) return;   // (-1 = answered / closed for today)
  // (v186: the kid's own picture, a boy or a girl, chosen in 👤 My profile; no picture yet → their emoji)
  const u = userById(me);
  $("moodAskPic").innerHTML = faceHtml(u);
  $("moodAskTitle").textContent = `Hi ${u.name}! How was your day?`;
  $("moodAskText").textContent = "Tap how you feel today. It only takes a second. 😊";
  $("moodAsk").hidden = false;
  $("moodAskGo").focus();
}
// (v186: also when the app is already open at reminder time, checked every minute, and when the phone comes back to the app)
setInterval(() => { if (!document.hidden) maybeAskMood(); }, 60 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) maybeAskMood(); });
function moodAskSet(v) { try { localStorage.setItem(MOOD_ASK_KEY + me + "." + todayYmd(), String(v)); } catch (e) {} }
$("moodAskGo").addEventListener("click", () => { $("moodAsk").hidden = true; moodAskSet(Date.now() + 3600e3); openDiary(me); });
$("moodAskLater").addEventListener("click", () => { $("moodAsk").hidden = true; moodAskSet(Date.now() + 3600e3); toast("OK! I'll ask again in an hour. 🙂", 3000); });

// ---------- People ----------
let editingUser = null; // which person is being edited (null = adding a new one)
$("uEmojiPick").innerHTML = EMOJIS.map(e => `<button type="button" data-emoji="${e}" aria-label="Use ${e}">${e}</button>`).join("");
$("uColors").innerHTML = Object.entries(PALETTE).map(([key, c]) =>
  `<label title="${colourName(key)}"><input type="radio" aria-label="${colourName(key)}" name="uColor" value="${key}"><span style="background:${c.color}"></span></label>`).join("");
function pickedColor() { const c = $("uColors").querySelector("input:checked"); return c ? c.value : null; }
function setColor(key) { $("uColors").querySelectorAll("input").forEach(c => c.checked = c.value === key); }
// A color nobody has yet (or purple)
function freeColor() { return Object.keys(PALETTE).find(k => !data.users.some(u => u.color === k)) || "purple"; }

// ---------- ⭐ The kids' good habits (Settings → ✏️ Kids' habits: any parent, for every kid; kids only tick them) ----------
// Changes here are a draft until 💾 Save, like the rest of Settings. 🗑️ Removing one keeps the points already earned with it.
let editingHabit = null;   // which habit is being changed (null = adding a new one)
let hbFor = [];   // 🙋 v317 (QA report): the kids a NEW habit is for (none ticked at first; never all kids by itself)
const HABIT_PTS = [1, 2, 3, 5, 10];
const canEditKidHabits = () => isParentPhone();
function drawHabitList() {
  const kids = data.users.filter(u => !isParentId(u.id)), list = data.habits.filter(h => !h.gone);
  hbFor = hbFor.filter(id => kids.some(k => k.id === id));
  $("hbForBox").hidden = !!editingHabit;   // (a habit already there: its kids are the chips in its row)
  $("hbFor").innerHTML = kids.map(k => { const c = colorsOf(k), on = hbFor.includes(k.id);
    return `<button class="chip ${on ? "on" : "off"}" data-hbfor="${safe(k.id)}" style="--soft:${c.soft};--ink:${c.ink}" aria-pressed="${on}"><span class="e">${faceHtml(k)}</span>${safe(k.name)}</button>`; }).join("");
  $("hbList").innerHTML = list.length ? list.map((h, i) => `
    <li class="${h.id === editingHabit ? "editing" : ""}"><span class="uemoji">${safe(h.emoji)}</span>
      <span class="what">${safe(h.name)}<small>${h.kind === "prayers" ? `5 ticks: ${PRAYERS.join(", ")}${feat("prayer") ? "" : " · 🔕 hidden: Prayer times is off in Features"}` : h.kind === "water" ? `${WATER_DROPS} drops a day` : `1 tick a day · +${h.points || 1}`}${h.must ? ` · <b style="color:#b45309">⭐ Must-do</b>` : ""}</small>
        <span class="hb-kids">${kids.map(k => { const c = colorsOf(k), on = !h.off.includes(k.id);
          return `<button class="chip ${on ? "on" : "off"}" data-hbkid="${safe(h.id)}|${safe(k.id)}" style="--soft:${c.soft};--ink:${c.ink}"
            aria-pressed="${on}" title="${on ? "On" : "Off"} for ${safe(k.name)}"><span class="e">${faceHtml(k)}</span>${safe(k.name)}</button>`; }).join("")}</span></span>
      <span class="hb-order"><button class="edit" data-hbup="${safe(h.id)}" ${i === 0 ? "disabled" : ""} aria-label="Move up">▲ Up</button>
        <button class="edit" data-hbdown="${safe(h.id)}" ${i === list.length - 1 ? "disabled" : ""} aria-label="Move down">▼ Down</button></span>
      <button class="edit" data-hbedit="${safe(h.id)}">Edit</button>
      <button class="x" title="Remove" aria-label="Remove" data-hbdel="${safe(h.id)}">× Remove</button></li>`).join("")
    : `<li class="empty">No habits yet. Add one below.</li>`;
}
function toggleHabitKid(id, kid) {
  const h = data.habits.find(x => x.id === id);
  if (!h || !canEditKidHabits()) return;
  h.off = h.off.includes(kid) ? h.off.filter(x => x !== kid) : [...h.off, kid];
  changed();
}
function moveHabit(id, step) {
  const list = data.habits.filter(h => !h.gone), i = list.findIndex(x => x.id === id), j = i + step;
  if (i < 0 || j < 0 || j >= list.length || !canEditKidHabits()) return;
  const a = data.habits.indexOf(list[i]), b = data.habits.indexOf(list[j]);
  [data.habits[a], data.habits[b]] = [data.habits[b], data.habits[a]];
  changed();
}
function startEditHabit(id) {
  const h = data.habits.find(x => x.id === id);
  if (!h || !canEditKidHabits()) return;
  editingHabit = id;
  $("hbEmoji").value = h.emoji;
  $("hbName").value = h.name;
  $("hbPoints").value = String(h.points || 1);
  $("hbMust").checked = !!h.must;
  $("hbAdd").textContent = "Save changes";
  $("hbCancel").hidden = false;
  $("hbErr").textContent = "";
  drawHabitList();
  $("hbName").focus();
}
function resetHabitForm() {
  editingHabit = null;
  $("hbEmoji").value = "";
  $("hbName").value = "";
  $("hbPoints").value = "1";
  $("hbMust").checked = false;
  hbFor = [];
  $("hbAdd").textContent = "Add habit";
  $("hbCancel").hidden = true;
  $("hbErr").textContent = "";
  if (screen === "settings") drawHabitList();
}
$("hbCancel").onclick = resetHabitForm;
$("hbAdd").onclick = () => {
  if (!canEditKidHabits()) return toast("🙂 A parent changes the habits. You tick them!");
  const name = $("hbName").value.trim().slice(0, 40), emoji = $("hbEmoji").value.trim().slice(0, 8) || "⭐";
  const points = HABIT_PTS.includes(Number($("hbPoints").value)) ? Number($("hbPoints").value) : 1;
  if (!name) return $("hbErr").textContent = "Please type a habit.";
  const old = data.habits.find(x => x.id === editingHabit), must = $("hbMust").checked;
  const kidIds = data.users.filter(u => !isParentId(u.id)).map(u => u.id);
  if (!old && !hbFor.length) return $("hbErr").textContent = "Pick at least one kid.";
  // ⭐ Must-do: remembers the day it was switched on (days before that never lock the score)
  const mustOf = h => must ? (h && h.must) || todayYmd() : null;
  if (old) { const m = mustOf(old); if (m) old.must = m; else delete old.must; }
  if (old) { Object.assign(old, { name, emoji }); if (old.kind === "single") { if (points > 1) old.points = points; else delete old.points; } }
  else data.habits.push({ id: newId(), name, emoji, kind: "single", off: kidIds.filter(id => !hbFor.includes(id)), ...(points > 1 ? { points } : {}), ...(must ? { must: todayYmd() } : {}) });
  resetHabitForm();
  changed();
  draftToast(old ? "✓ Changed" : `✓ ${emoji} ${name} added`);
};
async function deleteHabit(id) {
  const h = data.habits.find(x => x.id === id);
  if (!h || !canEditKidHabits() || !await askSure(`Remove the habit “${h.name}”?\n\nPoints already earned with it are kept.`)) return;
  // (ticked before: kept as "gone", so its points stay counted; never ticked: removed)
  if (Object.keys(data.habitMarks).some(k => k.split("|")[1] === id)) h.gone = true;
  else data.habits = data.habits.filter(x => x.id !== id);
  if (editingHabit === id) resetHabitForm();
  changed();
}

// (New people are added only in 👨‍👩‍👧 Family → ➕ Add a kid / Add a parent. Settings → People only changes or removes them.)
function drawUsers() {
  $("userList").innerHTML = data.users.map(u => {
    const count = allActs().filter(a => a.users.includes(u.id)).length;
    // (🎨 v285 Broo2a's theme: a white card per person, the emoji in a soft circle of the person's colour, Edit + pink Remove pills)
    return `<li class="fm9${u.id === editingUser ? " editing" : ""}" style="--fm:${colorsOf(u).soft || "#f3ece2"}"><span class="uemoji">${faceHtml(u)}</span>
      <span class="what" style="color:${colorsOf(u).ink}">${safe(u.name)}<small>${count} ${count === 1 ? "activity" : "activities"}</small>${u.id === DAD ? `<em class="fm9-tag">can plan the week</em>` : ""}</span>
      <button class="edit" data-edit-user="${safe(u.id)}">Edit</button>
      ${u.id === DAD ? `<span class="fm9-gap"></span>` : `<button class="x" title="Remove" aria-label="Remove" data-del-user="${safe(u.id)}">× Remove</button>`}</li>`;
  }).join("");
}
function resetUserForm() {
  editingUser = null;
  $("uEmoji").value = "";
  $("uName").value = "";
  setColor(freeColor());
  $("uForm").hidden = true;   // (the form is only for ✏️ Edit)
  $("uErr").textContent = "";
  if (screen === "settings") drawUsers();
}
$("uCancel").onclick = resetUserForm;
function startEditUser(id) {
  const u = data.users.find(x => x.id === id);
  if (!u) return;
  editingUser = id;
  $("uEmoji").value = u.emoji;
  $("uName").value = u.name;
  setColor(u.color);
  $("uForm").hidden = false;
  $("uErr").textContent = "";
  drawUsers();
  $("uName").focus();
}
$("uAdd").onclick = () => {
  if (!isParentId(me) || !editingUser) return;   // (only changes: new people are added in 👨‍👩‍👧 Family)
  const name = $("uName").value.trim().slice(0, 30);
  const emoji = $("uEmoji").value.trim().slice(0, 8) || "🙂";
  const color = pickedColor() || freeColor();
  if (!name) return $("uErr").textContent = "Please type a name.";
  if (data.users.some(u => u.id !== editingUser && u.name.toLowerCase() === name.toLowerCase()))
    return $("uErr").textContent = "Someone already has that name.";
  const old = data.users.find(u => u.id === editingUser);
  if (old) Object.assign(old, { name, emoji, color });
  else { const nu = { id: newId(), name, emoji, color }; data.users.push(nu); liteHabitsFor(nu.id); }
  resetUserForm();
  changed();
  draftToast(old ? "✓ Changed" : `✓ ${name} added`);
};
function removeUser(id, sure) {
  const u = data.users.find(x => x.id === id);
  if (!u || id === DAD || !isParentId(me)) return;
  const acts = allActs().filter(a => a.users.includes(id));
  const alone = acts.filter(a => a.users.length === 1).length;
  const msg = `Remove ${u.name}?` + (alone ? `\n\n${alone} ${alone === 1 ? "activity that was only theirs goes" : "activities that were only theirs go"} to ${dadName()}.` : "");
  if (!sure) return void askSure(msg).then(ok => ok && removeUser(id, true));   // (v317: ADROS's own pop-up)
  // Shared activities just lose this person. Activities that were only theirs go to Dad, so nothing is lost.
  acts.forEach(a => {
    a.users = a.users.filter(x => x !== id);
    if (!a.users.length) { a.users = [DAD]; a.helper = ""; }
    if (a.helper === id || a.users.includes(a.helper)) a.helper = "";   // (🤝 a removed parent no longer helps)
  });
  // Routines just lose this person (a routine that was only theirs is removed)
  data.routines.forEach(r => r.users = r.users.filter(x => x !== id));
  data.routines = data.routines.filter(r => r.users.length);
  data.users = data.users.filter(x => x.id !== id);
  if (allFilter === id) allFilter = "all";
  if (editingUser === id) resetUserForm();
  changed();
  return true;
}

// =====================================================================
//  👨‍👩‍👧 FAMILY (parents): kids with their school, school system, year and 🔑 code · ➕ Add a kid · Add a parent
//  A kid's code: codes/{CODE} = { familyId, kidId, createdBy, createdAt } (and user.code, so it can be shown again).
//  A parent code: kidId "parent", works once (the 2nd parent signs up with their email, then types it).
//  Changes here are kept right away (no 💾 Save).
// =====================================================================
let familySetup = false;   // a new family's first visit: "Add your kids"
let famEdit = null;        // the open form: a kid's id, "new", or null
let famParentCode = "";    // the last parent code made on this device (shown until you leave)
function drawFamily() {
  const kids = kidsList(), online = !!(cloud.user && cloud.familyId);
  const form = famEdit ? familyFormHtml(famEdit === "new" ? {} : userById(famEdit)) : "";
  $("familyBody").innerHTML = `
    ${familySetup ? `<div class="card sc-newtopic"><b>🎉 Your family is ready!</b><p>Now add your kids. Each kid gets a code to sign in on their own phone or tablet.</p></div>` : ""}
    ${famPeopleHtml(kids, form)}
    ${online ? "" : `<div class="card"><p class="sc-empty">🔌 Codes need the internet and the family sign-in.</p></div>`}
    ${cloud.familyId && isParentDevice() && aiUsageHtml() ? `<div class="card fam-id">${aiUsageHtml()}</div>` : ""}
    ${familySetup ? `<div class="btnrow" style="margin-top:18px"><button class="primary" data-famdone>✅ Done</button></div>` : ""}`;
}
// 🎨 v233 (Broo2a's picture): everyone in one list (character, name, a short line, Parent / Kid tag); tap a kid → their code + buttons;
// the dashed "+ Add a family member" → Add a kid · Add a parent
let famOpen = null, famAdd = false, famCodeShown = null;
// 🔑 v317 (QA report: "kid code rejected"): the code a parent sees is checked in the cloud (codes/{CODE} for this kid and family).
// An old copy of the family's data can bring back a code that was already replaced: then it says so, never shows a dead code.
const codeCheck = {};   // code → "checking" | "ok" | "dead"
function checkKidCode(u) {
  if (!u || !u.code || codeCheck[u.code] || !cloud.user || !cloud.fb || !cloud.familyId || !navigator.onLine) return;
  const code = u.code; codeCheck[code] = "checking";
  cloud.fb.getDoc(cloud.fb.doc(cloud.db, "codes", code)).then(c => {
    const d = c.exists() ? c.data() : null;
    codeCheck[code] = d && d.familyId === cloud.familyId && d.kidId === u.id ? "ok" : "dead";
    if (codeCheck[code] === "dead") noteAppError("A kid's code on the Family list wasn't in the cloud");   // (never the code itself)
    if (screen === "family" || screen === "settings") render();
  }).catch(() => { delete codeCheck[code]; });   // (offline or not allowed: no warning)
}   // (🔑 v317 QA report: a kid's code is hidden until 👁 Show)
const NUM_WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
function famPeopleHtml(kids, form) {
  const all = [...parentsList(), ...kids], pts = pointsByUser(), star = stars(), fi = fairInfo();
  const lead = fairOrder(Object.fromEntries(Object.entries(fi).map(([k, x]) => [k, x.fair])))[0], meU = userById(me);
  const pic = x => charPic(x, "happy") ? `<img src="${charPic(x, "happy")}" alt="">` : `<span class="e">${faceHtml(x)}</span>`;
  const subOf = x => isParentId(x.id) ? (x.id === me ? "You · plans the week" : "Parent") : [star.includes(x.id) ? "Star of the week" : lead && lead.id === x.id && fi[x.id].fair > 0 ? "Leading" : [x.school, x.year].filter(Boolean).join(" · "), plWord(pts[x.id] || 0, "star")].filter(Boolean).join(" · ");
  const kidMore = u => { checkKidCode(u); return `<div class="fam3-more">${famEdit === u.id ? form : ""}
      <div class="fam-code">${u.code && codeCheck[u.code] === "dead" ? `<span class="fam-dead">⚠️ This code doesn't work anymore. Tap 🔁 New code.</span>` : u.code ? `🔑 <span class="code-big">${famCodeShown === u.id ? safe(u.code) : "• • • • • •"}</span> <button class="pill small" data-famreveal="${safe(u.id)}">${famCodeShown === u.id ? "🙈 Hide" : "👁 Show"}</button>` : `<span class="sc-empty">No code yet</span>`}</div>
      <div class="ai-btns">
        ${u.code && codeCheck[u.code] !== "dead" ? `<button data-famcopy="${safe(u.id)}">📋 Copy</button><button data-famshare="${safe(u.id)}">📤 Share</button>` : ""}
        <button data-famcode="${safe(u.id)}">${u.code ? "🔁 New code" : "🔑 Make code"}</button>
        ${famEdit === u.id ? "" : `<button data-famedit="${safe(u.id)}">✏️ Edit</button>`}
        ${cloud.user ? `<button class="danger-text" data-famsignout="${safe(u.id)}">🚪 Sign out ${safe(u.name)}'s phone</button>` : ""}
        <button class="danger-text" data-famdel="${safe(u.id)}">🗑️ Remove</button>
        ${isParentDevice() ? `<button class="danger-fill" data-famreset="${safe(u.id)}">🗑️ Reset study data</button>` : ""}</div></div>`; };
  const rows = all.map(x => { const kid = !isParentId(x.id), open = kid && (famOpen === x.id || famEdit === x.id);
    return `<div class="fam3-item${open ? " open" : ""}"><button class="fam3-row" ${kid ? `data-famopen="${safe(x.id)}" aria-expanded="${open}"` : "disabled"}>
      <span class="fam3-pic" style="--soft:${colorsOf(x).soft}">${pic(x)}</span><span class="fam3-t"><b>${safe(x.name)}</b><small>${safe(subOf(x))}</small></span>
      <span class="fam3-tag ${kid ? "kid" : "par"}">${kid ? "Kid" : "Parent"}</span></button>${open ? kidMore(x) : ""}</div>`; }).join("");
  const n = all.length, say = `${NUM_WORDS[n] || n} of us! Kids join with their own code and pick a buddy.`;
  const addBox = famAdd || famEdit === "new" || famParentCode ? `<div class="card bd-card fam3-add">
      ${famEdit === "new" ? `<h2>🧒 Add a kid</h2>${form}` : `<div class="ai-btns"><button class="primary" data-famedit="new">🧒 Add a kid</button><button data-famcode="parent">${famParentCode ? "🔁 New parent code" : "👨‍👩‍👧 Add a parent"}</button></div>`}
      ${famParentCode ? `<p class="hint">The other parent opens the app, taps 👨‍👩‍👧 I'm a parent → Parent code, signs up with their own email, and types this code. It works once.</p>
        <div class="fam-code">🔑 <span class="code-big">${safe(famParentCode)}</span></div>
        <div class="ai-btns"><button data-famcopy="parent">📋 Copy</button><button data-famshare="parent">📤 Share</button></div>` : ""}</div>` : "";
  return `<div class="fam3-title"><h2>Family members</h2><small>everyone in the plan</small></div>
    <div class="fam3-buddy">${charPic(meU, "wave") ? `<img src="${charPic(meU, "wave")}" alt="">` : ""}<p>${safe(say)}</p></div>
    <div class="fam3-list">${rows}</div>
    ${addBox || `<button class="fam3-addbtn" data-famaddopen>＋ Add a family member</button>`}`;
}
// 🐼 v295 (Broo2a bug 10): an emoji nobody in the family has yet (the new kid's box starts with it, so what you see is saved; not the parents' 🦸‍♂️ 👩)
function freeEmoji() { return EMOJIS.slice(2).find(e => !data.users.some(u => u.emoji === e)) || "🐼"; }
// 🧒 v320 (Broo2a: everyone is their character from the very start): adding a kid = picking their character (a must), no emoji
let famTone = null;   // the skin colour shown in the list ("" lighter · "d" darker); null = from the kid's character
function familyFormHtml(u) {
  const color = u.color || freeColor(), av = isCharId(u.avatar) ? u.avatar : "";
  if (famTone == null) famTone = /^c\d{2}d$/.test(av) ? "d" : "";
  return `<div class="sc-form fam-form">
    <input type="hidden" id="famEmoji" value="${safe(u.emoji || freeEmoji())}"><input type="hidden" id="famAvatar" value="${safe(av)}">
    <label class="small" for="famName">Name</label><input type="text" id="famName" maxlength="30" value="${safe(u.name || "")}" placeholder="Name">
    <label class="small">${u.name ? `${safe(u.name)}'s character` : "Their character"} <small>(the kid shows as this buddy on every page)</small></label>
    <div class="av-pick fam-chars" id="famChars">${charGridHtml(av, famTone, false, "fam")}</div>
    <label class="small">Colour</label>
    <div class="swatches">${Object.entries(PALETTE).map(([key, c]) => `<label title="${colourName(key)}"><input type="radio" aria-label="${colourName(key)}" name="famColor" value="${key}" ${color === key ? "checked" : ""}>
      <span style="background:${c.color}"></span></label>`).join("")}</div>
    ${u.id ? `<p class="hint">🏫 School, 📚 curriculum and 🎓 year: in ${safe(u.name)}'s 👤 profile (☰ More → 👤 My profile → ${safe(u.name)}).</p>`
      : schoolFieldsHtml("fam", u)}
    <div class="btnrow"><button class="primary" data-famsave>${u.id ? "💾 Save" : "➕ Add"}</button><button data-famcancel>Cancel</button></div>
    <div class="err" id="famErr"></div></div>`;
}
async function saveFamilyKid() {
  if (!isParentId(me)) return;
  const name = $("famName").value.trim().slice(0, 30), emoji = $("famEmoji").value.trim().slice(0, 8) || freeEmoji();
  const color = (document.querySelector('input[name="famColor"]:checked') || {}).value || freeColor(), avatar = $("famAvatar").value;
  if (!name) return $("famErr").textContent = "Please type a name.";
  if (!isCharId(avatar)) return $("famErr").textContent = "Please choose a character.";
  if (data.users.some(u => u.id !== famEdit && u.name.toLowerCase() === name.toLowerCase())) return $("famErr").textContent = "Someone already has that name.";
  const about = $("famSchool") ? schoolFieldsValue("fam") : {};   // (a new kid only: then they're kept in 👤 the profile)
  let u = famEdit !== "new" && data.users.find(x => x.id === famEdit);
  const currBefore = u ? u.curriculum : "";
  if (u) Object.assign(u, { name, emoji, color, avatar }, about);
  else { u = { id: newId(), name, emoji, color, avatar, ...about }; data.users.push(u); liteHabitsFor(u.id); }
  famTone = null;
  Object.keys(about).forEach(k => { if (!u[k]) delete u[k]; });
  if (!isParentId(u.id)) addCurrSubjects(u.id, currBefore);   // (📚 v231: the curriculum's subjects)
  const isNew = famEdit === "new";
  famEdit = null;
  keepNow();
  toast(isNew ? `✓ ${name} added!` : "✓ Saved");
  if (isNew) makeCode(u.id);   // a new kid gets their code right away
}
// 🔑 A new code (a kid's, or "parent"): unique, saved in codes/{CODE}; a kid's old code stops working for new phones
async function makeCode(kidId) {
  if (!isParentId(me)) return;
  if (!cloud.user || !cloud.familyId || !navigator.onLine) return toast("🔌 Codes need the internet and the family sign-in.", 4000);
  const fb = cloud.fb, u = kidId === "parent" ? null : data.users.find(x => x.id === kidId);
  if (kidId !== "parent" && !u) return;
  try {
    let code = "";
    for (let tries = 0; tries < 6 && !code; tries++) {
      const pick = Array.from(crypto.getRandomValues(new Uint32Array(6)), n => CODE_CHARS[n % CODE_CHARS.length]).join("");
      if (!(await fb.getDoc(fb.doc(cloud.db, "codes", pick))).exists()) code = pick;
    }
    if (!code) throw new Error("busy");
    await fb.setDoc(fb.doc(cloud.db, "codes", code), { familyId: cloud.familyId, kidId, createdBy: cloud.user.uid, createdAt: new Date().toISOString() });
    if (u) {
      if (u.code) fb.deleteDoc(fb.doc(cloud.db, "codes", u.code)).catch(() => {});
      u.code = code; codeCheck[code] = "ok";
      keepNow();
    } else { famParentCode = code; render(); }
    toast(`🔑 New code: ${code}`, 3500);
  } catch (err) {
    console.warn("Code:", err);
    toast(err && err.code === "permission-denied" ? "⚠ The cloud said no. Please try again later." : "Couldn't make a code. Please try again.", 5000);
  }
}
// The words to send: the code and how to use it
function codeText(kidId) {
  const link = location.origin + location.pathname;
  if (kidId === "parent") return `👨‍👩‍👧 Join our family in ADROS: open ${link}, tap “I'm a parent” → “Parent code”, sign up with your email, and type ${famParentCode}.`;
  const u = userById(kidId);
  return `🧒 ${u.name}'s code for ADROS: ${u.code}\nOpen ${link}, tap “I'm a kid”, and type the code.`;
}
function shareCode(kidId, how) {
  const text = codeText(kidId);
  if (how === "share" && navigator.share) return navigator.share({ title: "ADROS code", text }).catch(() => {});
  copyText(text).then(ok => toast(ok ? "📋 Copied! Paste it in a message." : "Couldn't copy on this device.", 3000));
}
// 🚪 Sign out a kid's phone(s) (e.g. a lost phone): their "who is who" (members/*) goes, so the kid's phone goes back to the login
// (straight away if it's open, see kidSignedOutWatch in cloud.js) and needs the code again. The family's data stays.
async function signOutKidPhones(kidId) {
  const u = userById(kidId);
  if (!u || !isParentId(me) || !cloud.user || !cloud.familyId) return;
  if (!navigator.onLine) return toast("🔌 This needs the internet.", 3000);
  if (!await askSure(`Sign out ${u.name}'s phone?\n\n${u.name} will need their code to come back. Their stars and plans stay safe.`)) return;
  const fb = cloud.fb;
  try {
    const ms = await fb.getDocs(fb.query(fb.collection(cloud.db, "members"), fb.where("familyId", "==", cloud.familyId), fb.where("kidId", "==", kidId)));
    const refs = []; ms.forEach(d => refs.push(d.ref));
    for (const r of refs) await fb.deleteDoc(r);
    toast(refs.length ? `🚪 ${u.name}'s phone is signed out. Tip: tap 🔁 New code if the old code shouldn't work any more.`
                      : `${u.name} isn't signed in on any phone.`, 5000);
  } catch (err) {
    console.warn("Sign out kid:", err);
    toast(err && err.code === "permission-denied" ? "⚠ The cloud said no. Please try again later." : "Couldn't sign out the phone. Please try again.", 5000);
  }
}
// 🗑️ Remove a kid: like removing a person in Settings, kept right away, and their code stops working
// 🗑️ v295 (Broo2a bug 17): a clear red warning first (it was a plain browser box)
function removeFamilyKid(id, sure) {
  const u = data.users.find(x => x.id === id), code = u && u.code;
  if (!u) return;
  if (!sure) {
    const alone = allActs().filter(a => a.users.length === 1 && a.users[0] === id).length;
    return qePop(`🗑️ Remove ${safe(u.name)}?`, `${safe(u.name)}'s stars, ticks, habits, worksheets and school work are deleted, and the sign-in code stops working. <b>This can't be undone.</b>`
      + (alone ? ` ${alone} ${alone === 1 ? "event that was only theirs goes" : "events that were only theirs go"} to ${safe(dadName())}.` : ""),
      [[`🗑️ Remove ${safe(u.name)}`, () => removeFamilyKid(id, true), "danger-fill"], ["Cancel", null]]);
  }
  if (!removeUser(id, true)) return;
  if (code && cloud.user) cloud.fb.deleteDoc(cloud.fb.doc(cloud.db, "codes", code)).catch(() => {});
  if (famEdit === id) famEdit = null;
  keepNow();
}
$("scr-family").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b || !isParentId(me)) return;
  const ds = b.dataset;
  if (ds.famedit) { famEdit = ds.famedit; famTone = null; render(); const n = $("famName"); if (n) n.focus(); return; }
  if ("famcancel" in ds) { famEdit = null; famAdd = false; famTone = null; return render(); }
  if (ds.famopen) { famOpen = famOpen === ds.famopen ? null : ds.famopen; famCodeShown = null; return render(); }
  if ("famaddopen" in ds) { famAdd = true; return render(); }
  if ("famsave" in ds) return saveFamilyKid();
  if (ds.famavatar && isCharId(ds.famavatar)) {   // 🧒 picking the kid's character (saved with ➕ Add / 💾 Save)
    $("famAvatar").value = ds.famavatar;
    $("famChars").querySelectorAll("[data-famavatar]").forEach(x => x.classList.toggle("on", x === b));
    return;
  }
  if ("famtone" in ds) {   // 🎨 lighter / darker: the same characters (the picked one follows)
    famTone = ds.famtone;
    const next = charInTone($("famAvatar").value, famTone);
    $("famAvatar").value = next;
    $("famChars").innerHTML = charGridHtml(next, famTone, false, "fam");
    return;
  }
  if (ds.famcode) {   // 🔁 v295 (Broo2a bug 16): a new code for a kid who has one: ask first (the old one stops working)
    const k = ds.famcode !== "parent" && userById(ds.famcode);
    // 🔑 v317 (QA report): a parent code gives full parent access → ask first (never made by one stray tap)
    if (ds.famcode === "parent") return qePop("👨‍👩‍👧 Add another parent?", "This makes a one-time code that gives <b>full parent access</b> to your family. Only share it with the other parent.",
      [["🔑 Make the code", () => makeCode("parent"), "primary"], ["Cancel", null]]);
    if (!k || !k.code) return makeCode(ds.famcode);
    return qePop(`🔁 Make a new code for ${safe(k.name)}?`, `The old code <b>${safe(k.code)}</b> stops working for new phones. Phones already signed in stay signed in.`,
      [["🔁 Make a new code", () => makeCode(k.id), "primary"], ["Cancel", null]]);
  }
  if (ds.famreveal) { famCodeShown = famCodeShown === ds.famreveal ? null : ds.famreveal; return render(); }
  if (ds.famcopy) return shareCode(ds.famcopy, "copy");
  if ("famidcopy" in ds) return copyText(cloud.familyId || "").then(ok => toast(ok ? "📋 Family ID copied" : "Couldn't copy. Please write it down.", 2400));
  if (ds.famshare) return shareCode(ds.famshare, "share");
  if (ds.famdel) return removeFamilyKid(ds.famdel);
  if (ds.famsignout) return signOutKidPhones(ds.famsignout);
  if (ds.famreset) return openResetStudy(ds.famreset);
  if ("famdone" in ds) { familySetup = false; return go("home"); }
});

// ---------- 🗑️ Reset a kid's study data (parents, on a parent's device) ----------
// Deletes, for THAT kid only: their files, worksheets and explanations (cloud documents with kid == them), and in their school data
// the 📚 topics, 📂 files list, 📥 school work, 🧠 learning profile, 🌍 official curriculum map and the worksheet results;
// and their 📚 study session results. Subjects, school basics (profile), calendar (events), activities and points stay.
// (The school data and the session results go up as field changes: school.<kid>.<part>.<id> / sessions.<key>, see cloudUpdateFields,
// so the other kids' data is never touched.)
let resetKid = null;
const resetOk = kid => isParentId(me) && isParentDevice() && exists(kid) && !isParentId(kid);
function openResetStudy(kid) {
  if (!resetOk(kid)) return;
  const name = userById(kid).name;
  resetKid = kid;
  $("rsHint").textContent = `This deletes ALL of ${name}'s study data: files, topics, worksheets and results, explanations, learning profile, ` +
    `study session results and the official curriculum map. Subjects, school basics, calendar, activities and points stay. ` +
    `This can't be undone. Tip: 💾 Export a backup first.`;
  $("rsLabel").textContent = `Type ${name} to confirm`;
  $("rsName").value = "";
  $("rsDel").disabled = true;
  $("resetModal").hidden = false;
  $("rsName").focus();
}
function closeResetStudy() { $("resetModal").hidden = true; resetKid = null; }
// (the name as typed, without spaces around it; capitals don't matter, phones often add one)
const resetNameOk = () => !!resetKid && exists(resetKid) && sameSubject($("rsName").value, userById(resetKid).name);
$("rsName").addEventListener("input", () => $("rsDel").disabled = !resetNameOk());
$("rsName").addEventListener("keydown", e => { if (e.key === "Enter" && resetNameOk()) $("rsDel").click(); });
$("rsCancel").onclick = closeResetStudy;
$("resetModal").addEventListener("click", e => { if (e.target === $("resetModal")) closeResetStudy(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("resetModal").hidden) closeResetStudy(); });
$("rsDel").onclick = () => { if (!resetNameOk()) return; const kid = resetKid; closeResetStudy(); resetStudyData(kid); };
async function resetStudyData(kid) {
  if (!resetOk(kid)) return;
  if (!cloud.ready || !cloud.familyId || !navigator.onLine) return toast("🔌 Resetting study data needs the internet and the family sign-in.", 4000);
  const fb = cloud.fb, name = userById(kid).name;
  toast(`🗑️ Deleting ${name}'s study data…`, 8000);
  // 1) The cloud documents (files, worksheets, explanations) that are this kid's: batch deletes (at most 400 a batch)
  const gone = { files: [], worksheets: [], explanations: [] };
  try {
    const refs = [];
    for (const col of Object.keys(gone)) {
      const snap = await fb.getDocs(fb.query(fb.collection(cloud.db, "families", cloud.familyId, col), fb.where("kid", "==", kid)));
      snap.forEach(d => { refs.push(d.ref); gone[col].push(d.id); });
    }
    for (let i = 0; i < refs.length; i += 400) {
      const batch = fb.writeBatch(cloud.db);
      refs.slice(i, i + 400).forEach(r => batch.delete(r));
      await batch.commit();
    }
  } catch (err) {
    console.warn("Reset study data:", err);
    return toast("⚠ Couldn't delete the study data. Nothing in the school data was changed. Please try again.", 5000);
  }
  // … and this device's copies of them (also files still waiting to go up)
  gone.worksheets.forEach(id => delete aiDocs.worksheets[id]);
  gone.explanations.forEach(id => delete aiDocs.explanations[id]);
  const s = data.school[kid], fileIds = new Set([...gone.files, ...Object.keys(s ? s.files : {}),
    ...Object.entries(fileWaiting).filter(([, p]) => p.kid === kid).map(([id]) => id)]);
  fileIds.forEach(id => { delete fileCache[id]; delete fileWaiting[id]; try { localStorage.removeItem(FILE_KEY + id); } catch (e) {} });
  // 2) The school data: topics, files list, work, learning profile, curriculum map, worksheet results
  // (curr and map are emptied, not removed, so they aren't made again from older data; see cleanSchool)
  if (s) {
    Object.assign(s, { files: {}, work: {}, learn: {}, map: {}, topics: {}, curr: {}, wsScores: {} });   // (📝 the only place the kept scores go)
    Object.keys(s.grades).forEach(id => { if (s.grades[id].type === "worksheet" || s.grades[id].worksheet) delete s.grades[id]; });
    // (no pointers left to deleted files: a homework's uploaded answer, and 📥 school work still waiting to be read)
    Object.values(s.tasks).forEach(t => { if (t.answer && fileIds.has(t.answer)) delete t.answer; });
    Object.keys(s.requests).forEach(id => { if (s.requests[id].kind === "work") delete s.requests[id]; });
  }
  // 3) Their 📚 study session results ("date|actId|kid")
  Object.keys(data.points.sessions).forEach(key => { if (key.split("|").pop() === kid) delete data.points.sessions[key]; });
  Object.keys(data.points.free).forEach(key => { if (key.split("|").pop() === kid) delete data.points.free[key]; });   // ⭐ their free study entries too
  Object.keys(data.points.picks).forEach(key => { if (key.split("|").pop() === kid) delete data.points.picks[key]; });   // 📚 and their subject picks
  keepNow();
  toast(`✓ ${name}'s study data was reset.`, 3500);
  addNews([newsItem("school", `🗑️ ${userById(me).name} reset ${name}'s study data`, "🗑️ reset study data", me)]);
}

// ---------- Backup: Export and Import ----------
// Export: turn your data into a text file (JSON) and download it.
$("exportBtn").onclick = exportBackup;
function exportBackup() {
  const backup = { app: "weekly-planner", version: 4, exportedAt: new Date().toISOString(), data };
  const file = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "weekly-planner-backup-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  toast("✓ Backup downloaded. Check your Downloads folder.");
}
// Import: open the file picker, read the chosen file, check it, then replace your data.
// alreadyAsked = true when Bro2a already said "Yes" in the 💾 Backup box (so we don't ask twice).
let importAlreadyAsked = false;
function pickBackupFile(alreadyAsked) {
  importAlreadyAsked = alreadyAsked;
  $("importFile").click();
}
$("importBtn").onclick = () => pickBackupFile(false);
$("importFile").onchange = () => {
  const chosen = $("importFile").files[0];
  $("importFile").value = ""; // so you can pick the same file again later
  if (!chosen) return;
  const reader = new FileReader();
  reader.onload = async () => {
    let parsed;
    try { parsed = JSON.parse(reader.result); } catch (e) {
      return toast("⚠ That file isn't a planner backup. Nothing was changed.", 4000);
    }
    const incoming = parsed && parsed.data ? parsed.data : parsed; // accept the backup wrapper or plain data
    if (!incoming || (!Array.isArray(incoming.fixed) && !Array.isArray(incoming.flexible) && !Array.isArray(incoming.users) && !Array.isArray(incoming.routines) && !incoming.myDay)) {
      return toast("⚠ That file isn't a planner backup. Nothing was changed.", 4000);
    }
    const cleaned = cleanData(incoming);
    const ok = importAlreadyAsked || await askSure(`Load this backup?\n\n${cleaned.users.length} people\n${cleaned.fixed.length} fixed activities\n${cleaned.flexible.length} flexible activities\n${cleaned.routines.length} routines\n\nThis replaces the family's data on all devices (the cloud).`);
    if (!ok) return;
    data = cleaned;
    finishPlanAfterLoad();
    me = DAD;
    cloud.stash = null;
    resetFixedForm(); resetFlexForm(); resetUserForm(); closeRoutineForm(); resetHabitForm();
    writeData("replace");   // you already said yes, so it's kept right away — and replaces the cloud data
    render();
    toast("✓ Backup loaded and saved.");
  };
  reader.readAsText(chosen);
};

// 💾 Backup box on the home page (Bro2a only): Export, or Import after "Are you sure?"
function openBackupBox() {
  if (!isParentId(me)) return toast(`Ask ${dadName()} 🙂`);
  $("backupPick").hidden = false;
  $("backupAsk").hidden = true;
  $("backupModal").hidden = false;
  $("backupModal").querySelector("[data-backupexport]").focus();
}
function closeBackupBox() { $("backupModal").hidden = true; }

$("clearBtn").onclick = async () => {
  if (!await askSure("Delete all activities, people and settings — on ALL the family's devices?\n\nTip: click Cancel and use “Save a copy” first if you might want them back.")) return;
  data = emptyData();
  allFilter = "all";
  cloud.stash = null;
  resetFixedForm(); resetFlexForm(); resetUserForm(); closeRoutineForm(); resetHabitForm();
  writeData("replace");   // you already said yes in the box, so it's kept right away (cloud too)
  render();
};

// ⚠️ App problems (⚙️ Settings → Backup): every phone's errors, newest first (see noteAppError / allAppErrors)
const errLine = x => `v${x.v} · ${x.at || "?"} · ${x.screen || "?"} · ${x.role || "?"} · ${x.n || 1}× · ${String(x.last).slice(0, 16).replace("T", " ")} UTC — ${x.msg}`;
const WHY_TEXT = { wrong: "Wrong answer or marking", child: "Not right for a child", unsafe: "Hurtful or unsafe", other: "Something else" };
const reportLine = r => `🚩 AI report · ${r.kind} ${r.doc || ""} · ${WHY_TEXT[r.why] || r.why} · ${r.role} · ${String(r.at).slice(0, 16).replace("T", " ")} UTC${r.note ? " — " + r.note : ""}`;
async function drawAppErrors(boxId = "errList") {
  const [errs, reps] = await Promise.all([allAppErrors(), allAiReports()]);
  const lines = [...reps.map(reportLine), ...errs.map(errLine)];
  $(boxId).textContent = "";
  if (!lines.length) { $(boxId).textContent = "No problems. 👍"; return lines; }
  lines.forEach(t => { const p = document.createElement("p"); p.textContent = t; $(boxId).append(p); });
  return lines;
}
$("errBox").addEventListener("toggle", () => { if ($("errBox").open) drawAppErrors(); });
$("bkErrBox").addEventListener("toggle", () => { if ($("bkErrBox").open) drawAppErrors("bkErrList"); });   // (v200: in the 💾 Backup box too)
$("errCopy").onclick = async () => {
  const list = await drawAppErrors();
  const text = list.length ? `App problems (${APP_NAME}):\n` + list.join("\n") : "No problems.";
  try { await navigator.clipboard.writeText(text); toast("📋 Copied. Paste it to Claude.", 3000); }
  catch (e) { toast("Couldn't copy. Take a screenshot instead.", 4000); }
};
$("errClear").onclick = async () => {
  if (!await askSure("Clear the list of app problems on every phone?")) return;
  await clearAppErrors();
  drawAppErrors();
};

$("exampleBtn").onclick = async () => {
  if ((data.fixed.length || data.flexible.length || data.routines.length) && !await askSure("Replace everything with the example week?\n\nThis changes it on all the family's devices.")) return;
  data = emptyData();
  cloud.stash = null;
  allFilter = "all";
  resetFixedForm(); resetFlexForm(); resetUserForm(); closeRoutineForm(); resetHabitForm();
  // (every activity gets its automatic get ready / break times from its name)
  const fx = (name, users, days, start, end) => data.fixed.push({ id: newId(), name, days, start, end, overlapWith: [], users, helper: "", type: defaultActType({ name }), ...autoPads(name) });
  const fl = (id, name, user, duration, times, needsDad, overlapWith) => data.flexible.push({ id, name, duration, times, overlapWith: overlapWith || [], users: [user], helper: needsDad ? DAD : "", type: "activity", ...autoPads(name) });
  const rt = (name, emoji, start, duration, users) => data.routines.push({ id: newId(), name, emoji, start, duration, days: [0, 1, 2, 3, 4, 5, 6], users, custom: false });
  data.users.push(...EXAMPLE_KIDS.map(k => ({ ...k })));   // (🧪 pretend kids, never a real family's)
  const everyone = data.users.map(u => u.id), kids = EXAMPLE_KIDS.map(k => k.id);
  fx("Work", [DAD], [0, 1, 2, 3, 4], "09:00", "17:00");
  fx("School", kids, [0, 1, 2, 3, 4], "07:30", "14:00");   // one activity for all three kids (15 min to get ready)
  // Routines: nothing gets planned on top of them
  rt("Breakfast", "🍳", "06:45", 20, everyone);
  rt("Lunch", "🍽️", "14:15", 30, everyone);
  rt("Dinner", "🍲", "19:00", 30, everyone);
  rt("Bedtime routine", "🌙", "20:30", 20, kids);
  // Omar's math and Sara's Arabic are allowed together (Dad can teach both at once).
  fl("ex-math", "Math", "ex-kid1", 45, 3, true, ["ex-arabic"]);
  fl("ex-arabic", "Arabic", "ex-kid2", 45, 3, true, ["ex-math"]);
  fl(newId(), "English", "ex-kid3", 30, 4, true);
  fl(newId(), "Reading", "ex-kid2", 30, 3, false);
  fl(newId(), "Science", "ex-kid1", 45, 2, true);
  fl(newId(), "Quran", "ex-kid3", 30, 3, true);
  fl(newId(), "Gym", DAD, 60, 3, false);  makeAndKeepPlan();
  writeData("replace");
  go("all");
  toast("✨ Example week loaded and planned!");
};
