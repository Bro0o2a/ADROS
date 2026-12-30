// =====================================================================
//  ADD ACTIVITIES (kids: only their own; Dad: anyone's)
// =====================================================================
$("fxDays").innerHTML = SHORT.map((d, i) =>
  `<label><input type="checkbox" value="${i}" ${i < 5 ? "checked" : ""}><span>${d}</span></label>`).join(""); // Mon–Fri ticked at first
// 📅 v262 a flexible activity's "Which days?" (none ticked = any day)
$("flDays").innerHTML = SHORT.map((d, i) => `<label><input type="checkbox" value="${i}"><span>${d}</span></label>`).join("");
const flDaysPicked = () => [...$("flDays").querySelectorAll("input:checked")].map(c => Number(c.value));
const flDaysSet = days => $("flDays").querySelectorAll("input").forEach(c => c.checked = (days || []).includes(Number(c.value)));

// "Get ready before" / "Break after" choices: No, 10, 15, 20, 30 min
document.querySelectorAll(".pad-pick").forEach(sel =>
  sel.innerHTML = GET_READY.map(m => `<option value="${m}">${m ? m + " min" : "No"}</option>`).join(""));

let editingFixed = null;   // which fixed activity is being edited (null = adding a new one)
let editingFlex = null;    // which flexible activity is being edited
// "Get ready before" / "Break after" also follow the name automatically (Gym → 15 + 10, Math → 5 …)
// until you pick them yourself. They always have a value (never empty).
const padTouched = { fx: false, fl: false };
function fillPads(p) {
  const a = autoPads($(p + "Name").value);
  $(p + "Ready").value = String(a.getReady);
  $(p + "Break").value = String(a.breakAfter);
}
["fx", "fl"].forEach(p => {
  $(p + "Name").addEventListener("input", () => { if (!padTouched[p]) fillPads(p); });
  [p + "Ready", p + "Break"].forEach(id => $(id).addEventListener("change", () => padTouched[p] = true));
});

// "Who?" checklist (Dad only): which people the activity is for. One activity can be for several people.
// "selected" = which people to tick. If not given, keep whatever is ticked right now.
function drawWho(p, selected) {
  const box = $(p + "Who");
  if (!selected) selected = box.children.length ? [...box.querySelectorAll("input:checked")].map(c => c.value) : [me];
  box.innerHTML = data.users.map(u => {
    const c = colorsOf(u);
    return `<label><input type="checkbox" value="${safe(u.id)}" ${selected.includes(u.id) ? "checked" : ""}>
      <span class="chip" style="--soft:${c.soft};--ink:${c.ink}">${charPic(u, "happy") ? `<img class="who3-pic" src="${charPic(u, "happy")}" alt="">` : `<span class="e">${faceHtml(u)}</span>`}${safe(u.name)}</span></label>`;
  }).join("");
  if ($(p + "DadLine")) drawStudy(p);   // (routines have no 🤝 helper)
}
// Who the activity is for: Dad picks in "Who?", kids always add their own.
function pickedWho(p) { return isParentId(me) ? [...$(p + "Who").querySelectorAll("input:checked")].map(c => c.value) : [me]; }

// ---------- 📚 Study details and 🤝 the helping parent (fixed AND flexible forms) ----------
// Type = Study → 📘 Subject (the subjects of the kids in "Who?", from their 🎒 School) and How (📖 Sole study · 🤝 With assistance).
// With assistance → "🤝 Who helps?" (any parent, required). Other types → "🤝 A parent helps?" (No / a parent).
// The helper is only planned when THAT parent is free too (see peopleOf). A parent who's one of the people can't also be the helper.
const helperChoices = p => data.users.filter(u => isParentId(u.id) && !pickedWho(p).includes(u.id));
// The kids' subjects (each name once; the first kid's subject id)
function studySubjects(p) {
  const out = [];
  pickedWho(p).filter(id => !isParentId(id)).forEach(id =>
    subjectList(schoolOf(id)).forEach(x => { if (!out.some(y => sameSubject(y.name, x.name))) out.push(x); }));
  return out;
}
// A saved subject id → its name (it may be another kid's id for the same subject)
function subjectNameOf(users, id) {
  for (const u of users) { const x = id && schoolOf(u).subjects[id]; if (x) return x.name; }
  return "";
}
// The subjects ticked in the Study box: ["all"] (All my subjects) or subject ids
function pickedSubjects(p) {
  const on = [...document.querySelectorAll(`#${p}Study input[name="${p}Sub"]:checked`)].map(x => x.value);
  return on.includes(ALL_SUBJECTS) ? [ALL_SUBJECTS] : on;
}
// Draws the Study box and the helper line. keep = { subjectIds, studyMode, helper } (editing / reset), else what's picked now.
// 📚 Subjects: tick one or MORE (or "All my subjects"); with more than one, the kid picks one for each session ("Which subject today?").
function drawStudy(p, keep) {
  const study = $(p + "Type").value === "study", box = $(p + "Study");
  const cur = keep || { subjectIds: $(p + "Study").querySelector(`input[name="${p}Sub"]`) ? pickedSubjects(p) : [], studyMode: $(p + "How") ? $(p + "How").value : "sole", helper: $(p + "Helper").value };
  box.hidden = !study;
  if (study) {
    const subs = studySubjects(p), kid = pickedWho(p).find(id => !isParentId(id)), ids = cur.subjectIds || [], all = ids.includes(ALL_SUBJECTS);
    const names = ids.map(id => subjectNameOf(pickedWho(p), id)).filter(Boolean);
    const on = x => ids.includes(x.id) || names.some(n => sameSubject(n, x.name));
    box.innerHTML = `<label class="small">📘 Subjects <small>(tick one or more, or 📚 Free Study; with more than one, the kid picks one each time)</small></label>
      <div class="daypick st-subs" id="${p}Subjects">${subs.length
        ? `<label><input type="checkbox" name="${p}Sub" value="${ALL_SUBJECTS}" ${all ? "checked" : ""}><span>📚 Free Study</span></label>`
          + subs.map(x => `<label><input type="checkbox" name="${p}Sub" value="${safe(x.id)}" ${!all && on(x) ? "checked" : ""} ${all ? "disabled" : ""}><span>${safe(x.emoji)} ${safe(x.name)}</span></label>`).join("")
        : `<span class="hint">No subjects yet</span>`}</div>
      <div class="row"><div><label class="small" for="${p}How">How</label><select id="${p}How"><option value="sole">📖 Sole study</option>
        <option value="assisted" ${cur.studyMode === "assisted" ? "selected" : ""}>🤝 With assistance</option></select></div></div>
      ${subs.length ? "" : !kid ? `<p class="hint">Tick a kid in “Who?” to pick one of their subjects.</p>`
        : isParentId(me) && !isKidDevice() ? `<p class="hint">${safe(userById(kid).name)} has no subjects yet. <button type="button" class="pill" data-actsubjects="${safe(kid)}">✏️ Edit subjects</button></p>`
        : `<p class="hint">No subjects yet. Ask a parent to add them in 🎒 School.</p>`}`;
  }
  const need = study && $(p + "How").value === "assisted", list = helperChoices(p);
  $(p + "DadLine").hidden = study ? !need : !list.length;
  $(p + "HelperLabel").textContent = need ? "🤝 Who helps?" : "🤝 A parent helps?";
  $(p + "Helper").innerHTML = `<option value="">${need ? "— Choose —" : "No"}</option>`
    + list.map(u => `<option value="${safe(u.id)}" ${u.id === cur.helper ? "selected" : ""}>${safe(u.name)}</option>`).join("");
}
// What to save: { helper, (study:) subjectId, studyMode } or { err }
function pickedHelp(p) {
  const users = pickedWho(p), h = $(p + "Helper").value;
  const helper = h && isParentId(h) && !users.includes(h) ? h : "";
  if (pickedType(p) !== "study") return { helper };
  const studyMode = $(p + "How").value === "assisted" ? "assisted" : "sole";
  if (studyMode === "assisted" && !helper) return { err: "🤝 With assistance: pick who helps." };
  const subjectIds = pickedSubjects(p);
  return { helper: studyMode === "assisted" ? helper : "", subjectIds, subjectId: subjectIds.find(x => x !== ALL_SUBJECTS) || "", studyMode };
}
// Saving: the study fields only on a Study activity, and no older "Needs Dad"
function putHelp(act, help) {
  delete act.needsDad; delete act.subjectId; delete act.subjectIds; delete act.studyMode;
  return Object.assign(act, help);
}
["fx", "fl"].forEach(p => {
  $(p + "Who").addEventListener("change", () => drawStudy(p));
  $(p + "Type").addEventListener("change", () => drawStudy(p));
  $(p + "Study").addEventListener("change", e => { if (e.target.id === p + "How" || e.target.value === ALL_SUBJECTS) drawStudy(p); });   // (📚 All my subjects: the others are greyed)
});
// ✏️ Edit subjects (no subjects yet): the kid's 🎒 School, with ✏️ Edit subjects open
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-actsubjects]");
  if (!b || !isParentId(me) || isKidDevice()) return;
  openSchool(b.dataset.actsubjects);
  scSubEdit = true;
  render();
});

function drawAdd() {
  $("addTitle").textContent = "Add your Event";   // (➕ v236 Broo2a's picture; the lists are below "Your activities")
  $("addSub").textContent = isParentId(me) ? "" : `Shared activities (like School) can only be changed by ${dadName()}.`;
  $("addSub").hidden = isParentId(me);
  // Only Dad picks who an activity is for
  $("fxWhoWrap").hidden = $("flWhoWrap").hidden = !isParentId(me);
  ["fxReady", "flReady"].forEach(id => $(id).closest(".row").hidden = true);   // (🧭 v267 Broo2a: no "get ready before / break after" any more)
  if (isParentId(me)) { drawWho("fx"); drawWho("fl"); }
  drawStudy("fx"); drawStudy("fl");   // (📚 Study details · 🤝 the helper)
  // "Can be done at the same time as" is only for Dad (it changes other people's activities too)
  $("fxPickWrap").hidden = $("flPickWrap").hidden = !isParentId(me);
  drawFixedList();
  drawFlexibleList();
  // Routines: parents only
  if (isParentId(me)) { if (!$("rtForm").hidden) drawWho("rt"); drawRoutineList(); }
  drawAddSections();
  typeTiles("fx"); typeTiles("fl");
}
// 🎨 v233 (Broo2a's picture): the type as big picture tiles (the select stays, hidden, and keeps the value)
function typeTiles(k) {
  const sel = $(k + "Type"); if (!sel) return;
  let box = $(k + "TypeTiles");
  if (!box) { (sel.closest(".row") || sel).insertAdjacentHTML("afterend", `<div class="ty3-grid" id="${k}TypeTiles" role="group" aria-label="Activity type"></div>`); box = $(k + "TypeTiles"); }
  box.innerHTML = allActTypes().map(([key, e, w]) => `<button type="button" class="ty3-tile${sel.value === key ? " on" : ""}" data-ty3="${k}|${safe(key)}" aria-pressed="${sel.value === key}">
    <span class="ty3-ic">${actIcon3d("", key, "ty3-img")}</span><b>${safe(w)}</b></button>`).join("");
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-ty3]"); if (!b) return;
  const [k, key] = b.dataset.ty3.split("|"), sel = $(k + "Type"); sel.value = key; typeTouched[k] = true; sel.dispatchEvent(new Event("change", { bubbles: true })); typeTiles(k); });
// ---------- ✏️ ADD PAGE: closed and simple, three big buttons with counts, each opens its list (accordion) ----------
// A list's "➕ New …" or a tap on a row opens the form (the forms are hidden otherwise). Opening the page: all closed.
let addOpen = { fx: false, fl: false, rt: false };
// 👤 v213 (Broo2a): a button per person on top; tap one = ALL their activities (📌 fixed and 🔄 flexible) in one list
let addWho = null;   // null = All (the 3 sections as usual)
// 👤 v231: who a NEW activity is for at first: the person picked on top, else (a parent) the first kid, else me
function newFormWho() {
  if (addWho && data.users.some(u => u.id === addWho)) return [addWho];
  // (👥 v317 QA report: never the first kid by itself: the kid whose calendar is open, or nobody yet: the parent taps who)
  if (!isParentDevice()) return [me];
  return typeof calWho === "string" && kidsList().some(k => k.id === calWho) ? [calWho] : [];
}
function addWhoHtml() {
  const people = isParentId(me) ? data.users : data.users.filter(u => u.id === me);
  if (people.length < 2) return "";
  const btn = (id, label) => `<button type="button" class="pill small${addWho === id ? " on" : ""}" data-addwho="${id ? safe(id) : ""}" aria-pressed="${addWho === id}">${label}</button>`;
  return `<div class="add-who">${btn(null, "👨‍👩‍👧 All")}${people.map(u => btn(u.id, `${faceHtml(u)} ${safe(u.name)}`)).join("")}</div>`;
}
function addWhoListHtml(id) {
  const has = f => peopleOf(f).includes(id), u = userById(id);
  const fixed = data.fixed.filter(has).sort((a, b) => (Math.min(...a.days) - Math.min(...b.days)) || toMin(a.start) - toMin(b.start));
  const flex = data.flexible.filter(has).sort((a, b) => a.name.localeCompare(b.name));
  const rows = [...fixed.map(f => addRowHtml(f, "fixed", false, `📌 ${fixedWhenText(f)}`)),
                ...flex.map(f => addRowHtml(f, "flex", false, `🔄 flexible · ${f.duration} min × ${f.times} a week${f.onDays ? ` · 📅 ${daysText(f.onDays)}` : ""}${f.between ? ` · 🕓 ${betweenText(f.between)}` : ""}`))];
  return `<div class="card add-who-list"><h3>${faceHtml(u)} ${safe(u.name)}: ${rows.length} ${rows.length === 1 ? "activity" : "activities"}</h3>
    <ul class="list add-list">${rows.join("") || `<li class="empty">Nothing here yet.</li>`}</ul></div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#scr-add [data-addwho]"); if (!b) return;
  addWho = b.dataset.addwho || null; drawAddSections();
});
// ➕ v236 (Broo2a's picture): QUICK "Add an activity" card on top: picture tiles for the type, who (character circles),
// when (day chips with dates), from–to, 📌 Fixed / 🔄 Flexible, one big Save. It fills the usual fixed/flexible form and
// presses its ➕ Add, so every rule (clashes, kids ask a parent, 🤝 helper …) stays the same. "More options" = the full form.
// 🏷️ v265 (Broo2a): the picture tiles = the real activity types (the same list as everywhere: built-in + the family's own),
// so what you tap is exactly the type that is scored (Quran used to become "Activity" quietly). [word, type key]
const qaPresets = () => allActTypes().map(([key, , w]) => [w.replace(/\s*\(online\)$/, ""), key]);
let qa = null;
function qaFresh() {
  // (📅 v256 Broo2a: no day picked at first; today used to be picked, so a tap on Wed saved Tue AND Wed)
  return { t: -1, name: "", who: newFormWho(), days: [], ...nextHourSlot(), mode: "fx", dur: 45, times: 3, err: "",
           kind: "", subs: [], how: "sole", helper: "", repeat: false, dates: [], when: "week", month: 0, allDay: false };   // (📅 when: week | dates | every)   // (🧭 v267 wizard: kind study|act, subjects, alone/with a parent, ↻ every week)
}
// 🧭 v267 (Broo2a): ONE "Add your Event" wizard. 1 Plan (📌 Fixed time / ✨ ADROS picks the time) · 2 Type (📚 Study / 🎯 Activity or
// appointment, the other kinds inside it) · 3 Who + alone/with a parent · 4 Days, times (or how long) and ↻ Repeat every week.
// No ↻ = only on the dates picked (this week's days to come, + next week from Wednesday). No "get ready"/"break". It fills the usual form and presses Save (same rules).
const qaIdx = key => qaPresets().findIndex(([, k]) => k === key);
function qaSubjects() {
  const out = [];
  qa.who.filter(id => !isParentId(id)).forEach(id =>
    subjectList(schoolOf(id)).forEach(x => { if (!out.some(y => sameSubject(y.name, x.name))) out.push(x); }));
  if (!isParentId(me)) subjectList(schoolOf(me)).forEach(x => { if (!out.some(y => sameSubject(y.name, x.name))) out.push(x); });
  return out;
}
function wzEdit(mode, id) {
  const a = (mode === "fx" ? data.fixed : data.flexible).find(x => x.id === baseActId(id));
  if (!a || !canEdit(a)) return;
  const type = actTypeOf(a), study = type === "study", t = todayYmd();
  qa = Object.assign(qaFresh(), { edit: { mode, id: a.id }, mode, kind: study ? "study" : "act", t: qaIdx(type), name: a.name, who: [...a.users],
    subs: study ? subjectIdsOf(a).filter(Boolean) : [], how: a.studyMode === "assisted" ? "assisted" : "sole", helper: a.helper || "",
    repeat: !a.dates, dates: a.dates ? a.dates.filter(ds => ds >= t) : [], days: mode === "fx" ? [...a.days] : [...(a.onDays || [])],
    from: a.start || "16:00", to: a.end || "17:00", dur: a.duration || 45, allDay: a.allDay === true, offStop: a.offStop === true,
    when: !a.dates ? "every" : a.dates.some(ds => !eventDateRows(a.dates).some(([, l]) => l.includes(ds))) ? "dates" : "week" });
  addWho = null; drawAddSections();
  setTimeout(() => { const b = $("qa3"); if (b) b.scrollIntoView({ block: "start" }); }, 30);
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#qa3 [data-wzcancel], #qa3 [data-wzdel]"); if (!b || !qa || !qa.edit) return;
  const ed = qa.edit;
  // 🗑️ v342 (calendar report): wait for the "Delete?" answer, then save straight away and close the form (no Save bar needed)
  if ("wzdel" in b.dataset) return deleteNowSaved(ed.id, ed.mode === "fx").then(gone => { if (gone) { qa = null; resetFixedForm(); resetFlexForm(); drawAddSections(); } });
  qa = null; resetFixedForm(); resetFlexForm(); drawAddSections();
});
// 📅 v267 (Broo2a) "Pick dates": a small month calendar (weeks start on the calendar's start day); tap future dates, ‹ › other months
function monthPickHtml() {
  const t = todayYmd(), base = fromYmd(t); base.setDate(1); base.setMonth(base.getMonth() + (qa.month || 0));
  const first = ymd(base), back = (weekdayOf(first) - calWeekStartOf() + 7) % 7, start = addDaysYmd(first, -back);
  const mon = base.getMonth(), order = [...Array(7)].map((_, i) => SHORT[(calWeekStartOf() + i) % 7]);
  const cells = [...Array(42)].map((_, i) => addDaysYmd(start, i)).filter((ds, i, all) => i < 35 || fromYmd(all[35]).getMonth() === mon);
  return `<div class="mp3"><div class="mp3-head"><button type="button" class="mp3-nav" data-qamonth="-1" ${qa.month > 0 ? "" : "disabled"} aria-label="Last month">‹</button>
    <b>${base.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</b><button type="button" class="mp3-nav" data-qamonth="1" ${(qa.month || 0) < 11 ? "" : "disabled"} aria-label="Next month">›</button></div>
    <div class="mp3-grid">${order.map(d => `<i>${d.slice(0, 2)}</i>`).join("")}${cells.map(ds => { const out = fromYmd(ds).getMonth() !== mon, past = ds < t, on = qa.dates.includes(ds);
      return out ? `<span></span>` : `<button type="button" class="mp3-d${on ? " on" : ""}${ds === t ? " today" : ""}" data-qadate="${ds}" ${past ? "disabled" : ""} aria-pressed="${on}">${fromYmd(ds).getDate()}</button>`; }).join("")}</div></div>`;
}
let qaWeek = null;   // (🧭 the dates a "this week only" event gets when its Save is pressed: { dates })
function wizardHtml() {
  const parent = isParentId(me), now = new Date(), fx = qa.mode === "fx", study = qa.kind === "study";
  const order = [...Array(7)].map((_, i) => (calWeekStartOf() + i) % 7);
  const dayChips = qa.repeat   // (↻ every week: weekdays only · not ticked: the dates still to come, this week (+ next week from Wednesday))
    ? `<div class="qa3-days">${order.map(wd => `<button type="button" class="qa3-day${qa.days.includes(wd) ? " on" : ""}" data-qaday="${wd}" aria-pressed="${qa.days.includes(wd)}"><b>${SHORT[wd]}</b><small>every</small></button>`).join("")}</div>`
    : eventDateRows(qa.dates).map(([label, list]) => `<p class="wz-row">${label}</p><div class="qa3-days wz-dates">${list.map(ds => { const on = qa.dates.includes(ds);
        return `<button type="button" class="qa3-day${on ? " on" : ""}" data-qadate="${ds}" aria-pressed="${on}"><b>${SHORT[weekdayOf(ds)]}</b><small>${fromYmd(ds).getDate()}</small></button>`; }).join("")}</div>`).join("");
  const chip = (attr, v, on, label) => `<button type="button" class="qa3-pill${on ? " on" : ""}" ${attr}="${v}" aria-pressed="${on}">${label}</button>`;
  const step = (n, t) => `<h3 class="wz-h"><span class="wz-n">${n}</span>${t}</h3>`;
  // (🎨 v267 Broo2a: small round icons with a name under them, like "Who")
  const circ = (attr, v, on, pic, t) => `<button type="button" class="qa3-face${on ? " on" : ""}" ${attr}="${v}" aria-pressed="${on}"><span class="qa3-ring">${pic}</span><small>${t}</small></button>`;
  const subs = qaSubjects(), all = qa.subs.includes(ALL_SUBJECTS), helpers = data.users.filter(u => isParentId(u.id) && !qa.who.includes(u.id));
  const ed = qa.edit && (qa.edit.mode === "fx" ? data.fixed : data.flexible).find(a => a.id === qa.edit.id);
  return `<div class="wz${ed ? " wz-edit" : ""}">
    ${ed ? `<div class="wz-edhead"><b>✏️ Editing: ${safe(ed.name)}</b><button type="button" class="linkish" data-wzcancel>✕ Cancel</button></div>` : ""}
    ${step(1, "Plan")}<div class="qa3-who wz-circs">${circ("data-qamode", "fx", fx, ico3d("c-calendar", "wz-cimg"), "Fixed time")}${circ("data-qamode", "fl", !fx, ico3d("c-clock", "wz-cimg"), "ADROS picks")}</div>
    <small class="wz-note">${fx ? "You choose the days and the start and end time." : "You choose the days and how long. ADROS finds free time."}</small>
    ${step(2, "Event type")}<div class="qa3-who wz-circs">${circ("data-qakind", "study", study, actIcon3d("", "study", "wz-cimg"), "Study")}${circ("data-qakind", "act", qa.kind === "act", actIcon3d("", "activity", "wz-cimg"), "Activity")}</div>
    ${qa.kind ? `<small class="wz-note">${study ? "Pick the subjects below." : "Activity or appointment: sports, family, school, doctor …"}</small>` : ""}
    ${study ? `<p class="wz-lbl">Subjects <small>(one or more)</small></p><div class="wz-chips">${subs.length
        ? chip("data-qasub", ALL_SUBJECTS, all, `${ico3d("k-study", "wz-pic")}Free study`) + subs.map(x => chip("data-qasub", safe(x.id), !all && qa.subs.includes(x.id), `${ico3d(subjectIcon3d(x.name), "wz-pic")}${safe(x.name)}`)).join("")
        : `<span class="hint">${qa.who.some(id => !isParentId(id)) || !parent ? "No subjects yet. Add them in 🎒 School." : "Tap a kid in “Who?” to see their subjects."}</span>`}</div>` : ""}
    ${qa.kind ? `<label class="wz-lbl" for="qaName">Name</label><input type="text" id="qaName" maxlength="40" placeholder="${study ? "e.g. Maths practice" : "e.g. Swimming, Dentist"}" value="${safe(qa.name)}">` : ""}
    ${step(3, "Who")}
    ${parent ? `<div class="qa3-who">${data.users.map(u => { const on = qa.who.includes(u.id), pic = charPic(u, "happy");
      return `<button type="button" class="qa3-face${on ? " on" : ""}" data-qawho="${safe(u.id)}" aria-pressed="${on}"><span class="qa3-ring">${pic ? `<img src="${pic}" alt="">` : `<span class="e">${faceHtml(u)}</span>`}</span><small>${safe(u.name)}</small></button>`; }).join("")}</div>` : `<p class="hint">You</p>`}
    ${study && helpers.length ? `<div class="wz-help"><div class="wz-seg">${chip("data-qahow", "sole", qa.how === "sole", `${ico3d("h-happy", "wz-pic")}Alone`)}${chip("data-qahow", "assisted", qa.how === "assisted", `${ico3d("h-help", "wz-pic")}With assistance`)}</div>
      ${qa.how === "assisted" ? `<div class="wz-chips">${helpers.map(u => chip("data-qahelper", safe(u.id), qa.helper === u.id, `${faceHtml(u)} ${safe(u.name)}`)).join("")}</div>
      <small class="wz-note">The parent must be free at this time too.</small>` : ""}</div>` : ""}
    ${step(4, "When")}
    <div class="wz-seg wz-when">${chip("data-qawhen", "week", qa.when === "week", `${ico3d("c-day", "wz-pic")}This week`)}${chip("data-qawhen", "dates", qa.when === "dates", `${ico3d("c-calendar", "wz-pic")}Pick dates`)}${chip("data-qawhen", "every", qa.when === "every", `${ico3d("c-star", "wz-pic")}Every week`)}</div>
    <small class="wz-note">${qa.when === "every" ? "It stays in the calendar every week, on these days." : qa.when === "dates" ? "Tap one or more dates, even weeks ahead." : "Only on the days you tap."}</small>
    ${qa.when === "dates" ? monthPickHtml() : dayChips}
    ${qa.when === "dates" && qa.dates.length ? `<small class="wz-note wz-picked">📅 ${[...qa.dates].sort().map(ds => `${SHORT[weekdayOf(ds)]} ${fromYmd(ds).getDate()} ${fromYmd(ds).toLocaleDateString("en-US", { month: "short" })}`).join(" · ")}</small>` : ""}
    ${fx ? `<label class="wz-rep wz-allday"><input type="checkbox" id="qaAllDay" ${qa.allDay ? "checked" : ""}> ${ico3d("c-backpack", "wz-repic")}<span><b>All day</b><small>Like travel: busy the whole day, nothing else is planned for them.</small></span></label>
      ${qa.allDay ? "" : `<div class="qa3-time"><input type="time" id="qaFrom" value="${qa.from}" aria-label="Start"><span>to</span><input type="time" id="qaTo" value="${qa.to}" aria-label="End"></div>`}`
      : `<p class="wz-lbl">How long each time?</p><div class="qa3-row">${[15, 30, 45, 60, 90].map(m => chip("data-qadur", m, qa.dur === m, `${m} min`)).join("")}</div>
      <small class="wz-note">One time on each day you picked${(qa.repeat ? qa.days : qa.dates).length ? ` (${(qa.repeat ? qa.days : qa.dates).length} ${qa.repeat ? "a week" : "in all"})` : ""}.</small>`}
    ${qa.when === "every" && qa.kind !== "study" ? `<label class="wz-rep wz-offstop"><input type="checkbox" id="qaOffStop" ${qa.offStop ? "checked" : ""}> ${ico3d("c-school", "wz-repic")}<span><b>Stops on school days off</b><small>Like a club that closes in the holidays: not on the calendar on days off (Winter break, Eid…).</small></span></label>` : ""}
    <div class="qa3-err" id="qaErr" role="alert">${qa.err}</div>
    <button type="button" class="qa3-save" data-qasave>${ed ? "Save changes" : "Save event"}</button>
    ${ed ? `<button type="button" class="linkish wz-del" data-wzdel>🗑️ Delete this event</button>` : ""}</div>`;
}
function drawQuick() {
  if (!qa) qa = qaFresh();
  const box = $(qa.slot ? "qa3s" : "qa3"); if (!box) return;   // (➕ v251 a free time's "Add here": the pop-up's card, calendar.js)
  if (isParentId(me)) qa.who = qa.who.filter(id => data.users.some(u => u.id === id));
  // 🧭 v267 (Broo2a): the Add page AND a free time's "Add here" use the same wizard (Add here: "Already added" picks on top)
  box.innerHTML = (qa.slot ? slotPickHtml() : "") + wizardHtml();
}
// Copy the quick card into the usual form (fx or fl), ready for its ➕ Add
function qaFill() {
  if (qa.kind === "study") qa.t = qaIdx("study");
  if (qa.kind === "act" && (qa.t < 0 || qa.t === qaIdx("study"))) qa.t = qaIdx("activity");
  const p = qa.mode, P = qaPresets()[qa.t], name = qa.name.trim() || (P ? P[0] : "");
  const ed = qa.edit && qa.edit.mode === p ? qa.edit : null;   // (✏️ editing in the wizard: the form gets ALL its saved details first)
  if (ed) { if (p === "fx") formEditFixed(ed.id, true); else formEditFlex(ed.id, true); }
  else if (p === "fx") resetFixedForm(); else resetFlexForm();
  $(p + "Name").value = name; if (!ed) fillPads(p);
  $(p + "Type").value = P ? P[1] : defaultActType({ name }); typeTouched[p] = true; typeTiles(p);
  if (isParentId(me)) drawWho(p, qa.who);
  const wz = !!qa.kind;   // (🧭 v267 the wizard: its subjects, alone/with a parent, no get ready/break, one time per picked day)
  drawStudy(p, wz ? { subjectIds: qa.subs.length ? qa.subs : [ALL_SUBJECTS], studyMode: qa.kind === "study" ? qa.how : "sole", helper: qa.kind === "study" && qa.how === "assisted" ? qa.helper : "" }
    : { subjectIds: [ALL_SUBJECTS], studyMode: "sole", helper: "" });
  if (wz && qa.kind !== "study" && !ed) $(p + "Helper").value = "";   // (🤝 v267 Broo2a: assistance is for Study only)
  if (wz) { $(p + "Ready").value = "0"; $(p + "Break").value = "0"; }
  // (🧭 v267 Broo2a: no automatic "longer session" / "twice a day": when ADROS can't fit one, the parent is told and picks a fix, see missFixes)
  if (wz && p === "fl") { $("flTwice").checked = false; $("flTwiceDay").checked = false; }
  if (wz && !qa.repeat) qa.days = [...new Set(qa.dates.map(weekdayOf))];
  if (wz && p === "fx" && qa.allDay) { qa.from = "00:00"; qa.to = "23:59"; }   // (📅 v267 All day: the planner keeps it to that day's hours)   // (📅 the picked dates' weekdays; the dates are saved too, see qaWeek)
  if (p === "fx") { $("fxDays").querySelectorAll("input").forEach(c => c.checked = qa.days.includes(Number(c.value))); $("fxStart").value = qa.from; $("fxEnd").value = qa.to; }
  else { $("flDur").value = qa.dur; $("flTimes").value = wz ? Math.min(7, Math.max(1, qa.repeat ? qa.days.length : qa.dates.length)) : qa.times; flDaysSet(qa.days); }
  return name;
}
// 🌙 v295 (Broo2a bugs 52 + 58): a soft reminder (never a block) when something starts before the day starts,
// or (bedToo) ends after a kid's bedtime. days = weekdays (0 = Monday). → the sentence, or "" when all is fine.
function timeWarnText(name, start, end, days, who, bedToo) {
  const early = days.map(d => dayWindow(d)[0]).find(ws => start < ws);
  if (early != null) return `“${name}” starts before the day starts (${clock(early, true)}).`;
  if (!bedToo) return "";
  for (const id of who.filter(x => exists(x) && !isParentId(x))) for (const d of days) {
    const bed = bedUsual(id, d);
    if (bed != null && end > bed) return `“${name}” ends after ${userById(id).name}'s bedtime (${clock(bed, true)}).`;
  }
  return "";
}
function qaSave(win, sure) {
  qaRead();
  const p = qa.mode;
  if (!qa.kind) { qa.err = "Pick the event type: Study or Activity."; return drawQuick(); }
  // ✏️ v342 (calendar report): no name → ask for one (it used to be saved as a mystery "Activity")
  if (!qa.name.trim()) { qa.err = "✏️ Give it a name, e.g. Swimming or Maths practice."; drawQuick(); const n = $("qaName"); if (n) n.focus(); return; }
  if (!qaFill()) { qa.err = "Pick a type or type a name."; return drawQuick(); }
  if (isParentId(me) && !qa.who.length) { qa.err = "Tap who it is for."; return drawQuick(); }
  if (!(qa.repeat ? qa.days : qa.dates).length) { qa.err = "Pick at least one day."; return drawQuick(); }
  if (qa.kind === "study" && qa.how === "assisted" && !qa.helper && data.users.some(u => isParentId(u.id) && !qa.who.includes(u.id))) { qa.err = "🤝 With assistance: tap who helps."; return drawQuick(); }
  if (!sure && p === "fx" && !qa.allDay && qa.from && qa.to && isParentId(me)) {   // (🌙 v295: before the day / after bedtime → ask)
    const days = qa.repeat ? qa.days : [...new Set(qa.dates.map(weekdayOf))];
    const warn = timeWarnText(qaFill() || "This event", toMin(qa.from), endMin(qa.from, qa.to), days, qa.who, true);
    if (warn) return qePop("🌙 Just checking", `${safe(warn)} Save anyway?`, [["💾 Save anyway", () => qaSave(win, true), "primary"], ["⏰ Change time", null]]);
  }
  if (win) fxWinPending = true;
  $(p + "Err").textContent = "";
  const qaWeek0 = !qa.repeat || (qa.allDay && p === "fx") ? { ...(qa.repeat ? {} : { dates: [...qa.dates].sort() }), ...(qa.allDay && p === "fx" ? { allDay: true } : {}) } : null; qaWeek = qaWeek0;
  try { $(p + "Add").click(); } finally { qaWeek = null; }
  const err = $(p + "Err").innerHTML.replace(/data-fxwin/g, "data-qawin");
  if (err) { qa.err = err; return drawQuick(); }
  if (isParentId(me) && qa.kind !== "study") {   // (🏫 v311 Broo2a: ☑ Stops on school days off, only for every-week events)
    const list = p === "fx" ? data.fixed : data.flexible, a = qa.edit && qa.edit.mode === p ? list.find(x => x.id === qa.edit.id) : list[list.length - 1];
    if (a) { if (qa.offStop && qa.when === "every") a.offStop = true; else delete a.offStop; }
  }
  if (qa.edit && isParentId(me)) {   // (✏️ wizard edit: its dates; a changed plan (📌 ↔ ✨) = the new one replaces the old one)
    const ed = qa.edit, sameKind = ed.mode === p, list = p === "fx" ? data.fixed : data.flexible;
    const a = sameKind ? list.find(x => x.id === ed.id) : list[list.length - 1];
    if (a) { if (qaWeek0 && qaWeek0.dates) a.dates = qaWeek0.dates; else delete a.dates; if (qaWeek0 && qaWeek0.allDay) a.allDay = true; else delete a.allDay; }
    if (!sameKind) deleteActivity(ed.id, ed.mode === "fx", true);
    changed();
  }
  const keep = { mode: qa.mode, who: qa.who, kind: qa.edit ? "" : qa.kind, repeat: qa.edit ? false : qa.repeat, when: qa.edit ? "week" : qa.when }; qa = Object.assign(qaFresh(), keep); drawQuick();
  // 💾 v256 (Broo2a): "Save activity" really saves (it was only a draft, with a 2nd 💾 Save at the top). A kid's ask is
  // already sent (askParent); a free time's "Add here" saves in slotSave (calendar.js).
  if (isParentId(me)) saveChanges();   // (🧭 v267 an "Add here" too) (💾 v295: the "Saved! ✓" box says it, no 2nd "✅ Saved" message)
}
document.addEventListener("change", e => { if ((e.target.id === "qaRepeat" || e.target.id === "qaAllDay") && qa) { qaRead(); drawQuick(); } });
function qaRead() {
  if ($("qaRepeat")) qa.repeat = $("qaRepeat").checked;
  if ($("qaAllDay")) qa.allDay = $("qaAllDay").checked;
  if ($("qaOffStop")) qa.offStop = $("qaOffStop").checked;
  if (!$("qaName")) return;
  qa.name = $("qaName").value;
  if ($("qaFrom")) { qa.from = $("qaFrom").value || qa.from; qa.to = $("qaTo").value || qa.to; }
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#qa3 button, #qa3s button"); if (!b || !qa) return;
  const d = b.dataset; if ("slotmove" in d || "slotpick" in d) return;   // (calendar.js)
  qaRead(); qa.err = "";
  if ("qasave" in d) return qa.slot ? slotSave(false) : qaSave(false);
  if ("qawin" in d) return qa.slot ? slotSave(true) : qaSave(true);
  if ("qamore" in d) { const p = qa.mode; qaFill(); addOpen = { fx: false, fl: false, rt: false, [p]: true }; addWho = null; drawAddSections(); $(p + "Form").hidden = false; $(p + "Form").scrollIntoView({ block: "start" }); return; }
  if (d.qat != null) { const i = Number(d.qat); qa.t = qa.t === i ? -1 : i; }
  if (d.qawho && !(qa.who.length === 1 && qa.who[0] === d.qawho)) qa.who = qa.who.includes(d.qawho) ? qa.who.filter(x => x !== d.qawho) : [...qa.who, d.qawho];   // (v257: the last one picked stays picked)
  if (d.qawhen) { qa.when = d.qawhen; qa.repeat = d.qawhen === "every"; }
  if (d.qamonth) qa.month = Math.max(0, Math.min(11, (qa.month || 0) + Number(d.qamonth)));
  if (d.qadate) { const x = d.qadate; qa.dates = qa.dates.includes(x) ? qa.dates.filter(y => y !== x) : [...qa.dates, x]; }
  if (d.qaday != null) { const n = Number(d.qaday); qa.days = qa.days.includes(n) ? qa.days.filter(x => x !== n) : [...qa.days, n]; }
  if (d.qamode) qa.mode = d.qamode;
  if (d.qakind) { if (qa.kind !== d.qakind) { qa.kind = d.qakind; qa.t = -1; } }
  if (d.qasub) { const x = d.qasub; qa.subs = x === ALL_SUBJECTS ? (qa.subs.includes(x) ? [] : [x]) : qa.subs.filter(y => y !== ALL_SUBJECTS && y !== x).concat(qa.subs.includes(x) ? [] : [x]); }
  if (d.qahow) qa.how = d.qahow;
  if (d.qahelper) qa.helper = qa.helper === d.qahelper ? "" : d.qahelper;
  if (d.qadur) qa.dur = Number(d.qadur);
  if (d.qatimes) qa.times = Number(d.qatimes);
  drawQuick();
});
function drawAddSections() {
  const parent = isParentId(me);
  if (!$("addWho")) $("scr-add").querySelector(".add-secs").insertAdjacentHTML("beforebegin", `<div id="qa3" class="qa3"></div><div id="addAsks"></div><h2 class="qa3-h" id="addListsH">Your events</h2><div id="addWho"></div>`);
  drawQuick();
  $("addAsks").innerHTML = asksCardHtml();
  if (addWho && !data.users.some(u => u.id === addWho)) addWho = null;
  $("addWho").innerHTML = addWhoHtml() + (addWho ? addWhoListHtml(addWho) : "");
  $("scr-add").querySelector(".add-secs").hidden = !!addWho;
  $("fxCount").textContent = `(${listFor(data.fixed).length})`;
  $("flCount").textContent = `(${listFor(data.flexible).length})`;
  // 🧭 v267 (Broo2a): only 📌 Fixed and ✨ ADROS picks the time here. 🧺 Routines live in ⚙️ Settings (Week settings group); no Event types page.
  addOpen.rt = false;
  ["fx", "fl"].forEach(p => { const sel = $(p + "Type"), v = sel.value; if (sel.options.length !== allActTypes().length) { fillTypeSelect(p); sel.value = v; } });
  [["fx", "secFxBtn", "secFx"], ["fl", "secFlBtn", "secFl"]].forEach(([k, btn, panel]) => {
    $(panel).hidden = !addOpen[k];
    $(btn).classList.toggle("on", addOpen[k]);
    $(btn).setAttribute("aria-expanded", String(addOpen[k]));
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("#scr-add [data-addsec], #scr-add [data-addnew]");
  if (!b) return;
  if (b.dataset.addsec) {   // tap = open / close that list
    const k = b.dataset.addsec;
    addOpen[k] = !addOpen[k];
    if (!addOpen[k]) { if (k === "fx") resetFixedForm(); if (k === "fl") resetFlexForm(); if (k === "rt") closeRoutineForm(); }
    return drawAddSections();
  }
  const k = b.dataset.addnew;   // ➕ New …: the empty form
  if (k === "fx") { resetFixedForm(); $("fxForm").hidden = false; $("fxName").focus(); }
  if (k === "fl") { resetFlexForm(); $("flForm").hidden = false; $("flName").focus(); }
});
// One row of a list: name · who (emojis) · days and time (fixed) or minutes × times a week (flexible). Tap = edit (when allowed).
function addRowHtml(f, kind, editing, what) {
  const [, te, tw] = actTypeInfo(actTypeOf(f));   // (⭐ its type, e.g. "📚 Study")
  const sub = actTypeOf(f) === "study" && actSubjectsText(f);   // (📚 its subjects, or "All my subjects")
  const can = canEdit(f), inner = `<span class="what">${te} ${safe(f.name)}<small>${te} ${tw}${sub ? ` · ${safe(sub)}` : ""} · ${facesOf(f.users)} · ${f.allDay && f.dates ? "📌 fixed" : what}${helperOf(f) ? ` · ${safe(withText(f))}` : ""}${f.allDay ? " · all day" : ""}${f.dates ? ` · ${actEnded(f) ? "✔️ ended" : `📅 only ${datesRangeText(f.dates.filter(ds => ds >= todayYmd()))}`}` : ""}</small></span>`;
  return `<li class="${editing ? "editing" : ""}">${can ? `<button class="add-row" data-edit-${kind}="${f.id}" aria-label="Edit ${safe(f.name)}">${inner}<span class="add-go" aria-hidden="true">✏️</span></button>`
    : `<div class="add-row look">${inner}<span class="tag">👀 shared</span></div>`}</li>`;
}

// 🤝 v213 the closed "same time as" button: how many are ticked (and their names, when few)
function pickCount(listId) {
  const t = document.querySelector(`[data-picktoggle="${listId}"]`); if (!t) return;
  const on = [...$(listId).querySelectorAll("input:checked")].map(c => (allActs().find(a => a.id === c.value) || {}).name).filter(Boolean);
  t.querySelector(".pick-count").textContent = !on.length ? "none" : on.length <= 2 ? on.join(", ") : `${on.length} picked`;
}
document.addEventListener("click", e => {
  const t = e.target.closest && e.target.closest("[data-picktoggle]"); if (!t) return;
  const list = $(t.dataset.picktoggle); list.hidden = !list.hidden;
  t.setAttribute("aria-expanded", String(!list.hidden)); t.querySelector(".pick-chev").textContent = list.hidden ? "▾" : "▴";
});
document.addEventListener("change", e => { const l = e.target.closest && e.target.closest(".pick-list"); if (l && l.id) pickCount(l.id); });
// A checklist of the other activities (anyone's) that this one can share time with. Dad only.
// "selected" = which boxes to tick. If not given, keep whatever is ticked right now.
function drawPickList(listId, selfId, selected) {
  const box = $(listId);
  if (!selected) selected = [...box.querySelectorAll("input:checked")].map(c => c.value);
  // You can't pick the activity itself. Lessons can never go together with School, so School isn't offered for them.
  const others = allActs().filter(a => a.id !== selfId && !(listId === "flOverlapList" && isFixed(a) && isSchoolName(a.name)));
  box.innerHTML = others.length
    ? others.map(a => `<label class="checkline"><input type="checkbox" value="${a.id}" ${selected.includes(a.id) ? "checked" : ""}>
        ${facesOf(a.users)} ${safe(a.name)}${isFixed(a) ? ` <span class="tag">fixed</span>` : ""}</label>`).join("")
    : `<div class="empty">Add another activity first, then you can pick it here.</div>`;
  pickCount(listId);
}
// Keeps "together" lists two-way: activity "id" now goes with exactly the ones in "wanted",
// so each of those gets "id" ticked, and every other activity gets it unticked.
function syncPartners(id, wanted) {
  allActs().forEach(o => {
    if (o.id === id) return;
    const has = o.overlapWith.includes(id), want = wanted.includes(o.id);
    if (want && !has) o.overlapWith.push(id);
    if (!want && has) o.overlapWith = o.overlapWith.filter(x => x !== id);
  });
}
// Dad sees everyone's activities; a kid sees the ones they're in.
function listFor(list) { return isParentId(me) ? list : list.filter(f => f.users.includes(me)); }

// ---------- Fixed activities ----------
// Finds other fixed activities that share a day AND overlap in time AND keep the same person busy
// (except the ones allowed to be at the same time). Different people at the same time is always fine.
// Returns clear messages like "🦸‍♂️ Dad is busy twice on Monday: Gym (9am–10:30am) and Math with Bana (9:30am–10:15am)".
function findFixedOverlaps(act, ignoreId) {
  const a = { ...act, start: toMin(act.start), end: endMin(act.start, act.end) }, mine = peopleOf(act), found = [];
  for (const other of data.fixed) {
    if (other.id === ignoreId || act.overlapWith.includes(other.id) || actEnded(other) || other.allDay) continue;
    const both = peopleOf(other).filter(p => mine.includes(p));
    if (!both.length) continue;                                     // different people: no problem
    const b = { ...other, start: toMin(other.start), end: endMin(other.start, other.end) };
    if (!(a.start < b.end && b.start < a.end)) continue;           // times don't touch: no problem
    const days = act.days.filter(d => other.days.includes(d));
    if (!days.length) continue;                                     // different days: no problem
    both.forEach(p => found.push(busyTwice(p, a, b, "on " + days.map(d => DAYS[d]).join(", "))));
  }
  return found;
}
// ⭐ v196 (Broo2a): the other FIXED activities a new/changed one clashes with → [{ other, days: the shared weekdays }]
function fixedClashes(act, ignoreId) {
  const s = toMin(act.start), e = endMin(act.start, act.end), mine = peopleOf(act);
  return data.fixed.filter(o => o.id !== ignoreId && !actEnded(o) && !o.allDay && !act.overlapWith.includes(o.id) && peopleOf(o).some(p => mine.includes(p))
    && s < endMin(o.start, o.end) && toMin(o.start) < e && act.days.some(d => o.days.includes(d)))
    .map(other => ({ other, days: act.days.filter(d => other.days.includes(d)) }));
}
let fxWinPending = false;   // ⭐ "Use this one" was tapped: the clashing fixed activities make room
function fxWinNow() { fxWinPending = true; $("fxAdd").click(); }

// ⭐ The Type picker (📚 Study · ⚽ Activity · 🌱 Habit · 🗂️ Other = non-scored). New: "Activity" ("Other" while the name has "school"),
// until you pick one yourself; editing: its saved type.
const typeTouched = { fx: false, fl: false };
function fillTypeSelect(k) {   // (🏷️ v213 the family's own types too)
  $(k + "Type").innerHTML = allActTypes().map(([key, e, w]) => `<option value="${safe(key)}">${safe(e)} ${safe(w)}${isScoredType(key) ? "" : " (non-scored)"}</option>`).join("");
}
["fx", "fl"].forEach(k => {
  fillTypeSelect(k);
  $(k + "Type").value = "activity";
  $(k + "Type").addEventListener("change", () => { typeTouched[k] = true; });
  $(k + "Name").addEventListener("input", () => { if (!typeTouched[k]) { $(k + "Type").value = defaultActType({ name: $(k + "Name").value }); typeTiles(k); } });
});
const pickedType = k => ACT_TYPE_KEYS.includes($(k + "Type").value) ? $(k + "Type").value : "activity";

$("fxAdd").onclick = () => {
  const users = pickedWho("fx");
  const name = $("fxName").value.trim(), type = pickedType("fx");
  const days = [...$("fxDays").querySelectorAll("input:checked")].map(c => Number(c.value));
  const start = $("fxStart").value, end = $("fxEnd").value;
  const help = pickedHelp("fx"), helper = help.helper || "";   // (🤝 · 📚)
  const getReady = Number($("fxReady").value) || 0, breakAfter = Number($("fxBreak").value) || 0;
  const old = editingFixed ? data.fixed.find(f => f.id === editingFixed) : null;
  if (old && !canEdit(old)) return;
  // Only Dad changes the "together" list; kids keep what it was.
  let overlapWith = isParentId(me) ? [...$("fxOverlapList").querySelectorAll("input:checked")].map(c => c.value) : (old ? old.overlapWith : []);
  // School never goes together with lessons
  if (isSchoolName(name)) overlapWith = overlapWith.filter(id => !data.flexible.some(f => f.id === id));
  if (!name) return $("fxErr").textContent = "Please type a name.";
  if (!users.length) return $("fxErr").textContent = "Tick “Who?” — at least one person.";
  if (!days.length) return $("fxErr").textContent = "Pick at least one day.";
  // 🌙 v289 (Broo2a): an end time earlier than the start = the next day (10 PM – 12:30 AM), at most 12 hours
  if (!start || !end || toMin(end) === toMin(start)) return $("fxErr").textContent = "End time must be after start time.";
  // (📅 v305 Broo2a: an all-day event (00:00–23:59) is longer than 12 hours on purpose: it was refused, so it never saved)
  if (!(qaWeek && qaWeek.allDay) && endMin(start, end) - toMin(start) > 12 * 60) return $("fxErr").textContent = "End time must be after start time (an evening activity may end after midnight).";
  if (help.err) return $("fxErr").textContent = help.err;

  // ⭐ v196: "Use this one" → the new one wins: the other fixed activities lose those days (no days left → deleted)
  const win = fxWinPending; fxWinPending = false;
  if (win) fixedClashes({ days, start, end, overlapWith, users, helper }, editingFixed).forEach(({ other, days: shared }) => {
    if (!canEdit(other)) return;
    const left = other.days.filter(d => !shared.includes(d));
    if (left.length) other.days = left; else deleteActivity(other.id, true, true);
  });
  // Block clashes for the same person: say who is busy twice, and don't save.
  const overlaps = qaWeek && qaWeek.allDay ? [] : findFixedOverlaps({ name, days, start, end, overlapWith, users, helper }, editingFixed);   // (📅 v267 All day: no clash check)
  if (overlaps.length) {
    const tip = "Please change the time or the days"
      + (helper ? `, or pick another parent in “🤝”` : "")
      // (🧭 v342 calendar report: the "Add your Event" form has no "same time as" box, so don't send people looking for it)
      + (isParentId(me) && !(qa && qa.kind) ? ", or tick it in “Can be done at the same time as”." : ".");
    // ⭐ v196: or one tap: this one wins (only when you may change all the others)
    const cl = fixedClashes({ days, start, end, overlapWith, users, helper }, editingFixed);
    const canWin = cl.length && cl.every(c => canEdit(c.other));
    const winTxt = cl.map(c => `${c.days.map(d => DAYS[d]).join(", ")} off “${c.other.name}”`).join(" and ");
    $("fxErr").innerHTML = `Not saved:<ul>${overlaps.map(o => `<li>${safe(o)}</li>`).join("")}</ul>${safe(tip)}`
      + (canWin ? `<div class="fx-win"><button type="button" class="pill" data-fxwin>⭐ Use “${safe(name)}” instead</button>`
        + `<small>This takes ${safe(winTxt)}.</small></div>` : "");
    return;
  }

  // 🙋 v231 (Broo2a): a kid's new or changed activity waits for a parent's ✅ (see askParent)
  if (!isParentId(me)) return askParent("fx", putHelp({ name, days, start, end, overlapWith, users, getReady, breakAfter, type, ...(qaWeek || {}) }, help), old ? old.id : null, resetFixedForm);
  let id = editingFixed;
  if (old) putHelp(Object.assign(old, { name, days, start, end, overlapWith, users, getReady, breakAfter, type }), help);   // update the existing one
  else { id = newId(); data.fixed.push(putHelp({ id, name, days, start, end, overlapWith, users, getReady, breakAfter, type, ...(qaWeek || {}) }, help)); } // add a new one (📅 v267 this week only?)
  if (isParentId(me)) syncPartners(id, overlapWith); // keep it two-way
  resetFixedForm();
  changed();
  draftToast(old ? "✓ Changed" : "✓ Added");
  cardReturn(id);   // (↩️ came from the calendar card: save + back there)
};

// Fill the form with an activity's values so you can change them
// ✏️ 🧭 v267 (Broo2a): editing opens the SAME wizard (wzEdit); the old form is only filled quietly, so every saved detail stays
function startEditFixed(id) { return wzEdit("fx", id); }
function startEditFlex(id) { return wzEdit("fl", id); }
function formEditFixed(id, quiet) {
  const f = data.fixed.find(x => x.id === id);
  if (!f || !canEdit(f)) return;
  editingFixed = id;
  $("fxName").value = f.name;
  $("fxType").value = actTypeOf(f); typeTouched.fx = true; typeTiles("fx");
  $("fxDays").querySelectorAll("input").forEach(c => c.checked = f.days.includes(Number(c.value)));
  $("fxStart").value = f.start;
  $("fxEnd").value = f.end;
  $("fxReady").value = String(f.getReady || 0);
  $("fxBreak").value = String(f.breakAfter || 0);
  padTouched.fx = true;   // editing: keep its saved times
  drawWho("fx", f.users);
  drawStudy("fx", { subjectIds: subjectIdsOf(f), studyMode: f.studyMode || "sole", helper: f.helper || "" });
  $("fxFormTitle").textContent = `✏️ Edit: ${f.name}`;
  $("fxDel").hidden = false; $("fxDel").dataset.delFixed = id;   // (🗑️ goes through the usual delete: same rules as before)
  $("fxErr").textContent = "";
  if (quiet) return drawPickList("fxOverlapList", editingFixed, f.overlapWith);
  addOpen.fx = true; addWho = null; drawAddSections();
  $("fxForm").hidden = false;
  drawFixedList();
  drawPickList("fxOverlapList", editingFixed, f.overlapWith);
  $("fxName").focus();
}
// Put the form back to "add new" mode
function resetFixedForm() {
  editingFixed = null;
  $("fxName").value = "";
  $("fxType").value = "activity"; typeTouched.fx = false; typeTiles("fx");
  $("fxDays").querySelectorAll("input").forEach(c => c.checked = Number(c.value) < 5); // Mon–Fri
  $("fxStart").value = "07:30";
  $("fxEnd").value = "14:00";
  padTouched.fx = false;
  fillPads("fx");          // automatic times (the name is empty now → 5 min before)
  drawWho("fx", newFormWho());
  drawStudy("fx", { subjectIds: [], studyMode: "sole", helper: "" });
  $("fxFormTitle").textContent = "➕ New fixed activity";
  $("fxDel").hidden = true; delete $("fxDel").dataset.delFixed;
  $("fxForm").hidden = true;   // (the form shows only after ➕ New or a tap on a row)
  $("fxErr").textContent = "";
  drawFixedList();
  drawPickList("fxOverlapList", null, []);
}
$("fxCancel").onclick = resetFixedForm;

// 📌 v295 (Broo2a bug 8): an event's days in the lists: "↻ Mon, Wed · 4pm–5pm" every week; one on dates = only its time
// (its "📅 only Thu 10" is added by addRowHtml) · "all day"
function fixedWhenText(f) {
  const time = f.allDay ? "all day" : showSpan(toMin(f.start), endMin(f.start, f.end));
  return f.dates && f.dates.length ? time : `↻ ${f.days.map(d => SHORT[d]).join(", ")} · ${time}`;
}
function drawFixedList() {
  const mine = listFor(data.fixed);
  $("fxList").innerHTML = mine.length ? mine.map(f => addRowHtml(f, "fixed", f.id === editingFixed,
      fixedWhenText(f))).join("")
    : `<li class="empty">Nothing here yet.</li>`;
  drawPickList("fxOverlapList", editingFixed); // refresh the checklist too (keeps your current ticks)
  if ($("fxCount")) $("fxCount").textContent = `(${mine.length})`;
}

// ---------- Flexible activities ----------
$("flAdd").onclick = () => {
  const users = pickedWho("fl");
  const name = $("flName").value.trim(), type = pickedType("fl");
  const duration = Number($("flDur").value);
  const times = Number($("flTimes").value);
  const help = pickedHelp("fl");   // (🤝 · 📚)
  const getReady = Number($("flReady").value) || 0, breakAfter = Number($("flBreak").value) || 0;
  const old = editingFlex ? data.flexible.find(f => f.id === editingFlex) : null;
  if (old && !canEdit(old)) return;
  // (School never goes together with lessons)
  const overlapWith = (isParentId(me) ? [...$("flOverlapList").querySelectorAll("input:checked")].map(c => c.value) : (old ? old.overlapWith : []))
    .filter(id => !data.fixed.some(f => f.id === id && isSchoolName(f.name)));
  if (!name) return $("flErr").textContent = "Please type a name.";
  if (!users.length) return $("flErr").textContent = "Tick “Who?” — at least one person.";
  if (!(duration >= 5)) return $("flErr").textContent = "It should be at least 5 minutes.";
  const twiceDay = $("flTwiceDay").checked, maxTimes = DAYS.length * (twiceDay ? 2 : 1);   // (2️⃣ v181: twice a day → up to 14)
  if (!(times >= 1 && times <= maxTimes)) return $("flErr").textContent = `Times per week must be 1 to ${maxTimes}${twiceDay ? "" : " (tick “Can be twice a day” for more)"}.`;
  // "Only between": both times or none; the time must be long enough for the activity
  const from = $("flFrom").value, to = $("flTo").value;
  if (!from !== !to) return $("flErr").textContent = "“Only between”: pick both times, or tap ✕ Any time.";
  if (from && toMin(to) <= toMin(from)) return $("flErr").textContent = "“Only between”: the second time must be after the first.";
  if (from && toMin(to) - toMin(from) < duration)
    return $("flErr").textContent = `“Only between” is only ${showDuration(toMin(to) - toMin(from))}, but ${name} takes ${showDuration(duration)}.`;
  const between = from ? { from, to } : null;
  if (help.err) return $("flErr").textContent = help.err;
  const twice = $("flTwice").checked;   // (2️⃣ off = never twice on one day)
  const onDays = flDaysPicked().length < 7 ? flDaysPicked() : [];   // (📅 v262 none or all = any day)
  if (onDays.length && times > onDays.length * (twiceDay ? 2 : 1))
    return $("flErr").textContent = `You picked ${onDays.length} day${onDays.length > 1 ? "s" : ""}, but ${times} times a week. Pick more days or fewer times.`;

  if (!isParentId(me)) return askParent("fl", putHelp({ name, duration, times, overlapWith, users, getReady, breakAfter, type, ...(qaWeek || {}), ...(between ? { between } : {}), ...(onDays.length ? { onDays } : {}),
    ...(twice ? {} : { twice: false }), ...(twiceDay ? { twiceDay: true } : {}) }, help), old ? old.id : null, resetFlexForm);   // (🙋 v231 a kid asks first)
  let id = editingFlex;
  if (old) {                                                                       // update the existing one
    putHelp(Object.assign(old, { name, duration, times, overlapWith, users, getReady, breakAfter, type }), help);
    if (between) old.between = between; else delete old.between;
    if (twice) delete old.twice; else old.twice = false;
    if (twiceDay) old.twiceDay = true; else delete old.twiceDay;
    if (onDays.length) old.onDays = onDays; else delete old.onDays;
  } else {                                                                         // add a new one
    id = newId();
    data.flexible.push(putHelp({ id, name, duration, times, overlapWith, users, getReady, breakAfter, type, ...(qaWeek || {}), ...(between ? { between } : {}), ...(onDays.length ? { onDays } : {}), ...(twice ? {} : { twice: false }), ...(twiceDay ? { twiceDay: true } : {}) }, help));
  }
  if (isParentId(me)) syncPartners(id, overlapWith); // keep it two-way
  resetFlexForm();
  changed();
  draftToast(old ? "✓ Changed" : "✓ Added");
  cardReturn(id);   // (↩️ came from the calendar card: save + back there)
};

function formEditFlex(id, quiet) {
  const f = data.flexible.find(x => x.id === baseActId(id));
  if (!f || !canEdit(f)) return;
  editingFlex = id;
  $("flName").value = f.name;
  $("flType").value = actTypeOf(f); typeTouched.fl = true; typeTiles("fl");
  $("flDur").value = f.duration;
  $("flTimes").value = f.times;
  $("flTwice").checked = f.twice !== false;
  $("flTwiceDay").checked = f.twiceDay === true; $("flTimes").max = f.twiceDay ? 14 : 7;
  flDaysSet(f.onDays);
  $("flReady").value = String(f.getReady || 0);
  $("flBreak").value = String(f.breakAfter || 0);
  $("flFrom").value = f.between ? f.between.from : "";
  $("flTo").value = f.between ? f.between.to : "";
  padTouched.fl = true;   // editing: keep its saved times
  drawWho("fl", f.users);
  drawStudy("fl", { subjectIds: subjectIdsOf(f), studyMode: f.studyMode || "sole", helper: f.helper || "" });
  $("flFormTitle").textContent = `✏️ Edit: ${f.name}`;
  $("flDel").hidden = false; $("flDel").dataset.delFlex = id;   // (🗑️ goes through the usual delete: same rules as before)
  $("flErr").textContent = "";
  if (quiet) return drawPickList("flOverlapList", editingFlex, f.overlapWith);
  addOpen.fl = true; addWho = null; drawAddSections();
  $("flForm").hidden = false;
  drawFlexibleList();
  drawPickList("flOverlapList", editingFlex, f.overlapWith);
  $("flName").focus();
}
function resetFlexForm() {
  editingFlex = null;
  $("flName").value = "";
  $("flType").value = "activity"; typeTouched.fl = false; typeTiles("fl");
  $("flDur").value = 45;
  $("flTimes").value = 3;
  $("flTwice").checked = true;
  $("flTwiceDay").checked = false; $("flTimes").max = 7;
  flDaysSet([]);   // (📅 any day)
  $("flFrom").value = $("flTo").value = "";   // any free time
  padTouched.fl = false;
  fillPads("fl");          // automatic times
  drawWho("fl", newFormWho());
  drawStudy("fl", { subjectIds: [], studyMode: "sole", helper: "" });
  $("flFormTitle").textContent = "➕ New flexible activity";
  $("flDel").hidden = true; delete $("flDel").dataset.delFlex;
  $("flForm").hidden = true;   // (the form shows only after ➕ New or a tap on a row)
  $("flErr").textContent = "";
  drawFlexibleList();
  drawPickList("flOverlapList", null, []);
}
$("flCancel").onclick = resetFlexForm;
$("flAnyTime").onclick = () => { $("flFrom").value = $("flTo").value = ""; };

function drawFlexibleList() {
  const mine = listFor(data.flexible);
  $("flList").innerHTML = mine.length ? mine.map(f => addRowHtml(f, "flex", f.id === editingFlex,
      `${f.duration} min × ${f.times} a week${f.onDays ? ` · 📅 ${daysText(f.onDays)}` : ""}${f.between ? ` · 🕓 ${betweenText(f.between)}` : ""}`)).join("")
    : `<li class="empty">Nothing here yet.</li>`;
  drawPickList("flOverlapList", editingFlex);
  if ($("flCount")) $("flCount").textContent = `(${mine.length})`;
}

// ---------- Routines (Dad only) ----------
// Quick-add buttons: tap one, then pick only the time, the days and who.
$("rtQuick").innerHTML = ROUTINE_PRESETS.map((r, i) =>
  `<button class="rt-btn" data-rtnew="${i}"><span class="rt9-ic" aria-hidden="true">${r.emoji}</span><span class="rt9-t"><b>${r.name}</b><small>${r.duration} min</small></span></button>`).join("")
  + `<button class="rt-btn rt9-custom" data-rtnew="custom">+ Custom</button>`;   // (🎨 v285 Broo2a's theme: 2 tiles a row, round icon, minutes pill)
$("rtDays").innerHTML = SHORT.map((d, i) => `<label><input type="checkbox" value="${i}" checked><span>${d}</span></label>`).join("");

let editingRoutine = null;  // which routine is being changed (null = adding a new one)
let rtPreset = null;        // the quick-add button that was tapped (null = Custom: also asks name, emoji and minutes)

// Opens the little form, for a quick-add button (preset), Custom (nothing), or an existing routine
function openRoutineForm(preset, routine) {
  editingRoutine = routine ? routine.id : null;
  const custom = routine ? routine.custom : !preset;
  const src = routine || preset || { name: "", emoji: "", duration: 20, start: "07:00" };
  rtPreset = custom ? null : { name: src.name, emoji: src.emoji, duration: src.duration };
  $("rtCustomRow").hidden = !custom;
  $("rtName").value = custom ? src.name : "";
  $("rtEmoji").value = custom ? src.emoji : "";
  $("rtDur").value = src.duration;
  $("rtStart").value = src.start;
  $("rtDays").querySelectorAll("input").forEach(c => c.checked = routine ? routine.days.includes(Number(c.value)) : true);
  drawWho("rt", routine ? routine.users : data.users.map(u => u.id));   // new routines: everyone
  $("rtTitle").textContent = custom ? (routine ? "✏️ Change routine" : "➕ New routine") : `${src.emoji} ${src.name} · ${src.duration} min`;
  $("rtAdd").textContent = "💾 Save";
  $("rtDel").hidden = !routine;   // (🗑️ only when changing one: the usual delete)
  if (routine) $("rtDel").dataset.delRt = routine.id; else delete $("rtDel").dataset.delRt;
  $("rtErr").textContent = "";
  addOpen.rt = true; drawAddSections();
  $("rtQuick").querySelectorAll(".rt-btn").forEach(b => b.classList.toggle("on", !routine && (preset ? ROUTINE_PRESETS[Number(b.dataset.rtnew)] === preset : b.dataset.rtnew === "custom")));
  $("rtForm").hidden = false;
  drawRoutineList();
  (custom ? $("rtName") : $("rtStart")).focus();
}
function closeRoutineForm() {
  editingRoutine = null;
  $("rtQuick").querySelectorAll(".rt-btn.on").forEach(b => b.classList.remove("on"));
  $("rtForm").hidden = true;
  drawRoutineList();
}
$("rtCancel").onclick = closeRoutineForm;

$("rtAdd").onclick = e => {
  if (!isParentId(me)) return;
  const custom = !rtPreset;
  const name = custom ? $("rtName").value.trim().slice(0, 30) : rtPreset.name;
  const emoji = custom ? ($("rtEmoji").value.trim().slice(0, 8) || "⏰") : rtPreset.emoji;
  const duration = custom ? Math.round(Number($("rtDur").value)) : rtPreset.duration;
  const start = $("rtStart").value;
  const days = [...$("rtDays").querySelectorAll("input:checked")].map(c => Number(c.value));
  const users = [...$("rtWho").querySelectorAll("input:checked")].map(c => c.value);
  if (!name) return $("rtErr").textContent = "Please type a name.";
  if (!(duration >= 5 && duration <= 600)) return $("rtErr").textContent = "Minutes must be 5 to 600.";
  if (!start) return $("rtErr").textContent = "Please pick a time.";
  if (toMin(start) + duration > 24 * 60) return $("rtErr").textContent = "It must end before midnight.";
  if (!days.length) return $("rtErr").textContent = "Pick at least one day.";
  if (!users.length) return $("rtErr").textContent = "Tick “Who?” — at least one person.";
  if (!(e && e.sure)) {   // (🌙 v295 Broo2a bug 52: before the day starts → a reminder, not a block)
    const warn = timeWarnText(name, toMin(start), toMin(start) + duration, days, users, false);
    if (warn) return qePop("🌙 Just checking", `${safe(warn)} It won't show on the calendar before then. Save anyway?`,
      [["💾 Save anyway", () => $("rtAdd").onclick({ sure: true }), "primary"], ["⏰ Change time", null]]);
  }
  const old = editingRoutine ? data.routines.find(r => r.id === editingRoutine) : null;
  if (old) Object.assign(old, { name, emoji, duration, start, days, users });
  else data.routines.push({ id: newId(), name, emoji, duration, start, days, users, custom });
  closeRoutineForm();
  changed();
  draftToast(old ? "✓ Changed" : `✓ ${emoji} ${name} added`);
};

function drawRoutineList() {
  const list = [...data.routines].sort((a, b) => toMin(a.start) - toMin(b.start));
  $("rtList").innerHTML = list.length ? list.map(r => {
    const s = toMin(r.start);
    return `<li class="${r.id === editingRoutine ? "editing" : ""}"><button class="add-row" data-edit-rt="${r.id}" aria-label="Edit ${safe(r.name)}">
      <span class="what">${safe(r.emoji)} ${safe(r.name)}<small>${isEveryone(r.users) ? "Everyone" : facesOf(r.users)} · ${daysText(r.days)} · ${showSpan(s, s + r.duration)}</small></span>
      <span class="add-go" aria-hidden="true">✏️</span></button></li>`;
  }).join("") : `<li class="empty">No routines yet. Tap a button above to add one.</li>`;
  if ($("rtCount")) $("rtCount").textContent = `(${data.routines.length})`;
}
async function deleteRoutine(id) {
  const r = data.routines.find(x => x.id === id);
  if (!r || !isParentId(me) || !await askSure(`Delete the routine “${r.name}”?`)) return;
  data.routines = data.routines.filter(x => x.id !== id);
  if (editingRoutine === id) closeRoutineForm();
  changed();
}

async function deleteActivity(id, isFixedOne, asked) {
  const list = isFixedOne ? data.fixed : data.flexible;
  const act = list.find(a => a.id === id);
  if (!act || !canEdit(act)) return;
  // 🙋 v231 (Broo2a): a kid asks to delete too (a parent's ✅ Yes deletes it)
  if (!isParentId(me)) return await askSure(`Ask Mum or Dad to delete “${act.name}”?`) ? askParent(isFixedOne ? "fx" : "fl", JSON.parse(JSON.stringify(act)), id, () => {}, true) : undefined;
  if (!asked && !await askSure(`Delete “${act.name}”?`)) return;   // (⚡ the card's Quick edit asked already)
  // 📅 Its items on the days that are gone (and today) stay as history: they remember its name, people and type
  // (today's ones that haven't started and aren't ticked are taken out when the week is planned again, see makePlan)
  if (hasPlan()) Object.entries(data.plan.dates).forEach(([ds, day]) => ds <= todayYmd() && day.items.forEach(it => {
    if (baseActId(it.actId) === id && !!it.fixed === !!isFixedOne) it.gone = { name: act.name, users: [...act.users], people: peopleOf(act), type: actTypeOf(act) };
  }));
  if (isFixedOne) data.fixed = data.fixed.filter(f => f.id !== id);
  else data.flexible = data.flexible.filter(f => f.id !== id);
  allActs().forEach(a => a.overlapWith = a.overlapWith.filter(x => x !== id)); // remove it from other checklists
  if (editingFixed === id) resetFixedForm();
  if (editingFlex === id) resetFlexForm();
  changed();
  return true;
}
// 🗑️ v342 (calendar report, 31 Dec): a parent's Delete in Events is kept at once, like Delete in the calendar pop-up
// (it used to wait for the Save bar, so a deleted event came back after a refresh). → true when it was deleted
async function deleteNowSaved(id, isFixedOne) {
  if (!await deleteActivity(id, isFixedOne, false) || !isParentId(me)) return false;   // (🙋 a kid only asked a parent)
  saveChanges();   // (the "Delete?" box already said 🗑️ Deleted)
  return true;
}

// =====================================================================
//  THE PLANNER — this is where the week gets built (for everyone together)
// =====================================================================

// How many minutes these activities take together.
// If two of them share the same hour, that hour is counted only once.
function busyMinutes(items) {
  const pieces = items.map(it => [it.start, it.end]).sort((x, y) => x[0] - y[0]);
  let total = 0, curStart = null, curEnd = null;
  for (const [a, b] of pieces) {
    if (curEnd === null || a > curEnd) {          // a new separate busy block
      if (curEnd !== null) total += curEnd - curStart;
      curStart = a; curEnd = b;
    } else curEnd = Math.max(curEnd, b);           // overlaps the current block: make it longer
  }
  if (curEnd !== null) total += curEnd - curStart;
  return total;
}
const totalLength = pieces => pieces.reduce((sum, [s, e]) => sum + e - s, 0);

// Cuts busy blocks out of a time window and returns the pieces that are left.
// Example: window 8am–9pm, busy 7pm–7:30pm → [8am–7pm, 7:30pm–9pm]
function cutOut([ws, we], busy) {
  let pieces = [[ws, we]];
  for (const [bs, be] of busy) {
    pieces = pieces.flatMap(([s, e]) => (be <= s || bs >= e) ? [[s, e]]
      : [[s, Math.min(bs, e)], [Math.max(be, s), e]].filter(([a, b]) => b > a));
  }
  return pieces;
}

// Day i's hours from "My day": that day's own start and end (Monday … Sunday), or (older settings) the day / weekend hours.
// The planner never places anything before the start or after the end, and the calendar shows only that time.
function dayWindow(i) {
  const m = data.myDay;
  if (m.days && m.days[i]) return [toMin(m.days[i].start), toMin(m.days[i].end)];
  const weekend = i >= 5 && m.weekendOwn;
  return [toMin(weekend ? m.weekendStart : m.start), toMin(weekend ? m.weekendEnd : m.end)];
}

// The free time of one person on day i: the day minus the fixed activities that keep them busy.
// A fixed activity you allowed to share time with one of their flexible activities still counts as free.
function freeFor(i, person, ymd) {
  // (🏫 v336: on a school day off, School (and events that stop then) don't block: the same as the planner)
  // A kid's fixed activities (like School) always block the kid. Only a parent's can be shared with a lesson they allowed.
  const blocks = f => !isParentId(person) ||!f.overlapWith.some(id => data.flexible.some(x => x.id === id && peopleOf(x).includes(person)));
  const busy = data.fixed.filter(f => f.days.includes(i) && (ymd ? actOnDate(f, ymd) && !offStops(f, ymd) : !actEnded(f)) && peopleOf(f).includes(person) && blocks(f))
    .map(f => [toMin(f.start), endMin(f.start, f.end)]);
  routinesOn(i).filter(r => r.users.includes(person)).forEach(r => busy.push([r.start, r.end]));  // routines aren't free time
  const bed = bedUsual(person, i); if (bed != null) busy.push([bed, 24 * 60]);   // 🌙 after bedtime: no free time
  return cutOut(dayWindow(i), busy);
}

// =====================================================================
//  ROUTINES: eating, shower, getting ready … They keep their people busy (no lessons on top), but no points.
// =====================================================================
// (The quick-add buttons are in ROUTINE_PRESETS at the top.)
// Every routine strip on day i (0 = Monday), with times in minutes:
// the routines, plus a "🎒 Get ready" strip before each fixed activity that has "Get ready before".
function routinesOn(i) {
  const list = data.routines.filter(r => r.days.includes(i)).map(r => {
    const s = toMin(r.start);
    return { routine: true, id: r.id, name: r.name, emoji: r.emoji, start: s, end: s + r.duration, users: r.users };
  });
  data.fixed.filter(f => f.days.includes(i)).forEach(f => list.push(...padsFor(f, toMin(f.start), endMin(f.start, f.end))));
  return list.sort((a, b) => a.start - b.start);
}

// =====================================================================
//  🕌 PRAYER TIMES: worked out on this device (no internet needed) with the adhan library,
//  Dubai method, Shafi madhab, at the family's place from Settings (Al Barsha, Dubai by default).
//  Each prayer is a thin 🕌 line with its time, ON TOP of the calendar: it never blocks anything,
//  and "Plan my week" ignores it. Inside an activity when one is happening then.
//  Each person chooses for themselves (showPrayer on the person, the same on all their devices).
//  Someone who said No never sees prayer times or reminders.
// =====================================================================
const prayerCache = {};   // "date|lat|lng" → [{ key, name, start }] (so it's worked out once per day)
// The 5 times on a date, in minutes since midnight on this device's clock ([] if the library isn't loaded)
function prayerTimes(dt) {
  const p = data.prayer, key = `${ymd(dt)}|${p.lat}|${p.lng}`;
  if (prayerCache[key]) return prayerCache[key];
  if (typeof adhan === "undefined") return [];   // (not loaded: no internet the very first time) — try again next time
  try {
    const params = adhan.CalculationMethod.Dubai();
    params.madhab = adhan.Madhab.Shafi;
    const t = new adhan.PrayerTimes(new adhan.Coordinates(p.lat, p.lng), new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()), params);
    return prayerCache[key] = PRAYERS_LIST.map(([k, name]) => ({ key: k, name, start: t[k].getHours() * 60 + t[k].getMinutes() }))
      .filter(x => Number.isFinite(x.start));
  } catch (e) { console.warn("Prayer times:", e); return []; }
}
// Does the person using the app want to see prayer times? (Only a clear Yes: not asked yet / No = no.)
const seesPrayer = () => exists(me) && userById(me).showPrayer === true;
// The prayer lines on a date ("2026-10-23"), for the person using the app
function prayersOn(ds) { return feat("prayer") && seesPrayer() ? prayerTimes(fromYmd(ds)) : []; }   // (⚙️ off: no prayer lines)
// The thin line: "🕌 Asr 3:42 PM"
const prayLineHtml = (p, inside) => `<span class="k-pray ${inside ? "in" : ""}" title="🕌 ${p.name} ${clock(p.start, true)}${inside ? " (during this)" : ""}">🕌 ${p.name} ${clock(p.start, true)}</span>`;
// "Fajr 4:58 AM · Dhuhr 11:32 AM …" for today (Settings)
function prayerTodayText() {
  const list = prayerTimes(new Date());
  return list.length ? list.map(x => `${x.name} ${clock(x.start, true)}`).join(" · ") : "⚠ Prayer times aren't loaded yet. Connect to the internet once.";
}
// 🔔 "🕌 Time for Asr": while the app is open, once per prayer per day on this device (only for people who want it)
const PRAYER_SEEN = SAVE_KEY + ".prayerSeen";
function checkPrayerReminder() {
  if (!seesPrayer() || userById(me).prayerRemind === false) return;
  const now = new Date(), min = now.getHours() * 60 + now.getMinutes();
  const due = prayerTimes(now).find(x => min >= x.start && min < x.start + PRAYER_MIN);
  if (!due) return;
  const key = `${ymd(now)}|${due.key}`;
  let seen = "";
  try { seen = localStorage.getItem(PRAYER_SEEN) || ""; } catch (e) {}
  if (seen === key) return;
  try { localStorage.setItem(PRAYER_SEEN, key); } catch (e) {}
  toast(`🕌 Time for ${due.name}`, 8000);
}
setInterval(checkPrayerReminder, 30 * 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkPrayerReminder(); });
// The thin strips around an activity: "🎒 Get ready" before it and "☕ Break" after it (no points).
// They keep the activity's people busy (and Bro2a too if it needs him). Used for fixed AND flexible activities.
function padsFor(act, start, end) {
  const pads = [], people = peopleOf(act);
  if (act.getReady) pads.push({ routine: true, pad: true, id: `ready-${act.id}-${start}`, name: "Get ready", emoji: "🎒",
                                start: Math.max(0, start - act.getReady), end: start, users: people, before: act.name });
  if (act.breakAfter) pads.push({ routine: true, pad: true, id: `break-${act.id}-${end}`, name: "Break", emoji: "☕",
                                  start: end, end: Math.min(24 * 60, end + act.breakAfter), users: people, after: act.name });
  return pads;
}
// The strips to draw. person = only that person's (null = everyone's).
// The same routine at the same time for several people becomes ONE strip (e.g. Lunch for everyone).
function routineStrips(list, person) {
  const strips = [];
  for (const r of list) {
    if (person && !r.users.includes(person)) continue;
    const same = strips.find(s => s.name === r.name && s.start === r.start && s.end === r.end);
    if (same) same.users = data.users.map(u => u.id).filter(id => same.users.includes(id) || r.users.includes(id));
    else strips.push({ ...r });
  }
  return strips;
}
const isEveryone = ids => data.users.every(u => ids.includes(u.id));
// "Every day", "Mon–Fri", "Sat, Sun", "Mon, Wed, Fri"
function daysText(days) {
  const key = [...days].sort().join();
  return key === "0,1,2,3,4,5,6" ? "Every day" : key === "0,1,2,3,4" ? "Mon–Fri" : [...days].sort().map(d => SHORT[d]).join(", ");
}

// Can this activity go on this day from "start" to "end"?
// Only activities that keep the SAME person busy matter (its owner, and Dad if it needs Dad).
// mode "empty"   → those people must be completely free then.
// mode "share"   → it may share time, but only with activities you ticked in its
//                  "Can be done at the same time as" list, and nobody is in more than the max at once.
// mode "onFixed" → like "share", but it MUST be on top of a fixed activity you picked.
function fitsAt(day, start, end, act, mode) {
  // Must be inside "My day". Fixed activities are in day.items, so the checks below keep it
  // out of them — unless it's allowed to share with that fixed activity. So it only lands in free time.
  if (!day.window || start < day.window[0] || end > day.window[1]) return false;
  // "Only between": the activity itself must be inside its time (its get ready / break may stick out)
  if (act.lo != null && (start < act.lo || end > act.hi)) return false;
  const people = peopleOf(act);
  // 🌙 never after one of its people's bedtime
  if (day.date && people.some(p => { const b = bedMin(p, day.date); return b != null && end > b; })) return false;
  const touching = day.items.filter(it => it.start < end && start < it.end && it.people.some(p => people.includes(p)));
  // Kids can't do anything while they're at School (or in another fixed activity of theirs):
  // a kid's fixed activity always blocks that kid, even if "can be done at the same time" was ticked.
  if (touching.some(it => it.fixed && !it.routine && it.people.some(p => !isParentId(p) && people.includes(p)))) return false;
  if (mode === "onFixed" && !touching.some(it => it.fixed)) return false; // not on top of a fixed one
  if (!touching.length) return true;                                  // those people are free: fits
  if (mode === "empty") return false;
  // Every activity already at that time must be on this activity's list.
  if (touching.some(it => !act.overlapWith.includes(it.actId))) return false;
  // Check every moment where the number of activities could change, for each person.
  const moments = [start, ...touching.map(it => it.start).filter(t => t > start && t < end)];
  return moments.every(t => people.every(p =>
    1 + touching.filter(it => it.people.includes(p) && it.start <= t && t < it.end).length <= data.maxTogether));
}

// Find the earliest start time on this day where the activity fits.
// (This packs things tightly so as much as possible fits. spreadDay below then spaces them out.)
// Good places to try: the start of the day, the start or end of other activities,
// and "finish exactly when another activity ends".
function earliestStart(day, act, mode) {
  if (!day.window) return null;
  const tries = [day.window[0], ...(act.lo != null ? [act.lo] : []), ...day.items.flatMap(it => [it.start, it.end, it.end - act.duration])]
    .filter(t => t >= day.window[0])
    .sort((a, b) => a - b);
  for (const t of tries) if (fitsAt(day, t, t + act.duration, act, mode)) return t;
  return null;
}

// After the week is planned, this packs each day's flexible activities CLOSE TOGETHER (v203, Broo2a: no big holes):
// each one moves to the earliest time when all its people are free, with a 10-minute break after the activity before it,
// so the free time is one block at the end of the day instead of gaps in the middle.
// It only moves activities that don't share time with anything, and only to times when all their people are free,
// so no rule can be broken by moving them. "Only between" (it.lo / it.hi) and 🌙 bedtime are kept.
const PACK_BREAK = 10;   // minutes between two flexible activities of the same person
function spreadDay(day) {
  if (!day.window) return;
  const shares = (a, b) => a.people.some(p => b.people.includes(p));
  const overlaps = (a, b) => a.start < b.end && b.start < a.end;
  // (📌 pinned activities stay exactly where Bro2a put them)
  const movable = day.items.filter(it => !it.fixed && !it.pinned && !it.kept && !day.items.some(o => o !== it && shares(it, o) && overlaps(it, o)));
  for (let pass = 0; pass < 3; pass++) {
    for (const it of [...movable].sort((a, b) => a.start - b.start)) {
      const len = it.end - it.start;
      const ws = it.lo != null ? Math.max(day.window[0], it.lo) : day.window[0];
      const beds = it.people.map(p => bedMin(p, day.date)).filter(b => b != null);   // (🌙 not after bedtime)
      const we = Math.min(it.hi != null ? Math.min(day.window[1], it.hi) : day.window[1], ...beds);
      const others = day.items.filter(o => o !== it && shares(it, o));
      // Can it start at s? No clash, and a break from the flexible activities next to it (fixed ones have their own get ready / break)
      const ok = s => {
        const e = s + len;
        if (s < ws || e > we) return false;
        return others.every(o => {
          const gap = o.fixed ? 0 : baseActId(o.actId) === baseActId(it.actId) ? 60 : PACK_BREAK;   // (2️⃣ its own 2nd session: an hour away)
          return o.end + gap <= s || e + gap <= o.start;
        });
      };
      for (let s = Math.ceil(ws / 5) * 5; s + len <= we; s += 5) {   // (every 5 minutes: tidy times; the earliest place with a break)
        if (ok(s)) { it.start = s; it.end = s + len; break; }
      }
    }
  }
}

// 📅 The plan is by date, for a ROLLING window: today + the next 6 days (days[0] = today … days[6]). Days before today never change.
// mode "replan" (💾 Save, ✨ Plan my week, "redo"): today keeps what it has and only gets new things AFTER now (Dubai time);
//      tomorrow … today+6 are planned again (📌 pins stay on their date). No saved plan yet (or "redo"): from now on.
// mode "roll" (a new day, on a parent's device): only the dates that just came into the window are planned; the rest stays as it is.
// mode "fresh" (🔄 Make a new plan): like "replan", but today's flexible items that haven't started, aren't ticked and aren't 📌 pinned
//      are planned again too (from now). Fixed activities, ticked items and 📌 one-day events stay.
// mode "fill" (📌 a one-day event moved some items away): everything saved stays; only what's missing is placed again, from now on.
// A deleted activity's items stay on the days that are gone, and today if they started or were ticked (history).
// Fixed activities and routines go by weekday (a Monday activity is on every Monday date).
// 📌 One-day events keep their people busy (nothing is planned on top), and an activity "removed for that day" isn't put back on that date.
// 📅 v262 (Broo2a): may the planner put this flexible activity on that date? Picked days ("Which days?") = only those, even a
// 🛌 rest day (the parent chose it). None picked = any day except a rest day.
function onDayOk(act, ymd) {
  const wd = weekdayOf(ymd);
  if (!actOnDate(act, ymd)) return false;   // (📅 v267 made for one week only: not on other dates)
  return Array.isArray(act.onDays) && act.onDays.length ? act.onDays.includes(wd) : !isRestDay(ymd);
}
// 🏫 v268 a school day off (School calendar): may this study event go on that day for its kids? "rest" = no study that day,
// "light" = only one study session that day (none there yet), "normal" = yes
function offStudyBlocked(act, day) {
  if (act && act.offStop === true && schoolBreakOn(day.date)) return true;   // (🏫 v311 ☑ stops on school days off)
  if (!act || defaultActType(act) !== "study" || !schoolOffDay(day.date)) return false;
  const isStudy = it => { const a = !it.fixed && data.flexible.find(f => f.id === baseActId(it.actId)); return !!a && defaultActType(a) === "study"; };
  return (act.users || []).filter(k => exists(k) && !isParentId(k)).some(k => { const m = schoolOffMode(k);
    return m === "rest" || (m === "light" && day.items.some(it => (it.people || []).includes(k) && isStudy(it))); });
}
function makePlan(mode = "replan") {
  const warnings = [], moved = [];   // (moved: flexible sessions that made room for a fixed activity)
  const old = hasPlan() ? data.plan : null, today = todayYmd(), now = dubaiMinutes(), dates = aheadDates();
  // Kept exactly as saved: "replan" / "fresh" → up to today; "roll" → every date that was already planned (none when the plan is
  // older than today); "fill" → every date
  const keepUpTo = !old ? addDaysYmd(today, -1) : mode === "roll" ? (old.upTo >= today ? old.upTo : addDaysYmd(today, -1))
    : mode === "fill" ? dates[dates.length - 1] : today;
  const open = ds => ds > keepUpTo || ((mode === "replan" || mode === "fresh" || mode === "fill") && ds >= today);   // can this date get new things?
  const savedOn = ds => (old && old.dates[ds] && old.dates[ds].items) || [];

  // STEP A: For each date, note "My day" (its weekday's hours), and how much free time each person has.
  // (Dates that only keep what they have: no room for anything new. Today: only from now, on a tidy 5 minutes.)
  const days = dates.map(ds => {
    const w = dayWindow(weekdayOf(ds)), s = ds === today ? Math.max(w[0], Math.ceil(now / 5) * 5) : w[0];
    return { date: ds, items: [], window: !open(ds) || s >= w[1] ? null : [s, w[1]] };
  });
  const capacity = dates.map(ds => Object.fromEntries(data.users.map(u => [u.id, totalLength(freeFor(weekdayOf(ds), u.id, ds))])));

  // STEP A2: the saved items of the kept dates, as they are
  const keptOf = {};   // flexible activity id → the days (0 = today) it's already on (they count towards its "times a week")
  days.forEach((day, d) => { if (day.date <= keepUpTo) savedOn(day.date).forEach(it => {
    const act = (it.fixed ? data.fixed : data.flexible).find(a => a.id === baseActId(it.actId));
    const ticked = Object.keys(data.points.marks).some(k => k.startsWith(`${day.date}|${it.actId}|`));
    // ✏️ Edited activities show at once, today too (only what nobody ticked yet stays as it was):
    if (day.date >= today && open(day.date) && !ticked) {
      if (!act) return;   // deleted
      if (!it.fixed && studyOff(act)) return;   // (📚 v332 its subject is turned off)
      if (it.fixed && offStops(act, day.date)) return;   // (🏫 v268 a school day off · v311 or an event that stops then)
      if (!it.fixed && it.start > now && offStudyBlocked(act, { date: day.date, items: [] })) return;   // (🏫 v268 a rest day off)
      // fixed: its weekday taken off, or new times → placed again with the new times (STEP B)
      // (🏫 v180: or changed for this date only: didn't happen / other times)
      const once = it.fixed && fixedOnOf(day.date, it.actId);
      if (once && (once.off || it.start !== toMin(once.start) || it.end !== endMin(once.start, once.end))) return;
      if (it.fixed && !once && (!act.days.includes(weekdayOf(day.date)) || it.start !== toMin(act.start) || it.end !== endMin(act.start, act.end))) return;
      // flexible: new length, and it hasn't started → placed again
      if (!it.fixed && it.start > now && it.end - it.start !== act.duration && !it.longer && !it.ownLen) return;   // (⏱️ v213 ownLen: its own length that day stays)
      // 🌙 v215: a session that hasn't started and now ends after someone's bedtime (bedtime changed) → placed again
      if (!it.fixed && it.start > now && peopleOf(act).some(p => { const b = bedMin(p, day.date); return b != null && it.end > b; })) return;
    }
    // a deleted activity that was ticked stays (history)
    if (!act && day.date > today) return;
    // 🔄 Make a new plan: today's flexible items that haven't started (not ticked, not pinned) are planned again
    if (mode === "fresh" && day.date === today && !it.fixed && it.start > now && !ticked && !it.pinned) return;
    const pre = act && !it.fixed ? act.getReady || 0 : 0, post = act && !it.fixed ? act.breakAfter || 0 : 0;
    const people = act ? peopleOf(act) : it.gone ? it.gone.people : [];
    day.items.push({ name: act ? act.name : "", start: it.start - pre, end: it.end + post, pre, post, fixed: !!it.fixed,
                     kept: it, actId: it.actId, users: act ? act.users : people, people, ...(ticked ? { ticked: true } : {}) });
    if (act && !it.fixed) (keptOf[act.id] = keptOf[act.id] || []).push(d);
  }); });

  // STEP B: Put fixed activities at their exact times, on the dates of their weekdays that can get new things.
  // (Today: only if it isn't there yet. ✅ v261 Broo2a: one that is already over stays on today too, so a late kid can still tick it.)
  for (const f of data.fixed) {
    const people = peopleOf(f);
    for (const [d, day] of days.entries()) {
      if (!f.days.includes(weekdayOf(day.date)) || !actOnDate(f, day.date) || !open(day.date) || skippedOn(day.date, f.id)) continue;
      const once = fixedOnOf(day.date, f.id);   // (🏫 v180: changed for this date only)
      if (once && once.off) continue;
      if (offStops(f, day.date)) continue;   // (🏫 v268 School calendar: a school day off · v311 ☑ events that stop then)
      let s = toMin(once ? once.start : f.start), e = once ? endMin(once.start, once.end) : endMin(f.start, f.end);
      if (f.allDay && !once) [s, e] = dayWindow(weekdayOf(day.date));   // (📅 v267 All day: that day's hours)
      if (day.items.some(it => it.kept && it.actId === f.id)) continue;   // (already there)
      // ⭐ v195 (Broo2a): a fixed activity comes first. A flexible session already on that date at the same time for the
      // same person (not ticked, not started, not allowed together) makes room: it's taken off and STEP C places it again
      // (later that day or on another day).
      const together = it => f.overlapWith.includes(baseActId(it.actId)) || f.overlapWith.includes(it.actId);
      const inWay = days[d].items.filter(it => !it.fixed && it.kept && !it.ticked && (day.date !== today || it.start > now)
        && it.start < e && s < it.end && it.people.some(p => people.includes(p)) && !together(it));
      if (inWay.length) {
        days[d].items = days[d].items.filter(it => !inWay.includes(it));
        inWay.forEach(it => {
          const list = keptOf[baseActId(it.actId)] || [], k = list.indexOf(d);
          if (k >= 0) list.splice(k, 1);
          moved.push(`${it.name} (${dayName(day.date)})`);
        });
      }
      // Same person busy twice at once? (activities you allowed together are fine)
      // (Different people at the same time is always fine.)
      const clash = days[d].items.find(it => it.start < e && s < it.end && it.people.some(p => people.includes(p)) && !f.overlapWith.includes(it.actId));
      if (clash) {
        const busy = clash.people.find(p => people.includes(p));
        warnings.push(`${busyTwice(busy, { ...f, start: s, end: e }, clash, "on " + dayName(day.date))}. Please edit one of them.`);
      }
      days[d].items.push({ name: f.name, start: s, end: e, fixed: true, actId: f.id, users: f.users, people });
    }
  }
  // Routines (and "Get ready" before fixed activities) keep their people busy like fixed activities,
  // so lessons are never placed on top of them. (A routine during a fixed activity, like lunch at school, is fine.)
  // (🕌 Prayer times are NOT here: they never block anything.)
  days.forEach(day => routinesOn(weekdayOf(day.date)).forEach(r =>
    day.items.push({ ...r, fixed: true, actId: r.id, people: r.users })));
  // 📌 One-day events: their people are busy then (like a routine: never saved in the plan, never scored)
  days.forEach(day => oneDayOn(day.date).forEach(e =>
    day.items.push({ routine: true, fixed: true, name: e.title, actId: e.id, start: toMin(e.from), end: toMin(e.to), users: e.who, people: e.who })));
  // How full a person's free time is on day d (0 = empty, 1 = full) with flexible activities.
  // For an activity, we look at the busiest of its people (e.g. the kid AND Dad).
  const fullness = (d, people) => Math.max(...people.map(p => capacity[d][p]
    ? Math.min(1, busyMinutes(days[d].items.filter(it => !it.fixed && it.people.includes(p))) / capacity[d][p]) : 1));

  // STEP C: Place flexible activities.
  // Order: activities that can't share time with anything go first (they need empty time, so they're harder),
  // then the longest ones first, because big blocks are the hardest to fit.
  const canShare = a => a.overlapWith.length > 0 ? 1 : 0;
  const ordered = data.flexible.filter(a => !studyOff(a)).sort((a, b) => (canShare(a) - canShare(b)) || (b.duration - a.duration));

  // 📌 Activities Bro2a moved by hand are pinned: put them first, exactly where he put them.
  // The others are planned around them.
  // (Only the pins on the dates planned again; the ones on kept dates are already there, see STEP A2.)
  const pinnedOf = keptOf;   // activity id → the days it's pinned (or kept) on
  days.forEach((day, d) => day.date > keepUpTo && savedOn(day.date).forEach(it => {
    const act = !it.fixed && it.pinned && data.flexible.find(a => a.id === baseActId(it.actId));
    if (!act) return;
    const pre = act.getReady || 0, post = act.breakAfter || 0;
    // ⭐ v195: a 📌 pinned session on top of a fixed activity for the same person loses its pin and is placed again
    const dur = it.ownLen ? it.end - it.start : act.duration;   // (⏱️ v213 its own length that day)
    const people = peopleOf(act), s0 = it.start - pre, e0 = it.start + dur + post;
    const fixedHit = days[d].items.find(x => x.fixed && !x.routine && data.fixed.some(f => f.id === x.actId)
      && x.start < e0 && s0 < x.end && x.people.some(p => people.includes(p))
      && !act.overlapWith.includes(x.actId) && !data.fixed.find(f => f.id === x.actId).overlapWith.includes(act.id));
    if (fixedHit) { moved.push(`${act.name} (${dayName(day.date)})`); return; }
    days[d].items.push({ name: act.name, start: it.start - pre, end: it.start + dur + post, pre, post, pinned: true, ...(it.ownLen ? { ownLen: true } : {}),
                         actId: it.actId, users: act.users, people: peopleOf(act) });   // (2️⃣ a pinned 2nd session keeps its "~2" id)
    (pinnedOf[act.id] = pinnedOf[act.id] || []).push(d);
  }));

  for (const act0 of ordered) {
    // "Get ready before" and "Break after" are busy time too: we place the whole span
    // (get ready + activity + break) so nothing else for these people goes inside it.
    const pre = act0.getReady || 0, post = act0.breakAfter || 0;
    // "Only between" → where the whole span may be (lo–hi): the activity itself inside the time, get ready / break around it
    const only = onlyWindow(act0);
    const act = { ...act0, duration: pre + act0.duration + post, times: timesIn(act0, dates), ...(only ? { lo: only[0] - pre, hi: only[1] + post } : {}) };
    const people = peopleOf(act);
    const usedDays = [...(pinnedOf[act.id] || [])]; // days that already have this activity (never twice in one day)

    // The order of tries for this activity:
    // Try 1 (only if you picked a fixed activity for it): put it on top of that fixed activity.
    // Try 2: find completely free time.
    // Try 3 (only if you picked partners for it): allow sharing time with any of its partners.
    const sharingOn = canShare(act) && data.maxTogether > 1;
    const hasFixedPartner = act.overlapWith.some(id => data.fixed.some(f => f.id === id));
    const modes = [...(sharingOn && hasFixedPartner ? ["onFixed"] : []), "empty", ...(sharingOn ? ["share"] : [])];

    // ("times a week" = times inside the 7-day window, today included; the kept and pinned ones already count)
    // (2️⃣ v181 "Can be twice a day": up to 2 a day, so up to 14 in the 7 days)
    for (let n = usedDays.length; n < Math.min(act.times, days.length * (act0.twiceDay ? 2 : 1)); n++) {
      let best = null;
      for (const mode of modes) {
        for (let d = 0; d < days.length; d++) {
          if (usedDays.includes(d)) continue;                             // rule: never twice on the same date
          if (skippedOn(days[d].date, act.id)) continue;                  // (📌 removed for that day by a one-day event)
          if (!onDayOk(act0, days[d].date)) continue;                     // (📅 v262 only its picked days; 🏖️ no rest days unless picked)
          if (offStudyBlocked(act0, days[d])) continue;                   // (🏫 v268 a school day off: rest / one light session)
          const start = earliestStart(days[d], act, mode);
          if (start === null) continue;                                   // doesn't fit this day
          // Score the day: emptier days win (balance),
          // and days far from the other sessions get a small bonus (spread out over the window).
          const gap = u => Math.abs(u - d);
          const distance = usedDays.length ? Math.min(...usedDays.map(gap)) : 0;
          const score = fullness(d, people) - distance * 0.05;
          if (!best || score < best.score) best = { d, score, start };
        }
        if (best) break; // found a spot, no need for the next try
      }
      // 2️⃣ Last try (unless switched off): no new day has room → make its session LONGER on a day that already has it
      // (one block, one tick, one worksheet for the whole time). Each day's session gets longer only once.
      // 2️⃣ v181 (Broo2a): "Can be twice a day" ticked → no new day has room: a 2nd SEPARATE session on a day that has one,
      // in an empty slot at least an hour away from the first one (its own tick, session and worksheet: id "actId~2")
      // (2️⃣ a 2nd separate session on a day that has one: at least an hour away. → true when placed)
      const trySecond = () => {
        for (const mode of modes) {
          for (const d of [...new Set(usedDays)]) {
            const day = days[d], mine = day.items.filter(x => baseActId(x.actId) === act.id && !x.fixed);
            if (mine.length !== 1 || skippedOn(day.date, act.id + "~2") || offStudyBlocked(act0, day)) continue;
            const gap = { fixed: false, actId: "~gap", start: mine[0].start - 60, end: mine[0].end + 60, people };
            const start = earliestStart({ ...day, items: [...day.items, gap] }, act, mode);
            if (start === null) continue;
            const score = fullness(d, people);
            if (!best || score < best.score) best = { d, score, start, second: true };
          }
          if (best) break;
        }
        if (best) {
          days[best.d].items.push({ name: act.name, start: best.start, end: best.start + act.duration, pre, post,
                                    actId: act.id + "~2", users: act.users, people, ...(only ? { lo: act.lo, hi: act.hi } : {}) });
          usedDays.push(best.d);
          return true;
        }
        return false;
      };
      if (!best && act0.twiceDay && trySecond()) continue;
      if (!best && act0.twice !== false) {
        for (const mode of modes) {
          for (const d of [...new Set(usedDays)]) {
            const day = days[d], it = day.items.find(x => x.actId === act.id && !x.kept && !x.pinned && !x.fixed && !x.longer);
            if (!it || skippedOn(day.date, act.id) || offStudyBlocked(act0, day)) continue;
            const others = day.items.filter(x => x !== it), len = it.end - it.start + act0.duration;
            const start = earliestStart({ ...day, items: others }, { ...act, duration: len }, mode);
            if (start === null) continue;
            const score = fullness(d, people);
            if (!best || score < best.score) best = { d, score, start, it, len };
          }
          if (best) break;
        }
        if (best) {   // (start/end are the whole span: get ready + the longer session + break)
          Object.assign(best.it, { start: best.start, end: best.start + best.len, longer: true });
          usedDays.push(best.d);
          continue;
        }
      }
      // 2️⃣ v203 (Broo2a): still no room → a 2nd session on a day that has free time (an hour away from the first one),
      // instead of a "missing" session while the day is half empty
      // (🧭 v267 Broo2a: not for an event with the automatic fixes off (twice: false, every wizard event): ADROS SUGGESTS them
      // to the parent instead: ✨ "didn't fit" in Needs you → Missed sessions: ⏱️ one longer session · 2️⃣ twice that day …)
      if (!best && !act0.twiceDay && act0.twice !== false && trySecond()) continue;
      if (!best) break; // no day has room left

      // (start/end here are the whole span; pre/post say how much of it is get ready / break)
      days[best.d].items.push({ name: act.name, start: best.start, end: best.start + act.duration, pre, post,
                                actId: act.id, users: act.users, people, ...(only ? { lo: act.lo, hi: act.hi } : {}) });
      usedDays.push(best.d);
    }

    // STEP D: Warn if we couldn't place everything.
    if (usedDays.length < Math.min(act.times, days.length * (act0.twiceDay ? 2 : 1))) {
      const missing = act.times - usedDays.length;
      const tips = [...(only ? ["a wider “Only between” time (or ✕ Any time)"] : []), "a longer day (in Settings)", "shortening it", "reducing how often"];
      if (helperOf(act)) tips.push(`another parent in “🤝” (${helperOf(act).name} is busy)`);
      tips.push(canShare(act) ? "picking more activities it can be done with, or raising “Max activities at the same time”"
                              : "picking activities it can be done at the same time as");
      const where = only ? ` inside its time 🕓 ${betweenText(act0.between)}` : "";
      warnings.push(`"${act.name}" (${usersText(act.users)}) only fit ${usedDays.length} of ${act.times} times${where} (${missing} missing). Try ${tips.join(", ")}.`);
    }
  }

  // STEP E: Space out each day's activities (with 10-minute breaks when possible).
  days.forEach(day => { spreadDay(day); day.items.sort((a, b) => a.start - b.start); });
  return { days, warnings, moved };
}

// ---------- The saved plan ----------
// A "fingerprint" of everything the plan depends on. If it changes, the plan is old.
function planKey() {
  const pads = f => f.getReady || f.breakAfter ? [f.getReady || 0, f.breakAfter || 0] : [];   // get ready / break
  // 🤝 the helper as the older "Needs Dad" was (Bro2a → true, nobody → false), so plans made before still count as up to date
  const helps = f => f.helper === DAD ? true : f.helper || false;
  return JSON.stringify({
    fx: data.fixed.map(f => [f.id, f.days, f.start, f.end, [...f.overlapWith].sort(), f.users, helps(f), ...pads(f), ...(f.dates ? [{ dates: f.dates }] : []), ...(f.offStop ? [{ off: true }] : [])]),   // (📅 v267 its dates · v311 stops on days off)
    // (the "Only between" time only when it's set, so plans made before it existed still count as up to date)
    fl: data.flexible.map(f => [f.id, f.duration, f.times, [...f.overlapWith].sort(), f.users, helps(f), ...pads(f),
                                ...(f.between ? [{ only: [f.between.from, f.between.to] }] : []), ...(f.twice === false ? [{ once: true }] : []), ...(f.twiceDay ? [{ two: true }] : []), ...(f.dates ? [{ dates: f.dates }] : []), ...(f.onDays ? [{ on: f.onDays }] : []), ...(f.offStop ? [{ off: true }] : [])]),
    day: [data.myDay.start, data.myDay.end, data.myDay.weekendOwn, data.myDay.weekendStart, data.myDay.weekendEnd],
    // (🕗 each day's own hours: only when they're set, so a plan made before still counts as up to date)
    ...(data.myDay.days ? { days: data.myDay.days.map(x => [x.start, x.end]) } : {}),
    max: data.maxTogether,
    // (only when there are routines, so a plan made before routines existed still counts as up to date)
    ...(data.users.some(u => u.bed) ? { bed: data.users.filter(u => u.bed).map(u => [u.id, u.bed.wd, u.bed.we]) } : {}),   // 🌙
    // (🌙 v215: the bedtime for all kids and the weekend days too, so changing them in 📅 Calendar setup plans the week again)
    ...(data.bedAll ? { bedAll: [data.bedAll.wd, data.bedAll.we] } : {}),
    ...(Array.isArray(data.weekendDays) ? { we: data.weekendDays } : {}),
    ...(Array.isArray(data.weekendNights) ? { wn: data.weekendNights } : {}),   // (🌙 v231 the weekend nights the parents picked)
    ...((off => off.length ? { sf: off } : {})(data.flexible.filter(studyOff).map(f => f.id))),   // (📚 v332 study of a subject turned off)
    rd: restDaysOf(),   // (🛌 v262 the rest days the parents ticked; always here, so older plans (weekends left empty) are planned again)
    ...((off => off.length ? { so: [off, kidsList().map(k => schoolOffMode(k.id))] } : {})(aheadDates().filter(schoolOffDay))),   // (🏫 v268 school days off ahead)
    ...(data.routines.length ? { rt: data.routines.map(r => [r.id, r.days, r.start, r.duration, r.users]) } : {})
  });
}
function planIsOld() { return !!data.plan && data.plan.key !== planKey(); }
const hasPlan = () => !!data.plan && data.plan !== "redo";
// Plan now and keep it (only the times; names and colors are looked up when drawing). mode: "replan" | "roll" (see makePlan)
// data.plan = { dates: { "2026-10-23": { items } }, warnings, key, upTo: the last date planned (today + 6) }
function makeAndKeepPlan(mode = "replan") {
  const old = hasPlan() ? data.plan : null, p = makePlan(mode), today = todayYmd(), keepFrom = addDaysYmd(today, -PLAN_KEEP);
  const dates = {};
  // The days that are gone stay exactly as saved (only the last 14 days are kept)
  if (old) Object.entries(old.dates).forEach(([ds, day]) => { if (ds >= keepFrom && ds < today) dates[ds] = { items: day.items.map(it => ({ ...it })) }; });
  // (routines aren't saved in the plan: they're added live when drawing)
  // (the plan keeps the activity's own times: the get ready / break around it are added when drawing)
  // (kept items are saved exactly as they were)
  p.days.forEach(day => dates[day.date] = { items: day.items.filter(it => !it.routine).map(it => it.kept ? { ...it.kept } :
    ({ actId: it.actId, fixed: !!it.fixed, start: it.start + (it.pre || 0), end: it.end - (it.post || 0), ...(it.pinned ? { pinned: true } : {}), ...(it.longer ? { longer: true } : {}), ...(it.ownLen ? { ownLen: true } : {}) })) });
  // (a new day, or 📌 a one-day event's moves, only add items: the notes and the "up to date" mark stay as the last Save / Plan my week left them)
  const roll = (mode === "roll" || mode === "fill") && old;
  data.plan = { dates, warnings: roll ? old.warnings : p.warnings, key: roll ? old.key : planKey(), upTo: addDaysYmd(today, PLAN_AHEAD) };
  return p;
}
// 📅 A new day: the date that comes into the window (today + 6) is planned, the others stay as they are.
// Only on a parent's device, with no unsaved changes, and (with the family cloud) once it's online and signed in. → true when planned
function rollPlan() {
  if (!hasPlan() || !isParentDevice() || hasDraft() || editMode || (cloud.enabled && !cloud.ready)) return false;
  if ((data.plan.upTo || "") >= addDaysYmd(todayYmd(), PLAN_AHEAD)) return false;
  makeAndKeepPlan("roll");
  return true;
}
// The "Plan my week" button (Dad only)
function planNow() {
  if (!isParentId(me)) return;
  const p = makeAndKeepPlan();
  writeData();
  go("all");
  const mv = [...new Set(p.moved || [])];
  toast(p.warnings.length ? "✨ Planned! A few things need your attention."
    : mv.length ? `✨ Planned! Fixed activities come first, so we moved: ${mv.join(", ")}.` : "✨ Everyone's week is planned!", mv.length ? 5000 : undefined);
}
// 🔄 Make a new plan (a parent's device): today (from now) up to the end of the plan is planned again.
// Fixed activities, everything already ticked (or started, or 📌 pinned) and 📌 one-day events stay (see makePlan, mode "fresh").
async function newPlanNow() {
  if (!isParentDevice()) return;
  if (hasDraft()) return toast("💾 Save your changes first, then make a new plan.", 3500);
  if (!await askSure("Re-plan this week from today? Ticks already done stay.")) return;
  const p = makeAndKeepPlan("fresh");
  writeData();
  render();
  toast(p.warnings.length ? "🔄 New plan made! A few things need your attention." : "🔄 New plan made! Ticks already done stayed.", 3500);
}

// =====================================================================
//  🔍 v180 MISSED SESSIONS (Broo2a): a parent's button on the home. Lists every activity the plan couldn't fit as many times
//  as asked (this plan's 7 days, today … today + 6) and gives fixes to tap: ➕ put it on a day that has room (days off first),
//  🌙 bedtime a bit later that night, or ✂️ a shorter session that day. A fix is 📌 pinned, so a new plan keeps it.
// =====================================================================
function missedSessions() {
  if (!hasPlan()) return [];
  const dates = aheadDates();
  return data.flexible.map(act => {
    // (a session the planner made LONGER counts as 2: it holds 2 sessions in one block)
    const placed = dates.reduce((n, ds) => n + planItemsOn(ds).filter(it => !it.fixed && baseActId(it.actId) === act.id).reduce((m, it) => m + (it.longer ? 2 : 1), 0), 0);
    return { act, missing: Math.min(timesIn(act, dates), dates.length * (act.twiceDay ? 2 : 1)) - placed };
  }).filter(x => x.missing > 0 && !hasOwn(data.skips || {}, missOkKey(x.act.id)));   // (✕ v267 "Skip it this week" tapped)
}
// 📅 v267 an event with picked dates: only as many times as its dates inside these dates (e.g. 3 dates over 3 weeks = 1 a week)
function timesIn(act, dates) {
  const t = Array.isArray(act.dates) && act.dates.length ? Math.min(act.times, act.dates.filter(ds => dates.includes(ds)).length) : act.times;
  const off = dates.filter(ds => offStudyBlocked(act, { date: ds, items: [] })).length;   // (🏫 v268 school days off where the kid rests: fewer times)
  return off ? Math.max(0, Math.min(t, dates.length - off)) : t;
}
const missOkKey = id => `${calWeekDates(0)[0]}|ok~${id}`;   // (✕ v267 the parent said "skip it this week": no more "missing" for it this week)
// One date, ready for fitsAt: the plan's items + routines, get ready / break and 📌 one-day events (all keep their people busy)
function missDayCtx(ds) {
  const pd = planDay(ds), today = todayYmd(), [ws, we] = dayWindow(weekdayOf(ds));
  const s = ds === today ? Math.max(ws, Math.ceil(dubaiMinutes() / 5) * 5 + 10) : ws;
  const items = [...pd.items.map(it => ({ ...it })),
    ...pd.routines.map(r => ({ fixed: true, actId: r.id, start: r.start, end: r.end, people: r.users || [] })),
    ...oneDayOn(ds).map(e => ({ routine: true, fixed: true, actId: e.id, start: toMin(e.from), end: toMin(e.to), people: e.who }))];
  return { date: ds, items, window: s < we ? [s, we] : null };
}
// The first start (every 5 minutes) where the activity (with its get ready / break) fits that day, or null
function missFitOn(ds, act, len) {
  if (!onDayOk(act, ds)) return null;   // (📅 v262 its picked days; 🏖️ not on a rest day unless picked)
  if (offStudyBlocked(act, { date: ds, items: [] })) return null;   // (🏫 v268 a school day off: rest)
  const day = missDayCtx(ds); if (!day.window) return null;
  const pre = act.getReady || 0, post = act.breakAfter || 0, only = onlyWindow(act);
  const a = { ...act, duration: pre + len + post, ...(only ? { lo: only[0] - pre, hi: only[1] + post } : {}) };
  const modes = ["empty", ...(act.overlapWith.length && data.maxTogether > 1 ? ["share"] : [])];
  for (const mode of modes) for (let s = Math.ceil(day.window[0] / 5) * 5; s + a.duration <= day.window[1]; s += 5)
    if (fitsAt(day, s, s + a.duration, a, mode)) return s + pre;   // (the activity's own start)
  return null;
}
// Up to 4 fixes for one activity
function missFixes(act) {
  const dates = aheadDates(), has = ds => planItemsOn(ds).some(it => !it.fixed && it.actId === act.id);
  const free = dates.filter(ds => !has(ds) && !skippedOn(ds, act.id));
  // (days off first: the days with the fewest fixed activities, e.g. Saturday and Sunday)
  const busy = ds => planItemsOn(ds).filter(it => it.fixed).length;
  free.sort((a, b) => busy(a) - busy(b) || a.localeCompare(b));
  const fixes = [];
  for (const ds of free) { if (fixes.length >= 2) break;
    const at = missFitOn(ds, act, act.duration); if (at != null) fixes.push({ kind: "put", ds, at, len: act.duration }); }
  // 🌙 a later bedtime that night (15 … 60 minutes) for its kids that have one
  const kids = peopleOf(act).filter(p => !isParentId(p) && (bedUsual(p, 0) != null || bedUsual(p, 4) != null));
  if (kids.length) for (const ds of free) { if (fixes.some(f => f.kind === "bed")) break;
    const was = { ...(data.bedOn || {}) };
    for (let plus = 15; plus <= 60; plus += 15) {
      data.bedOn = { ...was }; let ok = true;
      kids.forEach(p => { const b = bedMin(p, ds), m = b + plus; if (b == null || m >= 24 * 60) ok = false; else data.bedOn[`${ds}|${p}`] = clock24(m); });
      const at = ok ? missFitOn(ds, act, act.duration) : null;
      data.bedOn = was;
      if (at != null && !fixes.some(f => f.ds === ds && f.kind === "put")) { fixes.push({ kind: "bed", ds, at, len: act.duration, plus, kids }); break; }
    }
  }
  // ⏱️ v267 (Broo2a): ONE LONGER session: a day that has one of its sessions gets the missing time added on (when the room after it is free)
  for (const ds of dates) { if (fixes.some(f => f.kind === "longer")) break;
    const mine = planItemsOn(ds).filter(it => !it.fixed && baseActId(it.actId) === act.id && !it.ticked);
    if (mine.length !== 1 || (ds === todayYmd() && mine[0].start <= dubaiMinutes())) continue;
    const day = missDayCtx(ds); if (!day.window) continue;
    const it = mine[0], end = it.end + act.duration;
    day.items = day.items.filter(x => !(x.actId === it.actId && x.start === it.start));
    if (end <= day.window[1] && fitsAt(day, it.start, end, { ...act, duration: end - it.start }, "empty"))
      fixes.push({ kind: "longer", ds, at: it.start, len: end - it.start, was: it.end - it.start, itemId: it.actId });
  }
  // 2️⃣ v181: a 2nd session on a day that already has one, an hour away from it (🧭 v267 Broo2a: for every activity; the parent picks it)
  if (fixes.length < 4) for (const ds of dates) {
    const mine = planItemsOn(ds).filter(it => !it.fixed && baseActId(it.actId) === act.id);
    if (mine.length !== 1 || skippedOn(ds, act.id + "~2")) continue;
    const day = missDayCtx(ds); if (!day.window) continue;
    day.items.push({ fixed: false, actId: "~gap", start: mine[0].start - 60, end: mine[0].end + 60, people: peopleOf(act) });
    const pre = act.getReady || 0, post = act.breakAfter || 0, len = pre + act.duration + post;
    let at = null;
    for (let s = Math.ceil(day.window[0] / 5) * 5; s + len <= day.window[1]; s += 5) if (fitsAt(day, s, s + len, { ...act, duration: len }, "empty")) { at = s + pre; break; }
    if (at != null) { fixes.push({ kind: "second", ds, at, len: act.duration }); break; }
  }
  // ✂️ a shorter session (two thirds, at least 20 minutes) on a day with no room for the whole one
  const short = Math.max(20, Math.round(act.duration * 2 / 3 / 5) * 5);
  if (short < act.duration) for (const ds of free) { if (fixes.length >= 4 || fixes.some(f => f.ds === ds)) continue;
    const at = missFitOn(ds, act, short); if (at != null) { fixes.push({ kind: "short", ds, at, len: short }); break; } }
  // 📅 v267 (Broo2a): still nothing? ANOTHER DAY with room (one that wasn't picked for it)
  if (!fixes.length) { const any = { ...act, onDays: undefined, dates: undefined };
    for (const ds of free) { if (fixes.length >= 2) break; const at = missFitOn(ds, any, act.duration); if (at != null) fixes.push({ kind: "other", ds, at, len: act.duration }); } }
  fixes.push({ kind: "skip" });   // (✕ v267 and always: skip it this week)
  return fixes;
}
const clock24 = m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
let missList = [];   // the fixes on screen (the button's number → the fix)
function openMissed() {
  if (!isParentId(me)) return;
  if (!hasPlan()) return toast("Press 🔄 Update the calendar first.", 3000);
  missList = [];
  dayFix = null; $("missTitle").textContent = "🔍 Missed sessions"; $("missHint").hidden = false;
  const list = missedSessions();
  const fixText = (f, act) => f.kind === "put" ? `➕ ${dayName(f.ds)} ${clock(f.at, true)}`
    : f.kind === "other" ? `📅 ${dayName(f.ds)} ${clock(f.at, true)} · another day`
    : f.kind === "skip" ? "✕ Skip it this week"
    : f.kind === "longer" ? `⏱️ ${dayName(f.ds)} ${clock(f.at, true)} · one longer session (${f.len} min instead of ${f.was})`
    : f.kind === "second" ? `2️⃣ ${dayName(f.ds)} ${clock(f.at, true)} · a 2nd session that day`
    : f.kind === "bed" ? `🌙 ${dayName(f.ds)} ${clock(f.at, true)} · bedtime ${f.plus} min later that night`
    : `✂️ ${dayName(f.ds)} ${clock(f.at, true)} · shorter (${f.len} of ${act.duration} min)`;
  $("missBody").innerHTML = !list.length ? `<p class="print-hint">🎉 Nothing is missing: every activity fit this week.</p>`
    : list.map(({ act, missing }) => { const fixes = missFixes(act);
      return `<div class="miss-row"><b>${safe(act.name)}</b> <span class="miss-who">· ${namesTag(act.users)}</span>
        <small>${missing} of ${Math.min(timesIn(act, aheadDates()), 7)} ${missing === 1 ? "session" : "sessions"} missing this week</small>
        <div class="miss-fixes">${fixes.length ? fixes.map(f => `<button class="pill small" data-missfix="${missList.push({ ...f, actId: act.id }) - 1}">${safe(fixText(f, act))}</button>`).join("")
          : `<span class="hint">No room on any day. Try a shorter time, fewer times a week, or a longer day in ⚙️ Settings.</span>`}</div></div>`; }).join("");
  $("missModal").hidden = false;
}
function applyMissFix(i) {
  const f = missList[i]; if (!f || !isParentId(me) || !hasPlan()) return;
  if (f.kind === "bed") { data.bedOn = data.bedOn || {}; f.kids.forEach(p => data.bedOn[`${f.ds}|${p}`] = clock24(bedMin(p, f.ds) + f.plus)); }
  const day = data.plan.dates[f.ds] = data.plan.dates[f.ds] || { items: [] };
  const fa = data.flexible.find(a => a.id === f.actId);
  if (f.kind === "skip") { data.skips = data.skips || {}; data.skips[missOkKey(f.actId)] = { by: me, at: new Date().toISOString(), why: "skip" }; writeData(); render(); return openMissed(); }
  if (f.kind === "longer") {   // (⏱️ v267 that day's session gets longer)
    const it = day.items.find(x => !x.fixed && x.actId === f.itemId && x.start === f.at);
    if (it) { it.end = f.at + f.len; it.longer = true; it.pinned = true; writeData(); render(); toast(`⏱️ ${dayName(f.ds)}: one longer session, ${f.len} min.`, 3000); }
    return openMissed();
  }
  day.items.push({ actId: f.kind === "second" ? f.actId + "~2" : f.actId, fixed: false, start: f.at, end: f.at + f.len, pinned: true, ...(fa && f.len !== fa.duration ? { ownLen: true } : {}) });
  day.items.sort((a, b) => a.start - b.start);
  writeData();
  render();
  toast(`📌 Added on ${dayName(f.ds)} at ${clock(f.at, true)}.`, 3000);
  openMissed();   // (the list again, with what's still missing)
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-missed], [data-missfix], [data-missclose]"); if (!b) return;
  if ("missed" in b.dataset) return openMissed();
  if ("missclose" in b.dataset) { $("missModal").hidden = true; return; }
  applyMissFix(Number(b.dataset.missfix));
});

// 2️⃣ v181: "Can be twice a day" ticked → "Times per week" may go up to 14
document.addEventListener("change", e => { if (e.target && e.target.id === "flTwiceDay") $("flTimes").max = e.target.checked ? 14 : 7; });

// =====================================================================
//  🙋 v231 (Broo2a): KIDS ASK FIRST. A kid's new activity, or a change to one of theirs, isn't planned until a parent says ✅ Yes.
//  It waits in data.asks [{ id, kind "fx" | "fl", act (the activity as the form made it), of (the activity it changes, or null), by, at }]:
//  sent straight away (no 💾 Save needed). Parents see it in 🔔 Needs you and on ✏️ Add activities; the kid sees "Waiting".
//  Deleting one of their own activities asks too ({ del: true }).
// =====================================================================
function askParent(kind, act, of, reset, del = false) {
  data.asks = (data.asks || []).filter(a => !(a.by === me && of && a.of === of));   // (asked again: the newest wins)
  data.asks.push({ id: newId(), kind, act, of: of || null, by: me, at: new Date().toISOString(), ...(del ? { del: true } : {}) });
  reset();
  keepNow();
  pushNow([{ title: `${userById(me).name} asks: ${del ? "delete " : ""}${act.name}`, body: "Tap to say yes or no.", tag: "asks-" + me, to: "parents" }]);   // 📲 v280
  toast(del ? `🙋 Sent to Mum or Dad. “${act.name}” is deleted when they say yes.` : `🙋 Sent to Mum or Dad. “${act.name}” goes on your calendar when they say yes.`, 4500);
}
const askWhen = a => a.kind === "fx" ? `📌 ${daysText(a.act.days)} · ${clockSpan(toMin(a.act.start), endMin(a.act.start, a.act.end))}`
  : `🔄 ${showDuration(a.act.duration)} × ${a.act.times} a week${a.act.onDays ? ` · 📅 ${daysText(a.act.onDays)}` : ""}`;
function asksMine() { const all = data.asks || []; return isParentId(me) ? all : all.filter(a => a.by === me); }
function asksCardHtml() {
  const list = asksMine(), parent = isParentId(me);
  if (!list.length) return "";
  return `<div class="card ask-card"><h2>🙋 ${parent ? "The kids are asking" : "Waiting for Mum or Dad"}</h2>${list.map(a => `<div class="ask-row">
    <p>${parent ? `<b>${safe(kidNameOf(a.by))}</b> ${a.del ? "wants to delete" : a.of ? "wants to change" : "wants to add"}` : a.del ? "You asked to delete" : a.of ? "You asked to change" : "You asked to add"} <b>${safe(a.act.name)}</b><br><small>${safe(askWhen(a))}</small>${whenText(a.at) ? `<br><small class="ask-time">🕘 Asked ${safe(whenText(a.at))}</small>` : ""}</p>
    <div class="btnrow">${parent ? `<button class="primary" data-askyes="${safe(a.id)}">✅ Yes</button><button data-askno="${safe(a.id)}">❌ No</button>`
      : `<span class="hint">⏳ Waiting…</span><button data-askno="${safe(a.id)}">✕ Cancel</button>`}</div></div>`).join("")}</div>`;
}
function answerAsk(id, yes) {
  const a = (data.asks || []).find(x => x.id === id);
  if (!a || (!isParentId(me) && a.by !== me)) return;
  data.asks = data.asks.filter(x => x !== a);
  if (!yes) { keepNow(); return toast(!isParentId(me) ? "✕ Cancelled." : a.del ? `❌ Not deleted. ${kidNameOf(a.by)}'s “${a.act.name}” stays.` : a.of ? `❌ Not changed. ${kidNameOf(a.by)}'s “${a.act.name}” stays as it was.` : `❌ Not added. ${kidNameOf(a.by)}'s “${a.act.name}” is taken away.`, 3500); }
  if (!isParentId(me)) return;
  if (a.del) { deleteActivity(a.of, a.kind === "fx", true); if (saveChanges()) toast(`🗑️ ${kidNameOf(a.by)}'s “${a.act.name}” is deleted.`, 3500); return; }
  const list = a.kind === "fx" ? data.fixed : data.flexible, i = a.of ? list.findIndex(x => x.id === a.of) : -1;
  if (i >= 0) {   // a change: the form's answers over the old activity (what the form doesn't show, like ⭐ Must-do, stays)
    const base = { ...list[i] };
    ["between", "twice", "twiceDay", "needsDad", "subjectId", "subjectIds", "studyMode", "helper", "dates"].forEach(k => delete base[k]);   // (📅 v267 dates: as the kid's wizard says)
    list[i] = { ...base, ...a.act, id: a.of };
  } else list.push({ ...a.act, id: newId() });
  if (saveChanges()) toast(`✅ ${kidNameOf(a.by)}'s “${a.act.name}” is on the calendar.`, 3500);
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-askyes], [data-askno]");
  if (!b) return;
  if (b.dataset.askyes) answerAsk(b.dataset.askyes, true); else answerAsk(b.dataset.askno, false);
});

// =====================================================================
//  ✨ PLAN THE STUDY WEEK (Broo2a, after v277): a parent picks each kid's study time per day (½–3 h); ADROS shares it
//  between the kid's subjects (30-min sessions: weak / stuck / a test coming = more, every subject at least once),
//  copies Alone / With assistance from that subject's last study event, shows the list (change or remove) → ➕ Add these.
//  The sessions are normal ✨ "ADROS picks the time" Study events for THIS week only (dates = the days left, no 🛌 rest days).
//  Every first day of the week (Saturday) a 🔔 Needs you card asks the parents to do it (data.skips "<week start>|studyweek").
// =====================================================================
const SW_HOURS = [0.5, 1, 1.5, 2, 3], SW_LEN = 30;
let sw = null;   // { step: "hours" | "list", hours: { kid: h }, rows: { kid: [{ fid, name, n, why, how, helper }] } }
const swKey = () => `${calWeekDates(0)[0]}|studyweek`;
const swDone = () => hasOwn(data.skips || {}, swKey());
// The days left this week to study on: today (if an hour is still left of it) … the week's last day, no 🛌 rest days
function swDays() {
  const t = todayYmd(), now = dubaiMinutes();
  return calWeekDates(0).filter(ds => ds >= t && !isRestDay(ds) && (ds > t || now < dayWindow(weekdayOf(ds))[1] - 60));
}
const swStudyActs = kid => [...data.fixed, ...data.flexible].filter(a => a.users.includes(kid) && defaultActType(a) === "study");
// Sessions this kid already has this week (study events on these days)
function swAlready(kid, days) {
  return swStudyActs(kid).reduce((n, a) => n + (a.start ? days.filter(ds => (a.days || []).includes(weekdayOf(ds)) && actOnDate(a, ds)).length : timesIn(a, days)), 0);
}
// Alone / With assistance (and who helps): from this subject's newest study event, else Alone
function swHowOf(kid, f) {
  const last = swStudyActs(kid).filter(a => subjectIdsOf(a).includes(f.id) || sameSubject(a.name, f.name)).pop();
  const helper = last && last.studyMode === "assisted" && data.users.some(u => u.id === last.helper && isParentId(u.id)) ? last.helper : "";
  return helper ? { how: "assisted", helper } : { how: "sole", helper: "" };
}
// ADROS's list for one kid: [{ fid, name, n, why, how, helper }]
// 📚 v332 (Broo2a): a study event whose subjects are all turned off (or deleted) in 🏫 School settings for its kids:
// not planned, not offered again ("ended … Add it again?"), no reminder. ("All subjects" study stays.)
function studyOff(a) {
  if (!a || defaultActType(a) !== "study") return false;
  const ids = subjectIdsOf(a).filter(Boolean), kids = (a.users || []).filter(id => !isParentId(id));
  if (!ids.length || ids.includes(ALL_SUBJECTS) || !kids.length) return false;
  return kids.every(k => { const s = schoolOf(k); return ids.every(id => !s.subjects[id] || s.subjects[id].hidden); });
}
function swPropose(kid, hours) {
  const s = schoolOf(kid), days = swDays(), D = days.length;
  const subs = subjectList(s).map(f0 => ({ id: f0.id, ...f0 }));
  if (!D || !subs.length) return [];
  const tests = (() => { try { return testsAhead(kid, 7).filter(x => days.includes(x.date)); } catch (e) { return []; } })();
  const rows = subs.map(f => {
    let g = null, stuck = 0;
    try { g = gapStats(kid, s, f); stuck = g.rows.filter(t => isStuck(kid, f.id, t)).length; } catch (e) { g = null; }
    const test = tests.find(x => x.f && x.f.id === f.id);
    const st = g ? g.st : "none";
    const w = ({ needs: 3, growing: 2, none: 2, strong: 1 })[st] + Math.min(2, stuck) + (test ? 3 : 0);
    const why = test ? `📝 Test on ${SHORT[weekdayOf(test.date)]}` : stuck ? "🧩 Stuck on a topic"
      : st === "needs" ? `Needs work${g && g.avg != null ? ` (${g.avg}%)` : ""}` : st === "growing" ? `Growing${g && g.avg != null ? ` (${g.avg}%)` : ""}`
      : st === "strong" ? "Strong: keep it fresh" : "Not started yet";
    const ar = typeof arIsLang === "function" && arIsLang(f.name) ? Math.min(D, arPerWeek(kid, f)) : 0;   // 🇦🇪 v328 Arabic with ADROS: a set number a week (2 unless the parent changed it)
    return { fid: f.id, name: f.name, w, n: 0, why: ar ? "ADROS Arabic lessons" : why, ...(ar ? { ar } : {}), ...swHowOf(kid, f) };
  }).sort((a, b) => b.w - a.w);
  let left = Math.min(Math.round(hours * 60 / SW_LEN) * D - swAlready(kid, days), rows.length * D);
  rows.forEach(r => { if (left > 0) { r.n = 1; left--; } });                       // every subject at least once
  rows.filter(r => r.ar).forEach(r => { while (r.n < r.ar && left > 0) { r.n++; left--; } });   // (🇦🇪 Arabic: its sessions a week, no more)
  while (left > 0) {                                                                // then the weakest get more (one a day at most)
    const r = rows.filter(x => x.n < D && !x.ar).sort((a, b) => b.w / (b.n + 1) - a.w / (a.n + 1))[0];
    if (!r) break;
    r.n++; left--;
  }
  return rows;
}
function openStudyWeek(onlyKid) {   // (📚 v332 onlyKid: straight after "What does <kid> study?", just that kid)
  if (!isParentId(me)) return;
  const kids = kidsList().filter(k => !onlyKid || k.id === onlyKid);
  if (!kids.length) return toast("Add a kid first.", 3000);
  const saved = data.studyHours || {};
  sw = { step: "hours", hours: Object.fromEntries(kids.map(k => [k.id, SW_HOURS.includes(saved[k.id]) ? saved[k.id] : 1])), rows: {} };
  drawStudyWeek();
}
const swH = h => h === 0.5 ? "½ h" : h === 1.5 ? "1½ h" : `${h} h`;
function drawStudyWeek() {
  const kids = kidsList().filter(k => sw.hours[k.id] !== undefined), days = swDays();
  const pill = (attr, v, on, label) => `<button type="button" class="qa3-pill${on ? " on" : ""}" ${attr}="${v}" aria-pressed="${on}">${label}</button>`;
  const dayTxt = days.length ? days.map(ds => SHORT[weekdayOf(ds)]).join(" · ") : "";
  let body;
  if (!days.length) body = `<p class="sw-note">There are no study days left this week. Come back on ${DAYS[calWeekStartOf()]}.</p>`;
  else if (sw.step === "hours") body = `<p class="sw-note">How long should each kid study a day? ADROS shares it between their subjects.</p>
    ${kids.map(k => `<div class="sw-kid"><div class="sw-kh">${faceHtml(k)}<b>${safe(k.name)}</b></div>
      <div class="qa3-row sw-hrs">${SW_HOURS.map(h => pill("data-swh", `${safe(k.id)}|${h}`, sw.hours[k.id] === h, swH(h))).join("")}</div></div>`).join("")}
    <small class="sw-note">Days: ${dayTxt}${restDaysOf().length ? " (no study on 🛌 rest days)" : ""}</small>
    <button type="button" class="k-ok sw-go" data-swgo>✨ Show ADROS's plan</button>`;
  else body = kids.map(k => {
    const rows = sw.rows[k.id] || [], tot = rows.reduce((n, r) => n + r.n, 0);
    const parents = data.users.filter(u => isParentId(u.id));
    // 🔢 N15 (QA): the study already in the calendar this week counts first, so say how much (and why a list can be all 0)
    const already = swAlready(k.id, days), need = Math.round(sw.hours[k.id] * 60 / SW_LEN) * days.length;
    const note = rows.length && already ? `<p class="sw-note sw-have">📅 Already in the calendar: ${already} study ${already === 1 ? "session" : "sessions"} this week.${!tot && already >= need
      ? ` That already covers ${swH(sw.hours[k.id])} a day, so nothing new is needed. Pick more hours, or tap + to add extra.` : ""}</p>` : "";
    return `<div class="sw-kid"><div class="sw-kh">${faceHtml(k)}<b>${safe(k.name)}</b><small>${swH(sw.hours[k.id])} a day · ${tot} new × ${SW_LEN} min</small></div>
      ${note}${!rows.length ? `<p class="sw-note">No subjects yet. Add them in 🎒 School.</p>` : rows.map((r, i) => `<div class="sw-row${r.n ? "" : " off"}">
        <span class="sw-ic">${ico3d(subjectIcon3d(r.name), "sw-img")}</span>
        <div class="sw-mid"><b>${safe(r.name)}</b><small>${safe(r.why)}${r.how === "assisted" && r.helper ? ` · 🤝 ${safe(userById(r.helper).name)} helps` : ""}</small></div>
        <div class="sw-n"><button type="button" class="sw-pm" data-swn="${safe(k.id)}|${i}|-1" aria-label="Fewer">−</button><b>${r.n}×</b><button type="button" class="sw-pm" data-swn="${safe(k.id)}|${i}|1" aria-label="More">+</button></div>
        <div class="sw-how">${pill("data-swhow", `${safe(k.id)}|${i}|sole`, r.how === "sole", "Alone")}${parents.length ? pill("data-swhow", `${safe(k.id)}|${i}|assisted`, r.how === "assisted", "With assistance") : ""}</div>
      </div>`).join("")}</div>`;
  }).join("") + `<small class="sw-note">Each one is ${SW_LEN} min, this week only (${dayTxt}). ADROS finds the free time. You can change them later like any event.</small>
    <button type="button" class="k-ok sw-go" data-swadd>➕ Add these</button><button type="button" class="linkish sw-back" data-swback>⬅ Change the hours</button>`;
  $("kCard").style.cssText = "--soft:#fdf3e3;--ink:#5b3a1a";
  $("kCard").innerHTML = `<div class="sw">
    <div class="sw-top">${ico3d("c-rocket", "sw-topimg")}<h2>Plan the study week</h2><button type="button" class="sw-x" data-swclose aria-label="Close">✕</button></div>
    ${body}</div>`;
  $("kModal").hidden = false;
}
function addStudyWeek() {
  const days = swDays(), add = [];
  Object.entries(sw.rows).forEach(([kid, rows]) => rows.filter(r => r.n > 0).forEach(r => {
    const helper = r.how === "assisted" ? (r.helper || (data.users.find(u => isParentId(u.id)) || {}).id || "") : "";
    add.push({ id: newId(), name: r.name, duration: SW_LEN, times: Math.min(r.n, days.length), overlapWith: [], users: [kid], getReady: 0, breakAfter: 0,
      type: "study", dates: days, twice: false, subjectIds: [r.fid], subjectId: r.fid, studyMode: helper ? "assisted" : "sole", helper });
  }));
  if (!add.length) return toast("Nothing to add: every subject is at 0.", 3000);
  data.flexible.push(...add);
  data.studyHours = { ...(data.studyHours || {}), ...sw.hours };
  data.skips = { ...(data.skips || {}), [swKey()]: { by: me, at: new Date().toISOString(), why: "skip" } };
  sw = null; closeCard();
  if (saveChanges()) { toast(`✅ ${add.length} study ${add.length === 1 ? "event" : "events"} added. ADROS put them in free time.`, 3500, "#16a34a"); swPlacedPop(add, days); }
}
// 🕒 N15 (QA): after ➕ Add these, show when each new session landed (and which didn't find free time)
function swPlacedPop(add, days) {
  const lines = [], missing = [];
  add.forEach(a => {
    const k = userById(a.users[0]), at = [];
    days.forEach(ds => planItemsOn(ds).filter(it => !it.fixed && baseActId(it.actId) === a.id).forEach(it => at.push(`${SHORT[weekdayOf(ds)]} ${clock(it.start, true)}`)));
    if (at.length) lines.push(`<b>${safe(k ? k.name : "")}</b> · ${safe(a.name)}: ${safe(at.join(", "))}`);
    if (at.length < a.times) missing.push(`${safe(a.name)} (${safe(k ? k.name : "")})`);
  });
  if (!lines.length && !missing.length) return;
  qePop("🕒 When the new study is", `<span class="sw-placed">${lines.join("<br>")}${missing.length ? `<br><br>⚠️ No free time found for some sessions of: ${missing.join(", ")}. Try fewer, or free up time in the calendar.` : ""}</span>`, [["OK", null, "primary"]]);
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-studyweek], [data-swh], [data-swgo], [data-swhow], [data-swn], [data-swadd], [data-swback], [data-swclose], [data-swnot]");
  if (!b || !isParentId(me)) return;
  const d = b.dataset;
  if ("studyweek" in d) return openStudyWeek();
  if ("swnot" in d) { data.skips = { ...(data.skips || {}), [swKey()]: { by: me, at: new Date().toISOString(), why: "skip" } }; writeData(); return render(); }
  if (!sw) return;
  if ("swclose" in d) { sw = null; return closeCard(); }
  if (d.swh) { const [k, h] = d.swh.split("|"); sw.hours[k] = Number(h); }
  if ("swgo" in d) { sw.step = "list"; sw.rows = Object.fromEntries(Object.entries(sw.hours).map(([k, h]) => [k, swPropose(k, h)])); }
  if ("swback" in d) sw.step = "hours";
  if (d.swhow) { const [k, i, how] = d.swhow.split("|"), r = sw.rows[k][+i], ps = data.users.filter(u => isParentId(u.id)).map(u => u.id);
    if (how === "assisted") r.helper = r.how === "assisted" ? ps[(ps.indexOf(r.helper) + 1) % ps.length] : r.helper || ps[0] || "";   // (tap again: the other parent)
    r.how = how; }
  if (d.swn) { const [k, i, by] = d.swn.split("|"), r = sw.rows[k][+i]; r.n = Math.max(0, Math.min(swDays().length, r.n + Number(by))); }
  if ("swadd" in d) return addStudyWeek();
  drawStudyWeek();
});

// 📅 (Broo2a, 9 Dec) dates as short text, days in a row as one range: "Thu 24 – Sat 26, Mon 28"
function datesRangeText(list) {
  const d = [...list].sort(), out = [], sd = x => `${SHORT[weekdayOf(x)]} ${fromYmd(x).getDate()}`;
  for (let i = 0; i < d.length; i++) {
    let j = i; while (j + 1 < d.length && d[j + 1] === addDaysYmd(d[j], 1)) j++;
    out.push(j - i >= 1 ? `${sd(d[i])} – ${sd(d[j])}` : sd(d[i])); i = j;
  }
  return out.join(", ");
}
